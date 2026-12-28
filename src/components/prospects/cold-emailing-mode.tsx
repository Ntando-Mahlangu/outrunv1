"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Company, OutreachMessage } from "@prisma/client";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScoreBadge } from "@/components/prospects/score-badge";
import { cn } from "@/lib/cn";

// docs/outrun/06/07 — the same rapid-fire, one-at-a-time triage pattern
// as ColdCallingMode, for email instead of phone: find the prospect's
// contact email from their own website (never guessed, never bought
// from a third-party enrichment list), draft a message, and let the
// human copy it into their own mail client and self-report what
// happened. Outrun never sends anything on its own behalf — there's no
// send integration anywhere in this app, by design.
type Outcome = "SENT" | "NO_EMAIL_FOUND" | "SAVE_FOR_LATER";

const OUTCOME_CONFIG: Record<Outcome, { label: string; className: string }> = {
  SENT: {
    label: "Marked Sent",
    className:
      "border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)] hover:bg-[var(--color-success)]/20",
  },
  NO_EMAIL_FOUND: {
    label: "No Email Found",
    className:
      "border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-card)]",
  },
  SAVE_FOR_LATER: {
    label: "Save for Later",
    className:
      "border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20",
  },
};

const OUTCOME_SHORTCUT_KEYS: Record<string, Outcome> = {
  "1": "SENT",
  "2": "NO_EMAIL_FOUND",
  "3": "SAVE_FOR_LATER",
};

const OUTCOME_KEY_LABEL: Record<Outcome, string> = {
  SENT: "1",
  NO_EMAIL_FOUND: "2",
  SAVE_FOR_LATER: "3",
};

// What actually changed as a side effect of logging an outcome — enough
// to undo it precisely, same pattern as ColdCallingMode.
type OutcomeEffect = { messageId?: string; toggledSave?: boolean };

async function recordOutcome(
  company: Company,
  outcome: Outcome,
  draftedMessageId: string | null,
): Promise<OutcomeEffect> {
  if (outcome === "SAVE_FOR_LATER") {
    if (company.isSaved) return {};
    const res = await fetch(`/api/prospects/${company.id}/save`, { method: "POST" });
    if (!res.ok) throw new Error("Couldn't save this one for later.");
    return { toggledSave: true };
  }

  if (outcome === "SENT") {
    if (!draftedMessageId) throw new Error("Draft the email before marking it sent.");
    const res = await fetch(`/api/outreach/${draftedMessageId}/mark-sent`, { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? "Couldn't mark that as sent.");
    }
    return { messageId: draftedMessageId };
  }

  // NO_EMAIL_FOUND has nothing to persist — there's no record of "we
  // didn't email this one", only of the actions that did something.
  return {};
}

async function undoOutcome(companyId: string, effect: OutcomeEffect): Promise<void> {
  if (effect.messageId) {
    await fetch(`/api/outreach/${effect.messageId}/mark-sent`, { method: "DELETE" });
  } else if (effect.toggledSave) {
    await fetch(`/api/prospects/${companyId}/save`, { method: "POST" });
  }
}

const UNDO_WINDOW_MS = 6000;

type ActionRecord = { id: number; company: Company; outcome: Outcome; effect: OutcomeEffect; atIndex: number };

