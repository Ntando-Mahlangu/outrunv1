import { UserFacingError } from "@/lib/errors";
import { logEvent, EventType } from "@/lib/memory/log-event";
import * as companyRepository from "@/lib/repositories/company-repository";
import { findContactEmail } from "./email-discovery";

/**
 * docs/outrun/06/07 "cold calling, but for email" — finds and saves a
 * contact email for a prospect by scraping their own website. Never
 * overwrites an existing contactEmail with a "not found" result: a
 * failed lookup shouldn't erase an email the user already typed in
 * manually.
 */
export async function findAndSaveContactEmail(companyId: string, organizationId: string) {
  const company = await companyRepository.findByIdForOrg(organizationId, companyId);
  if (!company) {
    throw new UserFacingError("That prospect could not be found.");
  }
  if (!company.website) {
    throw new UserFacingError("This prospect has no website on file to look up an email from.");
  }

  const email = await findContactEmail(company.website);
  if (!email) return company;

  const updated = await companyRepository.updateContactEmail(company.id, email);

  await logEvent(
    organizationId,
    EventType.CONTACT_EMAIL_FOUND,
    `Found a contact email for ${company.name}.`,
  );

  return updated;
}
