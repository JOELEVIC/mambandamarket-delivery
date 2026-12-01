'use client';

// The product a job carries, as the buyer saw it in the app: a thumbnail in
// lists, a strip in the job, and a full-screen gallery on click. The URLs are
// the listing's public pictures (`image_urls` from /carrier/jobs).
import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Package, X } from 'lucide-react';

export function ProductThumb({ urls, size = 40 }: { urls?: string[] | null; size?: number }) {
  const [open, setOpen] = useState(false);
  const list = urls ?? [];
  const box = { width: size, height: size };
  if (!list.length) {
    return (
      <span style={box} aria-hidden="true" className="shrink-0 inline-flex items-center justify-center rounded-lg bg-p2 border border-line text-mute">
        <Package className="w-4 h-4" />
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        style={box}
        title={list.length === 1 ? 'See the picture' : `See all ${list.length} pictures`}
        // The row behind it opens the job; this opens only the pictures.
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className="relative shrink-0 rounded-lg overflow-hidden border border-line bg-p2 cursor-zoom-in"
      >
        <img src={list[0]} alt="" loading="lazy" className="w-full h-full object-cover" />
        {list.length > 1 && (
          <span className="absolute right-0.5 bottom-0.5 rounded px-1 text-[10px] leading-4 text-white bg-black/65">{list.length}</span>
        )}
      </button>
      {open && <Gallery urls={list} start={0} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ProductPhotos({ urls }: { urls?: string[] | null }) {
  const [at, setAt] = useState<number | null>(null);
  const list = urls ?? [];
  if (!list.length) return null;
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-mute font-semibold mb-2">The product</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {list.map((u, i) => (
          <button key={u} type="button" onClick={() => setAt(i)}
            className="shrink-0 w-24 h-24 rounded-2xl overflow-hidden border border-line bg-p2 cursor-zoom-in">
            <img src={u} alt={`Product picture ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
      {at != null && <Gallery urls={list} start={at} onClose={() => setAt(null)} />}
    </div>
  );
}

function Gallery({ urls, start, onClose }: { urls: string[]; start: number; onClose: () => void }) {
  const [at, setAt] = useState(start);
  const move = useCallback((d: number) => setAt((i) => (i + d + urls.length) % urls.length), [urls.length]);
  useEffect(() => {
    // Capture phase: Esc closes the pictures, not the job modal underneath.
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); }
      else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key === 'ArrowRight') move(1);
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [move, onClose]);
  const many = urls.length > 1;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  return (
    <div role="dialog" aria-modal="true" aria-label="Product pictures"
      className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4"
      onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <button type="button" aria-label="Close" onClick={(e) => { stop(e); onClose(); }}
        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"><X className="w-5 h-5" /></button>
      <div className="flex items-center gap-3 w-full max-w-4xl justify-center" onClick={stop}>
        {many && <button type="button" aria-label="Previous" onClick={() => move(-1)} className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronLeft className="w-6 h-6" /></button>}
        <img src={urls[at]} alt={`Product picture ${at + 1}`} className="max-h-[75vh] max-w-full min-w-0 object-contain rounded-2xl" />
        {many && <button type="button" aria-label="Next" onClick={() => move(1)} className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronRight className="w-6 h-6" /></button>}
      </div>
      {many && (
        <div className="mt-4 flex gap-2 overflow-x-auto max-w-full" onClick={stop}>
          {urls.map((u, i) => (
            <button key={u} type="button" aria-label={`Picture ${i + 1}`} onClick={() => setAt(i)}
              className={`shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 ${i === at ? 'border-white' : 'border-transparent opacity-60'}`}>
              <img src={u} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-xs text-white/70">{many ? `${at + 1} / ${urls.length}` : ''}</p>
    </div>
  );
}
