// The promise a buyer sees ("Today by 18:00", "Tomorrow by 12:00", "By
// Thursday"), worked out from a speed's hours. Mirrors core-api lib/eta.ts
// `promise` and `promiseLabel` (English) line for line, so the portal's preview
// says what POST /shipping/quotes will say. Douala is UTC+1, no DST.
import { durationLabel } from '@/components/Duration';

const TZ = 60;
const DAY = 24 * 60;
export type LevelHours = { eta_min_minutes: number; eta_max_minutes: number; cutoff_time?: string | null; operating_days?: number[]; opens_at?: string; closes_at?: string };

const hm = (s: string | null | undefined, fb: number) => { if (!s) return fb; const [h, m] = String(s).split(':').map(Number); return (h ?? 0) * 60 + (m ?? 0); };
function local(d: Date) {
  const t = d.getTime() + TZ * 60_000;
  const day = Math.floor(t / (DAY * 60_000));
  const minute = Math.floor((t - day * DAY * 60_000) / 60_000);
  const dow = new Date(day * DAY * 60_000).getUTCDay();
  return { day, minute, isoDow: dow === 0 ? 7 : dow, midnightUtc: day * DAY * 60_000 - TZ * 60_000 };
}
const at = (mid: number, m: number) => new Date(mid + m * 60_000);

export function promiseBy(now: Date, l: LevelHours): Date {
  const open = hm(l.opens_at, 8 * 60), close = hm(l.closes_at, 19 * 60);
  const cutoff = l.cutoff_time ? hm(l.cutoff_time, close) : close;
  const days = l.operating_days?.length ? l.operating_days : [1, 2, 3, 4, 5, 6, 7];
  const isOpen = (d: number) => days.includes(d);
  const n = local(now);
  let startDay = n.midnightUtc, startMin = n.minute, dow = n.isoDow;
  const nextOpening = () => { let g = 0; do { startDay += DAY * 60_000; dow = (dow % 7) + 1; } while (!isOpen(dow) && ++g < 8); startMin = open; };
  if (!isOpen(dow) || startMin >= cutoff || startMin >= close) nextOpening();
  else if (startMin < open) startMin = open;
  const minutes = l.eta_max_minutes;
  if (minutes < DAY) {
    let d = startDay, m = startMin, w = dow, left = minutes, g = 0;
    while (left > 0 && g++ < 400) {
      const room = close - m;
      if (left <= room) return at(d, m + left);
      left -= room;
      do { d += DAY * 60_000; w = (w % 7) + 1; } while (!isOpen(w));
      m = open;
    }
    return at(d, m);
  }
  const want = Math.max(1, Math.round(minutes / DAY));
  let d = startDay, w = dow, counted = 0, g = 0;
  while (counted < want && g++ < 800) { d += DAY * 60_000; w = (w % 7) + 1; if (isOpen(w)) counted++; }
  return at(d, close);
}

const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function promiseLabel(now: Date, l: LevelHours): string {
  const by = promiseBy(now, l);
  const a = local(now), b = local(by);
  const days = b.day - a.day;
  if (days === 0) return `Today by ${clock(b.minute)}`;
  if (days === 1) return `Tomorrow by ${clock(b.minute)}`;
  if (days > 1 && days < 7) return `By ${DOW[b.isoDow - 1]}`;
  return durationLabel(0, Math.round((by.getTime() - now.getTime()) / 60_000));
}

/** "now", "at 15:30 today"… for a few sample order times, in Douala time. */
export function sampleTimes(now = new Date()): Array<{ label: string; at: Date }> {
  const n = local(now);
  const todayAt = (m: number) => at(n.midnightUtc, m);
  return [
    { label: 'Ordered now', at: now },
    { label: 'Ordered at 10:00', at: todayAt(10 * 60) },
    { label: 'Ordered at 17:30', at: todayAt(17 * 60 + 30) },
  ];
}
