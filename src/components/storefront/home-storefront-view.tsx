"use client";

import { useLiveSearch } from "./live-search";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/cart-context";
import { ShopSidebar } from "./shop-sidebar";
import { ShopCartSidebar } from "./shop-cart-sidebar";
import { ShopStickyCartBar } from "./shop-sticky-cart-bar";
import { ShopProduct, ShopProductCard } from "./shop-product-card";
import { StoreHeroCarousel } from "./store-hero-carousel";
import { FaqSection } from "@/lib/category-content";
import { DEFAULT_HOME_COPY, type HomeCopy } from "@/lib/home-content";
import { MobileCategoryGrid } from "./mobile-category-grid";
import { DeliverySteps } from "./delivery-steps";
import { HomeNeighborhoodTabs } from "./location-lists";


interface HomeStorefrontViewProps {
  products: ShopProduct[];
  /** H1 (Admin › SEO), intro, fact chips and FAQ (Admin › Pages) */
  copy?: HomeCopy;
}

const withBadge = (p: ShopProduct, badge: string): ShopProduct =>
  badge && !p.badge ? { ...p, badge } : p;

const noopSubscribe = () => () => {};

export function HomeStorefrontView({ products, copy = DEFAULT_HOME_COPY }: HomeStorefrontViewProps) {
  const router = useRouter();
  const { fulfillment, setFulfillment } = useCart();
  const [searchQuery, setSearchQuery] = React.useState("");
  const live = useLiveSearch(searchQuery, "home");

  // Group products by category - Exactly 4 client Best Sellers
  const bestSellers = React.useMemo(() => {
    const TARGET_SLUGS = [
      "strawberry-cough-sativa",
      "clarity-full-spectrum-cannabis-infused-gummies-strawberry-kiwi",
      "2g-plume-ghost-drank-phantom-fuel-x-trop-pop",
      "top-shelf-1g-pre-rolls",
    ];
    const ordered: ShopProduct[] = [];
    for (const slug of TARGET_SLUGS) {
      const found = products.find((p) => p.slug === slug);
      if (found) {
        ordered.push({ ...found, isBestSeller: true });
      }
    }
    if (ordered.length > 0) return ordered;
    return products.filter((p) => p.isBestSeller).slice(0, 4);
  }, [products]);

  // Group products by category - Exactly 4 client New Arrivals
  const newArrivals = React.useMemo(() => {
    const TARGET_SLUGS = [
      "bubba-kush-indica",
      "mixed-fruit-rocket-gummies-500mg-10ct",
      "2g-plume-the-hills-blackwater-x-lushberry",
      "jeeter-bananaconda-enhanced-1g-pre-roll-indica",
    ];
    const ordered: ShopProduct[] = [];
    for (const slug of TARGET_SLUGS) {
      const found = products.find((p) => p.slug === slug);
      if (found) {
        ordered.push({ ...found, isNewArrival: true, badge: "New" });
      }
    }
    if (ordered.length > 0) return ordered;
    return products.filter((p) => p.isNewArrival).slice(0, 4);
  }, [products]);

  const flowers = React.useMemo(() => {
    const list = products.filter((p) => p.category === "flowers");
    return list.length > 0 ? list.slice(0, 6) : products.slice(0, 6);
  }, [products]);

  const preRolls = React.useMemo(() => {
    const list = products.filter((p) => p.category === "pre-rolls");
    return list.length > 0 ? list.slice(0, 6) : products.slice(2, 8);
  }, [products]);

  const disposables = React.useMemo(() => {
    const list = products.filter((p) => p.category === "disposables");
    return list.length > 0 ? list.slice(0, 6) : products.slice(1, 7);
  }, [products]);

  // Shown only when some are in stock
  const cartridges = React.useMemo(() => products.filter((p) => p.category === "cartridges").slice(0, 6), [products]);

  const concentrates = React.useMemo(() => {
    const list = products.filter((p) => p.category === "concentrates");
    return list.length > 0 ? list.slice(0, 6) : products.slice(0, 6);
  }, [products]);

  const edibles = React.useMemo(() => {
    const list = products.filter((p) => p.category === "edibles");
    return list.length > 0 ? list.slice(0, 6) : products.slice(3, 9);
  }, [products]);


  const isBrowser = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  // Desktop shows 6 (two even rows of 3): the flagged products first, then other products with no badge,
  // and never the same product in both sections (client site fill(), Nov 29)
  const [best6, new6] = React.useMemo(() => {
    const plain = (p: ShopProduct): ShopProduct => ({ ...p, isBestSeller: false, isNewArrival: false, badge: undefined });
    const fill = (list: ShopProduct[], skip: ShopProduct[]) => {
      const taken = new Set([...list, ...skip].map((p) => p.id));
      return [...list, ...products.filter((p) => !taken.has(p.id)).map(plain)].slice(0, 6);
    };
    const best = fill(bestSellers, newArrivals);
    return [best, fill(newArrivals, best)];
  }, [products, bestSellers, newArrivals]);
  const flagged = React.useMemo(() => new Set([...bestSellers, ...newArrivals].map((p) => p.id)), [bestSellers, newArrivals]);

  // Desktop sections, same order as the client site: Best Sellers, New Arrivals, then each category
  const desktopSections = [
    { id: "best", title: "Best Sellers", list: best6, badge: "Best Seller", href: "/shop?category=best-sellers" },
    { id: "new", title: "New Arrivals", list: new6, badge: "New", href: "/shop?category=new-arrivals" },
    { id: "flowers", title: "Flower", list: flowers, badge: "", href: "/flowers" },
    { id: "pre-rolls", title: "Pre-Rolls", list: preRolls, badge: "", href: "/product-category/pre-rolls" },
    { id: "disposables", title: "Disposables", list: disposables, badge: "", href: "/product-category/disposables" },
    { id: "cartridges", title: "Cartridges", list: cartridges, badge: "", href: "/product-category/cartridges" },
    { id: "concentrates", title: "Concentrates", list: concentrates, badge: "", href: "/product-category/concentrates" },
    { id: "edibles", title: "Edibles", list: edibles, badge: "", href: "/product-category/edibles" },
  ];

  const handleMobileSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="shell">
      {/* 1. Left Menu Navigation */}
      <ShopSidebar scrollLinks={true} />

      {/* 2. Main Column */}
      <main className="shell__main">
        {/* Mobile Search Input */}
        <form className="search" role="search" onSubmit={handleMobileSearch}>
          <label htmlFor="mobile-q" className="sr-only">
            Search the menu
          </label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4F5A50" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id="mobile-q"
            name="q"
            type="search"
            placeholder="What are you looking for today?"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            {...live.inputProps}
          />
          {live.dropdown}
        </form>

        {/* Hero Banner Carousel */}
        <StoreHeroCarousel />

        {/* Order mode (Delivery vs Pickup). Hidden on desktop by client CSS (>= 1100px) */}
        <div className="orderbtns">
          <button
            type="button"
            className={`pill ${fulfillment === "delivery" ? "pill--green" : "pill--black"}`}
            onClick={() => setFulfillment("delivery")}
          >
            Delivery
          </button>
          <button
            type="button"
            className={`pill ${fulfillment === "pickup" ? "pill--green" : "pill--black"}`}
            onClick={() => setFulfillment("pickup")}
          >
            Pickup
          </button>
        </div>

        {/* Shop By Category */}
        <MobileCategoryGrid />

        <DeliverySteps />

        {/* Mobile / tablet rails (full-bleed horizontal scroll), same order as the client site */}
        <section className="sec" aria-labelledby="best-h">
          <div className="sec__head">
            <h2 id="best-h">Best Sellers</h2>
            <Link href="/shop?category=best-sellers">See all</Link>
          </div>
        </section>
        <div className="rail">
          {bestSellers.map((p) => (
            <ShopProductCard key={`m-${p.id}`} product={withBadge(p, "Best Seller")} />
          ))}
        </div>

        <section className="sec" aria-labelledby="new-h">
          <div className="sec__head">
            <h2 id="new-h">New Arrivals</h2>
            <Link href="/shop?category=new-arrivals">See all</Link>
          </div>
        </section>
        <div className="rail">
          {newArrivals.map((p) => (
            <ShopProductCard key={`m-${p.id}`} product={withBadge(p, "New")} />
          ))}
        </div>

        {/* Delivery areas grouped by state (one block; client CSS lays it out for mobile and desktop) */}

        {/* Desktop sections (shown >= 1100px by client CSS), ids match the left menu */}
        <div className="dsecs">
          {desktopSections
            // Best Sellers / New Arrivals are already in the page as the phone rails above; their desktop copies
            // are added in the browser, like the client site, so each heading is in the page source once (spec 1.6)
            .filter((sec) => sec.list.length > 0 && (isBrowser || (sec.id !== "best" && sec.id !== "new")))
            .map((sec) => (
              <section key={sec.id} className="dsec" id={sec.id}>
                <div className="sec__head">
                  <h2>{sec.title}</h2>
                  <Link href={sec.href}>See all</Link>
                </div>
                <div className="grid grid--3">
                  {sec.list.slice(0, 6).map((p) => (
                    <ShopProductCard
                      key={`d-${p.id}`}
                      product={(sec.id === "best" || sec.id === "new") && !flagged.has(p.id) ? p : withBadge(p, sec.badge)}
                    />
                  ))}
                </div>
              </section>
            ))}
        </div>

        {/* Client site, Nov 29: About Torch (the page's H1) → We Deliver to Your Neighborhood → FAQ, at the bottom */}
        <div className="dinfo dinfo--faq">
          <section className="about">
            <span data-nosnippet="" className="about__eyebrow">
              ABOUT TORCH
            </span>
            <h1>{copy.h1}</h1>
            {/* Paragraphs as HTML (links allowed); display: contents keeps them direct children for the client CSS */}
            <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: copy.introHtml }} />
          </section>
          <HomeNeighborhoodTabs />
          <FaqSection title="Frequently Asked Questions" items={copy.faq} />
        </div>
      </main>

      {/* 3. Right Cart Column */}
      <ShopCartSidebar />

      {/* 4. Mobile Floating Cart Bar */}
      <ShopStickyCartBar />
    </div>
  );
}
