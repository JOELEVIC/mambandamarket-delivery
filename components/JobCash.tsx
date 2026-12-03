'use client';

// Money and codes on a job, the same everywhere a job appears (doc 20):
//   * what the rider collects at the door, and what it is made of;
//   * whether the item is paid at the door or straight to the shop;
//   * the 4-digit pickup code the rider shows the seller. The seller hands
//     the item only to someone who shows it: it stops fake riders.
import React from 'react';
import { Banknote, KeyRound, Store } from 'lucide-react';
import { BEFORE_PICKUP, jobCash, xaf, type JobLike } from '@/lib/format';
import { Badge } from './ui';

const n = (c: number) => Math.round(c).toLocaleString('fr-FR').replace(/ /g, ' ');

/** The money block of a job: total to collect, its parts, and who gets the item price. */
export function CashSummary({ job, size = 'md' }: { job: JobLike; size?: 'md' | 'lg' }) {
  const c = jobCash(job);
  const parts = [
    c.item > 0 && `Item ${n(c.item)}`,
    c.delivery > 0 && `Delivery ${n(c.delivery)}`,
    c.fee > 0 && `Cash fee ${n(c.fee)}`,
  ].filter(Boolean) as string[];
  return (
    <div className={`rounded-2xl border p-4 ${c.total > 0 ? 'border-accent/40 bg-accent/5' : 'border-line bg-p2'}`}>
      <div className="flex items-start gap-3">
        <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${c.total > 0 ? 'bg-lime text-on-lime' : 'bg-p1 border border-line text-mute'}`}><Banknote className="w-5 h-5" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">{c.total > 0 ? 'Collect at the door' : 'Nothing to collect'}</p>
          <p className={`font-extrabold tabular ${size === 'lg' ? 'text-3xl' : 'text-2xl'} ${c.total > 0 ? 'text-ink' : 'text-mute'}`}>{xaf(c.total)}</p>
          {parts.length > 1 && <p className="text-xs text-mute mt-0.5 tabular">{parts.join(' + ')}</p>}
        </div>
      </div>
      {c.way === 'door' && c.item > 0 && (
        <p className="text-xs text-ink mt-3 flex gap-2"><Store className="w-3.5 h-3.5 mt-0.5 shrink-0 text-accent" />The item price is Mambanda’s money for the shop: it goes in your daily hand-in like any cash. Never pay the seller at pickup.</p>
      )}
      {c.way === 'direct' && (
        <p className="text-xs text-mute mt-3 flex gap-2"><Store className="w-3.5 h-3.5 mt-0.5 shrink-0" />The buyer pays the item to the shop directly. Collect {c.total > 0 ? 'the delivery only' : 'nothing'}.</p>
      )}
    </div>
  );
}

/** The pickup code, large, while the rider still has to collect the parcel. */
export function PickupCode({ job, compact = false }: { job: JobLike; compact?: boolean }) {
  const code = typeof job.pickup_code === 'string' && /^\d{4}$/.test(job.pickup_code) ? job.pickup_code : null;
  if (!code) return null;
  const pending = BEFORE_PICKUP.has(String(job.stage));
  if (compact) return pending ? <Badge tone="blue"><KeyRound className="w-3 h-3" />Pickup {code}</Badge> : null;
  return (
    <div className={`rounded-2xl border p-4 flex items-center gap-4 ${pending ? 'border-info/40 bg-info/5' : 'border-line bg-p2'}`}>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5" />Pickup code</p>
        <p className="text-xs text-mute mt-1">{pending ? 'Show it to the seller. They hand the item only to a rider who shows this code.' : 'Used at pickup.'}</p>
      </div>
      <p aria-label={`Pickup code ${code.split('').join(' ')}`} className={`font-extrabold tabular tracking-[0.3em] text-3xl ${pending ? 'text-info' : 'text-mute line-through decoration-2'}`}>{code}</p>
    </div>
  );
}

/** One line for lists and tables: the amount, and a hint of what's inside. */
export function CollectCell({ job }: { job: JobLike }) {
  const c = jobCash(job);
  if (c.total <= 0) return <span className="text-mute">—</span>;
  return (
    <span className="inline-flex flex-col leading-tight">
      <span className="font-bold text-accent tabular whitespace-nowrap">{xaf(c.total)}</span>
      <span className="text-[11px] text-mute whitespace-nowrap">{c.item > 0 ? 'item + delivery' : c.way === 'direct' ? 'delivery only · item paid to shop' : 'delivery'}</span>
    </span>
  );
}
