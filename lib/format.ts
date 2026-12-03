export const xaf = (cents: number | null | undefined) =>
  `${Math.round(Number(cents ?? 0)).toLocaleString('fr-FR').replace(/ /g, ' ')} FCFA`;

export const when = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const day = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const STAGES: Record<string, { label: string; tone: 'lime' | 'blue' | 'amber' | 'red' | 'mute' | 'green' }> = {
  new: { label: 'New', tone: 'mute' },
  offered: { label: 'Offered', tone: 'amber' },
  carrier_accepted: { label: 'Accepted', tone: 'blue' },
  assigned: { label: 'Rider assigned', tone: 'blue' },
  picked_up: { label: 'Picked up', tone: 'lime' },
  at_hub: { label: 'At hub', tone: 'lime' },
  out_for_delivery: { label: 'Out for delivery', tone: 'lime' },
  delivered: { label: 'Delivered', tone: 'green' },
  delivery_failed: { label: 'Failed attempt', tone: 'red' },
  returning: { label: 'Returning', tone: 'amber' },
  returned: { label: 'Returned', tone: 'mute' },
  lost: { label: 'Lost', tone: 'red' },
  damaged: { label: 'Damaged', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'mute' },
};

export const NEXT_STAGES: Record<string, string[]> = {
  carrier_accepted: ['picked_up'],
  assigned: ['picked_up'],
  picked_up: ['at_hub', 'out_for_delivery'],
  at_hub: ['out_for_delivery', 'returning'],
  delivery_failed: ['out_for_delivery', 'at_hub', 'returning'],
  returning: ['returned'],
  damaged: ['returning'],
};

export const ENTRY_LABEL: Record<string, string> = {
  cod_collected: 'Cash collected',
  delivery_fee: 'Your delivery fee',
  platform_fee: 'Mambanda fee',
  remittance: 'Remitted to Mambanda',
  payout: 'Paid to you',
  adjustment: 'Adjustment',
};

export const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner', manager: 'Manager', dispatcher: 'Dispatcher', finance: 'Finance',
  hub_agent: 'Hub agent', rider: 'Rider', viewer: 'Viewer',
};

/**
 * The cash a rider takes at the door, and what it is made of (doc 20, 0100).
 *   item      the product price, when the shop chose "Mambanda collects for me"
 *             and the buyer pays at the door (item_payment = 'door');
 *   delivery  the trip, when the buyer pays it (delivery_fee_payer = 'buyer');
 *   fee       the cash-handling fee on the item, inside quoted_total_cents.
 * `total` is the server's amount_to_collect_cents; the parts only explain it.
 */
export type JobCash = { total: number; item: number; delivery: number; fee: number; way: 'door' | 'direct' | null; buyerPaysDelivery: boolean };
export type JobLike = Record<string, unknown>;
export function jobCash(j: JobLike | null | undefined): JobCash {
  const way = j?.item_payment === 'door' || j?.item_payment === 'direct' ? j.item_payment : null;
  const item = Math.max(0, Number(j?.cod_amount_cents ?? 0));
  const buyerPaysDelivery = j?.delivery_fee_payer !== 'vendor';
  const quoted = Math.max(0, Number(j?.quoted_total_cents ?? 0));
  const fee = buyerPaysDelivery && item > 0 ? Math.min(quoted, Math.max(0, Number(j?.cod_fee_cents ?? 0))) : 0;
  const delivery = buyerPaysDelivery ? quoted - fee : 0;
  const total = j?.amount_to_collect_cents != null ? Number(j.amount_to_collect_cents) : item + (buyerPaysDelivery ? quoted : 0);
  return { total, item, delivery, fee, way, buyerPaysDelivery };
}

/** Stages before the rider has the parcel: the pickup code still matters. */
export const BEFORE_PICKUP = new Set(['offered', 'carrier_accepted', 'assigned']);
