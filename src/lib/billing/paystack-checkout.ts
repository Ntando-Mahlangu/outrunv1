import { Paystack } from "@paystack/paystack-sdk";

// Mirrors polar-checkout.ts: checkout creation needs a secret key, so it has
// to run on the server, not in the browser. Unlike Polar (which has a
// first-class "external customer ID" that round-trips through every
// webhook), Paystack correlates a checkout back to our data purely through
// `metadata` — so organizationId is passed there and read back out of the
// same field in paystack-provider.ts's verifyWebhook.
let client: Paystack | null = null;

function getClient() {
  if (client) return client;

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("PAYSTACK_SECRET_KEY is not set. Add it to .env to enable Paystack checkout.");
  }

  client = new Paystack(secretKey);
  return client;
}

export function isPaystackCheckoutConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

/**
 * Creates a hosted checkout for one recurring plan and returns the URL to
 * redirect the buyer to. Fetches the plan's own amount from Paystack rather
 * than tracking it a second time in our own config — Paystack validates
 * that an `amount` passed alongside a `plan` code matches the plan's actual
 * price, so the plan itself is the one source of truth for it.
 */
export async function createPaystackCheckoutUrl(
  planCode: string,
  organizationId: string,
  email: string,
): Promise<string> {
  const paystack = getClient();

  const planResponse = await paystack.plan.fetch({ code: planCode });
  const planData = planResponse.data as { amount?: number } | undefined;
  if (typeof planData?.amount !== "number") {
    throw new Error(`Could not resolve the amount for Paystack plan ${planCode}.`);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const response = await paystack.transaction.initialize({
    email,
    amount: planData.amount,
    plan: planCode,
    callback_url: `${appUrl}/billing?checkout=success`,
    metadata: JSON.stringify({ organizationId }),
  });

  const data = response.data as { authorization_url?: string } | undefined;
  if (!data?.authorization_url) {
    throw new Error("Paystack did not return a checkout URL.");
  }
  return data.authorization_url;
}
