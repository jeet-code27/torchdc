import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Product } from "@/models/Product";
import { getShopProducts } from "@/lib/get-shop-products";
import { weightOptions } from "@/lib/deals";
import { orderEditor } from "@/lib/orders/order-edit-access";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/orders/menu - active products with their sizes and current prices, for "Add item from menu"
 * when staff edit an order. Prices follow checkout: tiered flowers from the tier chart, others from their variants.
 */
export async function GET() {
  const user = await orderEditor();
  if (!user) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  try {
    const products = await getShopProducts();
    await connectToDatabase();
    const docs = await Product.find({ isActive: true }).select("slug price variants").lean();
    const bySlug = new Map(docs.map((d) => [d.slug, d]));

    const menu = products.filter((p) => p.inStock !== false).map((p) => {
      const tierName = p.tier === "exotic" ? "Exotic" : p.tier === "topshelf" ? "Topshelf" : p.tier === "midshelf" ? "Midshelf" : "";
      const weights = tierName ? weightOptions(tierName) : null;
      const doc = bySlug.get(p.slug);
      const variants = (doc?.variants || []).filter((v) => typeof v.price === "number" && v.price >= 0 && v.inStock !== false);
      const options = weights
        ? weights.map((w) => ({ label: w.label, price: w.price }))
        : variants.length
        ? [...variants].sort((a, b) => a.price - b.price).map((v) => ({ label: v.name, price: v.price }))
        : [{ label: "", price: Number(doc?.price ?? p.price) || 0 }];
      return { id: p.id, name: p.name, image: p.image, subtitle: p.subtitle || "", category: p.category || "", options };
    });
    return NextResponse.json({ success: true, menu });
  } catch (error) {
    console.error("GET /api/admin/orders/menu error:", error);
    return NextResponse.json({ success: false, error: "Couldn't load the menu" }, { status: 500 });
  }
}
