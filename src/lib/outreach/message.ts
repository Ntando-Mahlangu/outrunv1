import { prisma } from "@/lib/prisma";
import { UserFacingError } from "@/lib/errors";
import { logEvent, EventType } from "@/lib/memory/log-event";

/**
 * Lets the owner edit AI-generated outreach before it's used
 * (docs/outrun/07 "AI writes... the owner reviews, edits, and approves").
 * Only allowed while the message hasn't been sent under a prior sendStatus
 * — once it has, the record needs to keep reflecting what a real prospect
 * actually received, not a later rewrite.
 */
export async function updateOutreachMessageContent(
  organizationId: string,
  messageId: string,
  updates: { subject: string; body: string; linkedinMessage: string | null },
) {
  const message = await prisma.outreachMessage.findFirst({
    where: { id: messageId, company: { organizationId } },
  });
  if (!message) {
    throw new UserFacingError("That message could not be found.");
  }
  if (message.sendStatus === "SENT") {
    throw new UserFacingError("This message has already been sent and can't be edited.");
  }

  return prisma.outreachMessage.update({
    where: { id: message.id },
    data: updates,
  });
}

/**
 * The human self-reporting that they sent this draft themselves (docs/
 * outrun/06/07 "cold calling, but for email") — there's no send
 * integration, so this is the only writer of sendStatus/sentAt. A no-op
 * if it's already marked sent, so re-clicking in the triage UI can't
 * double-log the event.
 */
export async function markOutreachMessageSent(organizationId: string, messageId: string) {
  const message = await prisma.outreachMessage.findFirst({
    where: { id: messageId, company: { organizationId } },
    include: { company: true },
  });
  if (!message) {
    throw new UserFacingError("That message could not be found.");
  }
  if (message.sendStatus === "SENT") return message;

  const updated = await prisma.outreachMessage.update({
    where: { id: message.id },
    data: { sendStatus: "SENT", sentAt: new Date() },
  });

  await logEvent(
    organizationId,
    EventType.OUTREACH_SENT,
    `Marked outreach to ${message.company.name} as sent.`,
  );

  return updated;
}

/**
 * Undoes markOutreachMessageSent — only ever called within the Cold
 * Emailing Mode's short undo window (src/components/prospects/
 * cold-emailing-mode.tsx), not a general "unsend" feature.
 */
export async function unmarkOutreachMessageSent(organizationId: string, messageId: string) {
  const message = await prisma.outreachMessage.findFirst({
    where: { id: messageId, company: { organizationId } },
  });
  if (!message) {
    throw new UserFacingError("That message could not be found.");
  }

  return prisma.outreachMessage.update({
    where: { id: message.id },
    data: { sendStatus: "NOT_SENT", sentAt: null },
  });
}
