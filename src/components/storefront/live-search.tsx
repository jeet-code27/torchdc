"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { rankEntries, type SearchEntry } from "@/lib/live-search";

/** The search index, loaded once per visit (the first time a search bar is used) */
let indexPromise: Promise<SearchEntry[]> | null = null;
function loadIndex(): Promise<SearchEntry[]> {
  if (!indexPromise) {
    indexPromise = fetch("/api/search-index")
      .then((r) => r.json())
      .then((d) => (Array.isArray(d.products) ? (d.products as SearchEntry[]) : []))
      .catch(() => {
        indexPromise = null; // try again next time
        return [];
      });
  }
  return indexPromise;
}

/** The search index once loaded (null before); starts loading when `load` is true */
export function useSearchIndex(load: boolean): SearchEntry[] | null {
  const [index, setIndex] = React.useState<SearchEntry[] | null>(null);
  React.useEffect(() => {
    if (!load || index) return;
    let alive = true;
    loadIndex().then((list) => {
      if (alive) setIndex(list);
    });
    return () => {
      alive = false;
    };
  }, [load, index]);
  return index;
}

const productHref = (slug: string) => `/product/${slug}`;

/**
 * Live search for a search bar (client site, Nov 30): results drop down after 2 letters, top 6 with photo, name,
 * short line and price, then "See all results". Arrow keys move, Enter opens the highlighted one, Esc closes.
 * Spread `inputProps` on the input and render `dropdown` inside the form.
 */
export function useLiveSearch(query: string, id: string) {
  const router = useRouter();
  const [focused, setFocused] = React.useState(false);
  const [closed, setClosed] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const index = useSearchIndex(focused);
  const q = query.trim();

  const all = React.useMemo(() => (index && q.length >= 2 ? rankEntries(index, q) : []), [index, q]);
  const hits = all.slice(0, 6);
  const open = focused && !closed && q.length >= 2 && index !== null;
  const boxId = `sdrop-${id}`;

  const close = () => {
    setClosed(true);
    setActive(-1);
  };

  const inputProps = {
    autoComplete: "off",
    "aria-controls": boxId,
    "aria-expanded": open,
    onFocus: () => {
      setFocused(true);
      setClosed(false);
    },
    onBlur: () => {
      // let a click on a result land first
      window.setTimeout(() => setFocused(false), 150);
    },
    onInput: () => {
      setClosed(false);
      setActive(-1);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!open || !hits.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((a) => (a + 1) % hits.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => (a - 1 + hits.length) % hits.length);
      } else if (e.key === "Enter" && active >= 0) {
        e.preventDefault();
        const slug = hits[active].s;
        close();
        router.push(productHref(slug));
      } else if (e.key === "Escape") {
        close();
      }
    },
  };

  const dropdown = open ? (
    <div className="sdrop" id={boxId} role="listbox" onMouseDown={(e) => e.preventDefault()}>
      {hits.length ? (
        <>
          {hits.map((p, i) => (
            <a
              key={p.s}
              className={`sdrop__row${i === active ? " is-on" : ""}`}
              role="option"
              aria-selected={i === active}
              href={productHref(p.s)}
              onClick={(e) => {
                e.preventDefault();
                close();
                router.push(productHref(p.s));
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.i} alt="" loading="lazy" />
              <span>
                <strong>{p.n}</strong>
                <small>{p.m}</small>
              </span>
              <b>{p.p}</b>
            </a>
          ))}
          <a
            className="sdrop__all"
            href={`/shop?q=${encodeURIComponent(q)}`}
            onClick={(e) => {
              e.preventDefault();
              close();
              router.push(`/shop?q=${encodeURIComponent(q)}`);
            }}
          >
            See all results for {"“"}
            {q}
            {"”"}
            {all.length > 6 ? ` (${all.length})` : ""}
          </a>
        </>
      ) : (
        <div className="sdrop__none">
          No matches for {"“"}
          {q}
          {"”"}. Try a strain name or a category.
        </div>
      )}
    </div>
  ) : null;

  return { inputProps, dropdown, close };
}
