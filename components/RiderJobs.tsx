'use client';

// The rider's day, on the web: used by /ride (a rider signed in to the portal)
// and by the embedded rider screens inside a partner's app. Same /rider API as
// the Mambanda Delivery mobile app.
import React, { useEffect, useState } from 'react';
import { Bike, CheckCircle2, MapPin, MessageCircle, Phone } from 'lucide-react';
import { ApiError, get, post } from '@/lib/api';
import { BEFORE_PICKUP, STAGES, when, xaf } from '@/lib/format';
import { Button, Card, Empty, ErrorNote, Field, Input, Select, SkeletonRows, StageBadge, Tabs, useAction } from './ui';
import { CashSummary, PickupCode } from './JobCash';

const digits = (p: unknown) => String(p ?? '').replace(/[^0-9]/g, '');
function CallRow({ phone, name }: { phone?: string | null; name?: string | null }) {
  if (!phone) return name ? <p className="text-sm">{name}</p> : null;
  return (
    <div className="space-y-2">
      {name && <p className="text-sm font-semibold">{name}</p>}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <a className="mambanda-btn-ghost text-sm px-4 py-2.5" href={`tel:${phone}`}><Phone className="w-4 h-4" />Call</a>
        <a className="mambanda-btn-ghost text-sm px-4 py-2.5" href={`https://wa.me/${digits(phone)}`} target="_blank" rel="noreferrer"><MessageCircle className="w-4 h-4" />WhatsApp</a>
      </div>
    </div>
  );
}

const NEXT: Record<string, Array<[string, string]>> = {
  assigned: [['picked_up', 'I have the parcel']],
  picked_up: [['out_for_delivery', 'On my way to the buyer'], ['at_hub', 'Dropped at the hub']],
  at_hub: [['out_for_delivery', 'Out for delivery']],
  delivery_failed: [['out_for_delivery', 'Try again'], ['at_hub', 'Back at the hub']],
  returning: [['returned', 'Returned to sender']],
};

