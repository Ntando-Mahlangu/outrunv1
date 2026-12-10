import Script from "next/script";

// Google Analytics 4 and/or Google Ads conversion linking, loaded site-wide
// so the funnel from landing page through paywall is actually visible — see
// docs/outrun/15 "OBSERVABILITY". Either env var alone is enough to enable
// tracking (e.g. Ads-only conversion tracking with no GA4 property at all);
// renders nothing when neither is set, so local/staging environments stay
// silent by default. src/proxy.ts only loosens the CSP for these Google
// domains under the same condition.
export function AnalyticsScripts({ nonce }: { nonce: string }) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const adsId = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
  if (!measurementId && !adsId) return null;

  // gtag.js needs a loader ID in its script URL; either ID works as the
  // loader, then every configured ID below is linked via its own
  // gtag('config', ...) call.
  const loaderId = measurementId ?? adsId;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${loaderId}`}
        strategy="afterInteractive"
        nonce={nonce}
      />
      <Script id="ga4-init" strategy="afterInteractive" nonce={nonce}>
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){ window.dataLayer.push(arguments); }
          window.gtag = gtag;
          gtag('js', new Date());
          ${measurementId ? `gtag('config', '${measurementId}');` : ""}
          ${adsId ? `gtag('config', '${adsId}');` : ""}
        `}
      </Script>
    </>
  );
}
