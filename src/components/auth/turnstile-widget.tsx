"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
    };
  }
}

// Cloudflare Turnstile, explicit-render mode (rather than the auto-render
// data-sitekey div) so we get a token via callback to attach as the
// x-captcha-response header Better Auth's captcha plugin reads (see
// src/lib/auth.ts) — signUp.email's JSON body has no field for it.
export function TurnstileWidget({ onToken }: { onToken: (token: string | null) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  // Keeps the ref in sync without writing to it during render (the
  // render-purity rule flags that) — runs after every commit instead.
  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useEffect(() => {
    if (!scriptLoaded || !containerRef.current || !window.turnstile) return;
    window.turnstile.render(containerRef.current, {
      sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
      callback: (token) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(null),
      "error-callback": () => onTokenRef.current(null),
    });
  }, [scriptLoaded]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        async
        defer
        onLoad={() => setScriptLoaded(true)}
      />
      <div ref={containerRef} />
    </>
  );
}
