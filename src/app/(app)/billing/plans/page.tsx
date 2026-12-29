import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { PlanGrid } from "@/components/billing/plan-grid";
import { getActiveBillingProviderName } from "@/lib/billing/provider";
import { SplitHeading } from "@/components/motion/split-heading";

export default async function BillingPlansPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) redirect("/sign-in");

  const activeProvider = getActiveBillingProviderName();
  const paddleClientTokenConfigured = Boolean(process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN);

  return (
    <div className="animate-fade-in space-y-8">
      <div>
        <Link
          href="/billing"
          className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          ← Back to Billing
        </Link>
        <SplitHeading
          as="h1"
          text="Choose your plan"
          className="mt-2 text-2xl font-light tracking-tight text-[var(--color-text-primary)]"
        />
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Upgrade or compare Outrun&apos;s Revenue Copilot plans.
        </p>
      </div>

      <PlanGrid
        currentTier={organization.planTier}
        organizationId={organization.id}
        activeProvider={activeProvider}
        paddleClientTokenConfigured={paddleClientTokenConfigured}
      />
    </div>
  );
}
