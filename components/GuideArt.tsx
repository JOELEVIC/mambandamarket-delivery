// Pictures for the guide: one per lesson, each a simplified picture of the
// screen or moment the lesson is about (the verification checklist, the
// coverage map and rate card, the invite code on a rider's phone…), drawn in
// the portal's own colours so they read as part of it. Inline SVG: no files
// to load, crisp at any size, and they follow the theme tokens.
import React from 'react';

const C = {
  bg: 'var(--bg)', p1: 'var(--p1)', p2: 'var(--p2)', line: 'var(--line)',
  lime: 'var(--lime)', onLime: 'var(--on-lime)', ink: 'var(--ink)', mute: 'var(--mute)',
  amber: '#fbbf24',
};
const T = { fontFamily: 'inherit' } as const;

/** A rounded panel, like the portal's cards. */
const Panel = ({ x, y, w, h, r = 10, fill = C.p2 }: { x: number; y: number; w: number; h: number; r?: number; fill?: string }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={C.line} strokeWidth={1.5} />
);
/** A line of text, as a bar. */
const Bar = ({ x, y, w, h = 6, fill = C.line }: { x: number; y: number; w: number; h?: number; fill?: string }) => (
  <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />
);
const Label = ({ x, y, children, size = 9, fill = C.ink, weight = 700, anchor = 'start' }: { x: number; y: number; children: React.ReactNode; size?: number; fill?: string; weight?: number; anchor?: 'start' | 'middle' | 'end' }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} textAnchor={anchor} style={T}>{children}</text>
);
const Check = ({ x, y, on = true }: { x: number; y: number; on?: boolean }) => (
  <g>
    <circle cx={x} cy={y} r={7} fill={on ? C.lime : 'none'} stroke={on ? C.lime : C.mute} strokeWidth={1.5} />
    {on && <path d={`M${x - 3.2} ${y} l2.2 2.3 l4.2 -4.6`} fill="none" stroke={C.onLime} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />}
  </g>
);
const Avatar = ({ x, y, r = 10, fill = C.p1 }: { x: number; y: number; r?: number; fill?: string }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={fill} stroke={C.line} strokeWidth={1.5} />
    <circle cx={x} cy={y - r * 0.22} r={r * 0.32} fill={C.mute} />
    <path d={`M${x - r * 0.55} ${y + r * 0.6} a${r * 0.55} ${r * 0.45} 0 0 1 ${r * 1.1} 0`} fill={C.mute} />
  </g>
);
const Phone = ({ x, y, w = 92, h = 150, children }: { x: number; y: number; w?: number; h?: number; children?: React.ReactNode }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={16} fill={C.bg} stroke={C.line} strokeWidth={2} />
    <rect x={x + w / 2 - 14} y={y + 6} width={28} height={5} rx={2.5} fill={C.line} />
    {children}
  </g>
);
const Arrow = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke={C.lime} strokeWidth={1.8} strokeDasharray="4 4" strokeLinecap="round" markerEnd="url(#ga-arrow)" />
);
const Defs = () => (
  <defs>
    <marker id="ga-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill={C.lime} />
    </marker>
    <pattern id="ga-grid" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M16 0 L0 0 0 16" fill="none" stroke={C.line} strokeWidth={0.6} />
    </pattern>
  </defs>
);

/** Get verified: the checklist, documents ticking off, review on its way. */
function Verify() {
  const rows: [string, 'ok' | 'wait' | 'todo'][] = [['RCCM', 'ok'], ['NIU', 'ok'], ['Transport licence', 'ok'], ['Insurance', 'wait'], ["Manager's ID", 'todo']];
  return (
    <>
      <Panel x={20} y={18} w={190} h={146} />
      <Label x={34} y={38} size={10}>Get verified</Label>
      <Bar x={34} y={44} w={90} h={4} fill={C.mute} />
      {rows.map(([name, s], i) => (
        <g key={name} transform={`translate(0 ${58 + i * 20})`}>
          <rect x={34} y={-6} width={10} height={13} rx={2} fill={C.p1} stroke={C.mute} strokeWidth={1} />
          <Label x={52} y={4} size={8.5} weight={500} fill={s === 'todo' ? C.mute : C.ink}>{name}</Label>
          {s === 'wait'
            ? <g><circle cx={190} cy={1} r={7} fill="none" stroke={C.amber} strokeWidth={1.5} /><path d="M190 -2 v3.5 l2.5 1.5" stroke={C.amber} strokeWidth={1.4} fill="none" strokeLinecap="round" /></g>
            : <Check x={190} y={1} on={s === 'ok'} />}
        </g>
      ))}
      <g transform="translate(250 92)">
        <path d="M0 -46 L36 -32 V2 C36 26 18 40 0 48 C-18 40 -36 26 -36 2 V-32 Z" fill={C.p2} stroke={C.lime} strokeWidth={2} />
        <path d="M-13 1 l9 9 l18 -20" fill="none" stroke={C.lime} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <rect x={222} y={146} width={58} height={18} rx={9} fill={C.lime} />
      <Label x={251} y={158} size={8.5} fill={C.onLime} anchor="middle">~2 days</Label>
    </>
  );
}