const SLIDE_VARIANTS = {
  enter: (direction: number) => ({ x: direction > 0 ? 60 : -60, opacity: 0, scale: 0.97 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (direction: number) => ({ x: direction > 0 ? -60 : 60, opacity: 0, scale: 0.97 }),
};

export function ColdEmailingMode({
  companies,
  onClose,
}: {
  companies: Company[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<Outcome, number>>({
    SENT: 0,
    NO_EMAIL_FOUND: 0,
    SAVE_FOR_LATER: 0,
  });
  const [actions, setActions] = useState<ActionRecord[]>([]);
  const [pendingUndo, setPendingUndo] = useState<ActionRecord | null>(null);
  const reduceMotion = useReducedMotion();

  // Session-only state, same reasoning as ColdCallingMode's
  // generatedScripts: layered over the Company row passed in rather than
  // waiting on a full page refetch.
  const [foundEmails, setFoundEmails] = useState<Record<string, string | null>>({});
  const [isFindingEmail, setIsFindingEmail] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, OutreachMessage>>({});
  const [openDraftId, setOpenDraftId] = useState<string | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"email" | "body" | null>(null);

  const company = companies[index];
  const done = index >= companies.length;

  function goTo(nextIndex: number, dir: number) {
    setDirection(dir);
    setError(null);
    setDraftError(null);
    setOpenDraftId(null);
    setIndex(Math.max(0, nextIndex));
  }

  function getEmail(c: Company): string | null {
    return c.id in foundEmails ? foundEmails[c.id]! : c.contactEmail;
  }

  function getDraft(c: Company): OutreachMessage | null {
    return drafts[c.id] ?? null;
  }

  async function findEmail(c: Company) {
    setError(null);
    setIsFindingEmail(true);
    try {
      const res = await fetch(`/api/prospects/${c.id}/find-email`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't look up an email right now.");
      setFoundEmails((prev) => ({ ...prev, [c.id]: body.company.contactEmail }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't look up an email right now.");
    } finally {
      setIsFindingEmail(false);
    }
  }

  async function draftEmail(c: Company) {
    setDraftError(null);
    setIsDrafting(true);
    try {
      const res = await fetch(`/api/prospects/${c.id}/outreach-email`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Couldn't write an email draft right now.");
      setDrafts((prev) => ({ ...prev, [c.id]: body.message as OutreachMessage }));
      setOpenDraftId(c.id);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : "Couldn't write an email draft right now.");
    } finally {
      setIsDrafting(false);
    }
  }

  async function copyToClipboard(text: string, which: "email" | "body") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied((prev) => (prev === which ? null : prev)), 2000);
    } catch {
      setError("Couldn't copy to clipboard.");
    }
  }

  async function handleOutcome(outcome: Outcome) {
    if (!company || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    const atIndex = index;
    try {
      const draft = getDraft(company);
      const effect = await recordOutcome(company, outcome, draft?.id ?? null);
      setStats((prev) => ({ ...prev, [outcome]: prev[outcome] + 1 }));
      const record: ActionRecord = { id: Date.now() + Math.random(), company, outcome, effect, atIndex };
      setActions((prev) => [...prev, record]);
      setPendingUndo(record);
      goTo(index + 1, 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUndo() {
    if (!pendingUndo) return;
    const record = pendingUndo;
    setPendingUndo(null);
    try {
      await undoOutcome(record.company.id, record.effect);
      setStats((prev) => ({ ...prev, [record.outcome]: Math.max(0, prev[record.outcome] - 1) }));
      setActions((prev) => prev.filter((a) => a.id !== record.id));
      goTo(record.atIndex, -1);
    } catch {
      setError("Couldn't undo that — you can fix it from this company's own page.");
    }
  }

  useEffect(() => {
    if (!pendingUndo) return;
    const timer = window.setTimeout(() => setPendingUndo(null), UNDO_WINDOW_MS);
    return () => window.clearTimeout(timer);
  }, [pendingUndo]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (done || isSubmitting || !company) return;
      if (e.key === "ArrowRight") {
        goTo(index + 1, 1);
        return;
      }
      if (e.key === "ArrowLeft") {
        if (index > 0) goTo(index - 1, -1);
        return;
      }
      const outcome = OUTCOME_SHORTCUT_KEYS[e.key];
      if (outcome) handleOutcome(outcome);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, done, isSubmitting, index, company]);

  const totalActioned = stats.SENT + stats.NO_EMAIL_FOUND + stats.SAVE_FOR_LATER;
  const hasDraftForCurrent = company ? getDraft(company) !== null : false;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cold emailing mode"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--color-bg-primary)]/97 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between px-6 py-4">
        <span className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
          {done ? "Session complete" : `${index + 1} of ${companies.length}`}
        </span>
        <div className="flex items-center gap-4">
          {!done && (
            <button
              type="button"
              onClick={() => goTo(companies.length, 1)}
              className="text-sm text-[var(--color-accent-text)] hover:underline"
            >
              Done for now
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Close ✕
          </button>
        </div>
      </div>

      {!done && (
        <div className="h-1 w-full bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-accent)] transition-all duration-300"
            style={{ width: `${(index / companies.length) * 100}%` }}
          />
        </div>
      )}

      <div className="flex flex-1 items-center justify-center overflow-hidden px-4 py-6">
        {!company ? (
          <div className="w-full max-w-md text-center">
            <h2 className="text-2xl font-light text-[var(--color-text-primary)]">
              You emailed through {companies.length} lead{companies.length === 1 ? "" : "s"}.
            </h2>
            <div className="mt-6 grid grid-cols-3 gap-3 text-left">
              {(Object.keys(OUTCOME_CONFIG) as Outcome[]).map((outcome) => (
                <div
                  key={outcome}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3"
                >
                  <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                    {OUTCOME_CONFIG[outcome].label}
                  </p>
                  <p className="mt-1 text-xl font-light text-[var(--color-text-primary)]">
                    {stats[outcome]}
                  </p>
                </div>
              ))}
            </div>
            {totalActioned < companies.length && (
              <p className="mt-4 text-xs text-[var(--color-text-muted)]">
                {companies.length - totalActioned} skipped without an outcome.
              </p>
            )}
            {actions.length > 0 && (
              <div className="mt-6 max-h-48 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] text-left">
                {actions
                  .slice()
                  .reverse()
                  .map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between border-b border-[var(--color-border)] px-3 py-2 text-sm last:border-b-0"
                    >
                      <span className="truncate text-[var(--color-text-primary)]">{record.company.name}</span>
                      <span className="ml-3 shrink-0 text-xs text-[var(--color-text-muted)]">
                        {OUTCOME_CONFIG[record.outcome].label}
                      </span>
                    </div>
                  ))}
              </div>
            )}
            <Button className="mt-8" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <div className="flex w-full max-w-lg items-center gap-3">
            <button
              type="button"
              onClick={() => goTo(index - 1, -1)}
              disabled={index === 0}
              aria-label="Previous lead"
              className="shrink-0 rounded-full border border-[var(--color-border)] p-2 text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] disabled:pointer-events-none disabled:opacity-30"
            >
              ←
            </button>

            <div className="relative min-w-0 flex-1">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={company.id}
                  custom={direction}
                  variants={reduceMotion ? undefined : SLIDE_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Card className="text-center">
                    <p className="text-xl font-medium text-[var(--color-text-primary)]">
                      {company.name}
                    </p>
                    <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                      {company.category ?? "Uncategorized"}
                      {company.formattedAddress ? ` · ${company.formattedAddress}` : ""}
                    </p>

                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <ScoreBadge label="Fit" score={company.fitScore ?? 0} reason={company.fitReason} />
                      <ScoreBadge
                        label="Confidence"
                        score={company.confidenceScore ?? 0}
                        reason={company.confidenceReason}
                      />
                    </div>

                    <div className="mt-6 border-t border-[var(--color-border)] pt-6">
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {getEmail(company) ? (
                          <>
                            <a
                              href={`mailto:${getEmail(company)}`}
                              className="text-lg font-light text-[var(--color-accent-text)] hover:underline"
                            >
                              {getEmail(company)}
                            </a>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(getEmail(company)!, "email")}
                              className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                            >
                              {copied === "email" ? "Copied ✓" : "Copy"}
                            </button>
                          </>
                        ) : company.website ? (
                          <button
                            type="button"
                            onClick={() => findEmail(company)}
                            disabled={isFindingEmail}
                            className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:pointer-events-none disabled:opacity-50"
                          >
                            {isFindingEmail ? "Looking…" : "Find email"}
                          </button>
                        ) : (
                          <p className="text-sm text-[var(--color-text-muted)]">
                            No website on file to look up an email from
                          </p>
                        )}
                      </div>

                      {getEmail(company) === null && company.id in foundEmails && (
                        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                          No email found on their website.
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                        {getDraft(company) ? (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenDraftId((prev) => (prev === company.id ? null : company.id))
                            }
                            className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                          >
                            {openDraftId === company.id ? "Hide email ▴" : "Email ▾"}
                          </button>
                        ) : company.research ? (
                          <button
                            type="button"
                            onClick={() => draftEmail(company)}
                            disabled={isDrafting}
                            className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:pointer-events-none disabled:opacity-50"
                          >
                            {isDrafting ? "Writing…" : "Draft email"}
                          </button>
                        ) : (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Research this prospect to unlock an email draft
                          </p>
                        )}
                      </div>

                      {draftError && (
                        <p className="mt-2 text-xs text-[var(--color-error-text)]">{draftError}</p>
                      )}

                      {openDraftId === company.id && getDraft(company) && (
                        <ColdEmailDraft
                          message={getDraft(company)!}
                          copied={copied === "body"}
                          onCopy={() =>
                            copyToClipboard(
                              `Subject: ${getDraft(company)!.subject}\n\n${getDraft(company)!.body}`,
                              "body",
                            )
                          }
                        />
                      )}
                    </div>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => goTo(index + 1, 1)}
              aria-label="Skip to next lead"
              className="shrink-0 rounded-full border border-[var(--color-border)] p-2 text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              →
            </button>
          </div>
        )}
      </div>

      {!done && (
        <div className="pb-8">
          {error && (
            <p className="mb-3 text-center text-sm text-[var(--color-error-text)]">{error}</p>
          )}
          <div className="mx-auto flex max-w-lg flex-wrap justify-center gap-3 px-4">
            {(Object.keys(OUTCOME_CONFIG) as Outcome[]).map((outcome) => (
              <button
                key={outcome}
                type="button"
                disabled={isSubmitting || (outcome === "SENT" && !hasDraftForCurrent)}
                onClick={() => handleOutcome(outcome)}
                className={cn(
                  "relative rounded-[var(--radius-md)] border px-4 py-2.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
                  OUTCOME_CONFIG[outcome].className,
                )}
              >
                <span className="mr-1.5 inline-flex h-4 w-4 items-center justify-center rounded border border-current/30 font-mono text-[10px] opacity-60">
                  {OUTCOME_KEY_LABEL[outcome]}
                </span>
                {OUTCOME_CONFIG[outcome].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {pendingUndo && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-2.5 text-sm shadow-lg">
            <span className="text-[var(--color-text-secondary)]">
              Logged {OUTCOME_CONFIG[pendingUndo.outcome].label.toLowerCase()} for{" "}
              <span className="text-[var(--color-text-primary)]">{pendingUndo.company.name}</span>
            </span>
            <button
              type="button"
              onClick={handleUndo}
              className="font-medium text-[var(--color-accent-text)] hover:underline"
            >
              Undo
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

function ColdEmailDraft({
  message,
  copied,
  onCopy,
}: {
  message: OutreachMessage;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="mt-4 max-h-56 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-left text-sm">
      <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
        Subject
      </p>
      <p className="mt-0.5 font-medium text-[var(--color-text-primary)]">{message.subject}</p>
      <p className="mt-2 whitespace-pre-wrap text-[var(--color-text-secondary)]">{message.body}</p>
      <button
        type="button"
        onClick={onCopy}
        className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
      >
        {copied ? "Copied ✓" : "Copy email"}
      </button>
    </div>
  );
}
