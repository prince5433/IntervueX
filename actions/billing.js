"use server";
import { getBillingAccount } from "@/lib/checkUser";

export async function getBillingStatus() {
  try {
    const account = await getBillingAccount();
    if (!account) return { error: "Please sign in to view your balance." };
    return { ...account.billing, credits: account.user.credits, earnedCredits: account.user.creditBalance, role: account.user.role };
  } catch (error) {
    console.error("Billing sync failed:", error.message);
    return { error: "Unable to refresh your plan and credits. Please try again." };
  }
}
