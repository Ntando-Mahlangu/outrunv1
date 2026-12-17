import { createHmac, timingSafeEqual } from "node:crypto";
import { Paystack } from "@paystack/paystack-sdk";
import type { PaymentProvider, PaymentEvent, NormalizedSubscriptionStatus } from "./types";

// Paystack's subscription lifecycle, mapped the same way Paddle/Polar's are.
// "non-renewing" means the subscriber canceled but keeps access until the
// current period ends — treated as still active, same as Stripe/Paddle's
// own "cancel at period end" semantics, so access isn't pulled early.
function normalizeStatus(status: string): NormalizedSubscriptionStatus {
  switch (status) {
    case "active":
    case "non-renewing":
      return "active";
    case "attention":
      return "past_due";
    case "cancelled":
    case "completed":
      return "canceled";
    default:
      return "canceled";
  }
}

// Paystack has no separate webhook signing secret — the same API secret key
// used for every other call also signs webhooks (HMAC-SHA512 over the raw
// request body, hex-encoded), per Paystack's long-standing documented
// scheme. Their own SDKs (Node/Python/Ruby) ship no verification helper, so
// this is the one piece of the integration implemented from well-established
// convention rather than a verified type definition — see this class's
// doc comment for how to confirm it against a real delivery.
function verifySignature(rawBody: string, signatureHeader: string, secretKey: string): boolean {
  const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(signatureHeader, "hex");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

const SUBSCRIPTION_EVENT_TYPES = new Set<string>([
  "subscription.create",
  "subscription.disable",
  "subscription.not_renew",
  "invoice.update",
  "invoice.payment_failed",
  "charge.success",
]);

/**
 * Paystack's Node SDK (@paystack/paystack-sdk) is fully type-verified for
 * everything here except the shape of a subscription-related webhook's
 * `data` object, which the SDK leaves as `object` (it's a REST wrapper, not
 * a webhook-typed client). The field paths below (data.customer.customer_code,
 * data.plan.plan_code, data.subscription_code/data.status) match Paystack's
 * long-documented, stable event shapes, but — unlike this file's Polar
 * counterpart — haven't been checked against a verified type definition.
 * Before fully trusting this in production: switch the Paystack dashboard to
 * test mode, trigger a real subscription webhook, and compare its logged
 * payload against the field access below; adjust if anything doesn't match.
 */
export class PaystackPaymentProvider implements PaymentProvider {
  private readonly client: Paystack;
  private readonly secretKey: string;

  constructor(secretKey: string) {
    this.client = new Paystack(secretKey);
    this.secretKey = secretKey;
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null> {
    const signature = headers.get("x-paystack-signature");
    if (!signature) return null;
    if (!verifySignature(rawBody, signature, this.secretKey)) return null;

    let event: { event?: string; data?: Record<string, unknown> };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return null;
    }
    if (!event.event || !SUBSCRIPTION_EVENT_TYPES.has(event.event)) {
      return { kind: "ignored" };
    }

    const data = event.data as {
      customer?: { customer_code?: string } | null;
      plan?: { plan_code?: string } | null;
      subscription_code?: string;
      status?: string;
      next_payment_date?: string | null;
      paid_at?: string | null;
      metadata?: string | { organizationId?: string } | null;
    };

    // Paystack auto-creates the Subscription object itself on the first
    // successful charge against a plan — charge.success carries the same
    // plan/customer data as the dedicated subscription.* events, just
    // without a subscription_code yet on that very first charge.
    const status =
      event.event === "charge.success"
        ? "active"
        : (data.status ?? (event.event === "subscription.disable" ? "cancelled" : "active"));

    // Unlike Polar's external_customer_id, Paystack has no first-class slot
    // for "the app's own ID" — organizationId travels through `metadata`,
    // set at checkout (paystack-checkout.ts) and read back here. Paystack
    // sometimes returns metadata as the JSON string it was sent as, and
    // sometimes as the already-parsed object, depending on the event —
    // handled defensively here rather than assuming one or the other.
    let organizationId: string | null = null;
    if (typeof data.metadata === "string") {
      try {
        organizationId = (JSON.parse(data.metadata) as { organizationId?: string }).organizationId ?? null;
      } catch {
        organizationId = null;
      }
    } else if (data.metadata && typeof data.metadata === "object") {
      organizationId = data.metadata.organizationId ?? null;
    }

    return {
      kind: "subscription",
      data: {
        organizationId,
        externalCustomerId: data.customer?.customer_code ?? "",
        externalSubscriptionId: data.subscription_code ?? data.customer?.customer_code ?? "",
        status: normalizeStatus(status),
        priceId: data.plan?.plan_code ?? null,
        currentPeriodStart: data.paid_at ? new Date(data.paid_at) : null,
      },
    };
  }

  async createCustomerPortalUrl(
    externalCustomerId: string,
    externalSubscriptionId: string | null,
  ): Promise<string> {
    if (!externalSubscriptionId) {
      throw new Error("No subscription to manage.");
    }
    const response = await this.client.subscription.manageLink({ code: externalSubscriptionId });
    const data = response.data as { link?: string } | undefined;
    if (!data?.link) {
      throw new Error("Paystack did not return a subscription management link.");
    }
    return data.link;
  }
}
