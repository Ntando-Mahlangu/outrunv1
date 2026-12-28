import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { SignupConversion } from "@/components/analytics/signup-conversion";
import { TermsAcceptanceRecorder } from "@/components/legal/terms-acceptance-recorder";
import { getActiveBillingProviderName } from "@/lib/billing/provider";
import { createCreemCheckoutUrl } from "@/lib/billing/creem-checkout";
import { PLANS } from "@/lib/billing/plans";
import { captureError } from "@/lib/observability";

export default async function WelcomePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    include: {
      organization: { include: { businessProfile: { select: { id: true } } } },
    },
    orderBy: { createdAt: "asc" },
  });

  // Free-plan sign-up tracking (docs: see Organization.creemFreeCheckoutAt)
  // — only for a genuinely new org that hasn't finished onboarding yet, so
  // a returning user who bookmarks /welcome mid-onboarding isn't bounced
  // through checkout again, and an org from before this feature shipped
  // (which already has a businessProfile) is never retroactively sent
  // through it. A $0 product, so there's nothing to reconcile in our own
  // billing fields either way — this only needs to show up in Creem's own
  // dashboard, which the checkout alone accomplishes.
  if (
    membership &&
    !membership.organization.businessProfile &&
    !membership.organization.creemFreeCheckoutAt &&
    getActiveBillingProviderName() === "creem" &&
    PLANS.FREE.creemProductId
  ) {
    let checkoutUrl: string | null = null;
    try {
      checkoutUrl = await createCreemCheckoutUrl(
        PLANS.FREE.creemProductId,
        membership.organization.id,
        "/welcome",
      );
      await prisma.organization.update({
        where: { id: membership.organization.id },
        data: { creemFreeCheckoutAt: new Date() },
      });
    } catch (error) {
      captureError("billing.free-tier-tracking", error, {
        organizationId: membership.organization.id,
      });
      // Fail open — never let an analytics side-channel block onboarding.
    }
    if (checkoutUrl) redirect(checkoutUrl);
  }

  // Whether onboarding is done, not whether it happened to produce a
  // Blueprint — those are separate outcomes since generation runs in the
  // background and can still be pending, or have failed, once the user is
  // already in the app (see src/app/onboarding/page.tsx and
  // src/components/dashboard/blueprint-pending.tsx). Checking for a
  // Blueprint here instead sent a user who'd already answered every
  // onboarding question straight back through all of them again on their
  // next login, any time generation hadn't succeeded yet.
  if (membership?.organization.businessProfile) {
    redirect("/dashboard");
  }

  const firstName = session.user.name.split(" ")[0];

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg-primary)] px-4 py-16">
      <SignupConversion userId={session.user.id} />
      <TermsAcceptanceRecorder userId={session.user.id} />
      <Card className="w-full max-w-lg animate-fade-in">
        <CardHeader>
          <CardTitle>Welcome, {firstName}.</CardTitle>
          <CardDescription>
            Today we&apos;re going to learn about your business and build your
            first AI Growth Blueprint. This usually takes less than five
            minutes.
          </CardDescription>
        </CardHeader>

        <div className="space-y-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-3">
            <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
              Workspace
            </p>
            <p className="text-sm text-[var(--color-text-primary)]">
              {membership?.organization.name ?? "Your workspace"}
            </p>
          </div>

          <Link href="/onboarding" className={cn(buttonVariants(), "w-full")}>
            Get Started
          </Link>

          <SignOutButton />
        </div>
      </Card>
    </main>
  );
}
