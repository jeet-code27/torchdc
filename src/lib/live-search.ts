/**
 * Product search used by the search bars (live dropdown) and the /shop?q= results, the same as the client site
 * (score(), ranked() and matches() in site.js, Nov 30). Browser-safe.
 *
 * - Name matches rank first, then description / type / tier / category matches, then one-typo matches.
 * - One typo is forgiven in words of 4+ letters ("gumies" finds gummies).
 * - Shopper words are understood: weed/bud/eighth/ounce (flower), joint/preroll, vape/pen/cart, edible/gummy, dab/wax/rosin.
 */
export type SearchEntry = {
  /** product slug */
  s: string;
  /** name */
  n: string;
  /** short line under the name */
  m: string;
  /** image */
  i: string;
  /** price label, e.g. "$40" or "from $40" */
  p: string;
  /** everything else that can match, lowercased (description, type, tier, category...) */
  t: string;
};

const SYN: Record<string, string> = {
  weed: "flower",
  bud: "flower",
  buds: "flower",
  eighth: "flower",
  ounce: "flower",
  oz: "flower",
  zip: "flower",
  joint: "pre-roll",
  joints: "pre-roll",
  preroll: "pre-roll",
  prerolls: "pre-roll",
  vape: "disposable cartridge",
  vapes: "disposable cartridge",
  pen: "disposable cartridge",
  cart: "cartridge",
  carts: "cartridge",
  edible: "gummies chocolate edibles",
  gummy: "gummies",
  dab: "concentrate",
  dabs: "concentrate",
  wax: "concentrate",
  rosin: "concentrate",
};

/** w is in hay, or a word of hay is one edit away from w (words of 4+ letters) */
function near(w: string, hay: string): boolean {
  if (hay.includes(w)) return true;
  if (w.length < 4) return false;
  for (const x of hay.split(/[^a-z0-9]+/)) {
    if (!x || Math.abs(x.length - w.length) > 1) continue;
    let a = 0;
    let b = 0;
    let miss = 0;
    while (a < w.length && b < x.length) {
      if (w[a] === x[b]) {
        a++;
        b++;
        continue;
      }
      if (++miss > 1) break;
      if (w.length > x.length) a++;
      else if (x.length > w.length) b++;
      else {
        a++;
        b++;
      }
    }
    if (miss + (w.length - a) + (x.length - b) <= 1) return true;
  }
  return false;
}

/** 0 = no match; otherwise higher is better (3 per word in the name, 2 in the rest, 1 for a typo match) */
export function scoreEntry(e: { n: string; t: string }, q: string): number {
  const name = e.n.toLowerCase();
  const rest = e.t;
  let total = 0;
  for (const w of q.toLowerCase().split(/\s+/).filter(Boolean)) {
    let best = 0;
    for (const term of [w, ...(SYN[w] || "").split(" ").filter(Boolean)]) {
      if (name.includes(term)) best = Math.max(best, 3);
      else if (rest.includes(term)) best = Math.max(best, 2);
      else if (near(term, name) || near(term, rest)) best = Math.max(best, 1);
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

/** Matching entries, best first (ties keep the list order) */
export function rankEntries<T extends { n: string; t: string }>(list: T[], q: string): T[] {
  return list
    .map((e, i) => ({ e, s: scoreEntry(e, q), i }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.e);
}
