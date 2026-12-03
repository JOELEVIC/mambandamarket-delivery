'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, Link2, Percent, Plus, SearchCheck, Trash2, Upload } from 'lucide-react';
import { del, get, patch, post, put } from '@/lib/api';
import { useApi, useSession } from '@/lib/session';
import { day, xaf } from '@/lib/format';
import { Badge, Button, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, Table, Tabs, Textarea, toast, useAction } from '@/components/ui';
import { PageTip } from '@/components/Guide';
import PlacePicker, { type PickedPlace } from '@/components/PlacePicker';
import { DurationInput, durationLabel } from '@/components/Duration';
import { promiseLabel, sampleTimes } from '@/lib/promise';

type Tab = 'tariffs' | 'check' | 'speeds' | 'hubs' | 'coverage' | 'policies';
type Lane = {
  from: string; to: string; from_place?: string; to_place?: string; exclude?: boolean;
  band?: string; tier?: string; price_cents: number; restricted?: boolean;
  eta_min_minutes?: number; eta_max_minutes?: number;
};
type Level = {
  code: string; name: string; name_fr?: string | null; eta_min_minutes: number; eta_max_minutes: number;
  cutoff_time?: string | null; operating_days: number[]; opens_at: string; closes_at: string; is_active?: boolean; label?: string;
};

const PICKUP_MODES: Array<[string, string]> = [
  ['free', 'No pickup charge'], ['flat', 'Flat pickup fee'], ['double_delivery', 'Pickup costs the same as the delivery'],
  ['delivery_discount', 'Pickup = delivery minus a discount'], ['pickup_zone_tariff', 'Pickup priced like a delivery from your hub'],
];

