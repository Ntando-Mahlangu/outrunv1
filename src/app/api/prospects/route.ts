import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import * as companyRepository from "@/lib/repositories/company-repository";

/**
 * Every prospect already saved to this org, for the Campaigns "Leads"
 * picker's name search (src/components/campaigns/campaign-emailing-launcher.tsx)
 * — filtered client-side rather than via a query param, since an org's
 * saved prospects are a small enough set to fetch once and search
 * locally, same as FilterBar does on the Prospects page.
 */
export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) {
    return NextResponse.json({ error: "No workspace found for this account." }, { status: 404 });
  }

  const companies = await companyRepository.findAllForOrg(organization.id);
  return NextResponse.json({ companies });
}
