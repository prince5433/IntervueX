import assert from "node:assert/strict";
import { test } from "node:test";
import { roleRedirect } from "../lib/userRoles.js";
import { syncClerkRole } from "../lib/clerkRole.js";

test("interviewers cannot browse or access candidate booking pages", () => {
  for (const path of ["/explore", "/explore/filter", "/interviewers/123", "/appointments", "/onboarding"]) {
    assert.equal(roleRedirect("INTERVIEWER", path), "/dashboard");
  }
  for (const path of ["/", "/dashboard", "/call/123"]) {
    assert.equal(roleRedirect("INTERVIEWER", path), null);
  }
});
test("interviewees can browse and book while dashboard stays interviewer-only", () => {
  for (const path of ["/explore", "/interviewers/123", "/appointments", "/call/123"]) {
    assert.equal(roleRedirect("INTERVIEWEE", path), null);
  }
  assert.equal(roleRedirect("INTERVIEWEE", "/dashboard"), "/appointments");
  assert.equal(roleRedirect("INTERVIEWEE", "/onboarding"), "/explore");
});
test("accounts without a role finish onboarding", () => {
  assert.equal(roleRedirect("UNASSIGNED", "/explore"), "/onboarding");
  assert.equal(roleRedirect("UNASSIGNED", "/onboarding"), null);
  assert.equal(roleRedirect("UNASSIGNED", "/onboarding/profile"), null);
});
test("route guards respect complete path segments", () => {
  assert.equal(roleRedirect("INTERVIEWER", "/explorer"), null);
  assert.equal(roleRedirect("INTERVIEWEE", "/dashboard-help"), null);
});

const dbUser = { clerkUserId: "user_example", role: "INTERVIEWER" };
test("sync writes the database role to Clerk public metadata", async () => {
  const calls = [];
  const client = { users: { updateUserMetadata: async (...args) => calls.push(args) } };
  const updated = await syncClerkRole(client, dbUser, {
    id: dbUser.clerkUserId, publicMetadata: { role: "INTERVIEWEE", otherKey: "preserve" },
  });
  assert.equal(updated, true);
  // Clerk merges these metadata fields, leaving unrelated keys intact.
  assert.deepEqual(calls, [[dbUser.clerkUserId, { publicMetadata: { role: "INTERVIEWER" } }]]);
});
test("matching metadata does not trigger repeated Clerk writes", async () => {
  assert.equal(await syncClerkRole({}, dbUser, {
    id: dbUser.clerkUserId, publicMetadata: { role: "INTERVIEWER" },
  }), false);
});
test("sync rejects a mismatched user ID and unknown roles", async () => {
  await assert.rejects(syncClerkRole({}, dbUser, { id: "user_other" }), /identity mismatch/);
  await assert.rejects(syncClerkRole({}, { ...dbUser, role: "ADMIN" }), /Invalid account role/);
});
test("Clerk failures propagate for retry without changing the database role", async () => {
  const client = { users: { updateUserMetadata: async () => { throw new Error("Unavailable"); } } };
  await assert.rejects(syncClerkRole(client, dbUser, { id: dbUser.clerkUserId }), /Unavailable/);
  assert.equal(dbUser.role, "INTERVIEWER");
});
