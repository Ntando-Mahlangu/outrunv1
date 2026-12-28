import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization, getMembershipFor } from "@/lib/org";
import { canManageBilling } from "@/lib/teams/permissions";
import { createPolarCheckoutUrl, isPolarCheckoutConfigured } from "@/lib/billing/polar-checkout";
import { createPaystackCheckoutUrl, isPaystackCheckoutConfigured } from "@/lib/billing/paystack-checkout";
import { createDodoCheckoutUrl, isDodoCheckoutConfigured } from "@/lib/billing/dodo-checkout";
import { createCreemCheckoutUrl, isCreemCheckoutConfigured } from "@/lib/billing/creem-checkout";
import { getActiveBillingProviderName } from "@/lib/billing/provider";
import { PLANS } from "@/lib/billing/plans";
import { captureError } from "@/lib/observability";
import { parseJsonBody } from "@/lib/validate-request";

// Neither Polar nor Paystack checkout can run client-side the way Paddle's
// overlay does (checkout-button.tsx calls Paddle.js directly with a public
// client token) — both need a secret key, so the button goes through this
// server route instead.
const checkoutSchema = z.object({
  planTier: z.enum(["STARTER", "GROWTH", "UNLIMITED"], { message: "Unsupported plan." }),
});

export async function POST(request: NextRequest) {
  const activeProvider = getActiveBillingProviderName();
  if (
    activeProvider !== "creem" &&
    activeProvider !== "dodo" &&
    activeProvider !== "paystack" &&
    activeProvider !== "polar"
  ) {
    return NextResponse.json({ error: "Checkout is not available right now." }, { status: 501 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) {
    return NextResponse.json({ error: "No workspace found for this account." }, { status: 404 });
  }

  const membership = await getMembershipFor(session.user.id, organization.id);
  if (!membership || !canManageBilling(membership.role)) {
    return NextResponse.json(
      { error: "Only workspace owners and admins can manage billing." },
      { status: 403 },
    );
  }

  const parsed = await parseJsonBody(request, checkoutSchema);
  if (parsed.error) return parsed.error;

  const plan = PLANS[parsed.data.planTier];

  try {
    if (activeProvider === "creem") {
      if (!plan.creemProductId || !isCreemCheckoutConfigured()) {
        return NextResponse.json({ error: "Not sold yet — coming soon." }, { status: 400 });
      }
      const url = await createCreemCheckoutUrl(plan.creemProductId, organization.id);
      return NextResponse.json({ url });
    }

    if (activeProvider === "dodo") {
      if (!plan.dodoProductId || !isDodoCheckoutConfigured()) {
        return NextResponse.json({ error: "Not sold yet — coming soon." }, { status: 400 });
      }
      const url = await createDodoCheckoutUrl(plan.dodoProductId, organization.id);
      return NextResponse.json({ url });
    }

    if (activeProvider === "paystack") {
      if (!plan.paystackPlanCode || !isPaystackCheckoutConfigured()) {
        return NextResponse.json({ error: "Not sold yet — coming soon." }, { status: 400 });
      }
      const url = await createPaystackCheckoutUrl(plan.paystackPlanCode, organization.id, session.user.email);
      return NextResponse.json({ url });
    }

    if (!plan.polarProductId || !isPolarCheckoutConfigured()) {
      return NextResponse.json({ error: "Not sold yet — coming soon." }, { status: 400 });
    }
    const url = await createPolarCheckoutUrl(plan.polarProductId, organization.id);
    return NextResponse.json({ url });
  } catch (error) {
    captureError("billing.checkout", error, { organizationId: organization.id });
    return NextResponse.json(
      { error: "Checkout is not available right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
