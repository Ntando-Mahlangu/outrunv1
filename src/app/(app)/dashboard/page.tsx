import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { findLatestForOrg } from "@/lib/repositories/growth-blueprint-repository";
import { getTodaysMission, getMissionActionHref } from "@/lib/dashboard/mission";
import { getBusinessHealth, type HealthCategory } from "@/lib/growth-partner/health";
import { getBiggestWinThisWeek } from "@/lib/growth-partner/weekly-win";
import { getRisksAndOpportunities } from "@/lib/growth-partner/risks";
import { getOpenOpportunities } from "@/lib/opportunities/queries";
import { getBusinessSnapshot } from "@/lib/dashboard/business-snapshot";
import { getGoalsTasksSummary } from "@/lib/dashboard/goals-tasks-summary";
import { getInFlightBlueprintJob, getRecentFailedBlueprintJob } from "@/lib/dashboard/blueprint-job-status";
import { getCampaignOverview } from "@/lib/dashboard/campaign-overview";
import { getGrowthStreaks } from "@/lib/dashboard/streaks";
import { getUpcomingTasks, getRecentNotifications } from "@/lib/dashboard/right-sidebar-data";
import { eventLabel } from "@/lib/memory/event-labels";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ImpactBadge, Badge, type ImpactLevel } from "@/components/ui/badge";
import { ScoreGauge } from "@/components/growth-blueprint/score-gauge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { EvidenceToggle } from "@/components/dashboard/evidence-toggle";
import { CampaignOverviewWidget } from "@/components/dashboard/campaign-overview-widget";
import { BlueprintPending } from "@/components/dashboard/blueprint-pending";
import { RightSidebar } from "@/components/dashboard/right-sidebar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { GreetingHeading } from "@/components/dashboard/greeting-heading";
import { Magnetic } from "@/components/motion/magnetic";
import { CountUp } from "@/components/motion/count-up";
import { DASH_ICONS, type DashIconName } from "@/components/dashboard/dashboard-icons";
import type { GrowthBlueprintData } from "@/lib/growth-blueprint/schema";

function formatTrend(trend: number | null): string | null {
  if (trend === null || trend === 0) return null;
  return trend > 0 ? `+${trend}` : `${trend}`;
}

function greeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

function quickActions(hasBlueprint: boolean): { href: string; label: string; icon: DashIconName }[] {
  return [
    { href: "/prospects", label: "Find Companies", icon: "search" },
    { href: "/campaigns", label: "Launch Campaign", icon: "megaphone" },
    { href: "/seo", label: "Analyse Website", icon: "compass" },
    { href: "/growth-partner/reviews", label: "Run Weekly Review", icon: "clock" },
    {
      href: "/blueprint",
      label: hasBlueprint ? "Update Growth Blueprint" : "Generate Growth Blueprint",
      icon: "gauge",
    },
    { href: "/tasks", label: "Growth Tasks", icon: "checklist" },
    { href: "/goals", label: "Goals", icon: "target" },
  ];
}

function CardSkeleton({ title, lines = 3 }: { title: string; lines?: number }) {
  return (
    <Card flat>
      <Skeleton className="h-4 w-40" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
      <span className="sr-only">Loading {title}…</span>
    </Card>
  );
}

function GoalProgressRing({ percent }: { percent: number }) {
  const size = 16;
  const stroke = 2.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--color-border)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--color-accent-text)"
        strokeWidth={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
}

function GlanceTile({
  href,
  icon,
  label,
  value,
  note,
}: {
  href: string;
  icon: DashIconName;
  label: string;
  value: ReactNode;
  note: ReactNode;
}) {
  const Icon = DASH_ICONS[icon];
  return (
    <Link
      href={href}
      className="group min-w-0 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 transition-colors hover:border-[var(--color-accent)]/50"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
        <span className="flex size-6 shrink-0 items-center justify-center rounded-[0.375rem] border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-muted)] transition-colors group-hover:text-[var(--color-text-primary)]">
          <Icon />
        </span>
      </div>
      <p className="mt-2 break-words text-xl leading-tight font-semibold text-[var(--color-text-primary)]">
        {value}
      </p>
      <p className="mt-1 text-xs text-[var(--color-text-muted)]">{note}</p>
    </Link>
  );
}

