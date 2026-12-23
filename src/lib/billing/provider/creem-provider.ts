import { Creem, type SDKOptions } from "creem";
import { constructWebhookEventEntity, WebhookVerificationError } from "creem/webhooks";
import type { PaymentProvider, PaymentEvent, NormalizedSubscriptionStatus } from "./types";

function normalizeStatus(status: string): NormalizedSubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "paused":
      return "paused";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "scheduled_cancel":
    default:
      return "canceled";
  }
}

export class CreemPaymentProvider implements PaymentProvider {
  private readonly client: Creem;
  private readonly webhookSecret: string;

  constructor(apiKey: string, webhookSecret: string) {
    // SDKOptions.server defaults to "prod" if omitted — never trust that
    // default (same lesson as Paddle/Polar/Dodo earlier in this project).
    const server: SDKOptions["server"] =
      process.env.CREEM_ENVIRONMENT === "prod" ? "prod" : "test";
    this.client = new Creem({ apiKey, server });
    this.webhookSecret = webhookSecret;
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null> {
    let event: Awaited<ReturnType<typeof constructWebhookEventEntity>>;
    try {
      event = await constructWebhookEventEntity(rawBody, headers, { secret: this.webhookSecret });
    } catch (error) {
      if (error instanceof WebhookVerificationError) return null;
      throw error;
    }

    // A switch on the literal eventType (not .startsWith()) so TypeScript
    // actually narrows the discriminated union — "object"'s shape differs
    // per branch (and the UNKNOWN fallback variant has no "object" at all).
    switch (event.eventType) {
      case "subscription.active":
      case "subscription.trialing":
      case "subscription.canceled":
      case "subscription.scheduled_cancel":
      case "subscription.paid":
      case "subscription.expired":
      case "subscription.unpaid":
      case "subscription.update":
      case "subscription.past_due":
      case "subscription.paused":
        break;
      default:
        return { kind: "ignored" };
    }

    const subscription = event.object;
    const organizationIdRaw = subscription.metadata?.["organizationId"];

    return {
      kind: "subscription",
      data: {
        organizationId: typeof organizationIdRaw === "string" ? organizationIdRaw : null,
        externalCustomerId: subscription.customer.id,
        externalSubscriptionId: subscription.id,
        status: normalizeStatus(subscription.status),
        priceId: subscription.product.id,
        currentPeriodStart: subscription.currentPeriodStartDate ?? null,
      },
    };
  }

  async createCustomerPortalUrl(
    externalCustomerId: string,
    externalSubscriptionId: string | null,
  ): Promise<string> {
    const { customerPortalLink } = await this.client.customers.generateBillingLinks({
      customerId: externalCustomerId,
      subscriptionId: externalSubscriptionId ?? undefined,
    });
    return customerPortalLink;
  }
}
