import { createPolar, webhooks } from "@polar-sh/sdk/2026-10";
import type { PaymentProvider, PaymentEvent, NormalizedSubscriptionStatus } from "./types";

// Polar's own statuses (@polar-sh/sdk Subscription.status) are a superset of
// Outrun's NormalizedSubscriptionStatus — "incomplete"/"incomplete_expired"
// (checkout started but the first payment never completed) and "unpaid"
// (retries exhausted, access should already be gone) have no real-plan
// equivalent, so they fold into "canceled" rather than widening the shared
// union for states that never represent a plan a user should keep access to.
function normalizeStatus(status: string): NormalizedSubscriptionStatus {
  switch (status) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "past_due":
      return "past_due";
    case "paused":
      return "paused";
    default:
      return "canceled";
  }
}

const SUBSCRIPTION_EVENT_TYPES = new Set<string>([
  "subscription.created",
  "subscription.active",
  "subscription.updated",
  "subscription.cycled",
  "subscription.past_due",
  "subscription.paused",
  "subscription.resumed",
  "subscription.canceled",
  "subscription.uncanceled",
  "subscription.revoked",
]);

export class PolarPaymentProvider implements PaymentProvider {
  private readonly client: ReturnType<typeof createPolar>;
  private readonly webhookSecret: string;

  constructor(accessToken: string, webhookSecret: string) {
    this.client = createPolar({
      accessToken,
      environment:
        process.env.NEXT_PUBLIC_POLAR_ENVIRONMENT === "production" ? "production" : "sandbox",
    });
    this.webhookSecret = webhookSecret;
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null> {
    let event;
    try {
      event = await webhooks.validateEvent(
        rawBody,
        {
          "webhook-id": headers.get("webhook-id") ?? "",
          "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
          "webhook-signature": headers.get("webhook-signature") ?? "",
        },
        this.webhookSecret,
      );
    } catch (err) {
      if (err instanceof webhooks.PolarWebhookVerificationError) return null;
      // An unrecognized-but-correctly-signed event type (a newer event this
      // SDK version doesn't know about yet) — not a security rejection, just
      // nothing this build reads from.
      if (err instanceof webhooks.PolarWebhookUnknownTypeError) return { kind: "ignored" };
      throw err;
    }

    if (!SUBSCRIPTION_EVENT_TYPES.has(event.type)) {
      return { kind: "ignored" };
    }

    const data = event.data as {
      id: string;
      customer_id: string;
      status: string;
      product_id: string;
      current_period_start: string;
      customer?: { external_id?: string | null } | null;
    };

    return {
      kind: "subscription",
      data: {
        organizationId: data.customer?.external_id ?? null,
        externalCustomerId: data.customer_id,
        externalSubscriptionId: data.id,
        status: normalizeStatus(data.status),
        // Polar has no separate "price" concept — a Product carries its own
        // recurring price, so the product ID fills the same "which plan did
        // they buy" role src/lib/billing/plans.ts's planTierForPriceId
        // already maps a provider price/product ID back to a PlanTier.
        priceId: data.product_id ?? null,
        currentPeriodStart: data.current_period_start ? new Date(data.current_period_start) : null,
      },
    };
  }

  async createCustomerPortalUrl(
    externalCustomerId: string,
    _externalSubscriptionId: string | null,
  ): Promise<string> {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const session = await this.client.customerSessions.create({
      customer_id: externalCustomerId,
      return_url: `${appUrl}/billing`,
    });
    return session.customer_portal_url;
  }
}
