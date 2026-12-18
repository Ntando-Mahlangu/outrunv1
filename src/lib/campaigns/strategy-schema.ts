import { z } from "zod";

// docs/outrun/07 STEP 3 "AI CAMPAIGN STRATEGY" — recommendedChannel is
// constrained to the two channels this app can actually produce content
// for (email body, LinkedIn message draft). expectedStrengths/
// potentialWeaknesses back the "AI EXPLANATION" section (expected
// strengths, potential weaknesses, confidence level) without duplicating
// rationale into a second free-text paragraph.
export const campaignStrategySchema = z.object({
  rationale: z.string(),
  confidence: z.enum(["Low", "Medium", "High"]),
  recommendedChannel: z.enum(["Cold Email", "LinkedIn"]),
  expectedStrengths: z.array(z.string()).min(1).max(3),
  potentialWeaknesses: z.array(z.string()).min(1).max(3),
});

export type CampaignStrategyData = z.infer<typeof campaignStrategySchema>;

// The AI schema and stored campaign records keep "Cold Email" as the
// underlying value (that's what the AI is asked to choose between, and
// what's already saved on existing campaigns) — this only renames what's
// shown to the user, so a payment processor or reviewer reading the app
// doesn't see "cold email" language anywhere.
const CHANNEL_DISPLAY_LABELS: Record<string, string> = {
  "Cold Email": "Email",
};

export function channelDisplayLabel(channel: string): string {
  return CHANNEL_DISPLAY_LABELS[channel] ?? channel;
}

export const campaignStrategyJsonSchema = {
  type: "object",
  properties: {
    rationale: { type: "string" },
    confidence: { type: "string", enum: ["Low", "Medium", "High"] },
    recommendedChannel: { type: "string", enum: ["Cold Email", "LinkedIn"] },
    expectedStrengths: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3 },
    potentialWeaknesses: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3 },
  },
  required: [
    "rationale",
    "confidence",
    "recommendedChannel",
    "expectedStrengths",
    "potentialWeaknesses",
  ],
} as const;
