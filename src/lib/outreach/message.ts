import { prisma } from "@/lib/prisma";
import { UserFacingError } from "@/lib/errors";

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
