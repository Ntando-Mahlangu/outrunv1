import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { TERMS_VERSION } from "@/lib/legal";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AcceptTermsForm } from "@/components/legal/accept-terms-form";
import { SignOutButton } from "@/components/sign-out-button";

// The re-accept gate (app)/layout.tsx redirects a signed-in user here when
// their stored termsVersion doesn't match the current one — the Terms of
// Service's own "material changes may require you to re-accept" promise,
// which otherwise had no enforcement for a returning user (TermsAcceptanceRecorder
// only ever fires from /welcome, which a returning user never revisits).
export default async function AcceptTermsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { termsVersion: true },
  });

  // Direct visit with nothing to re-accept — send them back rather than
  // showing a pointless screen.
  if (user?.termsVersion === TERMS_VERSION) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg-primary)] px-4 py-16">
      <Card className="w-full max-w-lg animate-fade-in">
        <CardHeader>
          <CardTitle>Please accept our terms to continue.</CardTitle>
          <CardDescription>
            Our Terms of Service and Privacy Policy have changed since you
            last accepted them. Please review and accept the current version
            before continuing to use Outrun.
          </CardDescription>
        </CardHeader>

        <div className="space-y-4">
          <AcceptTermsForm />
          <SignOutButton />
        </div>
      </Card>
    </main>
  );
}
