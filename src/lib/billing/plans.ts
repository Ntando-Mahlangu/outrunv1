import type { PlanTier } from "@prisma/client";

// docs/outrun/14 — every paid tier's price ID comes from an env var (set
// once the matching product exists in the active billing provider's
// catalog — src/lib/billing/provider/index.ts picks Polar over Paddle when
// both are configured); the plans page renders a real checkout button for
// ANY tier whose matching ID resolves, not just one hardcoded tier — so
// wiring up Advanced/Pro in production is only ever an env-var change,
// never a code change. A tier left unconfigured still renders an honest
// "not sold yet" card instead of a broken buy button. Both provider ID
// fields can be set at once (Paddle stays reachable as a fallback — see
// provider/index.ts), and planTierForPriceId checks both.
export const PLANS: Record<
  PlanTier,
  {
    name: string;
    priceLabel: string;
    features: string[];
    paddlePriceId: string | null;
    /** Polar has no separate "price" object — a Product carries its own recurring price, so this is a Product ID. */
    polarProductId: string | null;
    /** Paystack's equivalent of a price ID — a recurring Plan's code. */
    paystackPlanCode: string | null;
    /** Same as Polar — Dodo has no separate "price" object, a Product carries its own recurring price. */
    dodoProductId: string | null;
    /** Same as Polar/Dodo — Creem has no separate "price" object, a Product carries its own recurring price. */
    creemProductId: string | null;
  }
> = {
  FREE: {
    name: "Free",
    priceLabel: "$0",
    features: [
      "1 Growth Blueprint",
      "10 company searches",
      "5 AI company reports",
      "5 outreach generations",
      "1 campaign",
    ],
    paddlePriceId: null,
    polarProductId: null,
    paystackPlanCode: null,
    dodoProductId: null,
    // Not a real purchase — a $0 product used only so free sign-ups show up
    // in Creem's own dashboard (src/app/welcome/page.tsx). Every other
    // tier's product ID gates a real checkout button; this one never does
    // (planGrid never renders a Free-tier checkout button — see plan-grid.tsx).
    creemProductId: process.env.CREEM_FREE_PRODUCT_ID ?? null,
  },
  STARTER: {
    name: "Starter",
    priceLabel: "$60/month",
    features: [
      "Unlimited Growth Blueprints",
      "250 company searches",
      "250 AI company reports",
      "500 AI outreach generations",
      "SEO Engine",
      "Growth Blueprint exports",
    ],
    paddlePriceId: process.env.NEXT_PUBLIC_PADDLE_STARTER_PRICE_ID ?? null,
    polarProductId: process.env.POLAR_STARTER_PRODUCT_ID ?? null,
    paystackPlanCode: process.env.PAYSTACK_STARTER_PLAN_CODE ?? null,
    dodoProductId: process.env.DODO_STARTER_PRODUCT_ID ?? null,
    creemProductId: process.env.CREEM_STARTER_PRODUCT_ID ?? null,
  },
  GROWTH: {
    name: "Advanced",
    priceLabel: "$170/month",
    features: [
      "Everything in Starter",
      "More usage across searches, reports, and outreach",
      "Team collaboration",
      "Priority AI processing",
      "Advanced recommendations",
      "Integrations",
      "API Access (Limited)",
      "Priority support",
    ],
    paddlePriceId: process.env.NEXT_PUBLIC_PADDLE_GROWTH_PRICE_ID ?? null,
    polarProductId: process.env.POLAR_GROWTH_PRODUCT_ID ?? null,
    paystackPlanCode: process.env.PAYSTACK_GROWTH_PLAN_CODE ?? null,
    dodoProductId: process.env.DODO_GROWTH_PRODUCT_ID ?? null,
    creemProductId: process.env.CREEM_GROWTH_PRODUCT_ID ?? null,
  },
  UNLIMITED: {
    name: "Pro",
    priceLabel: "$499/month",
    features: [
      "Unlimited Growth Blueprints",
      "Unlimited prospect searches",
      "Unlimited campaigns and outreach generation",
      "Unlimited saved businesses and workspaces",
      "Unlimited team members",
      "Premium AI models",
      "Priority infrastructure",
      "API access",
      "Dedicated onboarding",
    ],
    paddlePriceId: process.env.NEXT_PUBLIC_PADDLE_PRO_PRICE_ID ?? null,
    polarProductId: process.env.POLAR_PRO_PRODUCT_ID ?? null,
    paystackPlanCode: process.env.PAYSTACK_PRO_PLAN_CODE ?? null,
    dodoProductId: process.env.DODO_PRO_PRODUCT_ID ?? null,
    creemProductId: process.env.CREEM_PRO_PRODUCT_ID ?? null,
  },
};

export function planLabel(tier: PlanTier): string {
  return PLANS[tier]?.name ?? tier;
}

// The one place that defines "has a paid subscription" — every other
// call site should check this instead of comparing `planTier === "FREE"`
// directly, so a future tier still counts as paid without needing a
// second edit (docs/outrun/14 "FEATURE GATING" — "Never hard-code plan
// names").
export function isPaidPlan(tier: PlanTier): boolean {
  return tier !== "FREE";
}

// The ONLY place that maps a provider's price/product ID back to a
// PlanTier — used by the webhook handler so a subscription's actual
// purchased price decides the tier (never hardcoded), and stays correct
// automatically as soon as a tier's ID env var is set. Checks both
// provider ID fields since a webhook event only ever carries its own
// provider's ID format — no need to know which provider sent it here.
export function planTierForPriceId(priceId: string | null): PlanTier | null {
  if (!priceId) return null;
  const entry = (Object.entries(PLANS) as [PlanTier, (typeof PLANS)[PlanTier]][]).find(
    ([, plan]) =>
      plan.paddlePriceId === priceId ||
      plan.polarProductId === priceId ||
      plan.paystackPlanCode === priceId ||
      plan.dodoProductId === priceId ||
      plan.creemProductId === priceId,
  );
  return entry?.[0] ?? null;
}

// docs/outrun/14 "FREE PLAN" ("One User") and "STARTER PLAN" ("Single
// User") are explicit about a 1-seat cap; Growth's own feature list adds
// "Team Collaboration"/"Shared Workspace" with no numeric cap given, and
// Unlimited is explicitly "Unlimited Users" — so Growth and Unlimited are
// left uncapped (null) here rather than inventing a number the docs don't
// specify. A seat = one active membership OR one pending invitation
// (src/lib/teams/invite.ts counts both, since a pending invite reserves a
// seat the moment it's sent).
export const SEAT_LIMITS: Record<PlanTier, number | null> = {
  FREE: 1,
  STARTER: 1,
  GROWTH: null,
  UNLIMITED: null,
};
