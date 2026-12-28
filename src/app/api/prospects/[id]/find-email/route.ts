import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { findAndSaveContactEmail } from "@/lib/prospects/find-email";
import { UserFacingError, RateLimitError } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { captureError } from "@/lib/observability";

const GENERIC_ERROR =
  "We couldn't look up an email right now. Please try again in a moment.";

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
    return NextResponse.json(
      { error: "No workspace found for this account." },
      { status: 404 },
    );
  }

  const { id } = await params;

  try {
    // A website scrape, not an AI call, so this is rate-limited rather
    // than metered against the AI usage quota (docs/outrun/14's usage
    // meters are specifically for billable AI generation).
    await checkRateLimit(
      `find-email:${organization.id}`,
      RATE_LIMITS.SEARCH.limit,
      RATE_LIMITS.SEARCH.windowSeconds,
    );
    const company = await findAndSaveContactEmail(id, organization.id);
    return NextResponse.json({ company });
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json({ error: error.message }, { status: 429 });
    }
    if (error instanceof UserFacingError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    captureError("prospects.find-email", error, { organizationId: organization.id, companyId: id });
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 502 });
  }
}
