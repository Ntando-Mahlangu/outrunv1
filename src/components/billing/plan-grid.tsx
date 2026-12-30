import type { PlanTier } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { HostedCheckoutButton } from "@/components/billing/hosted-checkout-button";
import { PLANS } from "@/lib/billing/plans";
import type { BillingProviderName } from "@/lib/billing/provider";

export function PlanGrid({
  currentTier,
  organizationId,
  activeProvider,
  paddleClientTokenConfigured,
}: {
  currentTier: PlanTier;
  organizationId: string;
  activeProvider: BillingProviderName | null;
  /** Paddle's checkout overlay additionally needs a public client token beyond the server-side credentials that make it the "active provider" — Polar's checkout needs no such client-side secret. */
  paddleClientTokenConfigured: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((tier) => {
        const plan = PLANS[tier];
        const isCurrent = currentTier === tier;

        return (
          <Card
            key={tier}
            interactive
            className={isCurrent ? "border-[var(--color-accent)]/40" : ""}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-[var(--color-text-primary)]">
                {plan.name}
              </h2>
              <span className="text-lg font-light text-[var(--color-text-primary)]">
                {plan.priceLabel}
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-[var(--color-text-secondary)]">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>

            <div className="mt-6">
              {isCurrent ? (
                <Badge tone="accent">Current plan</Badge>
              ) : tier === "FREE" ? (
                // Free's creemProductId (if set) exists only for sign-up
                // tracking (src/app/welcome/page.tsx) — nobody "upgrades" or
                // "downgrades" to Free through a checkout button here.
                null
              ) : activeProvider === "creem" && plan.creemProductId ? (
                <HostedCheckoutButton planTier={tier} planName={plan.name} />
              ) : activeProvider === "dodo" && plan.dodoProductId ? (
                <HostedCheckoutButton planTier={tier} planName={plan.name} />
              ) : activeProvider === "paystack" && plan.paystackPlanCode ? (
                <HostedCheckoutButton planTier={tier} planName={plan.name} />
              ) : activeProvider === "polar" && plan.polarProductId ? (
                <HostedCheckoutButton planTier={tier} planName={plan.name} />
              ) : activeProvider === "paddle" && plan.paddlePriceId && paddleClientTokenConfigured ? (
                <CheckoutButton
                  priceId={plan.paddlePriceId}
                  organizationId={organizationId}
                  planName={plan.name}
                />
              ) : (
                // tier is never "FREE" here — that's excluded above.
                <p className="text-xs text-[var(--color-text-muted)]">
                  {plan.paddlePriceId ||
                  plan.polarProductId ||
                  plan.paystackPlanCode ||
                  plan.dodoProductId ||
                  plan.creemProductId
                    ? "Upgrades open here once billing is configured."
                    : "Not sold yet — coming soon."}
                </p>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
