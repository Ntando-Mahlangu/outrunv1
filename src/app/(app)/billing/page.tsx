import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization, getMembershipFor } from "@/lib/org";
import { canManageBilling } from "@/lib/teams/permissions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { planLabel, isPaidPlan } from "@/lib/billing/plans";
import { getUsageSummary } from "@/lib/billing/usage";
import { getSeatUsage } from "@/lib/teams/invite";
import { getRefundRequestsForOrg } from "@/lib/billing/refunds";
import { ManageBillingButton } from "@/components/billing/manage-billing-button";
import { RefundRequestPanel } from "@/components/billing/refund-request-panel";
import { SplitHeading } from "@/components/motion/split-heading";

const USAGE_LABELS: Record<string, string> = {
  COMPANY_SEARCH: "Company searches",
  COMPANY_RESEARCH: "AI company reports",
  OUTREACH_GENERATION: "Outreach generations",
  BLUEPRINT_GENERATION: "Growth Blueprints",
  CALL_SCRIPT_GENERATION: "Call scripts",
};

export default async function BillingPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) redirect("/sign-in");

  const membership = await getMembershipFor(session.user.id, organization.id);

  const isSubscribed = isPaidPlan(organization.planTier);
  const usage = await getUsageSummary(organization.id, organization.planTier);
  const seats = await getSeatUsage(organization.id, organization.planTier);
  const refundRequests = isSubscribed ? await getRefundRequestsForOrg(organization.id) : [];

  return (
    <div className="animate-fade-in space-y-8">
      <div>
        <SplitHeading
          as="h1"
          text="Billing"
          className="text-2xl font-light tracking-tight text-[var(--color-text-primary)]"
        />
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Choose your Growth Partner.
        </p>
      </div>

      <Card interactive>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
              Current Plan
            </p>
            <p className="text-xl font-light text-[var(--color-text-primary)]">
              {planLabel(organization.planTier)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {organization.subscriptionStatus && (
              <Badge tone={organization.subscriptionStatus === "active" ? "high" : "medium"}>
                {organization.subscriptionStatus}
              </Badge>
            )}
            {organization.planTier !== "UNLIMITED" && (
              <Link href="/billing/plans" className={buttonVariants({ size: "sm" })}>
                Upgrade Plan
              </Link>
            )}
          </div>
        </div>

        {isSubscribed && (
          <div className="mt-4">
            <ManageBillingButton />
          </div>
        )}
      </Card>

      <Card interactive>
        <h2 className="mb-4 text-lg font-medium text-[var(--color-text-primary)]">
          Team Seats
        </h2>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">Members and pending invites</span>
            <span className="tabular-nums text-[var(--color-text-muted)]">
              {seats.used} {seats.limit != null ? `/ ${seats.limit}` : "· Unlimited"}
            </span>
          </div>
          {seats.limit != null && <ProgressBar value={(seats.used / seats.limit) * 100} />}
        </div>
      </Card>

      <Card interactive>
        <h2 className="mb-1 text-lg font-medium text-[var(--color-text-primary)]">
          Usage
        </h2>
        <p className="mb-4 text-sm text-[var(--color-text-secondary)]">
          {organization.planTier === "FREE"
            ? "Free plan allotments are one-time — upgrade for a monthly allowance that renews."
            : "Resets at the start of each billing period."}
        </p>
        <div className="space-y-4">
          {usage.map(({ type, used, limit }) => (
            <div key={type}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="text-[var(--color-text-secondary)]">
                  {USAGE_LABELS[type]}
                </span>
                <span className="tabular-nums text-[var(--color-text-muted)]">
                  {used} {limit != null ? `/ ${limit}` : "· Unlimited"}
                </span>
              </div>
              {limit != null && <ProgressBar value={(used / limit) * 100} />}
            </div>
          ))}
        </div>
      </Card>

      {isSubscribed && (
        <Card>
          <h2 className="mb-4 text-lg font-medium text-[var(--color-text-primary)]">
            Refund Requests
          </h2>
          <RefundRequestPanel
            canManage={Boolean(membership && canManageBilling(membership.role))}
            initialRequests={refundRequests}
          />
        </Card>
      )}
    </div>
  );
}
