export const PLAN_CREDITS = { free: 1, starter: 5, pro: 15 };

export function resolveBillingPlan(subscription, now = new Date()) {
  const timestamp = now.getTime();
  const items = (subscription?.subscriptionItems ?? []).filter((item) =>
    ["active", "canceled"].includes(item.status) &&
    item.periodStart <= timestamp && item.periodEnd > timestamp &&
    (!item.endedAt || item.endedAt > timestamp),
  );
  for (const plan of ["pro", "starter"]) {
    const planId = plan === "pro" ? process.env.NEXT_PUBLIC_CLERK_PRO_PLAN_ID : process.env.NEXT_PUBLIC_CLERK_STARTER_PLAN_ID;
    const item = items.find((item) =>
      (planId && (item.planId === planId || item.plan?.id === planId)) || item.plan?.slug === plan,
    );
    if (item) return {
      plan, status: item.status,
      periodStart: new Date(item.periodStart).toISOString(),
      periodEnd: new Date(item.periodEnd).toISOString(),
      allocationKey: `${item.id}:${item.periodStart}`,
    };
  }
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return {
    plan: "free", status: "active", periodStart: periodStart.toISOString(),
    periodEnd: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString(),
    allocationKey: `free:${periodStart.toISOString()}`,
  };
}

export function allocationFor(user, billing) {
  // Adopt legacy grants without granting an already-spent period again.
  const alreadyAllocated = user.currentPlan === billing.plan && user.creditsLastAllocatedAt &&
    new Date(user.creditsLastAllocatedAt) >= new Date(billing.periodStart);
  return {
    id: `plan-credit:${user.id}:${billing.allocationKey}`,
    amount: alreadyAllocated ? 0 : PLAN_CREDITS[billing.plan],
  };
}
