'use client';

// Clients: the shops you deliver for. Mambanda suggests who deserves a better
// price (volume, loyalty); you choose who gets a discount and how much. The
// shop is notified and buyers see the discount on every quote.

import React, { useState } from 'react';
import { BadgePercent, Handshake, Store } from 'lucide-react';
import { patch, post } from '@/lib/api';
import { useApi, useSession } from '@/lib/session';
import { day, when, xaf } from '@/lib/format';
import { Badge, Button, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, Table, Tabs, useAction } from '@/components/ui';
import { PageTip } from '@/components/Guide';

type StoreRef = { id: string; shop_name: string; logo_url?: string | null; is_verified?: boolean };
type Discount = { id: string; store_id: string; kind: 'percent' | 'fixed'; value: number; applies_to: 'delivery' | 'pickup' | 'both'; status: 'active' | 'paused' | 'ended'; starts_at?: string; ends_at: string | null; note?: string | null; store?: StoreRef | null };
type Link = { id: string; store_id: string; status: string; requested_by: 'seller' | 'carrier'; is_default: boolean; exclusive: boolean; note?: string | null; created_at: string; store?: StoreRef | null };
type Suggestion = { store: StoreRef; jobs_60d: number; revenue_60d_cents: number; last_job_at: string | null; link: Link | null; discount: Discount | null; why: string[] };

const amount = (d: Pick<Discount, 'kind' | 'value'>) => (d.kind === 'percent' ? `${d.value / 100}%` : xaf(d.value));
const what = (a: Discount['applies_to']) => (a === 'both' ? 'deliveries and pickups' : a === 'pickup' ? 'pickups' : 'deliveries');

function Shop({ s }: { s?: StoreRef | null }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      {s?.logo_url ? <img src={s.logo_url} alt="" className="w-8 h-8 rounded-lg object-cover" /> : <span className="w-8 h-8 rounded-lg bg-p2 flex items-center justify-center"><Store className="w-4 h-4 text-mute" /></span>}
      <span className="font-semibold truncate">{s?.shop_name ?? 'Shop'}</span>
      {s?.is_verified && <Badge tone="green">Verified</Badge>}
    </span>
  );
}

function DiscountForm({ store, onClose, onSaved }: { store: StoreRef; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ kind: 'percent' as 'percent' | 'fixed', value: '10', applies_to: 'both' as Discount['applies_to'], ends: '', note: '' });
  const { busy, run } = useAction();
  const v = Number(f.value);
  const valid = v > 0 && (f.kind === 'fixed' || v <= 90);
  const save = async () => {
    const ok = await run('save', () => post('/carrier/client-discounts', {
      store_id: store.id, kind: f.kind, value: f.kind === 'percent' ? Math.round(v * 100) : Math.round(v), applies_to: f.applies_to,
      ...(f.ends ? { ends_at: new Date(`${f.ends}T23:59:59+01:00`).toISOString() } : {}), ...(f.note.trim() ? { note: f.note.trim() } : {}),
    }), `Discount given to ${store.shop_name}`);
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'percent' | 'fixed' })}><option value="percent">Percent off</option><option value="fixed">Amount off (FCFA)</option></Select></Field>
        <Field label={f.kind === 'percent' ? 'Percent' : 'FCFA off each job'}><Input type="number" min={1} max={f.kind === 'percent' ? 90 : undefined} step={f.kind === 'percent' ? 1 : 25} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label="On"><Select value={f.applies_to} onChange={(e) => setF({ ...f, applies_to: e.target.value as Discount['applies_to'] })}><option value="both">Deliveries and pickups</option><option value="delivery">Deliveries only</option><option value="pickup">Pickups only</option></Select></Field>
        <Field label="Until (optional)"><Input type="date" value={f.ends} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setF({ ...f, ends: e.target.value })} /></Field>
      </div>
      <Field label="Note for your team (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Long-term client since 2025" /></Field>
      {valid && (
        <p className="text-sm rounded-xl bg-p2 border border-line p-3">
          {store.shop_name} will see: <b className="text-accent">{f.kind === 'percent' ? `${v}%` : xaf(v)} off {what(f.applies_to)}</b>{f.ends ? ` until ${day(f.ends)}` : ''}. Prices are rounded down to 25 FCFA. A discount they already have from you is replaced.
        </p>
      )}
      <div className="flex gap-2">
        <Button busy={busy === 'save'} disabled={!valid} onClick={save}>Give discount</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}

