"use client";

/*
 * File Overview:
 * Use Case: Plan cards, active plan detection aur checkout actions render karta hai.
 * Project Role: Subscription conversion aur plan management UI ka main block hai.
 * Trigger: Landing/pricing/upgrade modal me render hone par.
 * File Path: components/PricingSection.jsx
 */
import { useEffect } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { CheckoutButton, SubscriptionDetailsButton } from "@clerk/nextjs/experimental";
import { useRouter } from "next/navigation";
import { useBilling } from "./BillingProvider";
import { SignInButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { PLANS } from "@/lib/data";

export default function PricingSection() {
  const { userId, isLoaded } = useAuth();
  const { session } = useClerk();
  const router = useRouter();
  const billing = useBilling();
  const { refresh } = billing;
  useEffect(() => { if (userId) void refresh(); }, [userId, refresh]);
  const onSubscriptionComplete = async () => {
    // A session reload failure must not prevent the authoritative wallet sync.
    await session?.reload().catch(() => {});
    await refresh();
    router.refresh();
  };
  const billingEnabled =
    process.env.NEXT_PUBLIC_CLERK_BILLING_ENABLED === "true";

  const isSignedIn = !!userId;
  const activePlanSlug = isSignedIn ? billing.plan : null;
  const unavailable = !isLoaded || (isSignedIn && (billing.loading || !!billing.error));
  return (
    <div>
      {isSignedIn && (
        <div className="mb-6 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4" aria-live="polite">
          {billing.error ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-amber-300">{billing.error}</p>
              <Button variant="outline" onClick={() => void refresh()}>Retry</Button>
            </div>
          ) : billing.loading ? <p className="text-sm text-stone-400">Loading your plan and credits…</p> : (
            <>
              <p className="font-medium text-amber-400">{billing.credits} credits available</p>
              <p className="mt-1 text-sm text-stone-400">
                Current plan: <span className="capitalize">{billing.plan}</span>
                {billing.periodEnd && ` · ${billing.status === "canceled" ? "Active until" : "Renews"} ${new Date(billing.periodEnd).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`}
              </p>
              {billing.credits === 0 && <p className="mt-2 text-sm text-stone-400">Your credits are used up. Monthly credits arrive on renewal. You can manage your subscription below{billing.plan === "starter" ? " or upgrade to Pro" : ""}.</p>}
              {billing.role === "INTERVIEWER" && <p className="mt-2 text-sm text-stone-400">Interview earnings: {billing.earnedCredits} credits. Subscription credits are for interviewees.</p>}
            </>
          )}
        </div>
      )}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {PLANS.map((plan) => {
        const isActive = activePlanSlug === plan.slug;
        return (
          <div
            key={plan.name}
            className={`relative rounded-2xl p-10 h-full flex flex-col transition-all duration-300 hover:-translate-y-1 ${
              plan.featured
                ? "bg-[#141417] border border-amber-400/20"
                : "bg-[#0f0f11] border border-white/10 hover:border-amber-400/10"
            } ${isActive ? "ring-1 ring-amber-400/30" : ""}`}
          >
            {/* Most Popular badge */}
            {plan.featured && !isActive && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-[#0a0a0b] text-xs font-bold tracking-wide uppercase px-3.5 py-1 rounded-full whitespace-nowrap">
                Most Popular
              </span>
            )}

            <p className="text-xs font-semibold text-stone-500 tracking-widest uppercase mb-5">
              {plan.name}
            </p>

            <div className="flex items-end gap-1 mb-1.5">
              <span
                className={`font-serif text-5xl leading-none tracking-tight ${
                  plan.featured
                    ? "bg-linear-to-br from-amber-300 to-amber-500 bg-clip-text text-transparent"
                    : "bg-linear-to-br from-stone-100 to-stone-400 bg-clip-text text-transparent"
                }`}
              >
                {plan.price}
              </span>
              <span className="text-sm text-stone-500 font-light mb-1.5">
                /month
              </span>
            </div>

            <p className="text-sm text-amber-400 mb-7">{plan.credits}</p>

            <div className="h-px bg-white/10 mb-7" />

            <ul className="space-y-3 mb-9 flex-1">
              {plan.features.map((f) => (
                <li
                  key={f}
                  className="flex items-start gap-2.5 text-sm text-stone-400"
                >
                  <span className="text-amber-400 text-xs mt-0.5">✓</span>
                  {f}
                </li>
              ))}
            </ul>

            {/* CTA */}
            {unavailable ? (
              <Button disabled className="w-full">{billing.error ? "Plan status unavailable" : "Loading…"}</Button>
            ) : isActive && plan.slug !== "free" ? (
              <SubscriptionDetailsButton
                for="user"
                onSubscriptionCancel={() => void onSubscriptionComplete()}
                subscriptionDetailsProps={{ appearance: { elements: { drawerRoot: { zIndex: 2000 } } } }}
              >
                <Button variant={plan.featured ? "gold" : "outline"} className="w-full">
                  Manage current plan
                </Button>
              </SubscriptionDetailsButton>
            ) : isActive ? (
              <Button
                variant={plan.featured ? "gold" : "default"}
                disabled
                className="w-full opacity-50 cursor-not-allowed"
              >
                ✓ Current plan
              </Button>
            ) : plan.slug === "free" ? (
              // Free plan — no checkout needed
              isSignedIn ? (
                <Button
                  variant="outline"
                  disabled
                  className="w-full opacity-50 cursor-not-allowed"
                >
                  Default plan
                </Button>
              ) : (
                <SignInButton mode="modal">
                  <Button variant="outline" className="w-full">
                    Get started free
                  </Button>
                </SignInButton>
              )
            ) : isSignedIn && billingEnabled && !!plan.planId ? (
              <CheckoutButton
                planId={plan.planId}
                for="user"
                planPeriod="month"
                onSubscriptionComplete={() => void onSubscriptionComplete()}
                checkoutProps={{
                  appearance: {
                    elements: {
                      drawerRoot: {
                        zIndex: 2000,
                      },
                    },
                  },
                }}
              >
                <Button
                  variant={plan.featured ? "gold" : "outline"}
                  className="w-full"
                >
                  {activePlanSlug === "pro" && plan.slug === "starter"
                    ? "Downgrade"
                    : activePlanSlug === "starter" && plan.slug === "pro"
                    ? "Upgrade →"
                    : "Get started →"}
                </Button>
              </CheckoutButton>
            ) : isSignedIn && billingEnabled ? (
              <Button
                variant={plan.featured ? "gold" : "outline"}
                className="w-full"
                disabled
                title="Set NEXT_PUBLIC_CLERK_STARTER_PLAN_ID and NEXT_PUBLIC_CLERK_PRO_PLAN_ID"
              >
                Plan unavailable
              </Button>
            ) : isSignedIn ? (
              <Button
                variant={plan.featured ? "gold" : "outline"}
                className="w-full"
                disabled
                title="Set NEXT_PUBLIC_CLERK_BILLING_ENABLED=true after enabling Clerk Billing"
              >
                Billing unavailable
              </Button>
            ) : (
              // Paid plan, signed out → sign in first
              <SignInButton mode="modal">
                <Button
                  variant={plan.featured ? "gold" : "outline"}
                  className="w-full"
                >
                  Get started →
                </Button>
              </SignInButton>
            )}
          </div>
        );
      })}
    </div>
    </div>
  );
}
