'use client';

// My map: the carrier's extract of Map 0. Every place in their city, coloured
// by what a buyer there would be quoted, plus the inbox of places worth
// covering (new places under priced areas, and buyers asking for uncovered
// ones). The system suggests; the carrier decides.

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, Inbox, MapPin, Search, X } from 'lucide-react';
import { post } from '@/lib/api';
import { useApi, useSession } from '@/lib/session';
import { xaf } from '@/lib/format';
import { Badge, Button, Card, Empty, ErrorNote, Field, Input, PageHeader, Select, Spinner, Tabs, useAction } from '@/components/ui';
import { PageTip } from '@/components/Guide';
import type { MapPoint } from '@/components/MapView';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[60vh] rounded-2xl border border-line bg-p2" /> });

type Status = 'priced' | 'inherited' | 'excluded' | 'uncovered';
type Place = {
  id: string; kind: string; name: string; parent_id: string | null; depth: number; lat: number | null; lng: number | null;
  status: Status; price_cents: number | null; tier_prices: Record<string, number>; from_place: string | null; demand_30d: number;
};
type MapData = { root: string | null; counts: Record<string, number>; places: Place[]; hubs: Array<{ id: string; name: string; lat: number; lng: number }> };
type Suggestion = {
  id: string; reason: 'demand' | 'new_place'; demand_30d: number; inherited_price_cents: number | null; created_at: string;
  place: { id: string; kind: string; name: string; lat: number | null; lng: number | null; parent: string | null } | null;
};

const STATUS: Record<Status, { label: string; color: string; tone: string; hint: string }> = {
  priced: { label: 'Priced', color: '#c9ee0a', tone: 'lime', hint: 'You set a price for this place' },
  inherited: { label: 'Inherited', color: '#7dd3fc', tone: 'blue', hint: 'Priced through a larger area that contains it' },
  excluded: { label: 'Excluded', color: '#fb7185', tone: 'red', hint: 'You chose not to deliver here' },
  uncovered: { label: 'Not covered', color: '#4b5063', tone: 'mute', hint: 'Buyers here don’t see you' },
};
const ORDER: Record<Status, number> = { priced: 0, inherited: 1, excluded: 2, uncovered: 3 };
const KINDS: Array<[string, string]> = [['district', 'Districts'], ['quarter', 'Quarters'], ['sub_quarter', 'Sub-quarters']];

function PlacePanel({ p, parentName, inheritedFrom, onDone, manage }: { p: Place; parentName?: string; inheritedFrom?: string; onDone: () => void; manage: boolean }) {
  const [price, setPrice] = useState<string>(String(p.price_cents ?? ''));
  const { busy, run } = useAction();
  const act = async (action: 'price' | 'exclude' | 'clear') => {
    const ok = await run(action, () => post('/carrier/map/lanes', { to_place: p.id, action, ...(action === 'price' ? { price_cents: Number(price) } : {}) }),
      action === 'price' ? `${p.name}: ${xaf(Number(price))}` : action === 'exclude' ? `${p.name} excluded` : `${p.name} now follows its area`);
    if (ok) onDone();
  };
  const s = STATUS[p.status];
  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-mute">{p.kind.replace('_', '-')}{parentName ? ` · ${parentName}` : ''}</p>
          <h3 className="text-lg font-extrabold">{p.name}</h3>
        </div>
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
      <p className="text-sm text-mute">
        {p.status === 'priced' && <>Buyers here pay <b className="text-ink">{xaf(p.price_cents)}</b> for a standard delivery.</>}
        {p.status === 'inherited' && <>Buyers here pay <b className="text-ink">{xaf(p.price_cents)}</b>, the price you set for <b className="text-ink">{inheritedFrom ?? 'a larger area'}</b>.</>}
        {p.status === 'excluded' && <>You excluded this place. Buyers here don’t see you.</>}
        {p.status === 'uncovered' && <>No route of yours reaches here.{p.demand_30d > 0 && <> <b className="text-amber-300">{p.demand_30d} buyer{p.demand_30d > 1 ? 's' : ''}</b> asked in the last 30 days.</>}</>}
      </p>
      {Object.keys(p.tier_prices).length > 1 && (
        <div className="flex flex-wrap gap-2">{Object.entries(p.tier_prices).map(([t, v]) => <Badge key={t}>{t} · {xaf(v)}</Badge>)}</div>
      )}
      {manage && (
        <div className="space-y-3">
          <Field label={p.status === 'priced' ? 'Change the price (FCFA)' : 'Set a price for this place (FCFA)'} hint="Places inside it follow this price unless you set their own.">
            <div className="flex gap-2">
              <Input type="number" min={0} step={25} value={price} onChange={(e) => setPrice(e.target.value)} />
              <Button busy={busy === 'price'} disabled={!(Number(price) > 0)} onClick={() => act('price')}>Save</Button>
            </div>
          </Field>
          <div className="flex flex-wrap gap-2">
            {p.status !== 'excluded' && <Button size="sm" variant="ghost" busy={busy === 'exclude'} onClick={() => act('exclude')}>Don’t deliver here</Button>}
            {(p.status === 'priced' || p.status === 'excluded') && <Button size="sm" variant="ghost" busy={busy === 'clear'} onClick={() => act('clear')}>Follow the larger area</Button>}
          </div>
          <p className="text-xs text-mute">Saving updates your live tariff straight away (a new version).</p>
        </div>
      )}
    </Card>
  );
}

