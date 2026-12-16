import { createPolar } from "@polar-sh/sdk/2026-10";

// Deliberately separate from provider/polar-provider.ts's PolarPaymentProvider
// class, mirroring how Paddle's checkout (components/billing/checkout-button.tsx)
// has never gone through the PaymentProvider abstraction either — see
// provider/types.ts's header comment: checkout is explicitly NOT abstracted,
// since every processor's flow is fundamentally different. Polar's difference
// from Paddle here is bigger than UI: creating a checkout needs a SECRET
// organization access token (never exposed to the browser), so unlike
// Paddle.js's client-side overlay, this has to run on the server — the
// checkout button calls an API route, not the Polar SDK directly.
let client: ReturnType<typeof createPolar> | null = null;

function getClient() {
  if (client) return client;

  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is not set. Add it to .env to enable Polar checkout.");
  }

  client = createPolar({
    accessToken,
    environment:
      process.env.NEXT_PUBLIC_POLAR_ENVIRONMENT === "production" ? "production" : "sandbox",
  });
  return client;
}

export function isPolarCheckoutConfigured(): boolean {
  return Boolean(process.env.POLAR_ACCESS_TOKEN);
}

/**
 * Creates a hosted checkout session for one product and returns the URL to
 * redirect the buyer to. `organizationId` becomes the Polar customer's
 * external_id (see docs.polar.sh "Correlate customers with stable external
 * IDs") so the subscription webhook can resolve back to an Outrun
 * organization with no extra metadata round-trip.
 */
export async function createPolarCheckoutUrl(
  productId: string,
  organizationId: string,
): Promise<string> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const checkout = await getClient().checkouts.create({
    products: [productId],
    external_customer_id: organizationId,
    success_url: `${appUrl}/billing?checkout=success`,
    return_url: `${appUrl}/billing/plans`,
  });
  return checkout.url;
}
