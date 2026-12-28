import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization, getUserMemberships } from "@/lib/org";
import { prisma } from "@/lib/prisma";
import { TERMS_VERSION } from "@/lib/legal";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { WorkspaceSwitcher } from "@/components/team/workspace-switcher";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { GlobalSearch } from "@/components/dashboard/global-search";
import { GlobalChatWidget } from "@/components/growth-partner/global-chat-widget";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { GenerativeLattice } from "@/components/motion/backgrounds";
import { getRecentChatHistory } from "@/lib/growth-partner/chat";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");
  if (!session.user.emailVerified) redirect("/verify-email");

  // Better Auth's session object doesn't carry termsVersion (see
  // src/app/api/auth/accept-terms/route.ts), so this is the one place a
  // returning, already-verified user's acceptance gets checked against the
  // current terms — the Terms of Service's "material changes may require
  // you to re-accept" promise, enforced here since /welcome (where
  // TermsAcceptanceRecorder normally fires) is never revisited after
  // onboarding.
  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { termsVersion: true },
  });
  if (currentUser?.termsVersion !== TERMS_VERSION) redirect("/accept-terms");

  const [organization, memberships] = await Promise.all([
    getCurrentOrganization(session.user.id),
    getUserMemberships(session.user.id),
  ]);

  const chatHistory = organization ? await getRecentChatHistory(organization.id) : [];

  return (
    <div className="relative min-h-screen bg-[var(--color-bg-primary)] print:bg-white">
      <div className="pointer-events-none fixed inset-0 z-0 opacity-40 print:hidden">
        <GenerativeLattice />
      </div>
      {/* "Liquid glass" pass — soft, fixed ambient colour behind the
          persistent app shell, so the translucent/blurred header, sidebar,
          and cards throughout the app have real colour to tint from
          rather than blurring a flat, nearly-black backdrop into more
          flat near-black. Plain radial gradients rather than
          LiquidMesh's blend-mode blobs, which read as barely-there
          against a background this dark. */}
      <div
        className="pointer-events-none fixed inset-0 z-0 print:hidden"
        style={{
          background:
            "radial-gradient(1100px circle at 12% -10%, color-mix(in srgb, var(--color-accent) 32%, transparent), transparent 60%)," +
            "radial-gradient(900px circle at 100% 15%, color-mix(in srgb, var(--color-accent-2) 26%, transparent), transparent 55%)," +
            "radial-gradient(1000px circle at 25% 105%, color-mix(in srgb, var(--color-accent) 20%, transparent), transparent 60%)",
        }}
      />
      {/* z-20, not z-10 like the content row below — a pre-existing stacking
          bug this glass pass surfaced: with equal z-index, DOM order alone
          decided paint order, so the page content (painted after the
          header) actually rendered on top of anything from the header
          (the notification/search/chat dropdowns) that overflowed past
          the header's own 64px height into the content area below. Those
          dropdowns need to reliably win regardless of how far they extend. */}
      <header className="glass-sheen relative z-20 flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-6 backdrop-blur-2xl print:hidden">
        <div className="flex items-center gap-3">
          <MobileNav />
          <Logo />
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          {organization && <GlobalSearch />}
          {organization && organization.planTier !== "UNLIMITED" && (
            <Link
              href="/billing/plans"
              className={cn(buttonVariants({ size: "sm" }), "px-3 sm:px-4")}
            >
              Upgrade
            </Link>
          )}
          {organization && memberships.length > 1 && (
            <WorkspaceSwitcher
              workspaces={memberships.map((m) => m.organization)}
              activeOrgId={organization.id}
            />
          )}
          {organization && <NotificationBell />}
          {organization && <GlobalChatWidget initialMessages={chatHistory} />}
          <ThemeToggle />
          <span className="hidden text-sm text-[var(--color-text-secondary)] sm:inline">
            {session.user.name}
          </span>
        </div>
      </header>

      {/* docs/outrun/05 Growth Blueprint export prints/PDFs this main
          column — print:block/max-w-none/p-0 drop the sidebar's layout
          constraints so the exported document isn't squeezed into the
          in-app content width. */}
      <div className="relative z-10 mx-auto flex max-w-6xl gap-8 px-6 py-8 print:block print:max-w-none print:gap-0 print:p-0">
        <aside className="hidden w-56 shrink-0 self-start sm:block print:hidden">
          <div className="glass-sheen space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-glass)] backdrop-blur-2xl">
            <SidebarNav />
            <div className="border-t border-[var(--color-border)] pt-4">
              <SignOutButton />
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 print:w-full">{children}</main>
      </div>
    </div>
  );
}
