"use client";

import { useState } from "react";
import Link from "next/link";
import type { OutreachMessage, Company } from "@prisma/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/ui/form-error";

type MessageWithCompany = OutreachMessage & { company: Company };

export function CampaignMessagesPanel({
  initialMessages,
}: {
  initialMessages: MessageWithCompany[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ subject: "", body: "", linkedinMessage: "" });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const missingEmailCount = messages.filter((m) => !m.company.contactEmail).length;

  function startEdit(message: MessageWithCompany) {
    setError(null);
    setEditingId(message.id);
    setEditDraft({
      subject: message.subject,
      body: message.body,
      linkedinMessage: message.linkedinMessage ?? "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(messageId: string) {
    setError(null);
    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/outreach/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: editDraft.subject,
          body: editDraft.body,
          linkedinMessage: editDraft.linkedinMessage.trim() ? editDraft.linkedinMessage : null,
        }),
      });
      const responseBody = await res.json();
      if (!res.ok) throw new Error(responseBody.error ?? "Something went wrong.");
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, ...responseBody.message } : m)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <Card interactive>
      <h2 className="text-lg font-medium text-[var(--color-text-primary)]">
        Drafted Messages ({messages.length})
      </h2>

      {missingEmailCount > 0 && (
        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
          {missingEmailCount} prospect{missingEmailCount === 1 ? " has" : "s have"} no contact
          email on file yet — add one on their prospect page.
        </p>
      )}

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Link
                  href={`/prospects/${message.companyId}`}
                  className="text-sm font-medium text-[var(--color-accent-text)] hover:underline"
                >
                  {message.company.name}
                </Link>
                {message.variantLabel && (
                  <Badge tone="accent">Variant {message.variantLabel}</Badge>
                )}
              </div>
              {!message.company.contactEmail && <Badge tone="medium">No contact email</Badge>}
            </div>
            {editingId === message.id ? (
              <MessageEditor
                draft={editDraft}
                onChange={setEditDraft}
                onSave={() => saveEdit(message.id)}
                onCancel={cancelEdit}
                isSaving={isSavingEdit}
              />
            ) : (
              <>
                <p className="mt-2 text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                  Subject
                </p>
                <p className="text-sm font-medium text-[var(--color-text-primary)]">
                  {message.subject}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--color-text-secondary)]">
                  {message.body}
                </p>
                {message.linkedinMessage && (
                  <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-primary)] p-3">
                    <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                      LinkedIn Message
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--color-text-secondary)]">
                      {message.linkedinMessage}
                    </p>
                  </div>
                )}
                <div className="mt-3">
                  <Button size="sm" variant="ghost" onClick={() => startEdit(message)}>
                    Edit
                  </Button>
                </div>
              </>
            )}
          </div>
        ))}
        {messages.length === 0 && (
          <p className="text-sm text-[var(--color-text-muted)]">
            No outreach was generated for this campaign.
          </p>
        )}
      </div>
    </Card>
  );
}

type MessageDraft = { subject: string; body: string; linkedinMessage: string };

function MessageEditor({
  draft,
  onChange,
  onSave,
  onCancel,
  isSaving,
}: {
  draft: MessageDraft;
  onChange: (draft: MessageDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
}) {
  return (
    <div className="mt-2 space-y-2">
      <Input
        aria-label="Subject"
        value={draft.subject}
        onChange={(e) => onChange({ ...draft, subject: e.target.value })}
        placeholder="Subject"
        disabled={isSaving}
      />
      <Textarea
        aria-label="Message body"
        value={draft.body}
        onChange={(e) => onChange({ ...draft, body: e.target.value })}
        rows={5}
        placeholder="Message body"
        disabled={isSaving}
      />
      <Textarea
        aria-label="LinkedIn message"
        value={draft.linkedinMessage}
        onChange={(e) => onChange({ ...draft, linkedinMessage: e.target.value })}
        rows={3}
        placeholder="LinkedIn message (optional)"
        disabled={isSaving}
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={onSave} disabled={isSaving || !draft.subject.trim() || !draft.body.trim()}>
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
