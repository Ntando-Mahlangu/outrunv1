"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Company } from "@prisma/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ColdEmailingMode } from "@/components/prospects/cold-emailing-mode";

type LeadListSummary = { id: string; name: string; companyCount: number };

/**
 * docs/outrun/07's old 4-step wizard (Goal → Audience → Strategy →
 * Launch) built a named Campaign record up front, before anything was
 * drafted. Replaced with the same one-at-a-time triage used by Cold
 * Calling Mode: pick an existing audience (a saved Lead List — curated
 * on Prospects), then go straight into finding emails and drafting
 * messages one prospect at a time. No Campaign row is created for this —
 * it's as ad hoc as Cold Calling Mode already is.
 */
export function CampaignEmailingLauncher() {
  const [lists, setLists] = useState<LeadListSummary[] | null>(null);
  const [selectedListId, setSelectedListId] = useState("");
  const [isLoadingLists, setIsLoadingLists] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<Company[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/lead-lists");
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Couldn't load your lead lists.");
        if (cancelled) return;
        setLists(body.lists);
        if (body.lists.length > 0) setSelectedListId(body.lists[0].id);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Couldn't load your lead lists.");
      } finally {
        if (!cancelled) setIsLoadingLists(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleStart() {
    if (!selectedListId) return;
    setError(null);
    setIsLaunching(true);
    try {
      const res = await fetch(`/api/lead-lists/${selectedListId}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't load that list.");
      if (body.companies.length === 0) {
        throw new Error("This list has no prospects in it yet.");
      }
      setQueue(body.companies);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load that list.");
    } finally {
      setIsLaunching(false);
    }
  }

  if (isLoadingLists) {
    return (
      <Card>
        <div className="h-9 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-bg-secondary)]" />
      </Card>
    );
  }

  if (lists && lists.length === 0) {
    return (
      <Card interactive className="text-center">
        <p className="text-[var(--color-text-secondary)]">
          Save a list of prospects on Prospects, then come back here to start a campaign.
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
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 min-w-[12rem]">
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
              Audience
            </span>
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
            >
              {lists?.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name} ({list.companyCount})
                </option>
              ))}
            </select>
          </label>
          <Button type="button" onClick={handleStart} disabled={isLaunching || !selectedListId}>
            {isLaunching ? "Loading…" : "Start Campaign"}
          </Button>
        </div>
        <FormError message={error} />
      </Card>

      {queue && <ColdEmailingMode companies={queue} onClose={() => setQueue(null)} />}
    </>
  );
}
