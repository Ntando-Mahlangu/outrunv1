import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { createPolarCheckoutUrl, isPolarCheckoutConfigured } from "@/lib/billing/polar-checkout";
import { PLANS } from "@/lib/billing/plans";
import { captureError } from "@/lib/observability";
import { parseJsonBody } from "@/lib/validate-request";

// Polar-only: unlike Paddle's client-side overlay (checkout-button.tsx,
// which calls Paddle.js directly with a public client token), creating a
// Polar checkout needs a SECRET organization access token, so the button
// has to go through a server route rather than calling the SDK from the
// browser.
const checkoutSchema = z.object({
  planTier: z.enum(["STARTER", "GROWTH", "UNLIMITED"], { message: "Unsupported plan." }),
});

export async function POST(request: NextRequest) {
  if (!isPolarCheckoutConfigured()) {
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

  const parsed = await parseJsonBody(request, checkoutSchema);
  if (parsed.error) return parsed.error;

  const plan = PLANS[parsed.data.planTier];
  if (!plan.polarProductId) {
    return NextResponse.json({ error: "Not sold yet — coming soon." }, { status: 400 });
  }

  try {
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
