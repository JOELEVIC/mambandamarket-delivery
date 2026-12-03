'use client';

// Building blocks in the portal's design language: two tones (night or paper
// panels) and one lime accent, Poppins, 20px cards, pill buttons. Colours come
// from the theme tokens in globals.css (bg, p1, p2, line, ink, mute, accent,
// ok, warn, bad, info), never as hex or raw Tailwind palette colours, so light
// and dark both work.
//
// Type scale: page title 24/28 extrabold · section 16 extrabold · body 14 ·
// small 12 · label 11 uppercase. Spacing: 4 · 8 · 12 · 16 · 24 · 32.
import React, { useEffect, useState } from 'react';
import { AlertCircle, Inbox, Loader2, WifiOff, X, type LucideIcon } from 'lucide-react';
import { STAGES } from '@/lib/format';
import type { ApiError } from '@/lib/api';

export function Card({ children, className = '', hover = false }: { children: React.ReactNode; className?: string; hover?: boolean }) {
  return <div className={`mambanda-card ${hover ? 'mambanda-card-hover' : ''} ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
      <div className="min-w-0">
        {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent mb-1">{eyebrow}</p>}
        <h1 className="text-2xl sm:text-[28px] leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="text-sm text-mute mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/** A heading inside a page or card, with an optional action on the right. */
export function SectionTitle({ children, action, hint }: { children: React.ReactNode; action?: React.ReactNode; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 className="text-base font-extrabold text-ink">{children}</h2>
        {hint && <p className="text-xs text-mute mt-0.5">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; busy?: boolean; size?: 'sm' | 'md' };
export function Button({ variant = 'primary', busy, size = 'md', className = '', children, disabled, ...rest }: BtnProps) {
  const base = size === 'sm' ? 'text-xs px-3.5 py-1.5' : 'text-sm px-5 py-2.5';
  const look = variant === 'primary' ? 'mambanda-btn' : variant === 'danger' ? 'mambanda-btn-danger' : 'mambanda-btn-ghost';
  return (
    <button className={`${look} ${base} disabled:opacity-50 disabled:pointer-events-none ${className}`} disabled={disabled || busy} {...rest}>
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

const TONE: Record<string, string> = {
  lime: 'text-accent border-accent/30 bg-accent/10',
  green: 'text-ok border-ok/30 bg-ok/10',
  blue: 'text-info border-info/30 bg-info/10',
  amber: 'text-warn border-warn/30 bg-warn/10',
  red: 'text-bad border-bad/30 bg-bad/10',
  mute: 'text-mute border-line bg-p2',
};
export function Badge({ tone = 'mute', children }: { tone?: keyof typeof TONE | string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${TONE[tone] ?? TONE.mute}`}>{children}</span>;
}
export function StageBadge({ stage }: { stage: string }) {
  const s = STAGES[stage] ?? { label: stage, tone: 'mute' as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'lime' | 'red' | 'amber' }) {
  const color = tone === 'red' ? 'text-bad' : tone === 'amber' ? 'text-warn' : tone === 'lime' ? 'text-accent' : 'text-ink';
  return (
    <Card>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className={`text-xl sm:text-2xl font-extrabold mt-2 tabular ${color}`}>{value}</p>
      {hint && <p className="text-xs text-mute mt-1">{hint}</p>}
    </Card>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <div role="status" className="flex items-center gap-2 text-mute text-sm py-10 justify-center"><Loader2 className="w-4 h-4 animate-spin" />{label}</div>;
}

/** Placeholder rows shaped like a list that is loading. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3 py-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="skeleton w-10 h-10 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5" style={{ width: `${70 - i * 9}%` }} />
            <div className="skeleton h-3 w-1/3" />
          </div>
          <div className="skeleton h-5 w-20 rounded-full hidden sm:block" />
        </div>
      ))}
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: ApiError | Error | string | null; onRetry?: () => void }) {
  if (!error) return null;
  const msg = typeof error === 'string' ? error : error.message;
  const offline = typeof error === 'object' && 'code' in error && (error as ApiError).code === 'network';
  const Icon = offline ? WifiOff : AlertCircle;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-bad/30 bg-bad/10 text-bad text-sm px-4 py-3 mb-4">
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <span className="flex-1">{msg}</span>
      {onRetry && <button className="underline font-semibold shrink-0" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children, icon: Icon = Inbox, action }: { title: string; children?: React.ReactNode; icon?: LucideIcon; action?: React.ReactNode }) {
  return (
    <div className="text-center py-10 sm:py-12 px-4">
      <div className="mx-auto mb-3 w-11 h-11 rounded-2xl bg-p2 border border-line flex items-center justify-center text-mute"><Icon className="w-5 h-5" /></div>
      <p className="font-bold text-ink">{title}</p>
      {children && <div className="text-sm text-mute mt-1 max-w-md mx-auto">{children}</div>}
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title}
        className={`relative w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92dvh] overflow-y-auto bg-p1 border border-line rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--shadow)]`}>
        <div className="flex items-center justify-between gap-3 mb-5 sticky -top-5 sm:-top-6 -mx-5 sm:-mx-6 px-5 sm:px-6 py-2 bg-p1 z-10">
          <h2 className="text-lg font-extrabold truncate">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="p-2 rounded-xl text-mute hover:text-ink hover:bg-p2"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-mute mt-1">{hint}</span>}
    </label>
  );
}

export const inputCls = 'w-full bg-p2 border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink placeholder:text-mute/70 focus:outline-none focus:border-accent';

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: Array<{ id: T; label: string; count?: number }> }) {
  return (
    <div className="flex gap-1 p-1 bg-p1 border border-line rounded-full w-fit max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden mb-6">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`whitespace-nowrap text-sm font-semibold px-4 py-2 rounded-full transition ${value === t.id ? 'bg-lime text-on-lime' : 'text-mute hover:text-ink'}`}>
          {t.label}{t.count != null && <span className="ml-1.5 opacity-70">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto -mx-6 px-6">
      <table className="w-full text-sm tabular">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-mute border-b border-line">
            {head.map((h) => <th key={h} className="py-3 pr-4 font-semibold whitespace-nowrap">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

let toastSet: ((t: { msg: string; tone: 'ok' | 'err' } | null) => void) | null = null;
export function toast(msg: string, tone: 'ok' | 'err' = 'ok') {
  toastSet?.({ msg, tone });
}
export function Toaster() {
  const [t, setT] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);
  useEffect(() => {
    toastSet = setT;
    return () => { toastSet = null; };
  }, []);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), 4000);
    return () => clearTimeout(id);
  }, [t]);
  if (!t) return null;
  return (
    <div role="status" className={`fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 max-w-[calc(100vw-2rem)] -translate-x-1/2 z-[60] px-5 py-3 rounded-full text-sm font-semibold shadow-[var(--shadow)] border ${t.tone === 'ok' ? 'bg-p2 border-accent/40 text-ink' : 'bg-p2 border-bad/40 text-bad'}`}>
      {t.msg}
    </div>
  );
}

/** Run an async action with a busy flag and a toast for the outcome. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async <T,>(key: string, fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(key);
    try {
      const r = await fn();
      if (ok) toast(ok);
      return r;
    } catch (e) {
      toast((e as Error).message, 'err');
      return undefined;
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}