function Suggested({ onChange }: { onChange: () => void }) {
  const { can } = useSession();
  const list = useApi<{ items: Suggestion[] }>('/carrier/clients/suggestions');
  const [give, setGive] = useState<StoreRef | null>(null);
  const { busy, run } = useAction();
  if (list.error) return <ErrorNote error={list.error} />;
  if (!list.data) return <Spinner />;
  const invite = async (s: StoreRef) => { if (await run(s.id, () => post('/carrier/seller-links', { store_id: s.id }), `Request sent to ${s.shop_name}`)) void list.reload(); };
  return (
    <>
      {list.data.items.length === 0 && <Card><Empty title="No clients yet">Shops you deliver for, and shops that ask to work with you, appear here.</Empty></Card>}
      <div className="grid md:grid-cols-2 gap-4">
        {list.data.items.map((s) => (
          <Card key={s.store.id} className="space-y-3">
            <div className="flex items-center justify-between gap-2"><Shop s={s.store} />{s.link?.status === 'active' && <Badge tone={s.link.is_default ? 'lime' : 'blue'}>{s.link.is_default ? 'Default courier' : 'Works with you'}</Badge>}</div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div><p className="text-xs text-mute">Jobs (60 d)</p><p className="font-bold">{s.jobs_60d}</p></div>
              <div><p className="text-xs text-mute">Paid (60 d)</p><p className="font-bold">{xaf(s.revenue_60d_cents)}</p></div>
              <div><p className="text-xs text-mute">Last job</p><p className="font-bold">{s.last_job_at ? when(s.last_job_at) : '—'}</p></div>
            </div>
            {s.why.length > 0 && <p className="text-xs text-mute">{s.why.join(' · ')}</p>}
            {s.discount
              ? <p className="text-sm"><BadgePercent className="w-4 h-4 inline text-accent mr-1" />{amount(s.discount)} off {what(s.discount.applies_to)}{s.discount.ends_at ? ` until ${day(s.discount.ends_at)}` : ''}</p>
              : null}
            <div className="flex flex-wrap gap-2">
              {can('finance.manage') && <Button size="sm" variant={s.discount ? 'ghost' : 'primary'} onClick={() => setGive(s.store)}>{s.discount ? 'Change discount' : 'Give a discount'}</Button>}
              {can('jobs.manage') && !s.link && <Button size="sm" variant="ghost" busy={busy === s.store.id} onClick={() => invite(s.store)}><Handshake className="w-4 h-4" />Offer to be their courier</Button>}
              {s.link?.status === 'requested' && s.link.requested_by === 'carrier' && <Badge>Waiting for them</Badge>}
            </div>
          </Card>
        ))}
      </div>
      <Modal open={!!give} onClose={() => setGive(null)} title={give ? `Discount for ${give.shop_name}` : ''}>
        {give && <DiscountForm store={give} onClose={() => setGive(null)} onSaved={() => { void list.reload(); onChange(); }} />}
      </Modal>
    </>
  );
}

