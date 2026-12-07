"use client";

import * as React from "react";
import Link from "next/link";
import { ShopSidebar } from "./shop-sidebar";
import { ShopCartSidebar } from "./shop-cart-sidebar";
import { ShopStickyCartBar } from "./shop-sticky-cart-bar";
import { FlowerTier, DEALS, WEIGHTS, inWakeWindow } from "@/lib/deals";
import { FaqSection } from "@/lib/category-content";
import { DEALS_FAQ, DEALS_INTRO } from "@/lib/deals-content";

const TIER_ORDER: FlowerTier[] = ["Midshelf", "Topshelf", "Exotic"];

type DealRow = { label: string; price: number; save: number };
type Card = { title: string; tag: string; desc: string; rows: DealRow[]; wake?: boolean };

/** Hour of the day in DC (0 to 23) */
function dcHour() {
  try {
    return parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(new Date()), 10) % 24;
  } catch {
    return 0;
  }
}

const noopSubscribe = () => () => {};

/**
 * Deals page, client site Nov 30 (deals.html + dealsPage() in site.js): category-style header, tier switch, deal cards
 * (Wake & Bake is its own card: on top and orange from 9AM to 12PM, at the bottom and grayed out the rest of the day),
 * then the Deals FAQ.
 */
export function DealsView({ h1 = "" }: { h1?: string }) {
  const [selectedTier, setSelectedTier] = React.useState<FlowerTier>("Midshelf");
  // DC-time Wake & Bake window, read after mount so server and client HTML match; refreshed every minute
  const [now, setNow] = React.useState<{ wakeOn: boolean; hour: number } | null>(null);
  React.useEffect(() => {
    const tick = () => setNow({ wakeOn: inWakeWindow(), hour: dcHour() });
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  const isBrowser = React.useSyncExternalStore(noopSubscribe, () => true, () => false);
  const wakeOn = Boolean(now?.wakeOn);

  const deal = DEALS[selectedTier];
  const weights = WEIGHTS[selectedTier];
  // Savings against the tier chart price per unit (same as the client deals page)
  const half = weights["14g"] || 0;
  const oz = weights["1 oz"] || 0;
  const shopHref = `/flowers?tier=${encodeURIComponent(selectedTier)}`;

  const cards: Card[] = [
    {
      title: "Bundle Deal",
      tag: "Most Popular",
      desc: `Mix any ${selectedTier} strains by the half ounce.`,
      rows: [2, 3, 4].map((k) => ({ label: `${k} Half Ounces`, price: deal.half[k], save: half * k - deal.half[k] })),
    },
    {
      title: "Stack & Save",
      tag: "Best Value",
      desc: "Stock up by the ounce and save more with every one.",
      rows: [2, 3, 4].map((k) => ({ label: `${k} oz`, price: deal.oz[k], save: oz * k - deal.oz[k] })),
    },
    {
      title: "The Half-Pound Haul",
      tag: "Biggest Savings",
      desc: `Half a pound of ${selectedTier} at our lowest price.`,
      rows: [{ label: "8 oz", price: deal.haul, save: oz * 8 - deal.haul }],
    },
  ];
  const wakeCard: Card = {
    title: "Wake & Bake",
    tag: wakeOn ? "On Now · Ends 12PM" : "9AM to 12PM",
    desc: `One ${selectedTier} half ounce, mornings only. Limit 1 per day.`,
    rows: [{ label: "1 Half Ounce", price: deal.wake, save: half ? half - deal.wake : 0 }],
    wake: true,
  };
  if (wakeOn) cards.unshift(wakeCard);
  else cards.push(wakeCard);

  return (
    <div className="shell">
      <ShopSidebar activeCategory="deals" />

      <main className="shell__main">
        <div className="pagehead">
          <div>
            <span data-nosnippet="" className="eyebrow catlabel">
              SAVE EVERY DAY
            </span>
            <h1>{h1 || "Daily Cannabis Deals"}</h1>
          </div>
        </div>
        <p className="catintro">{DEALS_INTRO}</p>

        <div className="seg seg--green seg--3 seg--top" role="tablist" aria-label="Flower tier">
          {TIER_ORDER.map((tier) => (
            <button
              key={tier}
              type="button"
              role="tab"
              aria-selected={selectedTier === tier}
              className={selectedTier === tier ? "is-on" : ""}
              onClick={() => setSelectedTier(tier)}
            >
              {tier}
            </button>
          ))}
        </div>

        <div className="dealcards">
          {cards.map((c) => {
            const wakeLive = c.wake && wakeOn;
            return (
              <div key={c.title} className={`dealcard${wakeLive ? " dealcard--wake" : ""}`}>
                <div className="dealcard__h">
                  <strong>{c.title}</strong>
                  <span className={`dealtag${wakeLive ? " dealtag--or" : ""}`}>{c.tag}</span>
                </div>
                <span className="muted">{c.desc}</span>
                {c.rows.map((r) => (
                  <div key={r.label} className="drow">
                    <span>
                      <strong>{r.label}</strong>
                      {r.save > 0 && <span className="ok">Save ${r.save}</span>}
                    </span>
                    <b>${r.price}</b>
                    {c.wake && !wakeOn ? (
                      <span className="drow__go drow__go--off" aria-hidden="true">
                        →
                      </span>
                    ) : (
                      <Link
                        className={`drow__go${c.wake ? " drow__go--or" : ""}`}
                        href={shopHref}
                        aria-label={c.wake ? `Pick a ${selectedTier} strain` : `Pick ${selectedTier} strains`}
                      >
                        →
                      </Link>
                    )}
                  </div>
                ))}
                {/* "today" before 9AM DC time, otherwise "tomorrow" (needs the browser clock) */}
                {c.wake && !wakeOn && isBrowser && now && (
                  <span className="muted dealcard__when">Opens at 9AM {now.hour < 9 ? "today" : "tomorrow"}</span>
                )}
              </div>
            );
          })}
        </div>

        <p className="fine center">Deals apply automatically in your cart when you add the matching flower.</p>

        <div className="dealfaq">
          <FaqSection title="Deals FAQ" items={DEALS_FAQ} headingId="deals-faq-h" />
        </div>
      </main>

      {/* ================= 3. DESKTOP RIGHT RAIL (Order Sidebar) ================= */}
      <ShopCartSidebar />

      <ShopStickyCartBar />
    </div>
  );
}
