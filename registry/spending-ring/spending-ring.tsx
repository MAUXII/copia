"use client";

// Based on Spending Ring by Kokonut UI (https://kokonutui.com/docs/cards/spending-ring), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const SIZE = 240;
const C = SIZE / 2;
const R = 90;
const STROKE = 22;
// Rounding of a slice's corners.
const CORNER = 4;
// How much the slice under the marker swells.
const SWELL = 8;
// Space between categories: 2.4 degrees at the middle of the ring.
const GAP = (2.4 * Math.PI * R) / 180;
// Spring for the ring's angle: rate in rad/s and damping ratio. A touch under
// critical so a flick settles onto its category with a small give.
const RATE = 11;
const DAMPING = 0.78;
// How far ahead a flick is projected when choosing where it lands, in seconds.
const PROJECT = 0.2;
// Movement under this many pixels is a tap, not a spin.
const TAP_SLOP = 5;

export interface SpendingCategory {
  name: string;
  amount: number;
  /** Change from last month, in percent. Shown with `details`. */
  change?: number;
  /** Colour of the slice. Left out, it takes the next one of a built-in set of six. */
  color?: string;
}

export interface SpendingRingHandle {
  /** Turn the ring to a category by its index. */
  select: (index: number) => void;
  /** Throw the ring, in degrees per second; negative goes counterclockwise. */
  flick: (velocity: number) => void;
}

export interface SpendingRingProps {
  /** Categories, clockwise. */
  categories: SpendingCategory[];
  /** Category under the marker at first. */
  defaultIndex?: number;
  /** Called when another category comes under the marker. */
  onSelect?: (index: number) => void;
  /** ISO 4217 code of the currency. */
  currency?: string;
  /** Locale the amounts are written in. */
  locale?: string;
  /** Write the amounts with cents. */
  cents?: boolean;
  /** Width of the ring, in units of a 240 wide drawing. */
  thickness?: number;
  /** Diameter of the dial, in pixels. */
  size?: number;
  /** One colour for whichever slice is under the marker, instead of its own. */
  activeColor?: string;
  /** Keep the other slices in their own colours, dimmed, instead of a quiet neutral. */
  tinted?: boolean;
  /** Heading of the details. */
  title?: string;
  /** Show the share and the change under the number, and the total and every category below the dial. */
  details?: boolean;
  /** Imperative handle: `select` and `flick`. */
  ref?: Ref<SpendingRingHandle>;
  /** Extra classes for the root. */
  className?: string;
}

// Light and dark value of each colour in turn.
const COLORS = [
  ["#0ea5e9", "#38bdf8"],
  ["#10b981", "#34d399"],
  ["#f43f5e", "#fb7185"],
  ["#fbbf24", "#fcd34d"],
  ["#8b5cf6", "#a78bfa"],
  ["#a1a1aa", "#71717a"],
];

/** Sets a slice's colour as the text colour; the slice and its dot take it from there. */
const TINT = "text-(--tint) dark:text-(--tint-dark)";

function tint(category: SpendingCategory, i: number): CSSProperties {
  const [light, dark] = COLORS[i % COLORS.length];
  return {
    "--tint": category.color ?? light,
    "--tint-dark": category.color ?? dark,
  } as CSSProperties;
}

/** Wraps an angle into -180..180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** A point on the ring, with 0° at the top and angles running clockwise. */
function polar(deg: number, r: number) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)] as const;
}

/**
 * A slice with rounded corners: its outline is drawn `corner` inside the real
 * one and stroked with round joins. Gaps keep one width from edge to edge.
 */
