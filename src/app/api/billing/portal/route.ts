import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization, getMembershipFor } from "@/lib/org";
import { canManageBilling } from "@/lib/teams/permissions";
import { getPaymentProvider } from "@/lib/billing/provider";
import { captureError } from "@/lib/observability";

export async function POST() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization?.paddleCustomerId) {
    return NextResponse.json(
      { error: "No active subscription to manage." },
      { status: 404 },
    );
  }

  const membership = await getMembershipFor(session.user.id, organization.id);
  if (!membership || !canManageBilling(membership.role)) {
    return NextResponse.json(
      { error: "Only workspace owners and admins can manage billing." },
      { status: 403 },
    );
  }

  try {
    const url = await getPaymentProvider().createCustomerPortalUrl(
      organization.paddleCustomerId,
      organization.paddleSubscriptionId,
    );
    return NextResponse.json({ url });
  } catch (error) {
    captureError("billing.portal", error, { organizationId: organization.id });
    return NextResponse.json(
      { error: "We couldn't open billing management right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
