import type { AIProvider } from "./types";
import { AnthropicProvider } from "./anthropic-provider";
import { GeminiProvider } from "./gemini-provider";

export type { AIProvider, AIMessage, GenerateObjectInput } from "./types";

let provider: AIProvider | null = null;

/**
 * Resolves the configured AI provider. Add another provider by writing a
 * new class that implements AIProvider and branching on an env var here —
 * no other file in the app should need to change (Article X).
 *
 * GEMINI_API_KEY takes priority when set, since it's a free-tier option
 * (ai.google.dev) that needs no billing — useful when ANTHROPIC_API_KEY is
 * set but the Anthropic account has no credits loaded.
 */
export function getAIProvider(): AIProvider {
  if (provider) return provider;

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    provider = new GeminiProvider(geminiKey);
    return provider;
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    provider = new AnthropicProvider(anthropicKey);
    return provider;
  }

  throw new Error(
    "No AI provider configured. Set GEMINI_API_KEY (free, ai.google.dev) or ANTHROPIC_API_KEY in .env to enable AI features.",
  );
}

export function isAIConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);
}
