import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentSession } from "@/lib/session";
import { getCurrentOrganization } from "@/lib/org";
import { getRecentChatHistory } from "@/lib/growth-partner/chat";
import { getRecentGrowthPartnerQueries } from "@/lib/growth-partner/query-history";
import { ChatPanel } from "@/components/growth-partner/chat-panel";
import { RiskPanel } from "@/components/growth-partner/risk-panel";
import { WhatIfPanel } from "@/components/growth-partner/whatif-panel";
import { OpportunityFeedPanel } from "@/components/growth-partner/opportunity-feed-panel";
import { DecisionPanel } from "@/components/growth-partner/decision-panel";
import { getRisksAndOpportunities } from "@/lib/growth-partner/risks";
import { getOpportunityFeed } from "@/lib/growth-partner/opportunity-feed";
import type { DecisionData } from "@/lib/growth-partner/decision-schema";
import type { WhatIfData } from "@/lib/growth-partner/whatif-schema";
import { SplitHeading } from "@/components/motion/split-heading";

export default async function GrowthPartnerPage({
  searchParams,
}: {
  searchParams: Promise<{ ask?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");

  const organization = await getCurrentOrganization(session.user.id);
  if (!organization) redirect("/sign-in");

  const { ask } = await searchParams;

  const [history, signals, opportunities, decisionHistory, whatIfHistory] = await Promise.all([
    getRecentChatHistory(organization.id),
    getRisksAndOpportunities(organization.id),
    getOpportunityFeed(organization.id),
    getRecentGrowthPartnerQueries<DecisionData>(organization.id, "DECISION"),
    getRecentGrowthPartnerQueries<WhatIfData>(organization.id, "WHAT_IF"),
  ]);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <SplitHeading
            as="h1"
            text="Revenue Copilot"
            className="text-2xl font-light tracking-tight text-[var(--color-text-primary)]"
          />
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Grounded in everything Outrun knows about {organization.name}.
          </p>
        </div>
        <Link
          href="/growth-partner/reviews"
          className="mt-1 text-sm text-[var(--color-accent-text)] hover:underline"
        >
          Strategic Reviews →
        </Link>
      </div>

      <RiskPanel signals={signals} />

      <OpportunityFeedPanel items={opportunities} />

      <DecisionPanel
        initialHistory={decisionHistory.map((q) => ({
          id: q.id,
          question: q.question,
          result: q.result,
          createdAt: q.createdAt.toISOString(),
        }))}
      />

      <WhatIfPanel
        initialHistory={whatIfHistory.map((q) => ({
          id: q.id,
          question: q.question,
          result: q.result,
          createdAt: q.createdAt.toISOString(),
        }))}
      />

      <ChatPanel
        initialMessages={history.map((m) => ({ role: m.role, content: m.content }))}
        autoAsk={ask}
      />
    </div>
  );
}
