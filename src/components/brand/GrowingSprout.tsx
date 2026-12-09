"use client";

// Money-tree loader (#96): a seed sprouts, grows a trunk and branches, then fills with coin leaves.
// `growth` (0..1) comes from the real progress of the plan build, so the tree only grows as calls finish.
// Pure SVG + CSS transitions on transform and opacity only. With reduced motion it shows the
// finished tree, still.
//
// Smooth motion (#164): `growth` arrives in small steps (about every 250 ms). Each part eases in and out over its
// own range (smoothstep), and a short linear transition a little longer than one step bridges consecutive updates,
// so the browser animates one continuous motion at frame rate instead of restarting an ease-out every tick.
import { useSyncExternalStore, type CSSProperties } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );

// Local progress of one part that grows between `from` and `to` (fractions of overall growth), eased in and out.
const smoothstep = (p: number) => p * p * (3 - 2 * p);
const phase = (g: number, from: number, to: number) => smoothstep(Math.min(1, Math.max(0, (g - from) / (to - from))));

// Bridges the ~250 ms growth updates (slightly longer, linear, so motion never stalls between them);
// the last step to the finished tree is bigger, so it gets a longer ease-in-out.
const BRIDGE = "320ms linear";
const FINISH = "900ms cubic-bezier(0.45, 0, 0.55, 1)";

const TRUNK = "#8a6a4b";
const LEAF = "#7ebc89";
const LEAF_DARK = "#5ea06b";
const CANOPY = "#c6e3cd";
const COIN = "#e3b341";
const COIN_EDGE = "#b7862b";

// Coin leaves: where they hang (in full-size tree coordinates) and when each one pops in. They appear only once
// the tree is nearly full height, so nothing ever floats above a short trunk. A typical plan call lands around
// growth 0.65-0.75; "done" (1.0) adds the last ones.
const COINS = [
  { x: 66, y: 74, at: 0.62 },
  { x: 134, y: 70, at: 0.67 },
  { x: 100, y: 46, at: 0.72 },
  { x: 82, y: 98, at: 0.84 },
  { x: 120, y: 96, at: 0.95 },
];

// Where the tree stands; every part of the grown tree scales from this point, so canopy, branches and
// coins always sit on top of the trunk at whatever height it has reached.
const BASE_X = 100;
const BASE_Y = 176;

export function GrowingSprout({ growth, className }: { growth: number; className?: string }) {
  const reduced = useReducedMotion();
  const g = reduced ? 1 : Math.min(1, Math.max(0, growth));
  const timing = g >= 1 ? FINISH : BRIDGE;
  const ease = reduced ? "none" : `transform ${timing}, opacity ${timing}`;

  // Scale a part in from a fixed point (SVG user units).
  const grow = (p: number, ox: number, oy: number, fade = true): CSSProperties => ({
    transform: `scale(${p})`,
    transformOrigin: `${ox}px ${oy}px`,
    transformBox: "view-box",
    opacity: fade ? Math.min(1, p * 4) : undefined,
    transition: ease,
    willChange: reduced ? undefined : "transform, opacity",
  });

  // Stage 1 (profile call): the seed splits and a two-leaf sapling comes up.
  const seed = 1 - phase(g, 0.05, 0.15);
  const sapling = phase(g, 0.05, 0.3);
  // Stage 2 (plan call): the sapling hands over to a small whole tree, which grows taller as one piece.
  const handover = phase(g, 0.3, 0.38);
  const height = 0.22 + 0.78 * phase(g, 0.3, 0.7);

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden focusable="false">
      {/* soil */}
      <ellipse cx="100" cy="178" rx="58" ry="10" fill="#e9dfcc" />
      <ellipse cx="100" cy="176" rx="40" ry="6" fill="#d9c7a8" />

      {/* seed */}
      <ellipse cx="100" cy="172" rx="7" ry="5" fill={TRUNK} style={grow(seed, 100, 172)} />

      {/* sapling: stem and two leaves, grown from the soil */}
      <g style={{ ...grow(sapling, BASE_X, BASE_Y, false), opacity: (1 - handover) * Math.min(1, sapling * 4) }}>
        <path d="M100 176 L100 146" stroke={LEAF_DARK} strokeWidth="4" strokeLinecap="round" fill="none" />
        <ellipse cx="90" cy="144" rx="10" ry="5" fill={LEAF} transform="rotate(-25 90 144)" />
        <ellipse cx="110" cy="140" rx="10" ry="5" fill={LEAF} transform="rotate(25 110 140)" />
      </g>

      {/* the tree: one group, scaled from its base, so every part stays attached as it grows */}
      <g style={{ ...grow(height, BASE_X, BASE_Y, false), opacity: handover }}>
        <circle cx="100" cy="78" r="44" fill={CANOPY} />
        <circle cx="70" cy="92" r="28" fill={CANOPY} />
        <circle cx="130" cy="92" r="28" fill={CANOPY} />

        <path d="M100 176 C100 150 98 130 100 100" stroke={TRUNK} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M100 124 C90 112 80 104 70 92" stroke={TRUNK} strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d="M100 116 C112 104 122 96 130 88" stroke={TRUNK} strokeWidth="5" strokeLinecap="round" fill="none" />

        <ellipse cx="78" cy="68" rx="9" ry="5" fill={LEAF} transform="rotate(-30 78 68)" />
        <ellipse cx="120" cy="58" rx="9" ry="5" fill={LEAF} transform="rotate(30 120 58)" />
        <ellipse cx="146" cy="88" rx="9" ry="5" fill={LEAF_DARK} transform="rotate(20 146 88)" />
        <ellipse cx="56" cy="96" rx="9" ry="5" fill={LEAF_DARK} transform="rotate(-20 56 96)" />

        {/* coin leaves, hung in the grown canopy */}
        {COINS.map((c) => (
          <g key={`${c.x}-${c.y}`} style={grow(phase(g, c.at - 0.06, c.at), c.x, c.y)}>
            <circle cx={c.x} cy={c.y} r="9" fill={COIN} stroke={COIN_EDGE} strokeWidth="2" />
            <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={COIN_EDGE}>
              $
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