function MyMap() {
  const { can } = useSession();
  const map = useApi<MapData>('/carrier/map?kinds=district,quarter,sub_quarter');
  const [status, setStatus] = useState<Status | 'all' | 'demand'>('all');
  const [kind, setKind] = useState<string>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);

  const byId = useMemo(() => new Map((map.data?.places ?? []).map((p) => [p.id, p])), [map.data]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return (map.data?.places ?? []).filter((p) =>
      (status === 'all' || (status === 'demand' ? p.demand_30d > 0 && p.status === 'uncovered' : p.status === status))
      && (kind === 'all' || p.kind === kind)
      && (!t || p.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(t)))
      // What needs attention first: priced, then asked-for, then the rest by name.
      .sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.demand_30d - a.demand_30d || a.name.localeCompare(b.name));
  }, [map.data, status, kind, q]);
  const points: MapPoint[] = useMemo(() => shown.filter((p) => p.lat != null && p.lng != null).map((p) => ({
    id: p.id, lat: p.lat!, lng: p.lng!, color: STATUS[p.status].color, label: p.name,
    size: p.kind === 'district' ? 10 : p.kind === 'quarter' ? 6 : 4,
  })), [shown]);

  if (map.error) return <ErrorNote error={map.error} />;
  if (!map.data) return <Spinner />;
  if (!map.data.root) return <Card><Empty title="No map yet">Your city isn’t on Mambanda’s map yet. Contact support.</Empty></Card>;
  const c = map.data.counts;
  const selected = sel ? byId.get(sel) : undefined;
  const demandCount = map.data.places.filter((p) => p.demand_30d > 0 && p.status === 'uncovered').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['all', 'priced', 'inherited', 'excluded', 'uncovered'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border transition ${status === s ? 'border-lime text-ink bg-p2' : 'border-line text-mute hover:text-ink'}`}>
            {s !== 'all' && <span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS[s].color }} />}
            {s === 'all' ? 'All' : STATUS[s].label}
            <span className="opacity-70">{s === 'all' ? map.data!.places.length : c[s] ?? 0}</span>
          </button>
        ))}
        {(demandCount > 0 || status === 'demand') && (
          <button onClick={() => setStatus('demand')}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition ${status === 'demand' ? 'border-amber-300 text-amber-200 bg-p2' : 'border-amber-300/40 text-amber-300 hover:text-amber-200'}`}>
            Asked for, not covered <span className="opacity-70">{demandCount}</span>
          </button>
        )}
      </div>
      <div className="grid lg:grid-cols-[1fr_360px] gap-4">
        <MapView points={points} hubs={map.data.hubs} selected={sel} onSelect={setSel} fitKey={`${status}|${kind}|${map.data.root}`} className="h-[50vh] lg:h-[68vh]" />
        <div className="space-y-4 min-w-0">
          {selected
            ? <>
                <PlacePanel key={selected.id} p={selected} manage={can('setup.manage')}
                  parentName={selected.parent_id ? byId.get(selected.parent_id)?.name : undefined}
                  inheritedFrom={selected.from_place ? byId.get(selected.from_place)?.name : undefined}
                  onDone={() => void map.reload()} />
                <button className="text-sm text-mute hover:text-ink" onClick={() => setSel(null)}>← Back to the list</button>
              </>
            : (
              <Card className="p-4! space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                    <Input className="pl-9" placeholder="Find a place" value={q} onChange={(e) => setQ(e.target.value)} />
                  </div>
                  <Select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind" className="w-36! shrink-0">
                    <option value="all">All kinds</option>
                    {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>
                </div>
                <div className="max-h-[52vh] overflow-y-auto -mx-1">
                  {shown.length === 0 && <p className="text-sm text-mute p-3">Nothing matches.</p>}
                  {shown.slice(0, 300).map((p) => (
                    <button key={p.id} onClick={() => setSel(p.id)} className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-p2 text-left">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS[p.status].color }} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold truncate">{p.name}</span>
                        <span className="block text-xs text-mute truncate">{p.kind.replace('_', '-')}{p.parent_id && byId.get(p.parent_id) ? ` · ${byId.get(p.parent_id)!.name}` : ''}{p.lat == null ? ' · no pin yet' : ''}</span>
                      </span>
                      <span className="text-xs text-right shrink-0">
                        {p.price_cents != null ? <span className="font-semibold">{xaf(p.price_cents)}</span> : <span className="text-mute">—</span>}
                        {p.demand_30d > 0 && p.status === 'uncovered' && <span className="block text-amber-300">{p.demand_30d} asked</span>}
                      </span>
                    </button>
                  ))}
                  {shown.length > 300 && <p className="text-xs text-mute p-2">Showing 300 of {shown.length}. Search to narrow it down.</p>}
                </div>
              </Card>
            )}
        </div>
      </div>
      <p className="text-xs text-mute">Map data © OpenStreetMap contributors. A place missing? Suggest it from the Inbox tab.</p>
    </div>
  );
}