async function GlanceTilesRow({
  organizationId,
  growthScore,
}: {
  organizationId: string;
  growthScore: number | null;
}) {
  const snapshot = await getBusinessSnapshot(organizationId);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <GlanceTile
        href="/goals"
        icon="target"
        label="Revenue Goal"
        value={snapshot.revenueGoal ? <CountUp value={snapshot.revenueGoal.currentValue} prefix="$" /> : "Not set"}
        note={
          snapshot.revenueGoal
            ? `of $${snapshot.revenueGoal.targetValue.toLocaleString()}`
            : "Add one on Goals →"
        }
      />
      <GlanceTile
        href="/goals"
        icon="dollar"
        label="Pipeline Value"
        value={snapshot.pipelineValue ? <CountUp value={snapshot.pipelineValue.estimate} prefix="$" /> : "$0.00"}
        note={
          snapshot.pipelineValue
            ? `${snapshot.pipelineValue.qualifiedCount} qualified lead${snapshot.pipelineValue.qualifiedCount === 1 ? "" : "s"}`
            : "Needs average deal size"
        }
      />
      <GlanceTile
        href="/campaigns"
        icon="trendUp"
        label="Campaigns Running"
        value={`${snapshot.campaignsRunning} Active`}
        note={snapshot.campaignsRunning > 0 ? "Running now" : "No outreach sent yet"}
      />
      <GlanceTile
        href="/blueprint"
        icon="gauge"
        label="Growth Score"
        value={growthScore != null ? <CountUp value={growthScore} /> : "—"}
        note={growthScore != null ? "out of 100" : "Not calculated — generate blueprint to unlock"}
      />
    </div>
  );
}

