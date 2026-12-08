import assert from "node:assert/strict";
import { test } from "node:test";
import { StreamClient } from "@stream-io/node-sdk";
import { createHmac } from "node:crypto";
import { finishInterview, markInterviewCompleted } from "../lib/interviewCompletion.js";
import { partitionAppointments } from "../lib/appointments.js";
import { parseStreamWebhook, streamCallIdFromEvent } from "../lib/streamWebhook.js";

function fixture(status = "SCHEDULED") {
  const booking = { id: "booking1", streamCallId: "call1", status,
    interviewer: { clerkUserId: "expert" }, interviewee: { clerkUserId: "candidate" },
    startTime: "2026-12-08T10:00:00Z", endTime: "2026-12-08T11:00:00Z" };
  const calls = { end: 0, writes: 0 };
  let ended = false;
  const providerCall = {
    get: async () => ({ call: { ended_at: ended ? new Date() : undefined } }),
    end: async () => { calls.end++; ended = true; },
  };
  const stream = { video: { call: () => providerCall } };
  const db = { booking: {
    findUnique: async () => booking,
    updateMany: async ({ where, data }) => {
      assert.deepEqual(data, { status: "COMPLETED" });
      if (booking.status !== where.status || booking.streamCallId !== where.streamCallId) return { count: 0 };
      assert.ok(ended, "Stream must finish before the booking becomes completed");
      calls.writes++; booking.status = data.status;
      return { count: 1 };
    },
  } };
  return { booking, calls, providerCall, db, stream };
}

test("hang-up immediately moves a future-ending appointment into Past", async () => {
  const state = fixture();
  const result = await finishInterview({ ...state, callId: "call1", userId: "candidate" });
  assert.equal(result.redirectTo, "/appointments");
  assert.equal(state.booking.status, "COMPLETED");
  assert.equal(state.booking.endTime, "2026-12-08T11:00:00Z");
  const sections = partitionAppointments([state.booking], new Date("2026-12-08T10:05:00Z"));
  assert.equal(sections.past.length, 1);
  assert.equal(sections.scheduled.length, 0);
});
test("either participant can finish; interviewer returns to appointments tab", async () => {
  const state = fixture();
  const result = await finishInterview({ ...state, callId: "call1", userId: "expert" });
  assert.equal(result.redirectTo, "/dashboard?tab=appointments");
  assert.equal(state.calls.end, 1);
});
test("duplicate completion from both participants is idempotent", async () => {
  const state = fixture();
  await finishInterview({ ...state, callId: "call1", userId: "expert" });
  await finishInterview({ ...state, callId: "call1", userId: "candidate" });
  assert.equal(state.calls.end, 1);
  assert.equal(state.calls.writes, 1);
});
test("simultaneous hang-ups safely converge on one completed booking", async () => {
  const state = fixture();
  const end = state.providerCall.end;
  let requested = false;
  state.providerCall.end = async () => {
    if (requested) throw new Error("Call already ended");
    requested = true;
    await end();
  };
  const results = await Promise.all([
    finishInterview({ ...state, callId: "call1", userId: "expert" }),
    finishInterview({ ...state, callId: "call1", userId: "candidate" }),
  ]);
  assert.ok(results.every((result) => result.success));
  assert.equal(state.calls.end, 1);
  assert.equal(state.calls.writes, 1);
});
test("unauthenticated and unrelated users cannot end an interview", async () => {
  for (const userId of [null, "stranger"]) {
    const state = fixture();
    await assert.rejects(finishInterview({ ...state, callId: "call1", userId }), /Unauthorized|Forbidden/);
    assert.equal(state.calls.end, 0);
    assert.equal(state.calls.writes, 0);
  }
});
test("cancelled bookings remain cancelled", async () => {
  const state = fixture("CANCELLED");
  await assert.rejects(finishInterview({ ...state, callId: "call1", userId: "candidate" }), /cancelled/);
  assert.equal(state.calls.writes, 0);
  assert.equal(state.calls.end, 0);
});
test("unknown calls cannot trigger any provider or database mutation", async () => {
  const state = fixture();
  state.db.booking.findUnique = async () => null;
  await assert.rejects(finishInterview({ ...state, callId: "unknown", userId: "candidate" }), /Call not found/);
  assert.equal(state.calls.end, 0);
  assert.equal(state.calls.writes, 0);
});
test("provider failure does not falsely mark the call complete", async () => {
  const state = fixture();
  state.providerCall.end = async () => { throw new Error("Network unavailable"); };
  await assert.rejects(finishInterview({ ...state, callId: "call1", userId: "candidate" }), /Network unavailable/);
  assert.equal(state.booking.status, "SCHEDULED");
  assert.equal(state.calls.writes, 0);
});
test("database failure after provider completion can be retried", async () => {
  const state = fixture();
  const update = state.db.booking.updateMany;
  state.db.booking.updateMany = async () => { throw new Error("Database unavailable"); };
  await assert.rejects(finishInterview({ ...state, callId: "call1", userId: "expert" }), /Database unavailable/);
  state.db.booking.updateMany = update;
  await finishInterview({ ...state, callId: "call1", userId: "expert" });
  assert.equal(state.calls.end, 1);
  assert.equal(state.booking.status, "COMPLETED");
});
test("webhook completion updates only scheduled status without financial changes", async () => {
  const calls = [];
  const db = { booking: { updateMany: async (args) => { calls.push(args); return { count: 1 }; } } };
  await markInterviewCompleted(db, "call1");
  assert.deepEqual(calls, [{ where: { streamCallId: "call1", status: "SCHEDULED" }, data: { status: "COMPLETED" } }]);
});
test("ongoing sessions remain visible before hang-up and no booking disappears", () => {
  const now = new Date("2026-12-08T10:05:00Z");
  const { booking } = fixture();
  const result = partitionAppointments([
    booking,
    { ...booking, id: "future", startTime: "2026-12-09T10:00:00Z", endTime: "2026-12-09T11:00:00Z" },
    { ...booking, id: "done", status: "COMPLETED" },
    { ...booking, id: "cancelled", status: "CANCELLED" },
    { ...booking, id: "elapsed", endTime: now.toISOString() },
  ], now);
  assert.deepEqual(result.scheduled.map((b) => b.id), ["booking1", "future"]);
  assert.deepEqual(result.past.map((b) => b.id), ["done", "cancelled", "elapsed"]);
});
test("call IDs resolve both Stream webhook payload shapes", () => {
  assert.equal(streamCallIdFromEvent({ call_cid: "default:call1" }), "call1");
  assert.equal(streamCallIdFromEvent({ call: { cid: "default:call1" } }), "call1");
  assert.equal(streamCallIdFromEvent({ call_cid: "call1" }), "call1");
  assert.equal(streamCallIdFromEvent({}), "");
});
test("only a valid Stream-signed payload can update booking completion", () => {
  const secret = "unit-test-secret";
  const client = new StreamClient("unit-test-key", secret);
  const raw = JSON.stringify({ type: "call.ended", call_cid: "default:call1" });
  const signature = createHmac("sha256", secret).update(raw).digest("hex");
  assert.equal(parseStreamWebhook(client, raw, signature).type, "call.ended");
  assert.throws(() => parseStreamWebhook(client, raw, null), /signature/);
  assert.throws(() => parseStreamWebhook(client, raw.replace("call1", "call2"), signature), /signature/);
});
