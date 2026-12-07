'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AdminOrder } from './types';
import { toAdminOrder } from './map';
import { STATUS, saveErrorText } from './status';

type MenuItem = { id: string; name: string; image: string; subtitle: string; category: string; options: { label: string; price: number }[] };
type Added = { key: string; productId: string; name: string; image: string; weight: string; price: number; quantity: number };

const dollars = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const CATEGORY: Record<string, string> = {
  flowers: 'Flower',
  'pre-rolls': 'Pre-Rolls',
  disposables: 'Disposables',
  cartridges: 'Cartridges',
  concentrates: 'Concentrates',
  edibles: 'Edibles',
};

/**
 * "Edit items" screen (client request, Nov 30; mockup order-edit-simple.png): change quantities, remove (with undo),
 * add from the menu, optionally set the total by hand, and give a reason. Deals and the delivery fee are not recalculated.
 */
export default function OrderItemsEditor({
  order,
  onClose,
  onSaved,
}: {
  order: AdminOrder;
  onClose: () => void;
  onSaved: (order: AdminOrder) => void;
}) {
  const [qty, setQty] = useState<number[]>(() => order.items.map((i) => i.quantity));
  const [added, setAdded] = useState<Added[]>([]);
  const [totalInput, setTotalInput] = useState('');
  const [reason, setReason] = useState('');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fee = order.deliveryFee || 0;
  const before = order.total;
  const itemsBefore = order.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const itemsNow =
    order.items.reduce((s, i, k) => s + i.price * qty[k], 0) + added.reduce((s, a) => s + a.price * a.quantity, 0);
  const computed = itemsNow + fee;
  const typed = totalInput.trim() === '' ? null : Number(totalInput.replace(/[$,\s]/g, ''));
  const totalNow = typed !== null && Number.isFinite(typed) ? typed : computed;
  const changed = qty.some((q, k) => q !== order.items[k].quantity) || added.length > 0 || totalNow !== before;
  const lineCount = qty.filter((q) => q > 0).length + added.length;

  async function save() {
    setError(null);
    if (!reason.trim()) return setError('Add a reason for the change (it goes in the order history).');
    if (typed !== null && (!Number.isFinite(typed) || typed < 0)) return setError('Enter the total as a number, e.g. 160');
    if (!lineCount) return setError('An order needs at least one item. Cancel the order instead.');
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${order._id}/items`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantities: qty,
          added: added.map((a) => ({ productId: a.productId, weight: a.weight, quantity: a.quantity })),
          total: typed,
          reason: reason.trim(),
          updatedAt: order.updatedAt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not save');
      onSaved(toAdminOrder(data.order));
    } catch (err) {
      setError(saveErrorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#f5f5f4] font-[Jost,system-ui,sans-serif] text-[#0a0a0a] md:left-64">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col pb-32">
        <header className="flex items-center gap-3 border-b border-[#e7e5e4] bg-white px-4 py-4">
          <span className="text-xl font-bold">{order.orderNumber} · Editing</span>
          <span className="rounded-full bg-[#fff1e8] px-3 py-1 text-sm font-semibold text-[#c2410c]">{STATUS[order.orderStatus].label}</span>
        </header>

        <div className="flex flex-col gap-3 p-4">
          <section className="flex flex-col rounded-2xl border border-[#e7e5e4] bg-white p-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#f0efed] pb-3">
              <span className="text-base font-bold">Items</span>
              <span className="text-xs text-[#78716c]">Tap − + to change, × to remove</span>
            </div>

            {order.items.map((i, k) => (
              <Line
                key={`o-${k}`}
                name={i.name}
                sub={[i.tier, i.weight].filter(Boolean).join(' · ') || CATEGORY[i.category || ''] || ''}
                image={i.image}
                note={qty[k] === 0 ? 'Removed' : i.addedByStaff ? 'Added by staff' : ''}
                removed={qty[k] === 0}
                quantity={qty[k]}
                price={i.price * qty[k]}
                onQty={(q) => setQty((cur) => cur.map((x, j) => (j === k ? q : x)))}
                onRemove={() => setQty((cur) => cur.map((x, j) => (j === k ? 0 : x)))}
                onUndo={() => setQty((cur) => cur.map((x, j) => (j === k ? order.items[k].quantity : x)))}
              />
            ))}
            {added.map((a) => (
              <Line
                key={a.key}
                name={a.name}
                sub={a.weight}
                image={a.image}
                note="Added by staff"
                quantity={a.quantity}
                price={a.price * a.quantity}
                onQty={(q) =>
                  setAdded((cur) => (q === 0 ? cur.filter((x) => x.key !== a.key) : cur.map((x) => (x.key === a.key ? { ...x, quantity: q } : x))))
                }
                onRemove={() => setAdded((cur) => cur.filter((x) => x.key !== a.key))}
              />
            ))}

            <button
              type="button"
              onClick={() => setPicking(true)}
              className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#b9cdb8] text-[15px] font-semibold text-[#3f6e3f]"
            >
              + Add item from menu
            </button>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border border-[#e7e5e4] bg-white p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-base font-bold">Total</span>
              <span className="text-xs text-[#78716c]">{order.fulfillment === 'pickup' ? 'Cash at pickup' : 'Cash on delivery'}</span>
            </div>
            <Row label="Items" was={itemsBefore !== itemsNow ? itemsBefore : null} value={itemsNow} />
            {order.fulfillment === 'delivery' && <Row label="Delivery" value={fee} free={!fee} />}
            {!!order.discountAmount && (
              <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                This order had {dollars(order.discountAmount)} in deals{order.couponCode ? ` and coupon ${order.couponCode}` : ''}. Deals are not
                recalculated: set the total below if the customer should keep a discount.
              </p>
            )}
            <div className="flex items-baseline justify-between border-t border-[#f0efed] pt-3">
              <span className="text-lg font-bold">Order total</span>
              <span className="text-xl font-bold">
                {totalNow !== before && <span className="mr-2 font-normal text-[#a8a29e] line-through">{dollars(before)}</span>}
                {dollars(totalNow)}
              </span>
            </div>
            <label className="flex flex-col gap-1">
              <input
                inputMode="decimal"
                value={totalInput}
                onChange={(e) => setTotalInput(e.target.value)}
                placeholder={dollars(computed)}
                className="h-12 rounded-xl border border-[#d6d3d1] px-3 text-[15px]"
              />
              <span className="text-xs text-[#78716c]">Edit the total by hand if needed (for example, a $10 courtesy discount). Empty: items + delivery.</span>
            </label>
            <label className="flex flex-col gap-1">
              <input
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Pink Puffs out of stock, added 2 pre-rolls, $10 off"
                className="h-12 rounded-xl border border-[#d6d3d1] px-3 text-[15px]"
              />
              <span className="text-xs text-[#78716c]">Reason for the change (saved in the order history).</span>
            </label>
            {error && <p className="rounded-lg bg-[#fff1f2] px-3 py-2 text-sm text-[#be123c]">{error}</p>}
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e7e5e4] bg-white md:left-64">
        <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 px-4 pb-5 pt-3">
          <button type="button" onClick={onClose} disabled={saving} className="h-[52px] rounded-full bg-[#efedea] text-base font-semibold">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || !changed}
            className="h-[52px] rounded-full bg-[#3f6e3f] text-base font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {picking && (
        <MenuPicker
          onClose={() => setPicking(false)}
          onPick={(m, opt) => {
            setAdded((cur) => {
              const key = `${m.id}|${opt.label}`;
              const same = cur.find((x) => x.key === key);
              if (same) return cur.map((x) => (x.key === key ? { ...x, quantity: Math.min(99, x.quantity + 1) } : x));
              return [...cur, { key, productId: m.id, name: m.name, image: m.image, weight: opt.label, price: opt.price, quantity: 1 }];
            });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

function Line({
  name,
  sub,
  image,
  note,
  removed,
  quantity,
  price,
  onQty,
  onRemove,
  onUndo,
}: {
  name: string;
  sub: string;
  image?: string;
  note?: string;
  removed?: boolean;
  quantity: number;
  price: number;
  onQty: (q: number) => void;
  onRemove: () => void;
  onUndo?: () => void;
}) {
  return (
    <div className={`flex items-center gap-3 border-b border-[#f0efed] py-3 last:border-b-0 ${removed ? 'opacity-50' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img src={image} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-[#e7e5e4] object-cover" /> : <span className="h-12 w-12 shrink-0 rounded-lg border border-[#e7e5e4] bg-[#eef3ee]" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-semibold leading-snug">{name}</span>
        {sub && <span className="text-[13px] text-[#78716c]">{sub}</span>}
        {note && <span className={`text-[12px] ${removed ? 'text-[#dc6b4c]' : 'text-[#78716c]'}`}>{note}</span>}
      </div>
      <div className="flex h-10 shrink-0 items-center rounded-full border border-[#d6d3d1]">
        <button type="button" aria-label={`One less ${name}`} disabled={removed || quantity <= 1} onClick={() => onQty(quantity - 1)} className="h-10 w-9 text-lg font-bold text-[#3f6e3f] disabled:text-[#c7c3bf]">
          −
        </button>
        <span className="w-6 text-center text-[15px] font-semibold">{quantity}</span>
        <button type="button" aria-label={`One more ${name}`} disabled={removed || quantity >= 99} onClick={() => onQty(quantity + 1)} className="h-10 w-9 text-lg font-bold text-[#3f6e3f] disabled:text-[#c7c3bf]">
          +
        </button>
      </div>
      <span className="w-16 shrink-0 text-right text-[15px] font-semibold">{dollars(price)}</span>
      {removed && onUndo ? (
        <button type="button" aria-label={`Undo remove ${name}`} onClick={onUndo} className="h-10 w-8 shrink-0 text-lg text-[#dc6b4c]">
          ↺
        </button>
      ) : (
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="h-10 w-8 shrink-0 text-lg text-[#c2410c]">
          ×
        </button>
      )}
    </div>
  );
}

function Row({ label, value, was, free }: { label: string; value: number; was?: number | null; free?: boolean }) {
  return (
    <div className="flex justify-between text-[15px]">
      <span className="text-[#44403c]">{label}</span>
      <span>
        {was != null && <span className="mr-2 text-[#a8a29e] line-through">{dollars(was)}</span>}
        {free ? 'Free' : dollars(value)}
      </span>
    </div>
  );
}

/** "Add item from menu": search active products, then pick a size/weight (price from the product's current price) */
function MenuPicker({ onClose, onPick }: { onClose: () => void; onPick: (m: MenuItem, opt: { label: string; price: number }) => void }) {
  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<MenuItem | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/orders/menu')
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d.success) setMenu(d.menu);
        else setError(d.error || "Couldn't load the menu");
      })
      .catch(() => alive && setError("Couldn't load the menu"));
    return () => {
      alive = false;
    };
  }, []);

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (menu || []).filter((m) => {
      const hay = `${m.name} ${m.subtitle} ${CATEGORY[m.category] || m.category}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [menu, q]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl bg-white md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[#e7e5e4] p-3">
          {chosen ? (
            <button type="button" onClick={() => setChosen(null)} className="h-10 px-2 text-sm font-semibold text-[#3f6e3f]">
              ← Back
            </button>
          ) : null}
          <input
            autoFocus
            value={chosen ? chosen.name : q}
            readOnly={Boolean(chosen)}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search the menu"
            className="h-11 flex-1 rounded-xl border border-[#d6d3d1] px-3 text-[15px]"
          />
          <button type="button" onClick={onClose} aria-label="Close" className="h-10 w-10 text-xl text-[#78716c]">
            ×
          </button>
        </div>
        <div className="overflow-y-auto p-2">
          {error && <p className="p-3 text-sm text-[#be123c]">{error}</p>}
          {!menu && !error && <p className="p-3 text-sm text-[#78716c]">Loading menu…</p>}
          {menu && !chosen && shown.length === 0 && <p className="p-3 text-sm text-[#78716c]">No products match.</p>}
          {!chosen &&
            shown.slice(0, 60).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => (m.options.length === 1 ? onPick(m, m.options[0]) : setChosen(m))}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-[#f1f6f0]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.image} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[15px] font-semibold">{m.name}</span>
                  <span className="truncate text-xs text-[#78716c]">{m.subtitle || CATEGORY[m.category] || ''}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold">
                  {m.options.length > 1 ? 'from ' : ''}
                  {dollars(Math.min(...m.options.map((o) => o.price)))}
                </span>
              </button>
            ))}
          {chosen && (
            <div className="flex flex-col gap-2 p-2">
              <span className="text-sm text-[#78716c]">Pick a size</span>
              {chosen.options.map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => onPick(chosen, o)}
                  className="flex h-12 items-center justify-between rounded-xl border border-[#d6d3d1] px-4 text-[15px] font-semibold hover:bg-[#f1f6f0]"
                >
                  <span>{o.label || 'Standard'}</span>
                  <span>{dollars(o.price)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
