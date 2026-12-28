import { Creem, type SDKOptions } from "creem";

// Mirrors dodo-checkout.ts/polar-checkout.ts/paystack-checkout.ts: creating a
// checkout needs a secret API key, so it has to run on the server — the
// checkout button goes through an API route rather than calling the SDK
// directly.
let client: Creem | null = null;

function getClient() {
  if (client) return client;

  const apiKey = process.env.CREEM_API_KEY;
  if (!apiKey) {
    throw new Error("CREEM_API_KEY is not set. Add it to .env to enable Creem checkout.");
  }

  // SDKOptions.server defaults to "prod" if omitted — never trust that
  // default (same lesson as Paddle/Polar/Dodo earlier in this project).
  const server: SDKOptions["server"] = process.env.CREEM_ENVIRONMENT === "prod" ? "prod" : "test";
  client = new Creem({ apiKey, server });
  return client;
}

export function isCreemCheckoutConfigured(): boolean {
  return Boolean(process.env.CREEM_API_KEY);
}

/**
 * Creates a hosted checkout session for one recurring product and returns
 * the URL to redirect the buyer to. organizationId travels through
 * `metadata` (Creem has no first-class "external customer ID" slot to pass
 * in at checkout time) and is read back out of the same field in
 * creem-provider.ts's verifyWebhook.
 *
 * successPath defaults to the real paid-checkout return page; the
 * sign-up-tracking flow (src/app/welcome/page.tsx) passes "/welcome"
 * instead since there's no real purchase to land back on /billing for.
 */
export async function createCreemCheckoutUrl(
  productId: string,
  organizationId: string,
  successPath = "/billing?checkout=success",
): Promise<string> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const checkout = await getClient().checkouts.create({
    productId,
    successUrl: `${appUrl}${successPath}`,
    metadata: { organizationId },
  });
  if (!checkout.checkoutUrl) {
    throw new Error("Creem did not return a checkout URL.");
  }
  return checkout.checkoutUrl;
}
