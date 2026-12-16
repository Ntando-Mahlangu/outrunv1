import { PaddlePaymentProvider } from "./paddle-provider";
import { PolarPaymentProvider } from "./polar-provider";
import type { PaymentProvider } from "./types";

export type { PaymentProvider, PaymentEvent, SubscriptionEvent, NormalizedSubscriptionStatus } from "./types";

export type BillingProviderName = "polar" | "paddle";

let provider: PaymentProvider | null = null;

function isPolarConfigured(): boolean {
  return Boolean(process.env.POLAR_ACCESS_TOKEN && process.env.POLAR_WEBHOOK_SECRET);
}

function isPaddleConfigured(): boolean {
  return Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_WEBHOOK_SECRET);
}

/**
 * Add another payment processor by writing a new class that implements
 * PaymentProvider and branching on an env var here — no other file in
 * the app should need to change (docs/outrun/11 Article X precedent,
 * mirroring src/lib/ai/index.ts and src/lib/leads/index.ts). Polar is
 * preferred over Paddle when both are configured — Paddle's own
 * Acceptable Use Policy rejects Outrun's lead-discovery/outreach features
 * outright, so it stays here only as a fallback, not a default.
 */
export function getPaymentProvider(): PaymentProvider {
  if (provider) return provider;

  if (isPolarConfigured()) {
    provider = new PolarPaymentProvider(process.env.POLAR_ACCESS_TOKEN!, process.env.POLAR_WEBHOOK_SECRET!);
    return provider;
  }

  if (isPaddleConfigured()) {
    provider = new PaddlePaymentProvider(process.env.PADDLE_API_KEY!, process.env.PADDLE_WEBHOOK_SECRET!);
    return provider;
  }

  throw new Error(
    "No payment provider is configured. Set POLAR_ACCESS_TOKEN/POLAR_WEBHOOK_SECRET (or PADDLE_API_KEY/PADDLE_WEBHOOK_SECRET) in .env to enable billing.",
  );
}

export function isBillingConfigured(): boolean {
  return isPolarConfigured() || isPaddleConfigured();
}

/** Which provider is actually active — lets server components decide which checkout UI to render (checkout is deliberately not abstracted; see types.ts). */
export function getActiveBillingProviderName(): BillingProviderName | null {
  if (isPolarConfigured()) return "polar";
  if (isPaddleConfigured()) return "paddle";
  return null;
}
