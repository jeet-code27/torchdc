import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { connectToDatabase } from "@/lib/db";
import { SeoSettings } from "@/models/SeoSettings";
import { SEO_PAGE_BY_KEY } from "@/lib/seo-pages";
import { siteCanonical } from "@/lib/canonical";

export { siteCanonical };

export const SEO_SETTINGS_TAG = "seo-settings";

export type PageSeoOverride = { title?: string; description?: string; noindex?: boolean; canonical?: string; h1?: string };
export type SeoSettingsData = {
  googleVerification: string;
  bingVerification: string;
  defaultShareImage: string;
  /** Google tag IDs, comma separated ("G-ABC123, AW-123") */
  analyticsIds: string;
  pages: Record<string, PageSeoOverride>;
};

const EMPTY: SeoSettingsData = { googleVerification: "", bingVerification: "", defaultShareImage: "", analyticsIds: "", pages: {} };

/** Admin › SEO settings, cached and refreshed the moment the admin saves (revalidateTag). */
export const getSeoSettings = unstable_cache(
  async (): Promise<SeoSettingsData> => {
    try {
      await connectToDatabase();
      const doc = await SeoSettings.findOne({ key: "default" }).lean();
      if (!doc) return EMPTY;
      const pages = doc.pages instanceof Map ? Object.fromEntries(doc.pages) : (doc.pages as Record<string, PageSeoOverride>) || {};
      return {
        googleVerification: doc.googleVerification || "",
        bingVerification: doc.bingVerification || "",
        defaultShareImage: doc.defaultShareImage || "",
        analyticsIds: doc.analyticsIds || "",
        pages,
      };
    } catch {
      // Database unreachable (e.g. at build time): the built-in titles still work
      return EMPTY;
    }
  },
  ["seo-settings"],
  { tags: [SEO_SETTINGS_TAG], revalidate: 3600 }
);

/**
 * Metadata for a page in the SEO page list: its built-in title/description, replaced by whatever
 * is set on Admin › SEO, plus "noindex" when the page is hidden from search.
 */
export async function pageMetadata(key: string, extra: Metadata = {}): Promise<Metadata> {
  const page = SEO_PAGE_BY_KEY[key];
  const override = (await getSeoSettings()).pages[key] || {};
  const title = override.title?.trim() || page?.title || "";
  const description = override.description?.trim() || page?.description || "";
  // Canonical: set on Admin › SEO, else the one the page passes, else the page's own URL
  const canonical = siteCanonical(override.canonical) || extra.alternates?.canonical || page?.path;
  return {
    ...extra,
    ...(canonical ? { alternates: { ...(extra.alternates || {}), canonical } } : {}),
    title: { absolute: title },
    description,
    openGraph: { ...(extra.openGraph || {}), title, description },
    ...(override.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** H1 set on Admin › SEO for a page ("" when not set: the page keeps its own heading). */
export async function pageH1(key: string): Promise<string> {
  return (await getSeoSettings()).pages[key]?.h1?.trim() || "";
}

/** Page keys hidden from search, for the sitemap. */
export async function noindexPaths(): Promise<Set<string>> {
  const pages = (await getSeoSettings()).pages;
  return new Set(
    Object.entries(pages)
      .filter(([, v]) => v?.noindex)
      .map(([k]) => SEO_PAGE_BY_KEY[k]?.path)
      .filter((p): p is string => Boolean(p))
  );
}

/** Torch's Google Analytics stream (torchdc.co), used when no ID is set on Admin › SEO */
export const DEFAULT_ANALYTICS_ID = "G-E96MLPWGY5";

/** Google tag IDs the website loads: the ones set on Admin › SEO, else Torch's stream */
export function analyticsIdsFor(settings: { analyticsIds?: string }): string[] {
  const ids = String(settings.analyticsIds || "").split(/[\s,]+/).filter(Boolean);
  return ids.length ? ids : [DEFAULT_ANALYTICS_ID];
}

/**
 * Google tag IDs as typed on Admin › SEO, cleaned: "G-XXXX", "GT-XXXX" or "AW-XXXX", upper case, at most 3.
 * The whole gtag snippet may be pasted; the IDs are picked out of it. Returns null when something isn't an ID.
 */
export function cleanAnalyticsIds(input: unknown): string[] | null {
  const raw = String(input ?? "").trim();
  if (!raw) return [];
  const found = raw.toUpperCase().match(/\b(?:G|GT|AW)-[A-Z0-9]{4,15}\b/g) || [];
  const ids = Array.from(new Set(found)).slice(0, 3);
  // Plain text (not a pasted snippet) must be only IDs
  if (!/<script|gtag/i.test(raw) && raw.split(/[\s,]+/).filter(Boolean).some((w) => !ids.includes(w.toUpperCase()))) return null;
  return ids.length ? ids : null;
}

/** "google-site-verification" tags are often pasted whole; keep only the content value. */
export function cleanVerification(input: string) {
  const v = String(input || "").trim();
  const m = v.match(/content=["']([^"']+)["']/i);
  return (m ? m[1] : v).replace(/^google-site-verification[=:]\s*/i, "").slice(0, 200);
}

type ItemSeo = { metaTitle?: string; metaDescription?: string; canonicalUrl?: string; metaRobotsIndex?: boolean; useCustom?: boolean } | null | undefined;

/**
 * A product's or category's own SEO fields, as the website should use them: title / description only
 * when "Use this title & description on the website" is on (older imported values stay unused),
 * a canonical only when it points at this site, and noindex when indexing is switched off.
 */
export function itemSeo(seo: ItemSeo) {
  const custom = Boolean(seo?.useCustom);
  const canonical = String(seo?.canonicalUrl || "").trim();
  return {
    title: custom ? seo?.metaTitle?.trim() || "" : "",
    description: custom ? seo?.metaDescription?.trim() || "" : "",
    canonical: custom ? siteCanonical(canonical) : "",
    noindex: seo?.metaRobotsIndex === false,
  };
}
