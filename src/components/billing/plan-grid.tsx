import type { PlanTier } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { PLANS } from "@/lib/billing/plans";

export function PlanGrid({
  currentTier,
  organizationId,
  clientTokenConfigured,
}: {
  currentTier: PlanTier;
  organizationId: string;
  clientTokenConfigured: boolean;
}) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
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
              ) : plan.paddlePriceId && clientTokenConfigured ? (
                <CheckoutButton
                  priceId={plan.paddlePriceId}
                  organizationId={organizationId}
                  planName={plan.name}
                />
              ) : tier !== "FREE" ? (
                <p className="text-xs text-[var(--color-text-muted)]">
                  {plan.paddlePriceId
                    ? "Upgrades open here once billing is configured."
                    : "Not sold yet — coming soon."}
                </p>
              ) : null}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