function Tariffs() {
  const { can } = useSession();
  const cards = useApi<{ items: any[] }>('/carrier/rate-cards');
  const levels = useApi<{ items: Level[] }>('/carrier/service-levels');
  const [edit, setEdit] = useState<any | null>(null);
  const [imp, setImp] = useState<{ name: string; csv: string; preview?: any } | null>(null);
  const { busy, run } = useAction();
  const manage = can('setup.manage');

  const saveCard = async () => {
    const body = { name: edit.name, lanes: edit.lanes, pickup_rule: edit.pickup_rule, cod_fee_bps: Number(edit.cod_fee_bps ?? 0) };
    const r = await run('save', () => (edit.id ? patch(`/carrier/rate-cards/${edit.id}`, body) : post('/carrier/rate-cards', { ...body, base_fare_cents: 0, per_kg_cents: 0 })), 'Saved as draft');
    if (r) { setEdit({ ...edit, ...(r as any).item }); void cards.reload(); }
  };
  const publish = async (id: string) => { if (await run('pub', () => post(`/carrier/rate-cards/${id}/publish`), 'Published — buyers are quoted from it now')) { setEdit(null); void cards.reload(); } };
  const dry = async () => { const r = await run('dry', () => post('/carrier/rate-cards/import', { name: imp!.name, csv: imp!.csv, dry_run: true })); if (r) setImp({ ...imp!, preview: r }); };
  const doImport = async () => { const r = await run('imp', () => post('/carrier/rate-cards/import', { name: imp!.name, csv: imp!.csv, pickup_rule: { mode: 'double_delivery' } }), 'Imported as a draft'); if (r) { setImp(null); void cards.reload(); setEdit((r as any).item); } };

  return (
    <>
      <div className="flex gap-2 mb-4">
        {manage && <Button onClick={() => setEdit({ name: 'New tariff', lanes: [], pickup_rule: { mode: 'free' }, cod_fee_bps: 0 })}><Plus className="w-4 h-4" />New tariff</Button>}
        {manage && <Button variant="ghost" onClick={() => setImp({ name: 'Douala tariff', csv: '' })}><Upload className="w-4 h-4" />Import CSV</Button>}
      </div>
      <Card>
        <ErrorNote error={cards.error} onRetry={cards.reload} />
        {cards.loading && !cards.data ? <Spinner /> : (cards.data?.items.length ?? 0) === 0 ? <Empty title="No tariff yet">Buyers can only choose you once a tariff is published.</Empty> : (
          <Table head={['Tariff', 'Destinations', 'Pickup', 'Status', 'Updated']}>
            {cards.data!.items.map((c) => (
              <tr key={c.id} className="cursor-pointer hover:bg-p2/60" onClick={() => setEdit({ ...c })}>
                <td className="py-3 pr-4 font-bold">{c.name} <span className="text-xs text-mute">v{c.version}</span></td>
                <td className="py-3 pr-4">{(c.lanes ?? []).length || 'by weight'}</td>
                <td className="py-3 pr-4 text-mute">{PICKUP_MODES.find(([m]) => m === c.pickup_rule?.mode)?.[1] ?? '—'}</td>
                <td className="py-3 pr-4"><Badge tone={c.status === 'published' ? 'green' : c.status === 'draft' ? 'amber' : 'mute'}>{c.status}</Badge></td>
                <td className="py-3 pr-4 text-mute">{day(c.updated_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Tariff · ${edit.name}` : 'New tariff'} wide>
        {edit && (
          <div className="space-y-5">
            {edit.status === 'published' && <p className="text-sm text-warn">Saving changes makes a new draft version; publish it to start quoting from it.</p>}
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Name"><Input value={edit.name} disabled={!manage} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Pickup rule"><Select disabled={!manage} value={edit.pickup_rule?.mode ?? 'free'} onChange={(e) => setEdit({ ...edit, pickup_rule: { ...edit.pickup_rule, mode: e.target.value } })}>{PICKUP_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
              {edit.pickup_rule?.mode === 'flat' && <Field label="Pickup fee (FCFA)"><Input type="number" value={edit.pickup_rule.amount_cents ?? 0} onChange={(e) => setEdit({ ...edit, pickup_rule: { ...edit.pickup_rule, amount_cents: Number(e.target.value) } })} /></Field>}
              {edit.pickup_rule?.mode === 'delivery_discount' && <Field label="Discount %"><Input type="number" min={0} max={100} value={(edit.pickup_rule.discount_bps ?? 0) / 100} onChange={(e) => setEdit({ ...edit, pickup_rule: { ...edit.pickup_rule, discount_bps: Math.round(Number(e.target.value) * 100) } })} /></Field>}
              <Field label="Cash-on-delivery fee %" hint="Charged on the cash collected, rounded up to 25 FCFA"><Input type="number" min={0} step={0.5} disabled={!manage} value={(edit.cod_fee_bps ?? 0) / 100} onChange={(e) => setEdit({ ...edit, cod_fee_bps: Math.round(Number(e.target.value) * 100) })} /></Field>
            </div>
            <LaneEditor lanes={edit.lanes as Lane[]} manage={manage} levels={levels.data?.items ?? []}
              onChange={(lanes) => setEdit({ ...edit, lanes })} />
            {manage && (
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEdit({ ...edit, lanes: [{ from: 'hub', to: '', price_cents: 1000 }, ...edit.lanes] })}><Plus className="w-4 h-4" />Add destination</Button>
                <Button variant="ghost" size="sm" onClick={() => {
                  const pct = Number(prompt('Change every price by what percent? (e.g. 10 or -5)') ?? '');
                  if (!pct || !Number.isFinite(pct)) return;
                  setEdit({ ...edit, lanes: (edit.lanes as Lane[]).map((l) => l.exclude ? l : { ...l, price_cents: Math.max(0, Math.round((l.price_cents * (1 + pct / 100)) / 25) * 25) }) });
                }}><Percent className="w-4 h-4" />Change all prices</Button>
                {edit.id && (edit.lanes as Lane[]).some((l) => !l.to_place && l.to) && (
                  <Button variant="ghost" size="sm" busy={busy === 'link'} onClick={async () => {
                    const r = await run('link', () => post<{ linked: number; unknown_places?: string[] }>(`/carrier/rate-cards/${edit.id}/link-places`, {}));
                    if (r) {
                      toast(`${r.linked} destination${r.linked === 1 ? '' : 's'} matched to the map${r.unknown_places?.length ? `; not found: ${r.unknown_places.slice(0, 6).join(', ')}` : ''}`);
                      const fresh = await get<{ items: Array<{ id: string }> }>('/carrier/rate-cards');
                      const it = fresh.items.find((x) => x.id === edit.id); if (it) setEdit(it); void cards.reload();
                    }
                  }}><Link2 className="w-4 h-4" />Match names to the map</Button>
                )}
                <span className="flex-1" />
                <Button variant="ghost" busy={busy === 'save'} onClick={saveCard}>Save draft</Button>
                {edit.id && edit.status !== 'published' && <Button busy={busy === 'pub'} onClick={() => publish(edit.id)}>Publish</Button>}
                {edit.id && edit.status === 'published' && <Button variant="danger" busy={busy === 'arc'} onClick={async () => { if (await run('arc', () => post(`/carrier/rate-cards/${edit.id}/archive`), 'Archived')) { setEdit(null); void cards.reload(); } }}>Archive</Button>}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!imp} onClose={() => setImp(null)} title="Import a tariff sheet" wide>
        {imp && (
          <div className="space-y-4">
            <p className="text-sm text-mute">Columns: <code>from_scope, from_ref, to_place_name, is_restricted, size_band, tier, delivery_fee, eta_min, eta_max</code>. Export your Google Sheet as CSV.</p>
            <Field label="Tariff name"><Input value={imp.name} onChange={(e) => setImp({ ...imp, name: e.target.value })} /></Field>
            <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImp({ ...imp, csv: await f.text(), preview: undefined }); }} className="text-sm" />
            <Textarea rows={6} value={imp.csv} onChange={(e) => setImp({ ...imp, csv: e.target.value, preview: undefined })} placeholder="…or paste the CSV here" />
            {imp.preview && (
              <div className="rounded-2xl bg-p2 border border-line p-4 text-sm space-y-1">
                <p><b>{imp.preview.lanes}</b> destinations read.</p>
                {imp.preview.errors?.length > 0 && <p className="text-bad">{imp.preview.errors.join(' · ')}</p>}
                {imp.preview.unknown_places?.length > 0 && <p className="text-warn">Not yet in Mambanda's place list (quotes to these won't match until we add them): {imp.preview.unknown_places.join(', ')}</p>}
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="ghost" busy={busy === 'dry'} disabled={!imp.csv} onClick={dry}>Check</Button>
              <Button busy={busy === 'imp'} disabled={!imp.preview || imp.preview.errors?.length > 0} onClick={doImport}>Import as draft</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

const FROM_OPTIONS: Array<[string, string]> = [['hub', 'Your office (hub)'], ['*', 'Anywhere']];

/** Routes on the map: pick the destination from Map 0, choose the speed, set
 *  the price. Places inside a priced one follow it; "Don't deliver" carves one
 *  out. Old free-text rows stay editable until they are matched. */
function LaneEditor({ lanes, onChange, manage, levels }: { lanes: Lane[]; onChange: (l: Lane[]) => void; manage: boolean; levels: Level[] }) {
  const set = (i: number, patch: Partial<Lane>) => { const next = [...lanes]; next[i] = { ...lanes[i]!, ...patch }; onChange(next); };
  const active = levels.filter((l) => l.is_active !== false);
  const speedOf = (code?: string) => active.find((l) => l.code === (code || 'standard'));
  return (
    <div className="max-h-[45vh] overflow-y-auto space-y-2 pr-1">
      {lanes.length === 0 && <p className="text-sm text-mute py-4">Add a destination: search a district or quarter on the map. Price a district once and every quarter inside it follows.</p>}
      {lanes.map((l, i) => {
        const speed = speedOf(l.tier);
        const time = l.eta_max_minutes ? durationLabel(l.eta_min_minutes ?? 0, l.eta_max_minutes) : speed ? durationLabel(speed.eta_min_minutes, speed.eta_max_minutes) : null;
        const fromKnown = FROM_OPTIONS.some(([v]) => v === l.from);
        return (
          <div key={i} className={`rounded-xl border p-2 space-y-2 ${l.exclude ? 'border-bad/30 bg-bad/5' : 'border-line'}`}>
            <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-2 items-center">
              <Select aria-label="From" value={fromKnown ? l.from : '__other'} disabled={!manage} onChange={(e) => e.target.value !== '__other' && set(i, { from: e.target.value, from_place: undefined })}>
                {FROM_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                {!fromKnown && <option value="__other">{l.from}</option>}
              </Select>
              <div className="min-w-0">
                {l.to_place || !l.to
                  ? <PlacePicker value={l.to_place ? { id: l.to_place, name: l.to } : null} disabled={!manage} kinds="district,quarter,sub_quarter,street,landmark,city"
                      onChange={(p) => set(i, p ? { to_place: p.id, to: p.name } : { to_place: undefined, to: '' })} />
                  : (
                    <div className="flex items-center gap-2">
                      <Input value={l.to} disabled={!manage} onChange={(e) => set(i, { to: e.target.value })} />
                      <Badge tone="amber">Not on map</Badge>
                    </div>
                  )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Speed" className="w-40!" value={l.tier || 'standard'} disabled={!manage || l.exclude} onChange={(e) => set(i, { tier: e.target.value === 'standard' ? undefined : e.target.value })}>
                {active.length === 0 && <option value="standard">Standard</option>}
                {active.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                {l.tier && !speedOf(l.tier) && <option value={l.tier}>{l.tier} (off)</option>}
              </Select>
              {l.exclude
                ? <span className="text-sm text-bad px-2">Not delivered here</span>
                : <>
                    <Input aria-label="Price (FCFA)" className="w-32!" type="number" min={0} step={25} value={l.price_cents} disabled={!manage} onChange={(e) => set(i, { price_cents: Number(e.target.value) })} />
                    <span className="text-xs text-mute">FCFA{time ? ` · ${time}` : ''}</span>
                  </>}
              <span className="flex-1" />
              <label className="flex items-center gap-1.5 text-xs text-mute whitespace-nowrap" title="Carve this place out of a larger priced area">
                <input type="checkbox" checked={!!l.exclude} disabled={!manage || !l.to_place} onChange={(e) => set(i, { exclude: e.target.checked || undefined })} />Don’t deliver
              </label>
              {manage && <button aria-label="Remove" className="text-mute hover:text-bad p-1" onClick={() => onChange(lanes.filter((_, k) => k !== i))}><Trash2 className="w-4 h-4" /></button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}


/** What a buyer is shown for a trip, from the one quote endpoint the app uses
 *  (POST /shipping/quotes): your published tariff, your speeds and promise,
 *  client discounts, the cash fee. Drafts never appear here, as for buyers. */
type QuoteOption = {
  key: string; carrier_id: string | null; quotable: boolean; reason?: string; price_cents: number;
  service_level: string; service_name?: string; promise_label?: string | null; eta_label?: string | null;
  badges?: string[]; discount?: { label: string } | null; priced_by?: string;
  breakdown?: { delivery_cents: number; pickup_cents: number; cod_fee_cents: number; discount_cents?: number };
};
type QuoteRes = { options: QuoteOption[]; from?: { label?: string }; to?: { label?: string } };

function CheckPrice() {
  const { me } = useSession();
  const [from, setFrom] = useState<PickedPlace | null>(null);
  const [to, setTo] = useState<PickedPlace | null>(null);
  const [cash, setCash] = useState('');
  const [res, setRes] = useState<QuoteRes | null>(null);
  const { busy, run } = useAction();
  const mine = (o: QuoteOption) => !!o.carrier_id && o.carrier_id === me?.active_carrier.carrier_id;
  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run('q', () => post<QuoteRes>('/shipping/quotes', {
      from: { place_id: from!.id }, to: { place_id: to!.id }, lang: 'en',
      ...(Number(cash) > 0 ? { cod_amount_cents: Math.round(Number(cash)) } : {}),
    }));
    if (r) setRes(r);
  };
  const options = res?.options ?? [];
  const yours = options.filter(mine);
  const others = options.filter((o) => !mine(o) && o.quotable);
  const cheapestOther = others.length ? Math.min(...others.map((o) => o.price_cents)) : null;
  return (
    <div className="grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] gap-6 items-start">
      <Card>
        <form onSubmit={check} className="space-y-4">
          <p className="text-sm text-mute">Pick two places to see the price, speed and promise a buyer gets from you right now.</p>
          <Field label="From (the shop)"><PlacePicker value={from} onChange={(p) => { setFrom(p); setRes(null); }} /></Field>
          <Field label="To (the buyer)"><PlacePicker value={to} onChange={(p) => { setTo(p); setRes(null); }} /></Field>
          <Field label="Cash to collect for the item (FCFA)" hint="Optional. Adds your cash fee, and hides you if it is above your cash limit."><Input type="number" min={0} step={500} value={cash} onChange={(e) => { setCash(e.target.value); setRes(null); }} placeholder="0" /></Field>
          <Button type="submit" className="w-full" disabled={!from || !to} busy={busy === 'q'}><SearchCheck className="w-4 h-4" />Check the price</Button>
        </form>
      </Card>
      <div className="space-y-4">
        {!res && <Card><Empty icon={SearchCheck} title="Nothing checked yet">The result is exactly what the Mambanda app shows a buyer for this trip.</Empty></Card>}
        {res && (
          <>
            <p className="text-sm text-mute flex flex-wrap items-center gap-2"><b className="text-ink">{res.from?.label ?? from?.name}</b><ArrowRight className="w-4 h-4" /><b className="text-ink">{res.to?.label ?? to?.name}</b></p>
            {yours.length === 0 && <Card><Empty title="Buyers don’t see you on this trip">No published route covers it, it is excluded, or the cash is above your limit. Add the destination in Tariffs (a district covers every quarter inside it), then publish.</Empty></Card>}
            {yours.map((o) => (
              <Card key={o.key} className={o.quotable ? 'border-accent/40' : ''}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-extrabold">{o.service_name ?? o.service_level}</p>
                    <p className="text-sm text-ink mt-0.5">{o.promise_label ?? o.eta_label ?? 'No time set'}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">{(o.badges ?? []).map((b) => <Badge key={b} tone="lime">{b.replace('_', ' ')}</Badge>)}{o.discount && <Badge tone="green">{o.discount.label}</Badge>}{!o.quotable && <Badge tone="red">{o.reason ?? 'not offered'}</Badge>}</div>
                  </div>
                  {o.quotable && <p className="text-2xl font-extrabold tabular">{xaf(o.price_cents)}</p>}
                </div>
                {o.quotable && (
                  <p className="text-xs text-mute mt-3 tabular">
                    Delivery {xaf(o.breakdown?.delivery_cents)}{o.breakdown?.pickup_cents ? ` · pickup ${xaf(o.breakdown.pickup_cents)}` : ''}{o.breakdown?.cod_fee_cents ? ` · cash fee ${xaf(o.breakdown.cod_fee_cents)}` : ''}{o.breakdown?.discount_cents ? ` · discount −${xaf(o.breakdown.discount_cents)}` : ''}{o.priced_by ? ` · priced by ${o.priced_by}` : ''}
                  </p>
                )}
              </Card>
            ))}
            {others.length > 0 && <p className="text-sm text-mute">{others.length} other option{others.length === 1 ? '' : 's'} on this trip, from {xaf(cheapestOther)}.</p>}
          </>
        )}
      </div>
    </div>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Speeds: each one is a promise (how long, until when you take orders, which
 *  days). Every route is priced per speed, so price and time are one choice. */
function Speeds() {
  const res = useApi<{ items: Level[] }>('/carrier/service-levels');
  if (res.error) return <ErrorNote error={res.error} />;
  if (!res.data) return <Spinner />;
  return <SpeedsForm key={JSON.stringify(res.data.items)} initial={res.data.items.filter((l) => l.is_active !== false)} reload={res.reload} />;
}

function SpeedsForm({ initial, reload }: { initial: Level[]; reload: () => Promise<void> | void }) {
  const { can } = useSession();
  const [items, setItems] = useState<Level[]>(initial);
  const { busy, run } = useAction();
  const m = can('setup.manage');
  const set = (i: number, patch: Partial<Level>) => { const next = [...items]; next[i] = { ...items[i]!, ...patch }; setItems(next); };
  const save = async () => {
    const r = await run('save', () => put<{ items: Level[] }>('/carrier/service-levels', {
      items: items.map((l, i) => ({
        code: l.code, name: l.name, ...(l.name_fr ? { name_fr: l.name_fr } : {}), eta_min_minutes: l.eta_min_minutes, eta_max_minutes: l.eta_max_minutes,
        cutoff_time: l.cutoff_time ? String(l.cutoff_time).slice(0, 5) : null, operating_days: l.operating_days,
        opens_at: String(l.opens_at).slice(0, 5), closes_at: String(l.closes_at).slice(0, 5), sort: i, is_active: true,
      })),
    }), 'Speeds saved');
    if (r) void reload();
  };
  const add = () => {
    const used = new Set(items.map((l) => l.code));
    const preset = !used.has('express') ? { code: 'express', name: 'Express', eta_min_minutes: 60, eta_max_minutes: 180, cutoff_time: '16:00' }
      : !used.has('economy') ? { code: 'economy', name: 'Economy', eta_min_minutes: 1440, eta_max_minutes: 2880, cutoff_time: null }
      : { code: `speed-${items.length + 1}`, name: 'New speed', eta_min_minutes: 120, eta_max_minutes: 1440, cutoff_time: null };
    setItems([...items, { ...preset, operating_days: [1, 2, 3, 4, 5, 6], opens_at: '08:00', closes_at: '19:00' }]);
  };
  return (
    <div className="space-y-4 max-w-3xl">
      <p className="text-sm text-mute">Buyers see each speed as a promise, worked out from your hours: “Today by 15:00”, “Tomorrow by 12:00”, “By Thursday”. Give a route a price per speed in Tariffs.</p>
      {items.map((l, i) => (
        <Card key={i} className="space-y-4">
          <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <Field label="Name"><Input value={l.name} disabled={!m} onChange={(e) => set(i, { name: e.target.value })} /></Field>
            <Field label="Name in French (optional)"><Input value={l.name_fr ?? ''} disabled={!m} onChange={(e) => set(i, { name_fr: e.target.value })} /></Field>
            <Badge tone="lime">{durationLabel(l.eta_min_minutes, l.eta_max_minutes)}</Badge>
          </div>
          {/* What buyers will read, worked out from the hours below. */}
          {l.operating_days.length > 0 && l.eta_max_minutes >= l.eta_min_minutes && (
            <div className="rounded-xl bg-p2 border border-line px-3 py-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
              <span className="text-mute font-semibold uppercase tracking-wider">Buyers see</span>
              {sampleTimes().map((t) => <span key={t.label}><span className="text-mute">{t.label}:</span> <b className="text-ink">{promiseLabel(t.at, l)}</b></span>)}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Fastest"><DurationInput minutes={l.eta_min_minutes} disabled={!m} onChange={(v) => set(i, { eta_min_minutes: v })} /></Field>
            <Field label="Slowest"><DurationInput minutes={l.eta_max_minutes} disabled={!m} onChange={(v) => set(i, { eta_max_minutes: v })} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Opens"><Input type="time" disabled={!m} value={String(l.opens_at).slice(0, 5)} onChange={(e) => set(i, { opens_at: e.target.value })} /></Field>
            <Field label="Closes"><Input type="time" disabled={!m} value={String(l.closes_at).slice(0, 5)} onChange={(e) => set(i, { closes_at: e.target.value })} /></Field>
            <Field label="Last order" hint="Later orders start next opening"><Input type="time" disabled={!m} value={l.cutoff_time ? String(l.cutoff_time).slice(0, 5) : ''} onChange={(e) => set(i, { cutoff_time: e.target.value || null })} /></Field>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d, k) => {
              const on = l.operating_days.includes(k + 1);
              return (
                <button key={d} type="button" disabled={!m} onClick={() => set(i, { operating_days: on ? l.operating_days.filter((x) => x !== k + 1) : [...l.operating_days, k + 1].sort() })}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${on ? 'border-accent text-ink bg-p2' : 'border-line text-mute'}`}>{d}</button>
              );
            })}
            <span className="flex-1" />
            {m && items.length > 1 && <Button size="sm" variant="ghost" onClick={() => setItems(items.filter((_, k) => k !== i))}>Remove</Button>}
          </div>
        </Card>
      ))}
      {m && (
        <div className="flex gap-2">
          {items.length < 8 && <Button variant="ghost" onClick={add}><Plus className="w-4 h-4" />Add a speed</Button>}
          <Button busy={busy === 'save'} disabled={items.some((l) => !l.name.trim() || l.eta_max_minutes < l.eta_min_minutes || !l.operating_days.length)} onClick={save}>Save speeds</Button>
        </div>
      )}
    </div>
  );
}

