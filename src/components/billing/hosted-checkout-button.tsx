"use client";

// Used for both Polar and Paystack — their checkouts are both a hosted
// redirect page, not an in-page overlay like Paddle's (checkout-button.tsx's
// Paddle equivalent calls Paddle.js directly instead, since Paddle's
// checkout needs no server round trip). Creating either one needs a secret
// key, so this just asks the server (/api/billing/checkout, which branches
// on whichever provider is actually active) to create a session and
// navigates the whole page there — same pattern manage-billing-button.tsx
// already uses for the customer portal.

import { useState } from "react";
import type { PlanTier } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";

export function HostedCheckoutButton({
  planTier,
  planName,
}: {
  planTier: PlanTier;
  planName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleClick() {
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Checkout is not available right now.");
      window.location.href = body.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout is not available right now.");
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <FormError message={error} />
      <Button onClick={handleClick} disabled={isLoading}>
        {isLoading ? "Loading…" : `Upgrade to ${planName}`}
      </Button>
    </div>
  );
}
