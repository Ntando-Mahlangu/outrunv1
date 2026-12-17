"use client";

import { useState } from "react";
import type { OutreachMessage } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/components/ui/form-error";
import { Card } from "@/components/ui/card";

export function OutreachPanel({
  companyId,
  hasResearch,
  initialMessages,
  initialContactEmail,
}: {
  companyId: string;
  hasResearch: boolean;
  initialMessages: OutreachMessage[];
  initialContactEmail: string | null;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [contactEmail, setContactEmail] = useState(initialContactEmail ?? "");
  const [savedContactEmail, setSavedContactEmail] = useState(initialContactEmail ?? "");
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  async function generate() {
    setError(null);
    setIsGenerating(true);
    try {
      const res = await fetch(`/api/prospects/${companyId}/outreach`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setMessages((prev) => [body.message, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function saveContactEmail() {
    setError(null);
    setIsSavingEmail(true);
    try {
      const res = await fetch(`/api/prospects/${companyId}/contact-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: contactEmail }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setSavedContactEmail(body.contactEmail ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSavingEmail(false);
    }
  }

  if (!hasResearch) {
    return (
      <p className="text-sm text-[var(--color-text-muted)]">
        Research this prospect first — outreach is written from the research
        profile so it stays specific to them.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <FormError message={error} />

      <div>
        <label className="text-sm font-medium text-[var(--color-text-secondary)]">
          Contact email
        </label>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Shown at the top of this prospect&apos;s page and on its card in search results.
        </p>
        <div className="mt-2 flex gap-3">
          <Input
            aria-label="Contact email"
            type="email"
            placeholder="owner@business.com"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
          <Button
            variant="secondary"
            onClick={saveContactEmail}
            disabled={isSavingEmail || contactEmail === savedContactEmail}
          >
            {isSavingEmail ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <Button onClick={generate} disabled={isGenerating}>
        {isGenerating ? "Writing…" : messages.length ? "Generate Another Version" : "Generate Outreach"}
      </Button>

      <div className="space-y-4">
        {messages.map((message) => (
          <Card key={message.id} interactive className="bg-[var(--color-bg-secondary)]">
            <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
              Subject
            </p>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              {message.subject}
            </p>
            <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--color-text-secondary)]">
              {message.body}
            </p>
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              Why this opener: {message.openingRationale}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
