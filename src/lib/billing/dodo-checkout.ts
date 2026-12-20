import DodoPayments from "dodopayments";

// Mirrors polar-checkout.ts/paystack-checkout.ts: creating a checkout needs a
// secret API key, so it has to run on the server — the checkout button goes
// through an API route rather than calling the SDK directly.
let client: DodoPayments | null = null;

function getClient() {
  if (client) return client;

  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  if (!apiKey) {
    throw new Error("DODO_PAYMENTS_API_KEY is not set. Add it to .env to enable Dodo Payments checkout.");
  }

  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode";
  client = new DodoPayments({ bearerToken: apiKey, environment });
  return client;
}

export function isDodoCheckoutConfigured(): boolean {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY);
}

/**
 * Creates a hosted checkout session for one recurring product and returns
 * the URL to redirect the buyer to. organizationId travels through
 * `metadata` (Dodo has no first-class "external customer ID" slot like
 * Polar's) and is read back out of the same field in dodo-provider.ts's
 * verifyWebhook.
 */
export async function createDodoCheckoutUrl(productId: string, organizationId: string): Promise<string> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const session = await getClient().checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity: 1 }],
    return_url: `${appUrl}/billing?checkout=success`,
    metadata: { organizationId },
  });
  if (!session.checkout_url) {
    throw new Error("Dodo Payments did not return a checkout URL.");
  }
  return session.checkout_url;
}
