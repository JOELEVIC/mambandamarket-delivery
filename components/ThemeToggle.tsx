'use client';

import React, { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { readChoice, setChoice, type ThemeChoice } from '@/lib/theme';

const OPTS: Array<[ThemeChoice, string, typeof Sun]> = [['light', 'Light', Sun], ['system', 'Auto', Monitor], ['dark', 'Dark', Moon]];

export default function ThemeToggle({ className = '' }: { className?: string }) {
  // Rendered only after sign-in (client-side), so reading storage here is safe.
  const [c, setC] = useState<ThemeChoice>(() => (typeof window === 'undefined' ? 'system' : readChoice()));
  return (
    <div role="radiogroup" aria-label="Theme" className={`flex gap-0.5 p-0.5 rounded-full bg-p2 border border-line ${className}`}>
      {OPTS.map(([v, label, Icon]) => (
        <button key={v} role="radio" aria-checked={c === v} title={label} onClick={() => { setChoice(v); setC(v); }}
          className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-full transition ${c === v ? 'bg-p1 text-ink shadow-sm border border-line' : 'text-mute hover:text-ink border border-transparent'}`}>
          <Icon className="w-3.5 h-3.5" /><span>{label}</span>
        </button>
      ))}
    </div>
  );
}