async function GoalsTasksCard({ organizationId }: { organizationId: string }) {
  const goalsTasksSummary = await getGoalsTasksSummary(organizationId);

  return (
    <Card interactive flat>
      <h2 className="mb-4 text-lg font-medium text-[var(--color-text-primary)]">
        Goals &amp; Tasks
      </h2>
      <div className="space-y-5">
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Goals {goalsTasksSummary.goals.total > 0 && `(${goalsTasksSummary.goals.active} active)`}
          </p>
          {goalsTasksSummary.goals.total === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              No goals set yet — add one to track progress here.
            </p>
          ) : goalsTasksSummary.goals.upcoming.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {goalsTasksSummary.goals.upcoming.map((goal) => (
                <li key={goal.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-[var(--color-text-secondary)]">
                    <DASH_ICONS.target />
                    <span className="truncate">{goal.title}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {goal.targetDate && (
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          goal.isOverdue ? "text-[var(--color-error-text)]" : "text-[var(--color-text-muted)]",
                        )}
                      >
                        {goal.isOverdue ? "Overdue" : `Due ${goal.targetDate.toLocaleDateString()}`}
                      </span>
                    )}
                    {goal.progressPercent != null && <GoalProgressRing percent={goal.progressPercent} />}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              {goalsTasksSummary.goals.completed} / {goalsTasksSummary.goals.total} completed
            </p>
          )}
        </div>

        <div className="border-t border-[var(--color-border)] pt-4">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Growth Tasks {goalsTasksSummary.tasks.total > 0 && `(${goalsTasksSummary.tasks.pending} pending)`}
          </p>
          {goalsTasksSummary.tasks.total === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              No tasks yet — they&apos;re generated from your Growth Blueprint.
            </p>
          ) : goalsTasksSummary.tasks.next ? (
            <div className="mt-2 flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[var(--color-text-secondary)]">
                <DASH_ICONS.clock />
                <span className="truncate">{goalsTasksSummary.tasks.next.title}</span>
              </span>
              <ImpactBadge
                level={goalsTasksSummary.tasks.next.impact}
                label={`${goalsTasksSummary.tasks.next.impact} impact`}
              />
            </div>
          ) : (
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              {goalsTasksSummary.tasks.completed} / {goalsTasksSummary.tasks.total} completed
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

const RISK_OPPORTUNITY_TYPES = new Set(["STALLED_CALLBACKS", "REPLY_RATE_DECLINE"]);

async function AIOpportunitiesCard({
  organizationId,
  hasBlueprint,
  fallbackOpportunities,
}: {
  organizationId: string;
  hasBlueprint: boolean;
  fallbackOpportunities: GrowthBlueprintData["opportunities"];
}) {
  const openOpportunities = await getOpenOpportunities(organizationId);
  const topDetectedOpportunities = openOpportunities.slice(0, 3);

  if (topDetectedOpportunities.length === 0 && !hasBlueprint) return null;

  return (
    <Card interactive flat>
      <h2 className="mb-4 text-lg font-medium text-[var(--color-text-primary)]">AI Opportunities</h2>
      {topDetectedOpportunities.length > 0 ? (
        <ul className="space-y-4">
          {topDetectedOpportunities.map((o) => {
            const isRisk = RISK_OPPORTUNITY_TYPES.has(o.type);
            return (
              <li key={o.id} className="border-b border-[var(--color-border)] pb-4 last:border-0 last:pb-0">
                <div className="flex gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
                      isRisk
                        ? "bg-[var(--color-warning)]/15 text-[var(--color-warning)]"
                        : "bg-[var(--color-accent)]/15 text-[var(--color-accent-text)]",
                    )}
                  >
                    {isRisk ? <DASH_ICONS.warning /> : <DASH_ICONS.lightbulb />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium text-[var(--color-text-primary)]">{o.title}</p>
                      <ImpactBadge level={o.estimatedImpact as ImpactLevel} />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="truncate text-sm text-[var(--color-text-secondary)]">{o.summary}</p>
                      <Link
                        href="/opportunities"
                        className="shrink-0 text-xs text-[var(--color-accent-text)] hover:underline"
                      >
                        Review →
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="space-y-4">
          {fallbackOpportunities.slice(0, 3).map((o) => (
            <li key={o.title} className="border-b border-[var(--color-border)] pb-4 last:border-0 last:pb-0">
              <div className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-warning)]/15 text-[var(--color-warning)]">
                  <DASH_ICONS.lightbulb />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium text-[var(--color-text-primary)]">{o.title}</p>
                    <ImpactBadge level={o.priority} label={`${o.priority} priority`} />
                  </div>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{o.description}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function CampaignOverviewCard({ organizationId }: { organizationId: string }) {
  const campaignOverview = await getCampaignOverview(organizationId);
  return <CampaignOverviewWidget overview={campaignOverview} />;
}

async function RecentActivityCard({ organizationId }: { organizationId: string }) {
  const recentEvents = await prisma.event.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    take: 6,
  });

  return (
    <Card interactive flat>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-medium text-[var(--color-text-primary)]">Recent Activity</h2>
        <Link href="/memory" className="text-sm text-[var(--color-accent-text)] hover:underline">
          View all
        </Link>
      </div>
      {recentEvents.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          Nothing has happened yet — actions you take across Outrun will show up here.
        </p>
      ) : (
        <ul className="space-y-3">
          {recentEvents.map((event) => (
            <li key={event.id} className="flex items-start justify-between gap-3">
              <span className="flex items-start gap-2 text-sm">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--color-text-muted)]" />
                <span className="text-[var(--color-text-secondary)]">
                  <span className="font-medium text-[var(--color-text-primary)]">
                    {eventLabel(event.type)}
                  </span>{" "}
                  · {event.summary}
                </span>
              </span>
              <span className="shrink-0 text-xs whitespace-nowrap text-[var(--color-text-muted)]">
                {event.createdAt.toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) redirect("/sign-in");
  if (!organization.businessProfile) redirect("/onboarding");

  // docs/outrun/04 "Mission Control" — only the sections that genuinely
  // depend on a Blueprint (Today's Priority, Growth Score, AI
  // Opportunities) wait on one existing; everything else here (Goals &
  // Tasks, Business Snapshot, Recent Activity, Quick Actions) is tracked
  // independently of the Blueprint and has no reason to be hidden behind
  // it. A brand-new org used to see nothing but a full-page "generate
  // your Blueprint" wall — now that prompt is just one card, in the slot
  // Today's Priority would otherwise occupy, and the rest of the
  // dashboard is real from the first login.
  const blueprint = await findLatestForOrg(organization.id);
  const [inFlightJob, lastFailedJob] = blueprint
    ? [null, null]
    : await Promise.all([
        getInFlightBlueprintJob(organization.id),
        getRecentFailedBlueprintJob(organization.id),
      ]);

  const mission = blueprint ? getTodaysMission(blueprint) : null;
  const allOpportunities = blueprint
    ? (blueprint.opportunities as GrowthBlueprintData["opportunities"])
    : [];
  const opportunities = allOpportunities.slice(0, 3);

  // Only what the top of the page (Today's Priority, Business Health,
  // the greeting's streak line, the sidebar) needs to render is awaited
  // here. Everything further down — Business Snapshot, Goals & Tasks, AI
  // Opportunities, Campaign Overview, Recent Activity — fetches inside
  // its own Suspense boundary below, so a slow secondary query no longer
  // blocks the entire page behind one big Promise.all.
  const [health, biggestWin, risks, streaks, upcomingTasks, notifications] = await Promise.all([
    getBusinessHealth(organization.id),
    getBiggestWinThisWeek(organization.id),
    getRisksAndOpportunities(organization.id),
    getGrowthStreaks(organization.id),
    getUpcomingTasks(organization.id, 5),
    getRecentNotifications(organization.id, 5),
  ]);
  const firstName = session.user.name.split(" ")[0] ?? session.user.name;
  const today = new Date();

  const topSignal = risks[0] ?? null;
  const assistantTeaser = topSignal ? `${topSignal.title} — ${topSignal.reason}` : null;

  const lowestHealthCategory: HealthCategory | null = health
    ? health.categories.reduce<HealthCategory | null>(
        (lowest, c) => (lowest === null || c.score < lowest.score ? c : lowest),
        null,
      )
    : null;
  const growthTip = lowestHealthCategory
    ? { category: lowestHealthCategory.category, tip: lowestHealthCategory.fastestImprovement }
    : null;

  return (
    <div className="relative">
      <div className="relative flex gap-8">
      <RevealGroup className="min-w-0 flex-1 space-y-8" stagger={0.1}>
        <RevealItem>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <GreetingHeading greeting={greeting(today)} firstName={firstName} />
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                Here&apos;s what will help {organization.name} grow today ·{" "}
                {today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </p>
            </div>
            {streaks.growthStreakDays > 0 && (
              <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1.5 text-sm font-medium text-[var(--color-accent-text)]">
                <DASH_ICONS.flame />
                {streaks.growthStreakDays} day{streaks.growthStreakDays === 1 ? "" : "s"} taking action
              </span>
            )}
          </div>
        </RevealItem>

        {!blueprint && (
          <RevealItem>
            <BlueprintPending
              hasInFlightJob={Boolean(inFlightJob)}
              lastFailedError={lastFailedJob?.errorMessage}
              flat
            />
          </RevealItem>
        )}

        {mission && (
          <RevealItem>
          <Card interactive flat className="border-[var(--color-accent)]/40">
            <p className="text-xs uppercase tracking-wide text-[var(--color-accent-text)]">
              Today&apos;s Priority
            </p>
            <h2 className="mt-2 text-xl font-light text-[var(--color-text-primary)]">
              {mission.action}
            </h2>

            <div className="mt-4 flex flex-wrap gap-4 text-sm text-[var(--color-text-secondary)]">
              {mission.estimatedTime && (
                <span>
                  <span className="text-[var(--color-text-muted)]">Estimated time: </span>
                  {mission.estimatedTime}
                </span>
              )}
              {mission.confidence != null && (
                <span>
                  <span className="text-[var(--color-text-muted)]">Confidence: </span>
                  {mission.confidence}%
                </span>
              )}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <ImpactBadge level={mission.expectedImpact} label={`${mission.expectedImpact} impact`} />
            </div>

            <div className="mt-4">
              <EvidenceToggle reason={mission.reason} />
            </div>

            {/* Business Health has its own full breakdown one card below
                (the Business Health Score card) — repeating just the
                overall number here was the same fact twice, one card
                apart, so this row only carries what's unique to Today's
                Priority. */}
            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                  New Opportunities
                </p>
                <p className="text-2xl font-light text-[var(--color-text-primary)]">
                  <CountUp value={allOpportunities.length} />
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                  Potential Risks
                </p>
                <p className="text-2xl font-light text-[var(--color-text-primary)]">
                  <CountUp value={risks.length} />
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                  Biggest Win This Week
                </p>
                <p className="text-sm text-[var(--color-text-primary)]">
                  {biggestWin ?? "Nothing major to report yet"}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <Magnetic strength={0.15} className="inline-block">
                <Link
                  href={getMissionActionHref(mission)}
                  className={cn(buttonVariants({ size: "lg" }))}
                >
                  Start Today&apos;s Mission
                </Link>
              </Magnetic>
            </div>
          </Card>
          </RevealItem>
        )}

        <RevealItem>
          <h2 className="mb-3 text-sm font-medium text-[var(--color-text-secondary)]">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            {quickActions(Boolean(blueprint)).map((action) => {
              const Icon = DASH_ICONS[action.icon];
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "gap-2 rounded-full font-medium backdrop-blur-none",
                  )}
                >
                  <Icon />
                  {action.label}
                </Link>
              );
            })}
          </div>
        </RevealItem>

        <RevealItem>
          <Suspense
            fallback={
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Card key={i} flat>
                    <Skeleton className="h-16" />
                  </Card>
                ))}
              </div>
            }
          >
            <GlanceTilesRow organizationId={organization.id} growthScore={blueprint?.growthScore ?? null} />
          </Suspense>
        </RevealItem>

        <RevealItem className="grid gap-6 lg:grid-cols-2">
          <Suspense fallback={<CardSkeleton title="Goals & Tasks" />}>
            <GoalsTasksCard organizationId={organization.id} />
          </Suspense>
          <Suspense fallback={<CardSkeleton title="AI Opportunities" />}>
            <AIOpportunitiesCard
              organizationId={organization.id}
              hasBlueprint={Boolean(blueprint)}
              fallbackOpportunities={allOpportunities}
            />
          </Suspense>
        </RevealItem>

        <RevealItem>
          <Suspense fallback={<CardSkeleton title="Recent Activity" />}>
            <RecentActivityCard organizationId={organization.id} />
          </Suspense>
        </RevealItem>

        {/* The sections above now mirror Mission Control's compact
            reference layout exactly. Growth Score's full gauge + a
            category-by-category Business Health breakdown, and the
            Campaign Overview list, are real, already-shipped features
            that reference doesn't happen to show — kept here, just
            below the matched view, rather than deleted. */}
        <RevealItem className="grid gap-6 lg:grid-cols-[auto_1fr]">
          <Card interactive flat className="flex flex-col items-center justify-center">
            {blueprint ? (
              <ScoreGauge score={blueprint.growthScore} label="Growth Score" />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex size-44 items-center justify-center rounded-full border-2 border-dashed border-[var(--color-border)]">
                  <span className="px-4 text-sm text-[var(--color-text-muted)]">
                    Not yet calculated
                  </span>
                </div>
                <p className="text-sm font-medium text-[var(--color-text-secondary)]">Growth Score</p>
                <Link href="/blueprint" className="text-xs text-[var(--color-accent-text)] hover:underline">
                  Generate your Growth Blueprint →
                </Link>
              </div>
            )}
          </Card>

          <Card interactive flat>
            <h2 className="mb-4 text-lg font-medium text-[var(--color-text-primary)]">
              Business Health Score
            </h2>
            {health ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {health.categories.map((c) => {
                  const trendLabel = formatTrend(c.trend);
                  return (
                    <div
                      key={c.category}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-[var(--color-text-primary)]">
                          {c.category}
                        </span>
                        <span className="text-sm text-[var(--color-text-primary)]">
                          {c.score}
                          {trendLabel && (
                            <span className="ml-1 text-xs text-[var(--color-text-muted)]">
                              ({trendLabel})
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{c.status}</p>
                      {c.mainIssue && (
                        <p className="mt-1 text-xs text-[var(--color-warning)]">
                          Main issue: {c.mainIssue}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Fastest improvement: {c.fastestImprovement}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">
                Generate your Growth Blueprint to see a category-by-category health breakdown here.
              </p>
            )}
          </Card>
        </RevealItem>

        <RevealItem>
          <Suspense fallback={<CardSkeleton title="Campaign Overview" />}>
            <CampaignOverviewCard organizationId={organization.id} />
          </Suspense>
        </RevealItem>

      </RevealGroup>

      <RightSidebar
        assistantTeaser={assistantTeaser}
        growthTip={growthTip}
        notifications={notifications}
        upcomingTasks={upcomingTasks}
      />
      </div>
    </div>
  );
}
