import type { Metadata } from "next";
import { DealsView } from "@/components/storefront/deals-view";
import { pageMetadata, pageH1 } from "@/lib/seo-settings";
import { faqPageLd } from "@/lib/category-content";
import { jsonLd } from "@/lib/business-schema";
import { DEALS_FAQ } from "@/lib/deals-content";

// Title and description: built-in default (src/lib/seo-pages.ts) or the one set on Admin › SEO
export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata("deals");
}

export const revalidate = 60;

export default async function DealsPage() {
  return (
    <>
      {/* Deals FAQ schema in the server HTML (client site, Nov 30) */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPageLd(DEALS_FAQ)) }} />
      <DealsView h1={await pageH1("deals")} />
    </>
  );
}
