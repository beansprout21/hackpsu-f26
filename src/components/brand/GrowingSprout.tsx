"use client";

// Money-tree loader (#96): one plant that grows continuously from a seed into a money tree.
// `growth` (0..1) comes from the real progress of the plan build, so the tree only grows as calls finish.
//
// One timeline, no hand-offs: the same stem thickens and browns into the trunk, the canopy swells out of the
// top of that stem, branches draw out of the trunk, and coins ripen last. Every part is a function of one
// eased height value, and the whole plant scales from its base, so nothing ever floats above a short trunk.
//
// Smooth motion: `growth` arrives in steps (about every 250 ms). A requestAnimationFrame tween chases the latest
// value with exponential smoothing, so the plant moves at display frame rate with no restarts between steps.
// With reduced motion it shows the target state directly, without animating.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smoothstep = (p: number) => p * p * (3 - 2 * p);
// Local progress of a part between `from` and `to` of the plant's height, eased in and out.
const phase = (h: number, from: number, to: number) => smoothstep(clamp01((h - from) / (to - from)));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: [number, number, number], b: [number, number, number], t: number) =>
  `rgb(${Math.round(lerp(a[0], b[0], t))} ${Math.round(lerp(a[1], b[1], t))} ${Math.round(lerp(a[2], b[2], t))})`;

// Time constant of the chase, in ms: about 0.6 s to cover most of a step, soft enough to read as growth.
const TAU_MS = 420;

// Follows `target` at frame rate. Reduced motion: jumps straight to it.
function useTween(target: number, reduced: boolean): number {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    if (reduced) {
      current.current = target;
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const next = current.current + (target - current.current) * (1 - Math.exp(-dt / TAU_MS));
      current.current = Math.abs(target - next) < 0.0005 ? target : next;
      setValue(current.current);
      if (current.current !== target) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return reduced ? target : value;
}

const STEM: [number, number, number] = [94, 160, 107]; // #5ea06b
const BARK: [number, number, number] = [138, 106, 75]; // #8a6a4b
const LEAF = "#7ebc89";
const LEAF_DARK = "#5ea06b";
const CANOPY = "#c6e3cd";
const CANOPY_LIGHT = "#dcefe0";
const COIN = "#e3b341";
const COIN_EDGE = "#b7862b";

// Where the plant stands; it scales from this point as one piece.
const BASE_X = 100;
const BASE_Y = 176;

// Coin leaves in full-size coordinates, and the plant height (0..1) at which each ripens.
// A typical plan call lands around growth 0.65-0.75; "done" (1.0) ripens the rest.
const COINS = [
  { x: 66, y: 74, at: 0.74 },
  { x: 134, y: 70, at: 0.79 },
  { x: 100, y: 46, at: 0.85 },
  { x: 82, y: 98, at: 0.92 },
  { x: 120, y: 96, at: 1 },
];

// Overall growth -> plant height. The seed opens first (growth 0..0.05); height then rises over the
// rest of the build so the tree is still visibly growing until the plan lands.
const heightFor = (g: number) => smoothstep(clamp01((g - 0.04) / 0.92));

export function GrowingSprout({ growth, className }: { growth: number; className?: string }) {
  const reduced = useReducedMotion();
  const target = reduced ? 1 : clamp01(growth);
  const g = useTween(target, reduced);
  const h = heightFor(g);

  // The whole plant scales from its base: a seedling at first, a full tree at h = 1.
  const scale = lerp(0.16, 1, h);
  // The stem thickens and turns to bark as it grows.
  const wood = phase(h, 0.15, 0.55);
  const trunkWidth = lerp(5, 9, wood);
  // The first two leaves sit at the stem tip and tuck into the canopy as it fills out.
  const seedLeaves = 1 - phase(h, 0.35, 0.6);
  const canopy = phase(h, 0.2, 0.7);
  const branches = phase(h, 0.4, 0.75);
  const leaves = phase(h, 0.55, 0.85);
  const seed = 1 - phase(g, 0, 0.06);

  const at = (s: number, ox: number, oy: number) => `translate(${ox} ${oy}) scale(${s}) translate(${-ox} ${-oy})`;

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden focusable="false">
      {/* soil, with a shadow that widens under the growing canopy */}
      <ellipse cx="100" cy="178" rx="58" ry="10" fill="#e9dfcc" />
      <ellipse cx="100" cy="176" rx={lerp(14, 40, h)} ry={lerp(3, 6, h)} fill="#d9c7a8" />

      {/* seed: opens as the stem comes up */}
      <ellipse cx="100" cy="173" rx="7" ry="5" fill="rgb(138 106 75)" transform={at(seed, 100, 173)} opacity={seed} />

      <g transform={at(scale, BASE_X, BASE_Y)}>
        {/* canopy, swelling out of the top of the stem */}
        <g transform={at(canopy, 100, 100)} opacity={Math.min(1, canopy * 3)}>
          <circle cx="70" cy="92" r="28" fill={CANOPY} />
          <circle cx="130" cy="92" r="28" fill={CANOPY} />
          <circle cx="100" cy="78" r="44" fill={CANOPY} />
          <circle cx="90" cy="64" r="22" fill={CANOPY_LIGHT} />
        </g>

        {/* one stem that becomes the trunk */}
        <path d="M100 176 C100 150 98 130 100 100" stroke={mix(STEM, BARK, wood)} strokeWidth={trunkWidth} strokeLinecap="round" fill="none" />

        {/* branches draw out of the trunk */}
        <path
          d="M100 124 C90 112 80 104 70 92"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - branches}
          opacity={Math.min(1, branches * 8)}
          stroke={mix(STEM, BARK, wood)}
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M100 116 C112 104 122 96 130 88"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - branches}
          opacity={Math.min(1, branches * 8)}
          stroke={mix(STEM, BARK, wood)}
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />

        {/* the seedling's first two leaves, at the stem tip */}
        <g transform={at(seedLeaves, 100, 102)} opacity={seedLeaves}>
          <ellipse cx="84" cy="96" rx="18" ry="8" fill={LEAF} transform="rotate(-25 84 96)" />
          <ellipse cx="116" cy="92" rx="18" ry="8" fill={LEAF_DARK} transform="rotate(25 116 92)" />
        </g>

        {/* leaves on the grown canopy */}
        <g opacity={leaves}>
          <ellipse cx="78" cy="68" rx="9" ry="5" fill={LEAF} transform={`rotate(-30 78 68) ${at(leaves, 78, 68)}`} />
          <ellipse cx="120" cy="58" rx="9" ry="5" fill={LEAF} transform={`rotate(30 120 58) ${at(leaves, 120, 58)}`} />
          <ellipse cx="146" cy="88" rx="9" ry="5" fill={LEAF_DARK} transform={`rotate(20 146 88) ${at(leaves, 146, 88)}`} />
          <ellipse cx="56" cy="96" rx="9" ry="5" fill={LEAF_DARK} transform={`rotate(-20 56 96) ${at(leaves, 56, 96)}`} />
        </g>

        {/* coins ripen last, on the full canopy */}
        {COINS.map((c) => {
          const p = phase(h, c.at - 0.12, c.at);
          return (
            <g key={`${c.x}-${c.y}`} transform={at(p, c.x, c.y)} opacity={Math.min(1, p * 2)}>
              <circle cx={c.x} cy={c.y} r="9" fill={COIN} stroke={COIN_EDGE} strokeWidth="2" />
              <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={COIN_EDGE}>
                $
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
