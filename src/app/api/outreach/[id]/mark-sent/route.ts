import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { markOutreachMessageSent, unmarkOutreachMessageSent } from "@/lib/outreach/message";
import { UserFacingError } from "@/lib/errors";
import { captureError } from "@/lib/observability";

const GENERIC_ERROR = "We couldn't mark that as sent right now. Please try again in a moment.";

// A human self-reporting "I sent this myself" (docs/outrun/06/07) —
// there's no send integration, so this is the only way sendStatus/sentAt
// ever gets set.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) {
    return NextResponse.json({ error: "No workspace found for this account." }, { status: 404 });
  }

  const { id } = await params;

  try {
    const message = await markOutreachMessageSent(organization.id, id);
    return NextResponse.json({ message });
  } catch (error) {
    if (error instanceof UserFacingError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    captureError("outreach.mark-sent", error, { organizationId: organization.id, messageId: id });
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}

// Undo, within Cold Emailing Mode's short undo window only.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) {
    return NextResponse.json({ error: "No workspace found for this account." }, { status: 404 });
  }

  const { id } = await params;

  try {
    const message = await unmarkOutreachMessageSent(organization.id, id);
    return NextResponse.json({ message });
  } catch (error) {
    if (error instanceof UserFacingError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    captureError("outreach.unmark-sent", error, { organizationId: organization.id, messageId: id });
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}
