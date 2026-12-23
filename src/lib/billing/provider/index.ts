import { PaddlePaymentProvider } from "./paddle-provider";
import { PolarPaymentProvider } from "./polar-provider";
import { PaystackPaymentProvider } from "./paystack-provider";
import { DodoPaymentProvider } from "./dodo-provider";
import { CreemPaymentProvider } from "./creem-provider";
import type { PaymentProvider } from "./types";

export type { PaymentProvider, PaymentEvent, SubscriptionEvent, NormalizedSubscriptionStatus } from "./types";

export type BillingProviderName = "creem" | "dodo" | "paystack" | "polar" | "paddle";

let provider: PaymentProvider | null = null;

function isCreemConfigured(): boolean {
  return Boolean(process.env.CREEM_API_KEY && process.env.CREEM_WEBHOOK_SECRET);
}

function isDodoConfigured(): boolean {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PAYMENTS_WEBHOOK_KEY);
}

function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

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
 * mirroring src/lib/ai/index.ts and src/lib/leads/index.ts). Creem is
 * preferred first: its merchant account was actually approved, unlike
 * Dodo (domain verification pending at time of writing) — Dodo stays
 * configured as a backup to switch to if its own review clears. Paystack
 * stays next: a payment gateway, not a merchant of record, so it runs no
 * Acceptable-Use content review — both Paddle and Polar rejected Outrun's
 * lead-discovery/outreach features outright on that review, and stay here
 * only as fallbacks that happen to still have working code, not real
 * options for this product.
 */
export function getPaymentProvider(): PaymentProvider {
  if (provider) return provider;

  if (isCreemConfigured()) {
    provider = new CreemPaymentProvider(process.env.CREEM_API_KEY!, process.env.CREEM_WEBHOOK_SECRET!);
    return provider;
  }

  if (isDodoConfigured()) {
    provider = new DodoPaymentProvider(process.env.DODO_PAYMENTS_API_KEY!, process.env.DODO_PAYMENTS_WEBHOOK_KEY!);
    return provider;
  }

  if (isPaystackConfigured()) {
    provider = new PaystackPaymentProvider(process.env.PAYSTACK_SECRET_KEY!);
    return provider;
  }

  if (isPolarConfigured()) {
    provider = new PolarPaymentProvider(process.env.POLAR_ACCESS_TOKEN!, process.env.POLAR_WEBHOOK_SECRET!);
    return provider;
  }

  if (isPaddleConfigured()) {
    provider = new PaddlePaymentProvider(process.env.PADDLE_API_KEY!, process.env.PADDLE_WEBHOOK_SECRET!);
    return provider;
  }

  throw new Error(
    "No payment provider is configured. Set CREEM_API_KEY/CREEM_WEBHOOK_SECRET (or DODO_PAYMENTS_API_KEY/DODO_PAYMENTS_WEBHOOK_KEY, or PAYSTACK_SECRET_KEY, or POLAR_ACCESS_TOKEN/POLAR_WEBHOOK_SECRET, or PADDLE_API_KEY/PADDLE_WEBHOOK_SECRET) in .env to enable billing.",
  );
}

export function isBillingConfigured(): boolean {
  return (
    isCreemConfigured() ||
    isDodoConfigured() ||
    isPaystackConfigured() ||
    isPolarConfigured() ||
    isPaddleConfigured()
  );
}

/** Which provider is actually active — lets server components decide which checkout UI to render (checkout is deliberately not abstracted; see types.ts). */
export function getActiveBillingProviderName(): BillingProviderName | null {
  if (isCreemConfigured()) return "creem";
  if (isDodoConfigured()) return "dodo";
  if (isPaystackConfigured()) return "paystack";
  if (isPolarConfigured()) return "polar";
  if (isPaddleConfigured()) return "paddle";
  return null;
}
