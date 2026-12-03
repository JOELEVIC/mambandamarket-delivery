'use client';

// Search Map 0 as you type and pick one place. Lanes point at place ids, so a
// carrier never types a neighbourhood name that only half-matches.

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { get } from '@/lib/api';
import { inputCls } from './ui';

export type PickedPlace = { id: string; name: string; kind?: string; path?: string };

export default function PlacePicker({
  value, onChange, placeholder = 'Search a quarter, street or landmark', disabled, kinds,
}: {
  value: PickedPlace | null;
  onChange: (p: PickedPlace | null) => void;
  placeholder?: string;
  disabled?: boolean;
  kinds?: string;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PickedPlace[]>([]);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = q.trim();
    let dead = false;
    const h = setTimeout(() => {
      if (t.length < 2) { setItems([]); return; }
      void get<{ results: PickedPlace[] }>(`/places/search?q=${encodeURIComponent(t)}&limit=12${kinds ? `&kinds=${kinds}` : ''}`)
        .then((r) => { if (!dead) { setItems(r.results ?? []); setActive(0); } })
        .catch(() => { if (!dead) setItems([]); });
    }, 180);
    return () => { dead = true; clearTimeout(h); };
  }, [q, kinds]);

  useEffect(() => {
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);

  const pick = (p: PickedPlace) => { onChange(p); setQ(''); setOpen(false); };

  if (value) {
    return (
      <div className={`${inputCls} flex items-center gap-2`} title={value.path ?? value.name}>
        <MapPin className="w-4 h-4 text-accent shrink-0" />
        <span className="flex-1 min-w-0 truncate">{value.name}{value.path && value.path !== value.name && <span className="text-mute"> · {value.path.split(' · ').slice(1, 3).join(' · ')}</span>}</span>
        {!disabled && <button type="button" aria-label="Change place" onClick={() => onChange(null)} className="text-mute hover:text-ink"><X className="w-4 h-4" /></button>}
      </div>
    );
  }
  return (
    <div ref={box} className="relative">
      <input
        className={inputCls} value={q} placeholder={placeholder} disabled={disabled}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && items[active]) { e.preventDefault(); pick(items[active]!); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute z-30 mt-1 w-full min-w-[16rem] rounded-xl border border-line bg-p1 shadow-2xl max-h-72 overflow-y-auto">
          {items.length === 0 && <p className="text-sm text-mute px-3 py-2.5">No place found. Suggest it from My map → Inbox.</p>}
          {items.map((p, i) => (
            <button key={p.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
              className={`w-full text-left px-3 py-2 ${i === active ? 'bg-p2' : ''} hover:bg-p2`}>
              <span className="block text-sm font-semibold">{p.name} <span className="text-[10px] uppercase tracking-wider text-mute ml-1">{p.kind?.replace('_', '-')}</span></span>
              {p.path && <span className="block text-xs text-mute truncate">{p.path}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
