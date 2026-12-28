import * as cheerio from "cheerio";
import { assertPubliclyRoutableUrl } from "@/lib/security/ssrf";
import { fetchHtml } from "@/lib/seo/crawl";

const EMAIL_PATTERN = /[a-zA-Z0-9][a-zA-Z0-9._%+-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*\.[a-zA-Z]{2,}/;

/**
 * Split out from the fetch, same reasoning as crawl.ts's
 * parseWebsiteSignals: testable against fixture HTML without a network
 * call.
 */
export function extractEmail(html: string): string | null {
  const $ = cheerio.load(html);

  const mailtoHref = $('a[href^="mailto:"]').first().attr("href");
  if (mailtoHref) {
    const address = decodeURIComponent(mailtoHref.slice("mailto:".length).split("?")[0] ?? "").trim();
    if (address) return address;
  }

  // Regex over visible text only, not raw HTML — avoids false positives
  // like a retina image filename ("logo@2x.png") that only appears in an
  // attribute, never in rendered text.
  const match = $("body").text().match(EMAIL_PATTERN);
  return match ? match[0] : null;
}

async function tryFetchAndExtract(url: string): Promise<string | null> {
  try {
    assertPubliclyRoutableUrl(url);
    const html = await fetchHtml(url);
    return extractEmail(html);
  } catch {
    return null;
  }
}

/**
 * docs/outrun/06/07 — finds a business's publicly listed contact email
 * by scraping their own website (homepage, then a single /contact
 * fallback): a mailto: link if present, else a plain email address in
 * the visible page text. Returns null on any failure (unreachable site,
 * blocked by the SSRF guard, or genuinely no email found) — all three
 * look the same to the caller: there's nothing to show.
 */
export async function findContactEmail(website: string): Promise<string | null> {
  const homepageEmail = await tryFetchAndExtract(website);
  if (homepageEmail) return homepageEmail;

  let origin: string;
  try {
    origin = new URL(website).origin;
  } catch {
    return null;
  }
  return tryFetchAndExtract(`${origin}/contact`);
}
