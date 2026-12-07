import { DEALS, WEIGHTS } from "@/lib/deals";
import type { Faq } from "@/lib/category-content";

/**
 * Deals page copy from the client site (build_deals(), Nov 30), word for word. Prices come from the deal and
 * weight tables, so the answers always match the cards. Browser-safe.
 */
export const DEALS_INTRO =
  "The best cannabis deals in DC, every day. Midshelf ounces start at $100, and our bundle deals save you more on half ounces and ounces. Deals apply automatically in your cart, with delivery across DC, Maryland and Virginia.";

const m = DEALS.Midshelf;
const t = DEALS.Topshelf;
const x = DEALS.Exotic;

export const DEALS_FAQ: Faq[] = [
  {
    q: "How do the deals work?",
    a: `Add matching flower to your cart and the discount applies automatically. The Bundle Deal covers 2 to 4 half ounces (Midshelf 2 for $${m.half[2]}), Stack & Save covers 2 to 4 ounces (Midshelf 2 oz for $${m.oz[2]}) and the Half-Pound Haul is 8 ounces. Every deal works the same on Midshelf, Topshelf and Exotic.`,
  },
  {
    q: "What is the cheapest ounce?",
    a: `A Midshelf ounce is $${WEIGHTS.Midshelf["1 oz"]}. Buy more and the price per ounce drops: 2 oz for $${m.oz[2]}, 3 oz for $${m.oz[3]}, 4 oz for $${m.oz[4]}, or 8 oz for $${m.haul} with the Half-Pound Haul. Topshelf ounces start at $${WEIGHTS.Topshelf["1 oz"]} and Exotic at $${WEIGHTS.Exotic["1 oz"]}.`,
  },
  {
    q: "When is Wake & Bake?",
    a: `Every day from 9AM to 12PM. Get one half ounce for $${m.wake} Midshelf, $${t.wake} Topshelf or $${x.wake} Exotic. Limit 1 per customer per day.`,
  },
  {
    q: "Can I mix strains?",
    a: `Yes. Mix any strains in the same tier, for example 2 different Midshelf half ounces for $${m.half[2]}. Strains from different tiers count toward separate deals.`,
  },
];
