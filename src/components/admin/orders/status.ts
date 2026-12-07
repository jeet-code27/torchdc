import type { AdminOrder, OrderStatus } from './types';

/** GG1 palette: grey while in the shop, sage once it's moving, dark sage when done. */
export const STATUS: Record<
  OrderStatus,
  { label: string; badge: string; next?: OrderStatus; actionLabel?: string; bulkLabel?: string; actionClass?: string }
> = {
  pending: {
    label: 'Pending',
    badge: 'bg-[#f4f4f5] text-[#52525b] border border-[#e4e4e7]',
    next: 'confirmed',
    actionLabel: 'Confirm order',
    bulkLabel: 'Confirm',
    actionClass: 'bg-[#71717a] text-white',
  },
  confirmed: {
    label: 'Confirmed',
    badge: 'bg-[#e4e4e7] text-[#3f3f46]',
    next: 'out_for_delivery',
    actionLabel: 'Send out',
    bulkLabel: 'Send out',
    actionClass: 'bg-[#4f7a52] text-white',
  },
  out_for_delivery: {
    label: 'Out for delivery',
    badge: 'bg-[#dfeadb] text-[#3f5e3c]',
    next: 'completed',
    actionLabel: 'Delivered & paid',
    bulkLabel: 'Mark delivered & paid',
    actionClass: 'bg-[#2a4a2d] text-white',
  },
  completed: { label: 'Completed', badge: 'bg-[#3f6b40] text-white' },
  cancelled: { label: 'Cancelled', badge: 'bg-[#f4f4f5] text-[#71717a] line-through' },
};

export const TIMELINE: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: 'Placed' },
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'out_for_delivery', label: 'Out' },
  { status: 'completed', label: 'Delivered' },
];

export const ACCENT = '#4c6e4d';

export function timelineIndex(status: OrderStatus) {
  return TIMELINE.findIndex((t) => t.status === status);
}

export const money = (n: number) => `$${Number(n || 0).toFixed(2)}`;

/** "#1042" stays "#1042"; legacy "TORCH-806546" stays as is (never "#TORCH-..."). */
export function displayOrderNumber(n: string) {
  const v = String(n || '').trim();
  if (/^#/.test(v) || /^[A-Za-z]/.test(v)) return v;
  return `#${v}`;
}

export const isFinal = (s: OrderStatus) => s === 'completed' || s === 'cancelled';

export function itemCount(order: AdminOrder) {
  return order.items.reduce((sum, i) => sum + (i.quantity || 1), 0);
}

export function addressLine(order: AdminOrder) {
  const a = order.deliveryAddress;
  if (!a || !a.street) return order.fulfillment === 'pickup' ? 'Store pickup' : '';
  const street = [a.street, a.apartment ? `Apt ${a.apartment}` : ''].filter(Boolean).join(', ');
  const tail = [a.city, [a.state, a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  // Some customers type the full address into "street"; don't repeat city/zip in that case.
  return a.zip && street.includes(a.zip) ? street : [street, tail].filter(Boolean).join(', ');
}

/** "4 min", "3 hr", "2 days" since a date. */
export function waitedSince(iso: string, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
  });
}

/** Text placed on the clipboard by the copy buttons. */
export function buildCopyText(order: AdminOrder) {
  const lines = [
    order.customer.name,
    order.customer.phone || '',
    addressLine(order),
    // Owner's format (Nov 9): "[ Topshelf ]  Blue Dream (Hybrid) 7g x 1"; tier on flower lines only
    ...order.items.map((i) => `${i.tier ? `[ ${i.tier} ]  ` : ''}${i.name}${i.weight ? ` ${i.weight}` : ''} x ${i.quantity}`),
    money(order.total),
  ];
  if (order.changeFor) lines.push(`Needs change for $${order.changeFor}`);
  if (order.deliveryNotes) lines.push(`Note: ${order.deliveryNotes}`);
  return lines.filter(Boolean).join('\n\n'); // blank line between each line, per owner
}

/** "$160" for whole dollars, "$12.50" otherwise */
const dollars = (n: number) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
};

/**
 * Confirmation text staff send the customer (client request, Nov 30: CONFIRMATION-TEXT.md), word for word.
 * Current items and total (including staff edits); no name or order number; no size when there is none.
 */
export function buildConfirmationText(order: AdminOrder) {
  const lines = order.items.map((i) => `${i.quantity}× ${i.name}${i.weight ? ` ${i.weight}` : ''}: ${dollars(i.price * i.quantity)}`);
  const parts = ['Your Torch order is confirmed.', lines.join('\n')];
  if (order.fulfillment === 'pickup') {
    parts.push(
      `Total: ${dollars(order.total)}, cash at pickup.\nWe kindly ask for exact cash, since we may not be able to provide change. Thank you!`,
      'Your order will be ready for curbside pickup at 1000 G St NW. Text us when you arrive.'
    );
  } else {
    parts.push(
      `Delivery Fee: ${order.deliveryFee ? dollars(order.deliveryFee) : 'Free'}`,
      `Total: ${dollars(order.total)}, cash on delivery.\nWe kindly ask for exact cash, since our drivers don't carry change. Thank you!`,
      "Delivery usually takes 30 to 90 minutes. Your driver will reach out with a more exact ETA once they're on the way. When they arrive, please meet them outside at their car."
    );
  }
  parts.push('Questions? Call or text (202) 468-1966.');
  return parts.join('\n\n');
}

/** sms: link with the customer's number and the message filled in */
export function smsHref(phone: string, body: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  const number = digits.startsWith('+') ? digits : digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith('1') ? `+${digits}` : digits;
  return `sms:${number}?&body=${encodeURIComponent(body)}`;
}

export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Message for a failed save: the server's reason when it gave one (e.g. "changed by someone else"). */
export function saveErrorText(err: unknown) {
  const msg = err instanceof Error ? err.message : '';
  return msg && !/fetch|network|load failed/i.test(msg) ? msg : "Couldn't save. Check your connection and try again.";
}
