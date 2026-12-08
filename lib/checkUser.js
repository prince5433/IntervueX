import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { cache } from "react";
import { db } from "./prisma";
import { resolveBillingPlan, allocationFor } from "./billing";
import { syncClerkRole } from "./clerkRole";

// Session claims can lag behind checkout and expiry; read the subscription.
export const getBillingAccount = cache(async () => {
  const { userId } = await auth();
  if (!userId) return null;
  let subscription = null;
  if (process.env.NEXT_PUBLIC_CLERK_BILLING_ENABLED === "true") {
    try {
      const client = await clerkClient();
      subscription = await client.billing.getUserBillingSubscription(userId);
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  const billing = resolveBillingPlan(subscription);
  let user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    const profile = await currentUser();
    const email = profile?.emailAddresses?.find(
      (address) => address.id === profile.primaryEmailAddressId,
    )?.emailAddress;
    if (!email) throw new Error("Unable to load your account email.");
    user = await db.user.upsert({
      where: { clerkUserId: userId },
      update: {},
      create: {
        clerkUserId: userId, email,
        name: [profile.firstName, profile.lastName].filter(Boolean).join(" "),
        imageUrl: profile.imageUrl,
      },
    });
  }
  if (user.role !== "INTERVIEWER") {
    const allocation = allocationFor(user, billing);
    try {
      user = await db.$transaction(async (tx) => {
        // The unique ledger key prevents duplicate grants across tabs/requests.
        const existing = await tx.creditTransaction.findUnique({ where: { id: allocation.id } });
        if (!existing) await tx.creditTransaction.create({
          data: { id: allocation.id, userId: user.id, amount: allocation.amount, type: "CREDIT_PURCHASE" },
        });
        return tx.user.update({
          where: { id: user.id },
          data: {
            currentPlan: billing.plan,
            ...(!existing && {
              credits: { increment: allocation.amount },
              creditsLastAllocatedAt: new Date(),
            }),
          },
        });
      });
    } catch (error) {
      if (error.code !== "P2002") throw error;
      user = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    }
  } else if (user.currentPlan !== billing.plan) {
    user = await db.user.update({ where: { id: user.id }, data: { currentPlan: billing.plan } });
  }
  return { user, billing };
});

export const checkUser = async () => {
  try {
    const user = (await getBillingAccount())?.user ?? null;
    if (user) {
      try {
        await syncClerkRole(await clerkClient(), user, await currentUser());
      } catch (error) {
        // A metadata outage must not change the app's trusted database role.
        console.error("Clerk role sync failed:", error.message);
      }
    }
    return user;
  }
  catch (error) {
    console.error("checkUser error:", error.message);
    return null;
  }
};
