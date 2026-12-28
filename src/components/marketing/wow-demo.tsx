"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Reveal } from "@/components/motion/reveal";
import { ConcentricRings } from "@/components/motion/backgrounds";
import { SplitHeading } from "@/components/motion/split-heading";

// docs/outrun/02 "WOW SECTION" — a fixed, clearly-labeled example scenario
// (not a live AI call): deterministic, free of API cost or prompt-injection
// risk on a public page, with the Constitution's anti-fabrication rule
// upheld through the "example" labeling. This walks through Cold Calling —
// docs/outrun/06/07's actual search -> call -> log-the-outcome flow — rather
// than outreach drafting, since nothing here is ever sent to anyone
// automatically: every step is a human making a call and recording what
// happened, which is both the more distinctive feature and the more
// accurate one to put front and center.
const PROMPT = "HVAC contractors in Austin, TX";
const TYPE_MS = 35;
const THINK_MS = 1200;
const REVEAL_INTERVAL_MS = 380;
const SEARCH_PAUSE_MS = 600;
const SCORE_PAUSE_MS = 1200;
const CALLING_TRANSITION_MS = 900;
const PER_CALL_MS = 2200;
const OUTCOME_FLASH_MS = 550;

type Outcome = "MEETING_BOOKED" | "LEAD_CAPTURED" | "IGNORED";

const OUTCOME_LABELS: Record<Outcome, string> = {
  MEETING_BOOKED: "Meeting Booked",
  LEAD_CAPTURED: "Lead Captured",
  IGNORED: "Call Ignored",
};

const OUTCOME_CLASSES: Record<Outcome, string> = {
  MEETING_BOOKED:
    "border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]",
  LEAD_CAPTURED: "border-[var(--color-accent)]/50 bg-[var(--color-accent)]/10 text-[var(--color-accent-text)]",
  IGNORED: "border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]",
};

const COMPANIES: {
  name: string;
  fit: number;
  phone: string;
  opening: string;
  outcome: Outcome;
}[] = [
  {
    name: "Summit Ridge HVAC",
    fit: 94,
    phone: "+1 (512) 555-0142",
    opening:
      "Hi, this is Jordan calling from Outrun — quick call about keeping emergency repair volume steady through the off-season. Do you have two minutes?",
    outcome: "MEETING_BOOKED",
  },
  {
    name: "Lone Star Air & Heat",
    fit: 86,
    phone: "+1 (512) 555-0168",
    opening:
      "Hi, this is Jordan from Outrun — noticed you're hiring techs but new-customer volume still runs on word-of-mouth. Got a minute?",
    outcome: "LEAD_CAPTURED",
  },
  {
    name: "Hill Country Climate Co.",
    fit: 79,
    phone: "+1 (512) 555-0119",
    outcome: "IGNORED",
    opening: "",
  },
];

type Phase = "typing" | "thinking" | "searching" | "scoring" | "transition" | "calling" | "summary";

