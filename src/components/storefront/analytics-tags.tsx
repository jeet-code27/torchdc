"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Google Analytics (Google tag), with the IDs set on Admin › SEO. Loaded after the page is interactive and
 * never on the admin pages. Page changes inside the site are counted by GA4's enhanced measurement
 * (browser history events), which is on by default.
 */
export function AnalyticsTags({ ids }: { ids: string[] }) {
  const pathname = usePathname() || "";
  if (!ids.length || pathname.startsWith("/admin")) return null;
  const config = ids.map((id) => `gtag('config', ${JSON.stringify(id)});`).join("\n");
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`} strategy="afterInteractive" />
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
${config}`}
      </Script>
    </>
  );
}