function slice(
  from: number,
  to: number,
  r: number,
  width: number,
  corner: number
) {
  const mid = (from + to) / 2;
  const outer = r + width / 2 - corner;
  const inner = Math.max(corner + GAP, r - width / 2 + corner);
  const edge = (radius: number) => {
    const inset = (Math.asin((GAP / 2 + corner) / radius) * 180) / Math.PI;
    // A slice too thin for its corners shrinks to a sliver, never inside out.
    return [Math.min(from + inset, mid - 0.05), Math.max(to - inset, mid + 0.05)];
  };
  const [o0, o1] = edge(outer);
  const [i0, i1] = edge(inner);
  const p = (deg: number, radius: number) =>
    polar(deg, radius)
      .map((v) => v.toFixed(2))
      .join(" ");
  const large = (a: number, b: number) => (b - a > 180 ? 1 : 0);
  const o = outer.toFixed(2);
  const i = inner.toFixed(2);
  return `M${p(o0, outer)} A${o} ${o} 0 ${large(o0, o1)} 1 ${p(o1, outer)} L${p(i1, inner)} A${i} ${i} 0 ${large(i0, i1)} 0 ${p(i0, inner)} Z`;
}

/** The rounding a slice has room for: a thin one gets less, down to a hairline. */
function cornerOf(from: number, to: number, inner: number) {
  const half = Math.min(90, (to - from) / 2);
  const room = inner * Math.sin((half * Math.PI) / 180) - GAP / 2;
  return Math.max(0.6, Math.min(CORNER, room * 0.6));
}

/** The category whose slice covers an angle on the ring. */
function sliceAt(spans: { from: number; to: number }[], deg: number) {
  const a = ((deg % 360) + 360) % 360;
  const index = spans.findIndex((s) => a >= s.from && a < s.to);
  return index === -1 ? 0 : index;
}

/** One step of a damped spring, in small slices for stability. */
function springStep(
  state: { a: number; v: number },
  target: number,
  dt: number
) {
  const slices = Math.ceil(dt / (1 / 240));
  const h = dt / slices;
  for (let i = 0; i < slices; i++) {
    const accel =
      -RATE * RATE * (state.a - target) - 2 * DAMPING * RATE * state.v;
    state.v += accel * h;
    state.a += state.v * h;
  }
  return Math.abs(state.a - target) < 0.05 && Math.abs(state.v) < 2;
}

/**
 * An amount whose digits roll. Places are counted from the right, so the units
 * stay the units when the length changes. CSS transitions carry it: a new
 * amount mid-roll turns every digit around from where it is.
 */
function Rolling({ text }: { text: string }) {
  const shown = [...text];
  // Places seen so far stay in the page, folded shut, so they can close and open.
  const [places, setPlaces] = useState(shown.length);
  if (shown.length > places) {
    setPlaces(shown.length);
  }
  const count = Math.max(places, shown.length);
  return (
    <span aria-hidden="true" className="flex justify-center leading-none">
      {Array.from({ length: count }, (_, i) => {
        const place = count - 1 - i;
        const char = shown[shown.length - 1 - place];
        return <Place char={char} key={place} place={place} />;
      })}
    </span>
  );
}

const DIGITS = "0123456789";

function Place({ char, place }: { char: string | undefined; place: number }) {
  // A place that closes or changes kind keeps drawing what it had while it folds.
  const digit = char === undefined ? -1 : DIGITS.indexOf(char);
  const [last, setLast] = useState({ digit: Math.max(0, digit), sign: "" });
  const sign = char !== undefined && digit === -1 ? char : "";
  if (digit !== -1 && digit !== last.digit) {
    setLast({ ...last, digit });
  } else if (sign && sign !== last.sign) {
    setLast({ ...last, sign });
  }
  const fold =
    "grid transition-[grid-template-columns,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";
  return (
    <span className="flex">
      <span
        className={fold}
        style={{ gridTemplateColumns: sign ? "1fr" : "0fr", opacity: sign ? 1 : 0 }}
      >
        <span className="min-w-0 overflow-hidden py-[.12em]">
          {sign || last.sign}
        </span>
      </span>
      <span
        className={fold}
        style={{
          gridTemplateColumns: digit === -1 ? "0fr" : "1fr",
          opacity: digit === -1 ? 0 : 1,
        }}
      >
        <span className="h-[1.24em] min-w-0 overflow-hidden [mask-image:linear-gradient(transparent,#000_20%,#000_80%,transparent)]">
          <span
            className="flex flex-col transition-transform duration-[520ms] ease-[cubic-bezier(0.22,1.2,0.36,1)] motion-reduce:transition-none"
            style={{
              transform: `translateY(${-10 * last.digit}%)`,
              // The units go first and the rest follow.
              transitionDelay: `${place * 24}ms`,
            }}
          >
            {[...DIGITS].map((d) => (
              <span className="py-[.12em]" key={d}>
                {d}
              </span>
            ))}
          </span>
        </span>
      </span>
    </span>
  );
}

