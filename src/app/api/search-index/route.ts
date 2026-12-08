import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Product } from "@/models/Product";
import { getShopProducts } from "@/lib/get-shop-products";
import { CATEGORY_H1 } from "@/lib/category-content";
import type { SearchEntry } from "@/lib/live-search";

// Products the search bars look through; rebuilt at most every 5 minutes
export const revalidate = 300;

const plain = (html: string) =>
  String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/** GET /api/search-index - every product on the menu with the text the live search matches */
export async function GET() {
  try {
    const products = await getShopProducts();
    await connectToDatabase();
    const docs = await Product.find({ isActive: true }).select("slug description shortDescription brand").lean();
    const text = new Map(docs.map((d) => [d.slug, `${plain(d.shortDescription || "")} ${plain(d.description || "").slice(0, 1500)} ${d.brand || ""}`]));

    const entries: SearchEntry[] = products.map((p) => {
      const cat = p.category || "";
      return {
        s: p.slug,
        n: p.name,
        m: p.subtitle || CATEGORY_H1[cat] || "",
        i: p.image,
        p: p.inStock === false ? "Sold Out" : `${p.hasOptions ? "from " : ""}$${p.price}`,
        t: [text.get(p.slug) || "", p.subtitle, p.strain, p.tier, cat, CATEGORY_H1[cat], cat === "flowers" ? "flower" : ""]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      };
    });
    return NextResponse.json({ products: entries });
  } catch (error) {
    console.error("GET /api/search-index error:", error);
    return NextResponse.json({ products: [] }, { status: 500 });
  }
}