export function WowDemo() {
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<Phase>("typing");
  const [revealedCount, setRevealedCount] = useState(0);
  const [callIndex, setCallIndex] = useState(0);
  const [flashOutcome, setFlashOutcome] = useState(false);

  useEffect(() => {
    if (phase !== "typing") return;
    if (typed.length >= PROMPT.length) {
      const t = setTimeout(() => setPhase("thinking"), 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setTyped(PROMPT.slice(0, typed.length + 1)), TYPE_MS);
    return () => clearTimeout(t);
  }, [typed, phase]);

  useEffect(() => {
    if (phase !== "thinking") return;
    const t = setTimeout(() => setPhase("searching"), THINK_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "searching") return;
    if (revealedCount >= COMPANIES.length) {
      const t = setTimeout(() => setPhase("scoring"), SEARCH_PAUSE_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRevealedCount((c) => c + 1), REVEAL_INTERVAL_MS);
    return () => clearTimeout(t);
  }, [phase, revealedCount]);

  useEffect(() => {
    if (phase !== "scoring") return;
    const t = setTimeout(() => setPhase("transition"), SCORE_PAUSE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "transition") return;
    const t = setTimeout(() => setPhase("calling"), CALLING_TRANSITION_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "calling") return;
    const flashTimer = setTimeout(() => setFlashOutcome(true), PER_CALL_MS - OUTCOME_FLASH_MS);
    const advanceTimer = setTimeout(() => {
      setFlashOutcome(false);
      if (callIndex + 1 >= COMPANIES.length) {
        setPhase("summary");
      } else {
        setCallIndex((i) => i + 1);
      }
    }, PER_CALL_MS);
    return () => {
      clearTimeout(flashTimer);
      clearTimeout(advanceTimer);
    };
  }, [phase, callIndex]);

  function replay() {
    setTyped("");
    setRevealedCount(0);
    setCallIndex(0);
    setFlashOutcome(false);
    setPhase("typing");
  }

  const workingLabel =
    phase === "thinking"
      ? "Outrun is thinking…"
      : phase === "searching"
        ? "Searching for HVAC contractors in Austin, TX…"
        : phase === "scoring"
          ? "Scoring fit against your business…"
          : phase === "transition"
            ? "Starting cold calling mode…"
            : null;

  const currentCall = COMPANIES[callIndex];
  const stats = COMPANIES.reduce<Record<Outcome, number>>(
    (acc, c) => ({ ...acc, [c.outcome]: acc[c.outcome] + 1 }),
    { MEETING_BOOKED: 0, LEAD_CAPTURED: 0, IGNORED: 0 },
  );

  return (
    <section id="wow-demo" className="relative overflow-hidden py-20">
      <ConcentricRings />
      <div className="relative z-10 mx-auto max-w-3xl px-6">
        <Reveal>
          <p className="text-center text-xs uppercase tracking-wide text-[var(--color-accent-text)]">
            Example
          </p>
        </Reveal>
        <SplitHeading
          text="Watch Outrun work."
          className="mt-2 text-center text-3xl font-light tracking-tight text-[var(--color-text-primary)]"
        />
        <Reveal delay={0.1}>
          <p className="mx-auto mt-4 max-w-lg text-center text-[var(--color-text-secondary)]">
            A real business owner searches for local prospects. Watch Outrun
            find them, start cold calling, and log every outcome.
          </p>
        </Reveal>

        <Card
          className={cn(
            "mt-10 transition-shadow duration-700",
            phase === "summary" && "shadow-[var(--shadow-glow)]",
          )}
        >
          {phase !== "calling" && phase !== "summary" && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-3 font-mono text-sm text-[var(--color-text-primary)]">
              {typed}
              {phase === "typing" && <span className="animate-pulse">|</span>}
            </div>
          )}

          {workingLabel && (
            <p className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
              {workingLabel}
            </p>
          )}

          {(phase === "searching" || phase === "scoring") && (
            <div className="mt-4 space-y-2">
              {COMPANIES.slice(0, phase === "searching" ? revealedCount : COMPANIES.length).map(
                (company, i) => (
                  <motion.div
                    key={company.name}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: phase === "scoring" ? i * 0.15 : 0 }}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-2 text-sm"
                  >
                    <span className="text-[var(--color-text-primary)]">{company.name}</span>
                    {phase === "scoring" && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.15 + 0.2, duration: 0.3 }}
                        className="text-[var(--color-success)]"
                      >
                        {company.fit}% fit
                      </motion.span>
                    )}
                  </motion.div>
                ),
              )}
            </div>
          )}

          {phase === "calling" && currentCall && (
            <motion.div
              key={currentCall.name}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
                  {callIndex + 1} of {COMPANIES.length}
                </span>
                <span className="text-xs text-[var(--color-success)]">{currentCall.fit}% fit</span>
              </div>
              <div className="mt-3 h-1 w-full rounded-full bg-[var(--color-border)]">
                <div
                  className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-300"
                  style={{ width: `${(callIndex / COMPANIES.length) * 100}%` }}
                />
              </div>

              <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 text-center">
                <p className="text-lg font-medium text-[var(--color-text-primary)]">
                  {currentCall.name}
                </p>
                <p className="mt-2 text-xl font-light text-[var(--color-accent-text)]">
                  {currentCall.phone}
                </p>
                {currentCall.opening && (
                  <p className="mx-auto mt-3 max-w-sm text-xs italic text-[var(--color-text-secondary)]">
                    &ldquo;{currentCall.opening}&rdquo;
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {(Object.keys(OUTCOME_LABELS) as Outcome[]).map((outcome) => (
                  <span
                    key={outcome}
                    className={cn(
                      "rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-all duration-200",
                      OUTCOME_CLASSES[outcome],
                      flashOutcome && outcome === currentCall.outcome
                        ? "scale-110 opacity-100"
                        : "opacity-40",
                    )}
                  >
                    {OUTCOME_LABELS[outcome]}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {phase === "summary" && (
            <div className="animate-fade-in">
              <p className="text-center text-xl font-light text-[var(--color-text-primary)]">
                You called through {COMPANIES.length} leads.
              </p>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {(Object.keys(OUTCOME_LABELS) as Outcome[]).map((outcome) => (
                  <div
                    key={outcome}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-center"
                  >
                    <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                      {OUTCOME_LABELS[outcome]}
                    </p>
                    <p className="mt-1 text-xl font-light text-[var(--color-text-primary)]">
                      {stats[outcome]}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-5 text-sm">
                <span className="text-[var(--color-text-secondary)]">
                  1 meeting booked · 1 lead captured
                </span>
                <span
                  className={cn(
                    "rounded-[var(--radius-md)] bg-[var(--color-accent)] px-4 py-1.5 text-xs font-medium text-[var(--color-accent-foreground)]",
                    "shadow-[0_0_20px_var(--color-accent)]",
                  )}
                >
                  Session Complete
                </span>
              </div>

              <Link
                href="/sign-up"
                className={cn(buttonVariants({ size: "lg" }), "mt-6 w-full justify-center")}
              >
                Start Now
              </Link>

              <button
                type="button"
                onClick={replay}
                className="mx-auto mt-4 block text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]"
              >
                Replay
              </button>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