/** Coverage & tariffs: a hub, the zones it serves, the published rate card. */
function Setup() {
  return (
    <>
      <rect x={14} y={14} width={168} height={152} rx={12} fill={C.p1} stroke={C.line} strokeWidth={1.5} />
      <rect x={15} y={15} width={166} height={150} rx={11} fill="url(#ga-grid)" />
      <path d="M14 112 C60 96 90 130 182 84" stroke={C.line} strokeWidth={6} fill="none" />
      <path d="M40 30 L92 24 L104 70 L56 82 Z" fill={C.lime} fillOpacity={0.18} stroke={C.lime} strokeWidth={1.4} />
      <path d="M108 78 L164 66 L170 128 L116 140 Z" fill={C.lime} fillOpacity={0.12} stroke={C.lime} strokeWidth={1.4} strokeDasharray="4 3" />
      <Label x={58} y={56} size={8} fill={C.ink} weight={600}>Akwa</Label>
      <Label x={141} y={128} size={6.5} fill={C.ink} weight={600} anchor="middle">Bonamoussadi</Label>
      <g transform="translate(98 100)">
        <path d="M0 14 C-12 0 -12 -4 -12 -8 A12 12 0 0 1 12 -8 C12 -4 12 0 0 14 Z" fill={C.lime} />
        <path d="M-5 -6 l5 -4 l5 4 v6 h-10 z" fill={C.onLime} />
      </g>
      <Panel x={196} y={22} w={110} h={136} />
      <Label x={208} y={42} size={9.5}>Rate card</Label>
      <rect x={258} y={32} width={40} height={14} rx={7} fill={C.lime} />
      <Label x={278} y={42} size={7} fill={C.onLime} anchor="middle">Published</Label>
      {[['Akwa', '1 000'], ['Bonapriso', '1 250'], ['Bonamoussadi', '1 500'], ['Yassa', '2 000']].map(([to, fee], i) => (
        <g key={to} transform={`translate(0 ${62 + i * 22})`}>
          <line x1={208} x2={296} y1={8} y2={8} stroke={C.line} />
          <Label x={208} y={2} size={8} weight={500} fill={C.mute}>{to}</Label>
          <Label x={296} y={2} size={8} anchor="end">{fee}</Label>
        </g>
      ))}
    </>
  );
}

/** Riders: added by phone number, joined with the invite code in the app. */
function Fleet() {
  return (
    <>
      <Panel x={18} y={40} w={124} h={100} />
      <Avatar x={44} y={70} r={14} />
      <Label x={64} y={66} size={9}>Paul N.</Label>
      <Label x={64} y={78} size={8} weight={500} fill={C.mute}>+237 6•• •• 41</Label>
      <rect x={30} y={98} width={100} height={28} rx={8} fill={C.p1} stroke={C.line} />
      <Label x={40} y={110} size={7} weight={500} fill={C.mute}>Invite code</Label>
      <Label x={40} y={121} size={10} fill={C.lime}>K7Q-2M9</Label>
      <Arrow d="M148 92 C170 92 176 92 196 92" />
      <Phone x={206} y={16}>
        <Label x={252} y={46} size={8} anchor="middle">Mambanda Delivery</Label>
        <Label x={252} y={66} size={7.5} weight={500} fill={C.mute} anchor="middle">I have an invite code</Label>
        {['K', '7', 'Q', '2', 'M', '9'].map((ch, i) => (
          <g key={i}>
            <rect x={214 + i * 13} y={76} width={11} height={15} rx={3} fill={C.p2} stroke={i < 6 ? C.lime : C.line} />
            <Label x={219.5 + i * 13} y={87} size={8} anchor="middle">{ch}</Label>
          </g>
        ))}
        <rect x={218} y={104} width={68} height={18} rx={9} fill={C.lime} />
        <Label x={252} y={116} size={8} fill={C.onLime} anchor="middle">Join company</Label>
      </Phone>
    </>
  );
}