/**
 * A ring you spin like a dial. Drag or flick it and it settles with one
 * category under the marker; the number in the middle rolls along with it.
 */
export function SpendingRing({
  categories,
  defaultIndex = 0,
  onSelect,
  currency = "USD",
  locale = "en-US",
  cents = false,
  thickness = 28,
  size = 280,
  activeColor,
  tinted = false,
  title,
  details = false,
  ref,
  className,
}: SpendingRingProps) {
  const [selected, setSelected] = useState(() =>
    Math.max(0, Math.min(defaultIndex, categories.length - 1))
  );
  const [dragging, setDragging] = useState(false);
  const ringRef = useRef<SVGGElement>(null);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  /** The one place the selection changes. */
  const pick = useCallback((index: number) => {
    if (index === selectedRef.current) {
      return;
    }
    selectedRef.current = index;
    setSelected(index);
    onSelectRef.current?.(index);
  }, []);

  const total = categories.reduce((sum, c) => sum + c.amount, 0);
  // The outer edge stays where it is when the ring gets thicker.
  const radius = R + (STROKE - thickness) / 2;
  const inner = radius - (thickness + SWELL) / 2;
  const spans = useMemo(() => {
    let at = 0;
    return categories.map((c) => {
      const sweep = total ? (c.amount / total) * 360 : 360 / categories.length;
      const span = { from: at, to: at + sweep, mid: at + sweep / 2 };
      at += sweep;
      return span;
    });
  }, [categories, total]);

  // The ring turns so the selected slice sits under the marker at the top.
  const sim = useRef({
    a: -(spans[selected]?.mid ?? 0),
    v: 0,
    target: -(spans[selected]?.mid ?? 0),
    raf: 0,
    last: 0,
    // While a flick coasts, the readout follows whatever passes the marker.
    coast: false,
    drag: null as null | {
      id: number;
      angle: number;
      time: number;
      moved: number;
      x: number;
      y: number;
    },
  });

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        maximumFractionDigits: cents ? 2 : 0,
        minimumFractionDigits: cents ? 2 : 0,
      }),
    [currency, locale, cents]
  );

  const paint = useCallback(() => {
    ringRef.current?.setAttribute(
      "transform",
      `rotate(${sim.current.a.toFixed(3)} ${C} ${C})`
    );
  }, []);

  /** Show whichever slice is under the marker right now. */
  const track = useCallback(() => {
    pick(sliceAt(spans, -sim.current.a));
  }, [spans, pick]);

  const tick = useCallback(
    (now: number) => {
      const s = sim.current;
      s.raf = 0;
      if (s.drag) {
        return;
      }
      const dt = s.last ? Math.min((now - s.last) / 1000, 1 / 30) : 1 / 60;
      s.last = now;
      const state = { a: s.a, v: s.v };
      const settled = springStep(state, s.target, dt);
      s.a = settled ? s.target : state.a;
      s.v = settled ? 0 : state.v;
      paint();
      if (s.coast) {
        track();
      }
      if (settled) {
        s.last = 0;
        s.coast = false;
      } else {
        s.raf = requestAnimationFrame(tick);
      }
    },
    [paint, track]
  );

  /**
   * Turn the ring to a slice, the short way round from where it would come to
   * rest on its own (a flick keeps going the way it was thrown).
   */
  const turnTo = useCallback(
    (index: number, rest = sim.current.a, coast = false) => {
      const s = sim.current;
      const goal = -(spans[index]?.mid ?? 0);
      s.target = rest + wrap(goal - rest);
      s.coast = coast;
      if (!coast) {
        pick(index);
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        s.a = s.target;
        s.v = 0;
        s.coast = false;
        paint();
        track();
        return;
      }
      if (!s.raf) {
        s.last = 0;
        s.raf = requestAnimationFrame(tick);
      }
    },
    [paint, pick, spans, tick, track]
  );

  // New data keeps the same slice under the marker. A re-render with the same
  // numbers in a fresh array leaves a spin or drag in progress alone.
  useEffect(() => {
    const s = sim.current;
    const index = Math.max(0, Math.min(selectedRef.current, spans.length - 1));
    const goal = -(spans[index]?.mid ?? 0);
    if (Math.abs(wrap(goal - s.target)) < 0.001) {
      return;
    }
    s.a = goal;
    s.target = goal;
    s.v = 0;
    pick(index);
    paint();
  }, [spans, paint, pick]);

  useEffect(() => () => cancelAnimationFrame(sim.current.raf), []);

  useImperativeHandle(ref, () => ({
    select: (index) => {
      if (categories[index] && !sim.current.drag) {
        turnTo(index);
      }
    },
    flick: (velocity) => {
      const s = sim.current;
      if (s.drag || !categories.length) {
        return;
      }
      s.v = Math.max(-1440, Math.min(1440, velocity));
      const rest = s.a + s.v * PROJECT;
      turnTo(sliceAt(spans, -rest), rest, true);
    },
  }));

  const pointerAngle = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    return (Math.atan2(x, -y) * 180) / Math.PI;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.drag || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.v = 0;
    s.drag = {
      id: event.pointerId,
      angle: pointerAngle(event),
      time: event.timeStamp,
      moved: 0,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    const drag = s.drag;
    if (!drag || drag.id !== event.pointerId) {
      return;
    }
    drag.moved = Math.max(
      drag.moved,
      Math.hypot(event.clientX - drag.x, event.clientY - drag.y)
    );
    if (drag.moved < TAP_SLOP) {
      return;
    }
    const angle = pointerAngle(event);
    const delta = wrap(angle - drag.angle);
    const dt = Math.max((event.timeStamp - drag.time) / 1000, 1 / 240);
    s.a += delta;
    // Smoothed angular speed, for the flick on release.
    s.v = s.v * 0.6 + (delta / dt) * 0.4;
    drag.angle = angle;
    drag.time = event.timeStamp;
    setDragging(true);
    paint();
    track();
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    const drag = s.drag;
    if (!drag || drag.id !== event.pointerId) {
      return;
    }
    s.drag = null;
    setDragging(false);
    if (drag.moved < TAP_SLOP) {
      // A tap on the ring picks the slice under the finger; the middle is
      // only a readout.
      const rect = event.currentTarget.getBoundingClientRect();
      const r = Math.hypot(
        event.clientX - rect.left - rect.width / 2,
        event.clientY - rect.top - rect.height / 2
      );
      if (r > ((radius - thickness) / SIZE) * rect.width) {
        turnTo(sliceAt(spans, pointerAngle(event) - s.a));
      }
      return;
    }
    // A stale drag (held still before letting go) has no flick left in it.
    if (event.timeStamp - drag.time > 80) {
      s.v = 0;
    }
    s.v = Math.max(-1440, Math.min(1440, s.v));
    const rest = s.a + s.v * PROJECT;
    turnTo(sliceAt(spans, -rest), rest, true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (categories.length === 0) {
      return;
    }
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    let next: number | null = null;
    if (event.key in step) {
      next =
        (selected + step[event.key] + categories.length) % categories.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = categories.length - 1;
    }
    if (next !== null) {
      event.preventDefault();
      turnTo(next);
    }
  };

  const current = categories[selected];
  const share = total && current ? (current.amount / total) * 100 : 0;
  const change = current?.change ?? 0;

  const amount = current ? money.format(current.amount) : "";
  // One type size for every amount: the longest has to fit inside the ring.
  const longest = Math.max(
    4,
    ...categories.map((c) => money.format(c.amount).length)
  );
  const hero = Math.min(15.5, (((2 * inner) / SIZE) * 100 * 0.9) / (longest * 0.56));

  return (
    <div className={cn("w-fit text-foreground", className)}>
      <div
        aria-label="Spending by category. Use the arrow keys to turn the ring."
        aria-valuemax={categories.length}
        aria-valuemin={1}
        aria-valuenow={selected + 1}
        aria-valuetext={
          current ? `${current.name}, ${amount}, ${share.toFixed(0)}%` : ""
        }
        className={cn(
          "relative aspect-square max-w-full touch-none select-none rounded-full bg-muted transition-[scale] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground active:scale-[.985] motion-reduce:transition-none",
          dragging ? "cursor-grabbing" : "cursor-grab"
        )}
        onKeyDown={handleKeyDown}
        onLostPointerCapture={release}
        onPointerCancel={release}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={release}
        role="slider"
        style={{ width: size, containerType: "inline-size" }}
        tabIndex={0}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
        >
          <g ref={ringRef} transform={`rotate(${sim.current.a} ${C} ${C})`}>
            {spans.map((span, i) => {
              const category = categories[i];
              const on = i === selected;
              const corner = cornerOf(span.from, span.to, inner);
              const d = slice(
                span.from,
                span.to,
                radius,
                on ? thickness + SWELL : thickness,
                corner
              );
              const lit = on && activeColor;
              return (
                <path
                  className={cn(
                    "transition-[d,opacity,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                    on || tinted ? TINT : "text-foreground",
                    !on && (tinted ? "opacity-40 dark:opacity-50" : "opacity-[.13]")
                  )}
                  d={d}
                  fill="currentColor"
                  key={category.name}
                  stroke="currentColor"
                  strokeLinejoin="round"
                  strokeWidth={corner * 2}
                  style={
                    {
                      ...tint(
                        lit ? { ...category, color: activeColor } : category,
                        i
                      ),
                      // As a style too, so browsers that can will ease the swell.
                      d: `path("${d}")`,
                    } as CSSProperties
                  }
                />
              );
            })}
          </g>
          {/* The marker the ring turns slices to. */}
          <path
            className="fill-foreground"
            d={`M${C - 5} 2 L${C + 5} 2 L${C} 8 Z`}
          />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p
            className="font-semibold tabular-nums tracking-[-0.04em]"
            style={{ fontSize: `${hero.toFixed(2)}cqw` }}
          >
            <Rolling text={amount} />
          </p>
          <p className="mt-[2.5cqw] text-[max(12px,5.4cqw)] text-muted-foreground leading-tight">
            {current?.name}
          </p>
          {details && (
            <p className="mt-1 text-[12px] text-muted-foreground tabular-nums">
              {share.toFixed(0)}%
              {change === 0
                ? ""
                : ` · ${change > 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}%`}
            </p>
          )}
        </div>
      </div>

      {details && (
        <div className="mt-4" style={{ width: size, maxWidth: "100%" }}>
          <div className="flex items-baseline justify-between gap-4 px-3">
            <p className="text-[13px] text-muted-foreground">
              {title ?? "Total"}
            </p>
            <p className="font-semibold text-[15px] tabular-nums">
              {money.format(total)}
            </p>
          </div>
          <ul className="mt-2">
            {categories.map((category, i) => (
              <li key={category.name}>
                <button
                  aria-pressed={i === selected}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-foreground",
                    i === selected
                      ? "bg-foreground/[.07]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => turnTo(i)}
                  type="button"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2 shrink-0 rounded-full bg-current",
                      TINT
                    )}
                    style={tint(category, i)}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {category.name}
                  </span>
                  <span className="tabular-nums">
                    {money.format(category.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