function Hubs() {
  const { can } = useSession();
  const hubs = useApi<{ items: any[] }>('/carrier/hubs');
  const [f, setF] = useState<any | null>(null);
  const { busy, run } = useAction();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { name: f.name, address: f.address, contact_phone: f.contact_phone || undefined, is_main: !!f.is_main };
    if (await run('h', () => (f.id ? patch(`/carrier/hubs/${f.id}`, body) : post('/carrier/hubs', body)), 'Saved')) { setF(null); void hubs.reload(); }
  };
  return (
    <>
      {can('setup.manage') && <Button className="mb-4" onClick={() => setF({ name: '', address: '' })}><Plus className="w-4 h-4" />Add hub</Button>}
      <Card>
        {hubs.loading && !hubs.data ? <Spinner /> : (hubs.data?.items.length ?? 0) === 0 ? <Empty title="No hubs">Add the office where parcels are dropped and cash is handed in.</Empty> : (
          <Table head={['Hub', 'Address', 'Phone', '']}>
            {hubs.data!.items.map((h) => (
              <tr key={h.id} className={h.is_active ? '' : 'opacity-50'}>
                <td className="py-3 pr-4 font-bold">{h.name} {h.is_main && <Badge tone="lime">Main</Badge>}</td>
                <td className="py-3 pr-4">{h.address}</td><td className="py-3 pr-4">{h.contact_phone ?? '—'}</td>
                <td className="py-3 text-right space-x-2">{can('setup.manage') && h.is_active && <><Button size="sm" variant="ghost" onClick={() => setF(h)}>Edit</Button><Button size="sm" variant="danger" onClick={() => run('d', () => del(`/carrier/hubs/${h.id}`), 'Removed').then(() => hubs.reload())}>Remove</Button></>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Modal open={!!f} onClose={() => setF(null)} title={f?.id ? 'Edit hub' : 'Add hub'}>
        {f && <form onSubmit={save} className="space-y-4">
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Address / landmark"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required /></Field>
          <Field label="Phone"><Input value={f.contact_phone ?? ''} onChange={(e) => setF({ ...f, contact_phone: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.is_main} onChange={(e) => setF({ ...f, is_main: e.target.checked })} />Main office</label>
          <Button type="submit" busy={busy === 'h'} className="w-full">Save</Button>
        </form>}
      </Modal>
    </>
  );
}

function Coverage() {
  const { can } = useSession();
  const zones = useApi<{ items: any[] }>('/carrier/coverage');
  const [f, setF] = useState<any | null>(null);
  const { busy, run } = useAction();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { zone_name: f.zone_name, neighborhoods: String(f.text ?? '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) };
    if (await run('z', () => (f.id ? patch(`/carrier/coverage/${f.id}`, body) : post('/carrier/coverage', body)), 'Saved')) { setF(null); void zones.reload(); }
  };
  return (
    <>
      <p className="text-sm text-mute mb-4">Your tariff decides where you deliver. Zones here group neighbourhoods for your dispatchers.</p>
      {can('setup.manage') && <Button className="mb-4" onClick={() => setF({ zone_name: '', text: '' })}><Plus className="w-4 h-4" />Add zone</Button>}
      <div className="grid sm:grid-cols-2 gap-4">
        {(zones.data?.items ?? []).filter((z) => z.is_active).map((z) => (
          <Card key={z.id} hover><div onClick={() => can('setup.manage') && setF({ ...z, text: (z.neighborhoods ?? []).join(', ') })}>
            <p className="font-extrabold">{z.zone_name}</p><p className="text-sm text-mute mt-1">{(z.neighborhoods ?? []).join(', ') || '—'}</p>
          </div></Card>
        ))}
      </div>
      <Modal open={!!f} onClose={() => setF(null)} title="Zone">
        {f && <form onSubmit={save} className="space-y-4">
          <Field label="Zone name"><Input value={f.zone_name} onChange={(e) => setF({ ...f, zone_name: e.target.value })} required /></Field>
          <Field label="Neighbourhoods" hint="Comma or line separated"><Textarea rows={5} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
          <div className="flex gap-2"><Button type="submit" busy={busy === 'z'} className="flex-1">Save</Button>{f.id && <Button type="button" variant="danger" onClick={() => run('zd', () => del(`/carrier/coverage/${f.id}`), 'Removed').then(() => { setF(null); void zones.reload(); })}>Remove</Button>}</div>
        </form>}
      </Modal>
    </>
  );
}

function Policies() {
  const { can } = useSession();
  const [p, setP] = useState<any | null>(null);
  const { busy, run } = useAction();
  useEffect(() => { void get<{ policy: any }>('/carrier/policies').then((r) => setP(r.policy ?? {})); }, []);
  if (!p) return <Spinner />;
  const m = can('setup.manage');
  const save = () => run('p', () => patch('/carrier/policies', {
    max_cod_amount: Number(p.max_cod_amount ?? 0), auto_accept_jobs: !!p.auto_accept_jobs, max_attempts: Number(p.max_attempts ?? 2),
    require_delivery_code: p.require_delivery_code !== false, allow_fragile: !!p.allow_fragile, allow_perishable: !!p.allow_perishable,
    ...(p.cutoff_time ? { cutoff_time: String(p.cutoff_time).slice(0, 5) } : {}),
  }), 'Policies saved');
  return (
    <Card className="max-w-2xl space-y-5">
      <Field label="Largest cash-on-delivery you accept (FCFA)" hint="0 = no limit. Bigger COD jobs are not offered to you."><Input type="number" disabled={!m} value={p.max_cod_amount ?? 0} onChange={(e) => setP({ ...p, max_cod_amount: e.target.value })} /></Field>
      <Field label="Delivery attempts before return"><Select disabled={!m} value={p.max_attempts ?? 2} onChange={(e) => setP({ ...p, max_attempts: e.target.value })}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</Select></Field>
      <Field label="Same-day cut-off"><Input type="time" disabled={!m} value={(p.cutoff_time ?? '').slice(0, 5)} onChange={(e) => setP({ ...p, cutoff_time: e.target.value })} /></Field>
      {[['auto_accept_jobs', 'Accept every job automatically'], ['require_delivery_code', 'Require the buyer’s code to complete a delivery (recommended)'], ['allow_fragile', 'Carry fragile items'], ['allow_perishable', 'Carry perishable food']].map(([k, l]) => (
        <label key={k} className="flex items-center gap-3 text-sm"><input type="checkbox" disabled={!m} checked={k === 'require_delivery_code' ? p[k] !== false : !!p[k]} onChange={(e) => setP({ ...p, [k]: e.target.checked })} />{l}</label>
      ))}
      {p.platform_fee_bps != null && <p className="text-sm text-mute">Mambanda fee on your delivery fees: <b className="text-ink">{p.platform_fee_bps / 100}%</b> (set in your agreement).</p>}
      {m && <Button busy={busy === 'p'} onClick={save}>Save policies</Button>}
    </Card>
  );
}

export default function SetupPage() {
  const [tab, setTab] = useState<Tab>('tariffs');
  return (
    <div>
      <PageHeader title="Coverage & tariffs" subtitle="Where you deliver, what it costs, and how you work." />
      <PageTip id="setup" title="Buyers only see you where a published tariff covers the route" href="/guide">Add a hub and your zones, then publish a rate card (or import your tariff as CSV). Drafts are never shown to buyers.</PageTip>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'tariffs', label: 'Tariffs' }, { id: 'check', label: 'Check a price' }, { id: 'speeds', label: 'Speeds' }, { id: 'hubs', label: 'Hubs' }, { id: 'coverage', label: 'Zones' }, { id: 'policies', label: 'Policies' }]} />
      {tab === 'tariffs' && <Tariffs />}{tab === 'check' && <CheckPrice />}{tab === 'speeds' && <Speeds />}{tab === 'hubs' && <Hubs />}{tab === 'coverage' && <Coverage />}{tab === 'policies' && <Policies />}
    </div>
  );
}