function Discounts({ k }: { k: number }) {
  const { can } = useSession();
  const list = useApi<{ items: Discount[] }>(`/carrier/client-discounts?k=${k}`);
  const { busy, run } = useAction();
  if (list.error) return <ErrorNote error={list.error} />;
  if (!list.data) return <Spinner />;
  const set = async (d: Discount, status: Discount['status']) => { if (await run(d.id, () => patch(`/carrier/client-discounts/${d.id}`, { status }), status === 'ended' ? 'Discount ended' : status === 'paused' ? 'Paused' : 'Resumed')) void list.reload(); };
  const live = list.data.items.filter((d) => d.status !== 'ended');
  const past = list.data.items.filter((d) => d.status === 'ended').slice(0, 20);
  return (
    <Card>
      {live.length === 0 && past.length === 0 ? <Empty title="No discounts yet">Give one from the Suggested tab.</Empty> : (
        <Table head={['Shop', 'Discount', 'Until', 'Status', '']}>
          {[...live, ...past].map((d) => (
            <tr key={d.id} className="border-b border-line/60">
              <td className="py-3 pr-4"><Shop s={d.store} /></td>
              <td className="py-3 pr-4 whitespace-nowrap">{amount(d)} off {what(d.applies_to)}</td>
              <td className="py-3 pr-4 whitespace-nowrap">{d.ends_at ? day(d.ends_at) : 'No end'}</td>
              <td className="py-3 pr-4"><Badge tone={d.status === 'active' ? 'green' : d.status === 'paused' ? 'amber' : 'mute'}>{d.status}</Badge></td>
              <td className="py-3 text-right whitespace-nowrap space-x-2">
                {can('finance.manage') && d.status === 'active' && <Button size="sm" variant="ghost" busy={busy === d.id} onClick={() => set(d, 'paused')}>Pause</Button>}
                {can('finance.manage') && d.status === 'paused' && <Button size="sm" variant="ghost" busy={busy === d.id} onClick={() => set(d, 'active')}>Resume</Button>}
                {can('finance.manage') && d.status !== 'ended' && <Button size="sm" variant="danger" busy={busy === d.id} onClick={() => set(d, 'ended')}>End</Button>}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function Requests({ onChange }: { onChange: () => void }) {
  const { can } = useSession();
  const list = useApi<{ items: Link[] }>('/carrier/seller-links');
  const { busy, run } = useAction();
  if (list.error) return <ErrorNote error={list.error} />;
  if (!list.data) return <Spinner />;
  const answer = async (l: Link, accept: boolean) => {
    if (await run(l.id, () => post(`/carrier/seller-links/${l.id}/respond`, { accept }), accept ? `You now deliver for ${l.store?.shop_name ?? 'this shop'}` : 'Declined')) { void list.reload(); onChange(); }
  };
  const incoming = list.data.items.filter((l) => l.status === 'requested' && l.requested_by === 'seller');
  const active = list.data.items.filter((l) => l.status === 'active');
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="font-bold mb-3">Shops asking you to be their courier</h3>
        {incoming.length === 0 ? <p className="text-sm text-mute">No open requests.</p> : incoming.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-3 py-2 border-b border-line/60 last:border-0">
            <Shop s={l.store} />
            <span className="text-xs text-mute">{when(l.created_at)}{l.note ? ` · “${l.note}”` : ''}</span>
            <span className="flex-1" />
            {can('jobs.manage') && <><Button size="sm" busy={busy === l.id} onClick={() => answer(l, true)}>Accept</Button><Button size="sm" variant="ghost" onClick={() => answer(l, false)}>Decline</Button></>}
          </div>
        ))}
      </Card>
      <Card>
        <h3 className="font-bold mb-1">Shops you deliver for</h3>
        <p className="text-sm text-mute mb-3">Their buyers see you first, marked “Seller’s courier”. “Only you” means the shop shows no other courier.</p>
        {active.length === 0 ? <p className="text-sm text-mute">None yet.</p> : active.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-3 py-2 border-b border-line/60 last:border-0">
            <Shop s={l.store} />
            <span className="flex-1" />
            {l.is_default && <Badge tone="lime">Default</Badge>}
            {l.exclusive && <Badge tone="blue">Only you</Badge>}
          </div>
        ))}
      </Card>
    </div>
  );
}

export default function ClientsPage() {
  const [tab, setTab] = useState<'suggested' | 'discounts' | 'couriering'>('suggested');
  const [k, setK] = useState(0);
  const links = useApi<{ items: Link[] }>(`/carrier/seller-links?k=${k}`);
  const waiting = (links.data?.items ?? []).filter((l) => l.status === 'requested' && l.requested_by === 'seller').length;
  return (
    <div>
      <PageHeader title="Clients" subtitle="The shops you deliver for, their discounts and requests." />
      <PageTip id="clients" title="Discounts are your choice, never automatic" href="/guide">We suggest shops that send you the most work. You decide who gets a better price; they’re notified and their buyers see it on every quote.</PageTip>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'suggested', label: 'Suggested' }, { id: 'discounts', label: 'Discounts' }, { id: 'couriering', label: 'Shop requests', count: waiting || undefined }]} />
      {tab === 'suggested' && <Suggested onChange={() => setK(k + 1)} />}
      {tab === 'discounts' && <Discounts k={k} />}
      {tab === 'couriering' && <Requests onChange={() => setK(k + 1)} />}
    </div>
  );
}