/** Jobs: accept the offer in time, assign a rider, deliver with the code. */
function Jobs() {
  return (
    <>
      <Panel x={12} y={42} w={92} h={96} />
      <Label x={22} y={60} size={8.5}>New offer</Label>
      <Label x={22} y={72} size={7.5} weight={500} fill={C.mute}>MB-10234</Label>
      <circle cx={58} cy={100} r={16} fill="none" stroke={C.line} strokeWidth={4} />
      <circle cx={58} cy={100} r={16} fill="none" stroke={C.lime} strokeWidth={4} strokeDasharray="70 101" transform="rotate(-90 58 100)" strokeLinecap="round" />
      <Label x={58} y={103} size={8} anchor="middle">4:12</Label>
      <rect x={22} y={122} width={72} height={10} rx={5} fill={C.lime} />
      <Label x={58} y={130} size={7} fill={C.onLime} anchor="middle">Accept</Label>
      <Arrow d="M108 90 L126 90" />
      <g transform="translate(160 92)">
        <circle r={30} fill={C.p2} stroke={C.line} strokeWidth={1.5} />
        <circle cx={-14} cy={12} r={6} fill="none" stroke={C.ink} strokeWidth={2.2} />
        <circle cx={14} cy={12} r={6} fill="none" stroke={C.ink} strokeWidth={2.2} />
        <path d="M-14 12 L-2 12 L6 -2 L14 12 M6 -2 L-4 -2 M2 -2 L0 -10 L-8 -10" fill="none" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={-22} y={-12} width={12} height={10} rx={2} fill={C.lime} />
      </g>
      <Label x={160} y={140} size={8} weight={600} fill={C.mute} anchor="middle">Rider assigned</Label>
      <Arrow d="M194 90 L212 90" />
      <Panel x={218} y={42} w={92} h={96} />
      <Label x={264} y={62} size={8.5} anchor="middle">Buyer&apos;s code</Label>
      {['4', '8', '1', '0', '6', '3'].map((n, i) => (
        <g key={i}>
          <rect x={226 + i * 13} y={74} width={11} height={16} rx={3} fill={C.p1} stroke={C.lime} />
          <Label x={231.5 + i * 13} y={85.5} size={8.5} anchor="middle">{n}</Label>
        </g>
      ))}
      <Check x={264} y={116} />
      <Label x={264} y={133} size={7.5} weight={600} fill={C.lime} anchor="middle">Delivered</Label>
    </>
  );
}

/** Money: cash collected is remitted within 48 h; the ledger keeps score. */
function Money() {
  return (
    <>
      {/* A small stack of banknotes, the top one face up. */}
      <g transform="translate(22 52)">
        <rect x={10} y={16} width={78} height={42} rx={6} fill={C.p1} stroke={C.line} strokeWidth={1.5} />
        <rect x={5} y={8} width={78} height={42} rx={6} fill={C.p2} stroke={C.line} strokeWidth={1.5} />
        <rect x={0} y={0} width={78} height={42} rx={6} fill={C.p2} stroke={C.lime} strokeWidth={1.5} />
        <rect x={5} y={5} width={68} height={32} rx={4} fill="none" stroke={C.lime} strokeOpacity={0.4} />
        <Label x={39} y={22} size={11} fill={C.lime} anchor="middle">10 000</Label>
        <Label x={39} y={32} size={6.5} weight={600} fill={C.mute} anchor="middle">FCFA</Label>
      </g>
      <Label x={60} y={168} size={8} weight={600} fill={C.mute} anchor="middle">Cash on delivery</Label>
      <Arrow d="M110 92 L132 92" />
      <Phone x={140} y={20} w={70} h={130}>
        <Label x={175} y={50} size={7.5} anchor="middle">Pay by MoMo</Label>
        <Label x={175} y={78} size={12} fill={C.lime} anchor="middle">45 000</Label>
        <Label x={175} y={90} size={7} weight={500} fill={C.mute} anchor="middle">FCFA</Label>
        <rect x={150} y={106} width={50} height={16} rx={8} fill={C.lime} />
        <Label x={175} y={117} size={7.5} fill={C.onLime} anchor="middle">Confirm</Label>
      </Phone>
      <Panel x={222} y={30} w={86} h={120} />
      <Label x={232} y={48} size={8.5}>Ledger</Label>
      {[['Remitted', '−45 000', C.lime], ['Your fees', '+6 500', C.ink], ['Collected', '+51 500', C.ink]].map(([k, v, f], i) => (
        <g key={k} transform={`translate(0 ${66 + i * 20})`}>
          <Label x={232} y={0} size={7} weight={500} fill={C.mute}>{k}</Label>
          <Label x={300} y={0} size={7.5} fill={f} anchor="end">{v}</Label>
          <line x1={232} x2={300} y1={6} y2={6} stroke={C.line} />
        </g>
      ))}
      <rect x={236} y={128} width={58} height={14} rx={7} fill={C.p1} stroke={C.amber} />
      <Label x={265} y={138} size={7} fill={C.amber} anchor="middle">within 48 h</Label>
    </>
  );
}

