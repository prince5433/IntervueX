import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveBillingPlan, allocationFor } from "../lib/billing.js";

const now = new Date("2026-12-08T10:00:00Z");
const start = Date.parse("2026-11-20T10:00:00Z");
const end = Date.parse("2026-12-20T10:00:00Z");
const item = (overrides = {}) => ({
  id: "subitem_pro", status: "active", periodStart: start,
  periodEnd: end, plan: { slug: "pro" }, ...overrides,
});
const resolve = (...items) => resolveBillingPlan({ subscriptionItems: items }, now);
const user = (overrides = {}) => ({ id: "user1", currentPlan: "pro", credits: 0,
  creditsLastAllocatedAt: new Date("2026-11-20T10:01:00Z"), ...overrides });

test("a new account receives the free monthly allowance", () => {
  const billing = resolveBillingPlan(null, now);
  assert.equal(billing.plan, "free");
  assert.equal(allocationFor(user({ currentPlan: "free", creditsLastAllocatedAt: null }), billing).amount, 1);
});
test("an active paid plan exposes the actual billing dates", () => {
  const billing = resolve(item());
  assert.equal(billing.plan, "pro");
  assert.equal(billing.periodEnd, new Date(end).toISOString());
});
test("a canceled plan retains access until the paid period ends", () => {
  assert.equal(resolve(item({ status: "canceled" })).plan, "pro");
});
test("an expired plan is free so the paid plan can be purchased again", () => {
  assert.equal(resolve(item({ periodEnd: now.getTime() })).plan, "free");
});
test("an immediately ended subscription loses access", () => {
  assert.equal(resolve(item({ endedAt: now.getTime() - 1000 })).plan, "free");
});
test("future and unpaid plans do not grant paid credits", () => {
  for (const status of ["upcoming", "past_due", "ended", "incomplete"]) {
    assert.equal(resolve(item({ status })).plan, "free");
  }
  assert.equal(resolve(item({ periodStart: now.getTime() + 1000 })).plan, "free");
});
test("configured plan IDs work even when the Clerk slug differs", () => {
  const original = process.env.NEXT_PUBLIC_CLERK_PRO_PLAN_ID;
  try {
    process.env.NEXT_PUBLIC_CLERK_PRO_PLAN_ID = "cplan_configured";
    assert.equal(resolve(item({ planId: "cplan_configured", plan: { slug: "custom-pro" } })).plan, "pro");
  } finally {
    if (original === undefined) delete process.env.NEXT_PUBLIC_CLERK_PRO_PLAN_ID;
    else process.env.NEXT_PUBLIC_CLERK_PRO_PLAN_ID = original;
  }
});
test("a scheduled downgrade does not activate before its period", () => {
  assert.equal(resolve(item(), item({ id: "starter", status: "upcoming", plan: { slug: "starter" } })).plan, "pro");
});
test("spending all credits does not refill the active period", () => {
  assert.equal(allocationFor(user(), resolve(item())).amount, 0);
});
test("a calendar month boundary does not refill a paid billing period", () => {
  assert.equal(allocationFor(user({ credits: 4 }), resolve(item())).amount, 0);
});
test("a renewal grants the plan allowance while keeping a stable period key", () => {
  const billing = resolve(item({ periodStart: Date.parse("2026-12-07T10:00:00Z") }));
  assert.equal(allocationFor(user({ credits: 3 }), billing).amount, 15);
  assert.equal(allocationFor(user(), billing).id, allocationFor(user({ credits: 3 }), billing).id);
  assert.notEqual(allocationFor(user(), billing).id, allocationFor(user(), resolve(item())).id);
});
test("an upgrade grants new plan credits and retains the existing balance", () => {
  const account = user({ currentPlan: "starter", credits: 2 });
  assert.equal(allocationFor(account, resolve(item())).amount, 15);
  assert.equal(account.credits, 2);
});
test("repurchasing an expired plan uses the new purchase period", () => {
  const billing = resolve(item({ id: "subitem_new", periodStart: now.getTime() - 1000 }));
  assert.equal(allocationFor(user(), billing).amount, 15);
  assert.notEqual(allocationFor(user(), billing).id, allocationFor(user(), resolve(item())).id);
});