export default function RiderJobs({ only }: { only?: string }) {
  const [me, setMe] = useState<any | null>(null);
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const [jobs, setJobs] = useState<any[] | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [code, setCode] = useState<Record<string, string>>({});
  const [fail, setFail] = useState<Record<string, string>>({});
  const { busy, run } = useAction();

  const load = async () => {
    try {
      const [m, j] = await Promise.all([get('/rider/me'), get<{ items: any[] }>(`/rider/jobs?scope=${tab}`)]);
      setMe(m);
      setJobs(only ? j.items.filter((x) => x.id === only) : j.items);
      setErr(null);
    } catch (e) { setErr(e as ApiError); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);
  useEffect(() => {
    if (!navigator.geolocation || !jobs?.length) return;
    const ping = () => navigator.geolocation.getCurrentPosition((p) => void post('/rider/location', { lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => undefined), () => undefined, { maximumAge: 60_000 });
    ping();
    const id = setInterval(ping, 60_000);
    return () => clearInterval(id);
  }, [jobs?.length]);

  const go = async (key: string, fn: () => Promise<unknown>, ok: string) => { if (await run(key, fn, ok) !== undefined) void load(); };

  if (err) return <ErrorNote error={err.code === 'not_a_rider' ? 'This account is not a rider. Ask your company for a rider invite.' : err} onRetry={load} />;
  if (!me || !jobs) return <Card><SkeletonRows rows={3} /></Card>;
  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-4">
        <div className="col-span-2 sm:flex-1 min-w-0 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-p2 border border-line flex items-center justify-center text-accent shrink-0"><Bike className="w-5 h-5" /></div>
          <div className="min-w-0"><p className="font-extrabold truncate">{me.rider?.name}</p><p className="text-sm text-mute truncate">{me.carrier?.name}</p></div>
        </div>
        <div><p className="text-[11px] uppercase tracking-wider font-semibold text-mute">Cash with you</p><p className="font-extrabold text-accent tabular text-lg">{xaf(me.cash_on_hand_cents)}</p></div>
        <Select aria-label="My status" className="sm:w-40" value={me.rider?.availability_status} onChange={(e) => go('av', () => post('/rider/status', { status: e.target.value }), 'Status updated')}>
          {[['available', 'Available'], ['busy', 'Busy'], ['break', 'On a break'], ['offline', 'Offline']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Card>
      {!only && <Tabs value={tab} onChange={setTab} tabs={[{ id: 'active', label: 'To do', count: tab === 'active' ? jobs.length : undefined }, { id: 'done', label: 'Done' }]} />}
      {jobs.length === 0 && <Card><Empty title={tab === 'active' ? 'No deliveries assigned' : 'Nothing finished in the last 2 weeks'}>Your dispatcher assigns jobs to you.</Empty></Card>}
      {jobs.map((j) => {
        const beforePickup = BEFORE_PICKUP.has(j.stage);
        return (
        <Card key={j.id} className="space-y-4">
          <div className="flex items-center justify-between gap-2"><p className="font-extrabold">{j.reference}{j.item_title ? <span className="font-normal text-mute"> · {j.item_title}</span> : null}</p><StageBadge stage={j.stage} /></div>

          {/* Pickup first while it is still ahead, then the buyer. */}
          <div className={`rounded-2xl border p-3 space-y-2 ${beforePickup ? 'border-line' : 'border-line opacity-60'}`}>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-mute flex items-center gap-1.5">{beforePickup ? 'Pick up' : <><CheckCircle2 className="w-3.5 h-3.5 text-ok" />Picked up</>}</p>
            <p className="text-sm flex gap-2"><MapPin className="w-4 h-4 text-mute shrink-0 mt-0.5" />{j.from_location}{j.pickup_address ? ` — ${j.pickup_address}` : ''}</p>
            {beforePickup && <CallRow phone={j.details_hidden ? null : j.pickup_phone} name={j.pickup_contact_name} />}
          </div>
          {beforePickup && <PickupCode job={j} />}

          <div className="rounded-2xl border border-line p-3 space-y-2">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-mute">Deliver to</p>
            <p className="text-sm flex gap-2"><MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />{j.to_location}{j.delivery_address ? ` — ${j.delivery_address}` : ''}</p>
            <CallRow phone={j.details_hidden ? null : j.contact_phone} name={j.contact_name} />
          </div>

          {tab === 'active' && <CashSummary job={j} size={j.stage === 'out_for_delivery' ? 'lg' : 'md'} />}

          {tab === 'active' && (NEXT[j.stage] ?? []).length > 0 && (
            <div className="grid gap-2 sm:flex sm:flex-wrap">
              {(NEXT[j.stage] ?? []).map(([to, label], k) => <Button key={to} variant={k === 0 ? 'primary' : 'ghost'} className="w-full sm:w-auto py-3" busy={busy === `${j.id}${to}`} onClick={() => go(`${j.id}${to}`, () => post(`/rider/jobs/${j.id}/stage`, { to, happened_at: new Date().toISOString() }), STAGES[to]?.label ?? 'Updated')}>{label}</Button>)}
            </div>
          )}
          {j.stage === 'out_for_delivery' && (
            <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-line">
              <form onSubmit={(e) => { e.preventDefault(); void go(`${j.id}d`, () => post(`/rider/jobs/${j.id}/deliver`, { code: code[j.id], happened_at: new Date().toISOString() }), 'Delivered'); }} className="space-y-2">
                <Field label="Buyer's 6-digit code" hint={j.amount_to_collect_cents > 0 ? `Take ${xaf(j.amount_to_collect_cents)} first, then type the code.` : 'The buyer reads it in their Mambanda app.'}>
                  <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" className="text-center text-2xl font-extrabold tracking-[0.4em] py-3" value={code[j.id] ?? ''} onChange={(e) => setCode({ ...code, [j.id]: e.target.value.replace(/\D/g, '') })} required />
                </Field>
                <Button type="submit" className="w-full py-3" busy={busy === `${j.id}d`}>Delivered</Button>
              </form>
              <form onSubmit={(e) => { e.preventDefault(); void go(`${j.id}f`, () => post(`/rider/jobs/${j.id}/fail`, { reason: fail[j.id] ?? 'no_answer' }), 'Attempt recorded'); }} className="space-y-2">
                <Field label="Could not deliver"><Select value={fail[j.id] ?? 'no_answer'} onChange={(e) => setFail({ ...fail, [j.id]: e.target.value })}>
                  <option value="no_answer">Buyer not answering</option><option value="address_not_found">Address not found</option><option value="refused">Refused</option><option value="no_cash">No cash</option><option value="reschedule">Another day</option><option value="unsafe">Unsafe</option><option value="other">Other</option>
                </Select></Field>
                <Button type="submit" variant="danger" className="w-full py-3" busy={busy === `${j.id}f`}>Record attempt</Button>
              </form>
            </div>
          )}
          <p className="text-xs text-mute">Updated {when(j.updated_at)}</p>
        </Card>
        );
      })}
    </div>
  );
}