/** Your team: the owner invites staff, each with a role. */
function Team() {
  const roles = ['Manager', 'Dispatcher', 'Finance', 'Hub agent'];
  return (
    <>
      <Avatar x={160} y={44} r={20} fill={C.p2} />
      <path d="M148 18 l5 6 l7 -9 l7 9 l5 -6 v8 h-24 z" fill={C.lime} />
      <Label x={160} y={78} size={8.5} anchor="middle">Owner</Label>
      {roles.map((r, i) => {
        const x = 46 + i * 76;
        return (
          <g key={r}>
            <path d={`M160 84 C160 104 ${x} 100 ${x} 116`} fill="none" stroke={C.line} strokeWidth={1.5} />
            <Avatar x={x} y={128} r={12} fill={C.p2} />
            <rect x={x - 30} y={146} width={60} height={16} rx={8} fill={i === 1 ? C.lime : C.p2} stroke={C.line} />
            <Label x={x} y={157} size={7.5} fill={i === 1 ? C.onLime : C.ink} anchor="middle">{r}</Label>
          </g>
        );
      })}
    </>
  );
}

/** Riders work from the app: their list of deliveries. */
function RiderApp() {
  return (
    <>
      <Phone x={114} y={14} w={92} h={152}>
        <Label x={124} y={42} size={8.5}>My deliveries</Label>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(0 ${52 + i * 34})`}>
            <rect x={122} y={0} width={76} height={28} rx={7} fill={i === 0 ? C.p2 : C.p1} stroke={i === 0 ? C.lime : C.line} />
            <Bar x={130} y={7} w={40} h={4} fill={C.ink} />
            <Bar x={130} y={16} w={56} h={4} />
          </g>
        ))}
      </Phone>
      <Label x={60} y={92} size={8} weight={600} fill={C.mute} anchor="middle">Availability</Label>
      <rect x={42} y={100} width={36} height={18} rx={9} fill={C.lime} />
      <circle cx={69} cy={109} r={6} fill={C.onLime} />
      <Label x={260} y={92} size={8} weight={600} fill={C.mute} anchor="middle">Cash held</Label>
      <Label x={260} y={110} size={11} fill={C.ink} anchor="middle">12 500</Label>
    </>
  );
}

/** Support: a conversation with Mambanda. */
function Help() {
  return (
    <>
      <Panel x={60} y={22} w={200} h={140} />
      <rect x={74} y={40} width={120} height={30} rx={12} fill={C.p1} stroke={C.line} />
      <Bar x={86} y={50} w={80} h={4} fill={C.mute} />
      <Bar x={86} y={59} w={56} h={4} fill={C.mute} />
      <rect x={128} y={80} width={118} height={30} rx={12} fill={C.lime} />
      <Bar x={140} y={90} w={86} h={4} fill={C.onLime} />
      <Bar x={140} y={99} w={60} h={4} fill={C.onLime} />
      <rect x={74} y={122} width={172} height={26} rx={13} fill={C.p1} stroke={C.line} />
      <Label x={88} y={139} size={8} weight={500} fill={C.mute}>Write to Mambanda…</Label>
      <circle cx={232} cy={135} r={8} fill={C.lime} />
      <path d="M228 135 h7 m-3 -3 l3 3 l-3 3" stroke={C.onLime} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </>
  );
}

const ART: Record<string, () => React.ReactElement> = {
  verify: Verify, setup: Setup, fleet: Fleet, jobs: Jobs, money: Money, team: Team, riders: RiderApp, help: Help,
};

export function hasGuideArt(id: string) { return id in ART; }

/** The picture for a guide section, by its id (see GUIDE in Guide.tsx). */
export default function GuideArt({ id, label, className = '' }: { id: string; label: string; className?: string }) {
  const Art = ART[id];
  if (!Art) return null;
  return (
    <svg viewBox="0 0 320 180" role="img" aria-label={label} className={`block w-full h-auto rounded-2xl bg-p1 border border-line ${className}`}>
      <Defs />
      <Art />
    </svg>
  );
}
