'use client';

// Time as one model, in minutes. `durationLabel` mirrors core-api
// lib/eta.ts so the portal says exactly what buyers see in the app.

import React, { useState } from 'react';
import { inputCls } from './ui';

const DAY = 24 * 60;
const UNITS: Record<string, [string, string]> = { min: ['min', 'min'], h: ['h', 'h'], day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years'] };

function scale(m: number): [string, number] {
  if (m < 60) return ['min', 1];
  if (m < DAY) return ['h', 60];
  if (m < 7 * DAY) return ['day', DAY];
  if (m < 30 * DAY) return ['week', 7 * DAY];
  if (m < 365 * DAY) return ['month', 30 * DAY];
  return ['year', 365 * DAY];
}

export function durationLabel(minMinutes: number, maxMinutes: number): string {
  const lo = Math.max(0, Math.min(minMinutes, maxMinutes));
  const hi = Math.max(minMinutes, maxMinutes);
  const [unit, size] = scale(hi);
  const round = (v: number) => { const x = v / size; return unit === 'min' ? Math.max(5, Math.round(x / 5) * 5) : Math.max(1, Math.round(x)); };
  const a = round(lo), b = round(hi);
  const word = (n: number) => UNITS[unit]![n > 1 ? 1 : 0];
  if (unit === 'week' && b === 1) return 'Within a week';
  if (unit === 'month' && b === 1) return 'Within a month';
  if (a === b && lo < size) {
    if (b === 1 && unit === 'day') return 'Within a day';
    if (b === 1 && unit === 'h') return 'Within an hour';
    return `Within ${b} ${word(b)}`;
  }
  if (a === b || (lo === 0 && unit !== 'min' && unit !== 'h')) return `${b} ${word(b)}`;
  return `${a}–${b} ${word(b)}`;
}

const PICK: Array<[string, number]> = [['minutes', 1], ['hours', 60], ['days', DAY], ['weeks', 7 * DAY], ['months', 30 * DAY]];

function bestUnit(m: number): number {
  for (let i = PICK.length - 1; i >= 0; i--) if (m >= PICK[i]![1] && m % PICK[i]![1] === 0) return PICK[i]![1];
  return 1;
}

/** A number and a unit (minutes … months), stored as minutes. */
export function DurationInput({ minutes, onChange, disabled }: { minutes: number; onChange: (m: number) => void; disabled?: boolean }) {
  const [unit, setUnit] = useState(() => bestUnit(minutes || 60));
  const value = Math.round((minutes / unit) * 100) / 100;
  return (
    <div className="flex gap-2">
      <input type="number" min={0} step="any" className={inputCls} value={Number.isFinite(value) ? value : 0} disabled={disabled}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) * unit)))} />
      <select className={`${inputCls} w-32!`} value={unit} disabled={disabled} onChange={(e) => setUnit(Number(e.target.value))}>
        {PICK.map(([l, v]) => <option key={l} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
