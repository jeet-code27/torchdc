import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Order, type IOrderItem } from "@/models/Order";
import { ActivityLog } from "@/models/ActivityLog";
import { orderNumberCandidates } from "@/lib/orders/order-number";
import { orderEditor } from "@/lib/orders/order-edit-access";
import { CartItemError, verifyCartItems } from "@/lib/verify-cart-items";

export const dynamic = "force-dynamic";

const EDITABLE = ["pending", "confirmed"];
const money = (n: number) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
const lineName = (i: { name: string; weight?: string }) => `${i.name}${i.weight ? ` ${i.weight}` : ""}`;

/**
 * PUT /api/admin/orders/[id]/items - staff change the items of a New or Confirmed order (client request, Nov 30).
 * Body: {
 *   quantities: number[]                         new quantity for each current line, in order (0 removes it)
 *   added: { productId, weight, quantity }[]     items picked from the menu (priced like checkout)
 *   total?: number | null                        set by hand; empty = items + delivery fee
 *   reason: string                               required, saved in the order history
 *   updatedAt: string                            the order version the screen was showing
 * }
 * Deals and the delivery fee are not recalculated, stock is not changed and the customer is not messaged.
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await orderEditor();
  if (!user) return NextResponse.json({ success: false, error: "Forbidden: Missing orders edit permission" }, { status: 403 });

  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = String(body.reason ?? "").trim().slice(0, 300);
    if (!reason) return NextResponse.json({ success: false, error: "Add a reason for the change" }, { status: 400 });

    await connectToDatabase();
    let order = mongoose.Types.ObjectId.isValid(id) ? await Order.findById(id) : null;
    if (!order) order = await Order.findOne({ orderNumber: { $in: orderNumberCandidates(decodeURIComponent(id)) } });
    if (!order) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });

    if (!EDITABLE.includes(order.orderStatus)) {
      return NextResponse.json(
        { success: false, error: "Items can only be changed while the order is New or Confirmed" },
        { status: 409 }
      );
    }
    if (body.updatedAt && new Date(body.updatedAt).getTime() !== new Date(order.updatedAt).getTime()) {
      return NextResponse.json(
        { success: false, error: "This order was changed by someone else. Reload it and try again." },
        { status: 409 }
      );
    }

    const current: IOrderItem[] = order.items.map((i) => (typeof (i as unknown as { toObject?: () => IOrderItem }).toObject === "function" ? (i as unknown as { toObject: () => IOrderItem }).toObject() : i));
    const qty: unknown[] = Array.isArray(body.quantities) ? body.quantities : [];
    if (qty.length !== current.length) {
      return NextResponse.json({ success: false, error: "The item list is out of date. Reload the order." }, { status: 409 });
    }
    const kept: IOrderItem[] = [];
    const notes: string[] = [];
    current.forEach((item, k) => {
      const q = Math.min(99, Math.max(0, Math.floor(Number(qty[k]) || 0)));
      if (q === 0) notes.push(`removed ${lineName(item)}`);
      else {
        if (q !== item.quantity) notes.push(`${lineName(item)} ${item.quantity} → ${q}`);
        kept.push({ ...item, quantity: q });
      }
    });

    const addedIn = (Array.isArray(body.added) ? body.added : []).slice(0, 30);
    let added: IOrderItem[] = [];
    if (addedIn.length) {
      try {
        const priced = await verifyCartItems(
          addedIn.map((a: { productId?: unknown; weight?: unknown; quantity?: unknown }) => ({
            id: String(a?.productId || ""),
            weight: String(a?.weight || ""),
            quantity: Number(a?.quantity) || 1,
          }))
        );
        added = priced.map((p) => ({ ...p, addedByStaff: true }));
      } catch (err) {
        const msg = err instanceof CartItemError ? err.message : "Couldn't add that item";
        return NextResponse.json({ success: false, error: msg }, { status: 400 });
      }
      for (const a of added) notes.push(`added ${a.quantity}× ${lineName(a)}`);
    }

    const items = [...kept, ...added];
    if (!items.length) {
      return NextResponse.json({ success: false, error: "An order needs at least one item. Cancel the order instead." }, { status: 400 });
    }
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const fee = Number(order.deliveryFee) || 0;
    let total = subtotal + fee;
    if (body.total !== null && body.total !== undefined && String(body.total).trim() !== "") {
      const t = Number(String(body.total).replace(/[$,\s]/g, ""));
      if (!Number.isFinite(t) || t < 0 || t > 100000) {
        return NextResponse.json({ success: false, error: "Enter the total as a number, e.g. 160" }, { status: 400 });
      }
      total = Math.round(t * 100) / 100;
    }
    const before = Number(order.total) || 0;
    if (!notes.length && total === before) {
      return NextResponse.json({ success: false, error: "Nothing changed" }, { status: 400 });
    }

    const now = new Date();
    if (!order.originalItems || !order.originalItems.length) {
      order.originalItems = current;
      order.originalTotal = before;
    }
    order.items = items;
    order.subtotal = subtotal;
    // Deals are not recalculated: the amount to collect is the total above
    order.discountAmount = 0;
    order.dealsBreakdown = [];
    order.total = total;
    order.itemsEditedAt = now;
    order.history = [
      ...(order.history || []),
      {
        at: now,
        label: `Items edited by ${user.name || "Admin"}: ${money(before)} → ${money(total)}. Reason: ${reason}${notes.length ? ` (${notes.join("; ")})` : ""}`,
      },
    ];
    await order.save();

    try {
      await ActivityLog.create({
        action: "order.items_edit",
        description: `${order.orderNumber}: items edited, ${money(before)} → ${money(total)}. Reason: ${reason}`,
        actor: { userId: user.userId, name: user.name || "Admin", email: user.email || "unknown", role: user.role || "admin" },
        entityType: "order",
        entityId: String(order._id),
        metadata: { before, after: total, changes: notes },
      });
    } catch (err) {
      console.error("[orders] activity log failed", err);
    }

    return NextResponse.json({ success: true, order: order.toObject() });
  } catch (error) {
    console.error("PUT /api/admin/orders/[id]/items error:", error);
    return NextResponse.json({ success: false, error: "Couldn't save the changes" }, { status: 500 });
  }
}
