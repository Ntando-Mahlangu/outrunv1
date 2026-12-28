"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Company } from "@prisma/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ColdEmailingMode } from "@/components/prospects/cold-emailing-mode";

type LeadListSummary = { id: string; name: string; companyCount: number };

const MAX_SEARCH_RESULTS = 8;

/**
 * docs/outrun/07's old 4-step wizard (Goal → Audience → Strategy →
 * Launch) built a named Campaign record up front, before anything was
 * drafted. Replaced with the same one-at-a-time triage used by Cold
 * Calling Mode: build a list of leads — from a saved Lead List, by
 * searching for specific businesses by name, or both — then go straight
 * into finding emails and drafting messages one prospect at a time. No
 * Campaign row is created for this — it's as ad hoc as Cold Calling Mode
 * already is.
 *
 * Only prospects an email was actually found for ever reach the triage
 * modal: "Start Campaign" resolves every lead's email first (using
 * whatever's already on file, then looking the rest up from their own
 * website) and silently drops anyone nothing could be found for, rather
 * than showing the human a dead-end card for a business there's no way
 * to reach yet.
 */
export function CampaignEmailingLauncher() {
  const [lists, setLists] = useState<LeadListSummary[] | null>(null);
  const [allCompanies, setAllCompanies] = useState<Company[] | null>(null);
  const [selectedListId, setSelectedListId] = useState("");
  const [pickedCompanies, setPickedCompanies] = useState<Company[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchProgress, setLaunchProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<Company[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [listsRes, companiesRes] = await Promise.all([
          fetch("/api/lead-lists"),
          fetch("/api/prospects"),
        ]);
        const listsBody = await listsRes.json();
        const companiesBody = await companiesRes.json();
        if (!listsRes.ok) throw new Error(listsBody.error ?? "Couldn't load your lead lists.");
        if (!companiesRes.ok) throw new Error(companiesBody.error ?? "Couldn't load your prospects.");
        if (cancelled) return;
        setLists(listsBody.lists);
        setAllCompanies(companiesBody.companies);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Couldn't load your leads.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const searchResults = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term || !allCompanies) return [];
    const pickedIds = new Set(pickedCompanies.map((c) => c.id));
    return allCompanies
      .filter((c) => !pickedIds.has(c.id) && c.name.toLowerCase().includes(term))
      .slice(0, MAX_SEARCH_RESULTS);
  }, [searchTerm, allCompanies, pickedCompanies]);

  function pickCompany(company: Company) {
    setPickedCompanies((prev) => [...prev, company]);
    setSearchTerm("");
  }

  function removePicked(id: string) {
    setPickedCompanies((prev) => prev.filter((c) => c.id !== id));
  }

  async function handleStart() {
    setError(null);
    setIsLaunching(true);
    setLaunchProgress(null);
    try {
      let candidates = [...pickedCompanies];
      if (selectedListId) {
        const res = await fetch(`/api/lead-lists/${selectedListId}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Couldn't load that list.");
        const existingIds = new Set(candidates.map((c) => c.id));
        candidates = [...candidates, ...body.companies.filter((c: Company) => !existingIds.has(c.id))];
      }

      if (candidates.length === 0) {
        throw new Error("Add at least one lead — pick a list or search for a business by name.");
      }

      const withEmail = candidates.filter((c) => c.contactEmail);
      const needsLookup = candidates.filter((c) => !c.contactEmail);

      const resolved: Company[] = [...withEmail];
      let rateLimited = false;
      for (let i = 0; i < needsLookup.length; i++) {
        setLaunchProgress({ done: i, total: needsLookup.length });
        const company = needsLookup[i]!;
        try {
          const res = await fetch(`/api/prospects/${company.id}/find-email`, { method: "POST" });
          if (res.status === 429) {
            rateLimited = true;
            break;
          }
          const body = await res.json();
          if (res.ok && body.company.contactEmail) {
            resolved.push(body.company);
          }
        } catch {
          // One lookup failing shouldn't abandon the rest — just skip it.
        }
      }
      setLaunchProgress(null);

      if (resolved.length === 0) {
        throw new Error("No email could be found for any of these leads.");
      }
      if (rateLimited) {
        setError(
          `Found emails for ${resolved.length} of ${candidates.length} leads — stopped early after hitting a rate limit. Try the rest again in a minute.`,
        );
      }
      setQueue(resolved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start this campaign.");
    } finally {
      setIsLaunching(false);
      setLaunchProgress(null);
    }
  }

  if (isLoading) {
    return (
      <Card>
        <div className="h-9 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-bg-secondary)]" />
      </Card>
    );
  }

  if ((lists?.length ?? 0) === 0 && (allCompanies?.length ?? 0) === 0) {
    return (
      <Card interactive className="text-center">
        <p className="text-[var(--color-text-secondary)]">
          Find some prospects first, then come back here to start a campaign.
        </p>
        <Link href="/prospects" className="mt-4 inline-flex text-sm text-[var(--color-accent-text)] hover:underline">
          Find prospects →
        </Link>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
          Leads
        </span>

        <div className="mt-2 flex flex-wrap items-start gap-3">
          {lists && lists.length > 0 && (
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
            >
              <option value="">No saved list</option>
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name} ({list.companyCount})
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 min-w-[14rem]">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by business name…"
              className="block w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
            />
            {searchResults.length > 0 && (
              <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-card)] shadow-lg">
                {searchResults.map((company) => (
                  <button
                    key={company.id}
                    type="button"
                    onClick={() => pickCompany(company)}
                    className="block w-full px-3 py-2 text-left text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)]"
                  >
                    {company.name}
                    {company.category && (
                      <span className="ml-2 text-xs text-[var(--color-text-muted)]">{company.category}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button type="button" onClick={handleStart} disabled={isLaunching}>
            {isLaunching
              ? launchProgress
                ? `Finding emails… (${launchProgress.done} of ${launchProgress.total})`
                : "Loading…"
              : "Start Campaign"}
          </Button>
        </div>

        {pickedCompanies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {pickedCompanies.map((company) => (
              <span
                key={company.id}
                className="flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-2.5 py-1 text-xs text-[var(--color-text-primary)]"
              >
                {company.name}
                <button
                  type="button"
                  onClick={() => removePicked(company.id)}
                  aria-label={`Remove ${company.name}`}
                  className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}

        <FormError message={error} />
      </Card>

      {queue && <ColdEmailingMode companies={queue} onClose={() => setQueue(null)} />}
    </>
  );
}
