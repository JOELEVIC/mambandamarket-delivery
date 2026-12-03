'use client';

import React, { useState } from 'react';
import { FlaskConical, Inbox, PackageCheck, Search, Truck } from 'lucide-react';
import { useApi } from '@/lib/session';
import { when, xaf } from '@/lib/format';
import { Card, Empty, ErrorNote, Input, PageHeader, SkeletonRows, StageBadge, Table, Tabs } from '@/components/ui';
import { CollectCell, PickupCode } from '@/components/JobCash';
import { PageTip } from '@/components/Guide';
import JobDrawer from '@/components/JobDrawer';
import { ProductThumb } from '@/components/ProductPhotos';

type Tab = 'offers' | 'open' | 'done' | 'test';

export default function JobsPage() {
  const [tab, setTab] = useState<Tab>('offers');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const inbox = useApi<{ items: any[]; total: number }>('/carrier/inbox?limit=100');
  const path = tab === 'offers' ? null : tab === 'test'
    ? '/carrier/jobs?scope=all&env=test&limit=100'
    : `/carrier/jobs?scope=${tab}&limit=100${q ? `&q=${encodeURIComponent(q)}` : ''}`;
  const jobs = useApi<{ items: any[]; total: number }>(path);
  const rows = tab === 'offers' ? (inbox.data?.items ?? []).map((o) => ({ ...o.job, offer: o })) : jobs.data?.items ?? [];
  const loading = tab === 'offers' ? inbox.loading && !inbox.data : jobs.loading && !jobs.data;

  return (
    <div>
      <PageHeader title="Jobs" subtitle="Offers from Mambanda, jobs in progress and the history." />
      <PageTip id="jobs" title="Accept offers before the countdown ends" href="/guide">A buyer who picks you creates an offer. Accept it in time, then assign a rider — the buyer sees the parcel live, and the rider confirms delivery with the buyer’s 6-digit code.</PageTip>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'offers', label: 'Offers', count: inbox.data?.total }, { id: 'open', label: 'In progress' }, { id: 'done', label: 'Finished' }, { id: 'test', label: 'Sandbox' }]} />
        {tab !== 'offers' && (
          <div className="relative mb-6 sm:w-64"><Search className="w-4 h-4 absolute left-3 top-3 text-mute" /><Input className="pl-9" placeholder="MB-10234" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        )}
      </div>
      <Card>
        <ErrorNote error={tab === 'offers' ? inbox.error : jobs.error} onRetry={tab === 'offers' ? inbox.reload : jobs.reload} />
        {loading ? <SkeletonRows /> : rows.length === 0 ? <EmptyFor tab={tab} searching={!!q} /> : (
          <>
            {/* Phone: one card per job, the things a dispatcher acts on first. */}
            <ul className="sm:hidden divide-y divide-line -my-2">
              {rows.map((j) => (
                <li key={j.id}>
                  <button onClick={() => setOpen(j.id)} className="w-full text-left py-3 flex gap-3 items-start">
                    <ProductThumb urls={j.image_urls} />
                    <span className="flex-1 min-w-0 space-y-1">
                      <span className="flex items-center justify-between gap-2"><b className="text-sm">{j.reference}</b><StageBadge stage={j.stage} /></span>
                      <span className="block text-sm truncate">{j.from_location} → {j.to_location}</span>
                      <span className="flex items-end justify-between gap-2">
                        <CollectCell job={j} />
                        <span className="flex flex-col items-end gap-1"><PickupCode job={j} compact /><span className="text-xs text-mute">{when(j.offer?.expires_at ? j.offer.offered_at : j.updated_at)}</span></span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="hidden sm:block">
              <Table head={['Reference', 'Route', 'Buyer', 'Your fee', 'Collect at door', 'Stage', 'Updated']}>
                {rows.map((j: any) => (
                  <tr key={j.id} onClick={() => setOpen(j.id)} className="cursor-pointer hover:bg-p2/60">
                    <td className="py-3 pr-4"><div className="flex items-center gap-3"><ProductThumb urls={j.image_urls} /><span className="font-bold whitespace-nowrap">{j.reference}</span></div></td>
                    <td className="py-3 pr-4">{j.from_location} → {j.to_location}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{j.contact_name ?? '—'}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{xaf(j.quoted_total_cents)}</td>
                    <td className="py-3 pr-4"><CollectCell job={j} /></td>
                    <td className="py-3 pr-4"><div className="flex flex-col items-start gap-1"><StageBadge stage={j.stage} /><PickupCode job={j} compact /></div></td>
                    <td className="py-3 pr-4 text-mute whitespace-nowrap">{when(j.offer?.expires_at ? j.offer.offered_at : j.updated_at)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </>
        )}
      </Card>
      <JobDrawer id={open} onClose={() => setOpen(null)} onChanged={() => { void inbox.reload(); void jobs.reload(); }} />
    </div>
  );
}

function EmptyFor({ tab, searching }: { tab: Tab; searching: boolean }) {
  if (searching) return <Empty icon={Search} title="No job with that reference">Check the MB- number, or look in Finished.</Empty>;
  if (tab === 'offers') return <Empty icon={Inbox} title="No open offers">When a buyer picks you, the offer lands here and on your phone. Accept it before the countdown ends.</Empty>;
  if (tab === 'open') return <Empty icon={Truck} title="Nothing on the road">Accepted jobs stay here until they are delivered or returned.</Empty>;
  if (tab === 'test') return <Empty icon={FlaskConical} title="No sandbox jobs">Test bookings made with a test API key show here; they never move money.</Empty>;
  return <Empty icon={PackageCheck} title="No finished jobs yet">Delivered, returned and cancelled jobs are kept here.</Empty>;
}
