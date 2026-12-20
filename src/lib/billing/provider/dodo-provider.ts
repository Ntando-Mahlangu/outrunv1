import DodoPayments from "dodopayments";
import type { PaymentProvider, PaymentEvent, NormalizedSubscriptionStatus } from "./types";

// Dodo's subscription lifecycle ('pending' | 'active' | 'on_hold' | 'paused'
// | 'cancelled' | 'failed' | 'expired' | 'past_due'), mapped onto the same
// 5-value status every other provider normalizes to. "pending" (created but
// awaiting the first payment to actually clear) is mapped to "past_due"
// rather than "active" — webhook-handler.ts only grants a paid tier for
// "active"/"trialing", so this keeps access from being granted before a
// payment has actually gone through. "on_hold" (grace period after a failed
// renewal) maps the same way, matching its own "past_due_ends_at" field.
function normalizeStatus(status: string): NormalizedSubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "paused":
      return "paused";
    case "pending":
    case "on_hold":
    case "past_due":
      return "past_due";
    case "cancelled":
    case "failed":
    case "expired":
    default:
      return "canceled";
  }
}

// Every field this provider reads is shared by all `subscription.*` webhook
// events (confirmed against the SDK's generated types in
// node_modules/dodopayments/resources/webhooks — every one of them types its
// `data` as the same underlying Subscription object, plus these two optional
// fields), so one shape covers every subscription event type without
// needing a per-event-type branch.
type DodoSubscriptionWebhookData = {
  subscription_id: string;
  status: string;
  product_id: string;
  previous_billing_date: string;
  customer: { customer_id: string };
  metadata?: Record<string, string | number | boolean>;
};

/**
 * Dodo Payments is a Merchant of Record with an official, fully-typed
 * TypeScript SDK (`dodopayments`) — verified against its bundled type
 * definitions rather than guessed. Webhook verification uses the Standard
 * Webhooks spec (the SDK's own `client.webhooks.unwrap`, built on the
 * `standardwebhooks` package) — the same spec Polar implements.
 */
export class DodoPaymentProvider implements PaymentProvider {
  private readonly client: DodoPayments;
  private readonly webhookKey: string;

  constructor(apiKey: string, webhookKey: string) {
    // Same "sandbox vs. live default" bug class hit twice already this
    // project (Paddle, then Polar) — explicit here rather than relying on
    // the SDK's own default, which is 'test_mode'.
    const environment = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode";
    this.client = new DodoPayments({ bearerToken: apiKey, environment });
    this.webhookKey = webhookKey;
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null> {
    let event: { type: string; data: unknown };
    try {
      event = await this.client.webhooks.unwrap(rawBody, {
        headers: Object.fromEntries(headers.entries()),
        key: this.webhookKey,
      });
    } catch {
      return null;
    }

    if (!event.type.startsWith("subscription.")) {
      return { kind: "ignored" };
    }

    const data = event.data as DodoSubscriptionWebhookData;
    const organizationIdRaw = data.metadata?.organizationId;

    return {
      kind: "subscription",
      data: {
        organizationId: typeof organizationIdRaw === "string" ? organizationIdRaw : null,
        externalCustomerId: data.customer.customer_id,
        externalSubscriptionId: data.subscription_id,
        status: normalizeStatus(data.status),
        priceId: data.product_id,
        currentPeriodStart: data.previous_billing_date ? new Date(data.previous_billing_date) : null,
      },
    };
  }

  async createCustomerPortalUrl(
    externalCustomerId: string,
    _externalSubscriptionId: string | null,
  ): Promise<string> {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const session = await this.client.customers.customerPortal.create(externalCustomerId, {
      return_url: `${appUrl}/billing`,
    });
    return session.link;
  }
}
