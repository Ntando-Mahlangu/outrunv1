"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";

export function AcceptTermsForm() {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError("Please agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }
    setError(null);
    setIsSubmitting(true);

    const res = await fetch("/api/auth/accept-terms", { method: "POST" });

    if (!res.ok) {
      setIsSubmitting(false);
      setError("Something went wrong — please try again.");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormError message={error} />
      <label className="flex items-start gap-2 text-xs text-[var(--color-text-secondary)]">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 size-3.5 shrink-0 accent-[var(--color-accent)]"
        />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="text-[var(--color-accent-text)] underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="text-[var(--color-accent-text)] underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      <Button type="submit" className="w-full" disabled={isSubmitting || !agreed}>
        {isSubmitting ? "Saving…" : "Accept and continue"}
      </Button>
    </form>
  );
}