function CoverageInbox({ onChange }: { onChange: () => void }) {
  const { can } = useSession();
  const list = useApi<{ items: Suggestion[] }>('/carrier/coverage/suggestions');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const { busy, run } = useAction();
  const [propose, setPropose] = useState<{ name: string; parent: string; note: string } | null>(null);
  const parents = useApi<{ places: Place[] }>('/carrier/map?kinds=district,quarter');
  const manage = can('setup.manage');

  const decide = async (s: Suggestion, action: 'accept' | 'price' | 'exclude' | 'dismiss') => {
    const ok = await run(`${s.id}:${action}`, () => post(`/carrier/coverage/suggestions/${s.id}`, { action, ...(action === 'price' ? { price_cents: Number(prices[s.id]) } : {}) }),
      action === 'dismiss' ? 'Dismissed' : action === 'exclude' ? 'Excluded' : 'Added to your tariff');
    if (ok) { void list.reload(); onChange(); }
  };
  const sendProposal = async () => {
    if (!propose) return;
    const ok = await run('prop', () => post('/carrier/places/proposals', { name: propose.name, parent_id: propose.parent, note: propose.note || undefined }), 'Sent to Mambanda for review');
    if (ok) setPropose(null);
  };

  if (list.error) return <ErrorNote error={list.error} />;
  if (!list.data) return <Spinner />;
  const items = list.data.items.filter((s) => s.place);

  return (
    <div className="space-y-4 max-w-3xl">
      {items.length === 0 && <Card><Empty title="Nothing to decide">When buyers ask for places you don’t cover, or Mambanda adds places inside your areas, they show up here.</Empty></Card>}
      {items.map((s) => (
        <Card key={s.id} className="p-5!">
          <div className="flex flex-wrap items-start gap-3">
            <MapPin className="w-5 h-5 text-lime mt-0.5" />
            <div className="flex-1 min-w-[12rem]">
              <p className="font-bold">{s.place!.name}{s.place!.parent && <span className="text-mute font-normal"> · {s.place!.parent}</span>}</p>
              <p className="text-sm text-mute">
                {s.reason === 'demand'
                  ? <><b className="text-amber-300">{s.demand_30d} buyer{s.demand_30d > 1 ? 's' : ''}</b> asked for delivery here in 30 days. You don’t cover it.</>
                  : <>New on the map, inside an area you price.{s.inherited_price_cents != null && <> It would cost <b className="text-ink">{xaf(s.inherited_price_cents)}</b>.</>}</>}
              </p>
            </div>
          </div>
          {manage && (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              {s.inherited_price_cents != null && <Button size="sm" busy={busy === `${s.id}:accept`} onClick={() => decide(s, 'accept')}><Check className="w-4 h-4" />Accept at {xaf(s.inherited_price_cents)}</Button>}
              <div className="flex gap-2 items-center">
                <Input type="number" min={0} step={25} placeholder="Price (FCFA)" className="w-36! py-1.5!" value={prices[s.id] ?? ''} onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} />
                <Button size="sm" variant={s.inherited_price_cents == null ? 'primary' : 'ghost'} disabled={!(Number(prices[s.id]) > 0)} busy={busy === `${s.id}:price`} onClick={() => decide(s, 'price')}>Set price</Button>
              </div>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" busy={busy === `${s.id}:exclude`} onClick={() => decide(s, 'exclude')}>Don’t deliver</Button>
              <button aria-label="Dismiss" className="text-mute hover:text-ink p-1" onClick={() => decide(s, 'dismiss')}><X className="w-4 h-4" /></button>
            </div>
          )}
        </Card>
      ))}
      {manage && (
        <Card className="p-5! space-y-3">
          <p className="font-bold">A place is missing from the map?</p>
          {!propose
            ? <Button size="sm" variant="ghost" onClick={() => setPropose({ name: '', parent: '', note: '' })}>Suggest a place</Button>
            : (
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Name"><Input value={propose.name} onChange={(e) => setPropose({ ...propose, name: e.target.value })} placeholder="e.g. Carrefour Ndokoti" /></Field>
                <Field label="Inside">
                  <Select value={propose.parent} onChange={(e) => setPropose({ ...propose, parent: e.target.value })}>
                    <option value="">Choose…</option>
                    {(parents.data?.places ?? []).slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.kind.replace('_', '-')})</option>)}
                  </Select>
                </Field>
                <div className="sm:col-span-2"><Field label="Note (optional)"><Input value={propose.note} onChange={(e) => setPropose({ ...propose, note: e.target.value })} placeholder="Behind the Total station, near the market" /></Field></div>
                <div className="flex gap-2">
                  <Button size="sm" busy={busy === 'prop'} disabled={propose.name.trim().length < 2 || !propose.parent} onClick={sendProposal}>Send for review</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPropose(null)}>Cancel</Button>
                </div>
              </div>
            )}
        </Card>
      )}
    </div>
  );
}

export default function MapPage() {
  const [tab, setTab] = useState<'map' | 'inbox'>('map');
  const inbox = useApi<{ items: Suggestion[] }>('/carrier/coverage/suggestions');
  const [k, setK] = useState(0);
  return (
    <div>
      <PageHeader title="My map" subtitle="Where buyers can choose you, and what they pay, place by place." />
      <PageTip id="map" title="Price an area once; places inside it follow" href="/guide">Price Bonabéri and every quarter inside it gets that price. Set a different price, or exclude a place, only where it matters.</PageTip>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'map', label: 'Map' }, { id: 'inbox', label: 'Inbox', count: inbox.data?.items.length }]} />
      {tab === 'map' && <MyMap key={k} />}
      {tab === 'inbox' && <CoverageInbox onChange={() => { setK(k + 1); void inbox.reload(); }} />}
      {tab === 'map' && (inbox.data?.items.length ?? 0) > 0 && (
        <button onClick={() => setTab('inbox')} className="mt-4 flex items-center gap-2 text-sm text-lime"><Inbox className="w-4 h-4" />{inbox.data!.items.length} place{inbox.data!.items.length > 1 ? 's' : ''} waiting for your decision</button>
      )}
    </div>
  );
}
