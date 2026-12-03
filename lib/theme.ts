'use client';

// Light or dark. The choice is per device (riders in the sun want light,
// dispatchers at night want dark); "system" follows the phone or computer.
// THEME_SCRIPT (theme-script.ts) runs in <head> before paint so the page never flashes.
import { useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';
import { THEME_KEY as KEY } from './theme-script';


function resolve(c: ThemeChoice): Theme {
  if (c !== 'system') return c;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function readChoice(): ThemeChoice {
  try {
    const c = localStorage.getItem(KEY);
    return c === 'light' || c === 'dark' ? c : 'system';
  } catch {
    return 'system';
  }
}

export function setChoice(c: ThemeChoice) {
  try {
    if (c === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch { /* private mode */ }
  document.documentElement.dataset.theme = resolve(c);
}

/** The theme on screen now; re-renders when it changes. */
export function useTheme(): Theme {
  const [t, setT] = useState<Theme>('dark');
  useEffect(() => {
    const read = () => setT(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onSys = () => { if (readChoice() === 'system') setChoice('system'); };
    mq.addEventListener('change', onSys);
    return () => { obs.disconnect(); mq.removeEventListener('change', onSys); };
  }, []);
  return t;
}
