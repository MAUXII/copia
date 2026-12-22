"use client";

// Based on Page Flip by Kokonut UI (https://kokonutui.com/docs/cards/page-flip), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { animate, useReducedMotion } from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

interface Pt {
  x: number;
  y: number;
}

/** A page being turned: which way, by which corner, and where that corner is. */
interface Turn {
  dir: 1 | -1;
  /** The corner's resting point, in book pixels. */
  corner: Pt;
  /** Where the corner is now. */
  at: Pt;
}

export interface PageFlipHandle {
  /** Turn one page forward (1) or back (-1). */
  turn: (dir: 1 | -1) => void;
  /** Hold the next page by its bottom corner, at a point given as fractions of the page. */
  hold: (x: number, y: number) => void;
  /** Let go: past the middle of the way the page turns, otherwise it falls back. */
  drop: () => void;
}

export interface PageFlipProps {
  /** Pages in reading order. With two pages open, the first is the cover, alone on the right. */
  pages: ReactNode[];
  /** Called with the spread index (the page index, one page at a time) after a page settles. */
  onSpreadChange?: (spread: number) => void;
  /** Pages open at once. "auto" shows one below 520px of width and two above. */
  layout?: "auto" | "single" | "spread";
  /** Width of a page divided by its height. */
  aspect?: number;
  /** Show the previous and next buttons with the page count. */
  controls?: boolean;
  /** How much of the print shows through the back of a single sheet, 0 to 1. */
  showThrough?: number;
  /** Colour of the paper. Defaults to a light and a dark paper that follow the theme. */
  paperColor?: string;
  /** Colour of the back of a sheet. Defaults to a shade darker than the paper. */
  backColor?: string;
  /** Name for screen readers. */
  label?: string;
  /** Imperative handle: `turn`, `hold` and `drop`. */
  ref?: Ref<PageFlipHandle>;
  /** Extra classes for the root. */
  className?: string;
}

/** Below this frame width (px), the book shows one page at a time. */
const SINGLE_BELOW = 520;
/** Marks a layer that isn't drawn. */
const HIDDEN = Symbol("hidden");

interface Layers {
  left?: ReactNode;
  right?: ReactNode;
  /** The page being turned, on its own side. */
  turning?: ReactNode;
  /** What's printed on the back of the turning page. */
  back?: ReactNode | typeof HIDDEN;
}

/** Two pages open: the cover alone on the right, then pairs. */
function twoPages(pages: ReactNode[], spread: number, dir?: 1 | -1): Layers {
  const leftOf = (s: number) => (s > 0 ? pages[2 * s - 1] : undefined);
  const rightOf = (s: number) => pages[2 * s];
  if (!dir) {
    return { left: leftOf(spread), right: rightOf(spread) };
  }
  // While turning, what shows under the page is the next spread's.
  const target = spread + dir;
  return dir === 1
    ? {
        left: leftOf(spread),
        right: rightOf(target),
        turning: rightOf(spread),
        back: leftOf(target),
      }
    : {
        left: leftOf(target),
        right: rightOf(spread),
        turning: leftOf(spread),
        back: rightOf(target),
      };
}

/**
 * One page at a time: a page turns off to the left with paper on its back, and turning back brings the previous page in over the current one.
 */
function onePage(
  pages: ReactNode[],
  page: number,
  showThrough: number,
  dir?: 1 | -1
): Layers {
  if (dir === 1) {
    return {
      right: pages[page + 1],
      turning: pages[page],
      // Thin paper: the print shows through its back, mirrored.
      back: showThrough > 0 && (
        <div
          aria-hidden="true"
          className="size-full -scale-x-100"
          inert
          style={{ opacity: showThrough }}
        >
          {pages[page]}
        </div>
      ),
    };
  }
  if (dir === -1) {
    return { right: pages[page], back: pages[page - 1] ?? HIDDEN };
  }
  return { right: pages[page] };
}

/** How far to slide a closed book so its one page sits in the middle. */
function centerShift({ left, right }: Layers) {
  if (left === undefined) {
    return -0.25;
  }
  return right === undefined ? 0.25 : 0;
}

/** Corner the pointer has to be within (px) for the page to lift on hover. */
const PEEK_ZONE = 64;
/** How far a hovered corner lifts toward the pointer, at most (px). */
const PEEK_MAX = 34;
/** Pointer travel that turns a press into a drag (px). */
const DRAG_SLOP = 4;
const TURN = { duration: 0.6, ease: [0.32, 0.72, 0, 1] } as const;
const SETTLE = { duration: 0.32, ease: [0.23, 1, 0.32, 1] } as const;

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const len = (a: Pt) => Math.hypot(a.x, a.y);
const lerp = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Keeps a point within `radius` of `center`. */
function within(p: Pt, center: Pt, radius: number): Pt {
  const d = sub(p, center);
  const l = len(d);
  if (l <= radius) {
    return p;
  }
  return { x: center.x + (d.x / l) * radius, y: center.y + (d.y / l) * radius };
}

/** The part of a polygon on one side of a line through `m` with normal `n`. */
function clipPolygon(poly: Pt[], m: Pt, n: Pt, keepNegative: boolean): Pt[] {
  const side = (p: Pt) => {
    const d = dot(sub(p, m), n);
    return keepNegative ? -d : d;
  };
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = side(a);
    const db = side(b);
    if (da >= 0) {
      out.push(a);
    }
    if (da >= 0 !== db >= 0) {
      out.push(lerp(a, b, da / (da - db)));
    }
  }
  return out;
}

const polygon = (points: Pt[], dx: number) =>
  points.length
    ? `polygon(${points.map((p) => `${(p.x - dx).toFixed(2)}px ${p.y.toFixed(2)}px`).join(", ")})`
    : "polygon(0 0)";

/**
 * Where everything goes for a corner at `at`: the fold is the line halfway
 * between the corner's rest and where it is now. The page keeps the spine
 * side, and the flap (its back) is mirrored across the fold.
 */
function foldStyles(turn: Turn, w: number, h: number) {
  const x0 = turn.dir === 1 ? w : 0;
  const page = [
    { x: x0, y: 0 },
    { x: x0 + w, y: 0 },
    { x: x0 + w, y: h },
    { x: x0, y: h },
  ];
  const d = sub(turn.at, turn.corner);
  const l = len(d);
  if (l < 0.5) {
    return null;
  }
  const n = { x: d.x / l, y: d.y / l };
  const m = lerp(turn.corner, turn.at, 0.5);
  const front = clipPolygon(page, m, n, false);
  const flap = clipPolygon(page, m, n, true);
  // Reflection across the fold: X -> A X + b.
  const a = 1 - 2 * n.x * n.x;
  const bc = -2 * n.x * n.y;
  const dd = 1 - 2 * n.y * n.y;
  const k = 2 * dot(m, n);
  const bx = k * n.x;
  const by = k * n.y;
  // Shade runs away from the crease, over the part of the page that folded.
  const shadeAngle = Math.atan2(-n.x, n.y);
  const reachLen =
    Math.abs(w * Math.sin(shadeAngle)) + Math.abs(h * Math.cos(shadeAngle));
  const crease = -dot(sub(m, { x: x0 + w / 2, y: h / 2 }), n) + reachLen / 2;
  const at = (px: number) => `${(crease + px).toFixed(1)}px`;
  const shadeTurn = `${((shadeAngle * 180) / Math.PI).toFixed(2)}deg`;
  // It opens up as the corner lifts and closes again when the page lies flat.
  const lifted = Math.sin(Math.PI * Math.min(1, l / (2 * w)));
  const spread = 0.35 + 0.65 * lifted;
  // Gone by the time the page lies flat, so nothing pops when it does.
  const fade = Math.min(1, lifted * 2.5);
  // The flap element sits at the page's spot; CSS moves it from there.
  const e = a * x0 + bx - x0;
  const f = bc * x0 + by;
  return {
    front: { clipPath: polygon(front, x0) } satisfies CSSProperties,
    flap: {
      clipPath: polygon(flap, x0),
      transform: `matrix(${a}, ${bc}, ${bc}, ${dd}, ${e}, ${f})`,
    } satisfies CSSProperties,
    /** The sheet bending into the crease: dark in the fold, a lit ridge, then flat paper. */
    bend: `linear-gradient(${shadeTurn}, rgb(0 0 0 / ${(0.26 * fade).toFixed(3)}) ${at(0)}, rgb(0 0 0 / ${(0.05 * fade).toFixed(3)}) ${at(7 * spread)}, rgb(255 255 255 / ${(0.22 * fade).toFixed(3)}) ${at(20 * spread)}, rgb(0 0 0 / ${(0.05 * fade).toFixed(3)}) ${at(58 * spread)}, rgb(0 0 0 / 0) ${at(120 * spread)})`,
    /** What the lifted sheet casts on the page under it. */
    cast: {
      clipPath: polygon(flap, x0),
      backgroundImage: `linear-gradient(${shadeTurn}, rgb(0 0 0 / ${(0.42 * fade).toFixed(3)}) ${at(0)}, rgb(0 0 0 / ${(0.12 * fade).toFixed(3)}) ${at(26 * spread)}, rgb(0 0 0 / 0) ${at(84 * spread)})`,
    } satisfies CSSProperties,
    /** How far through the turn, for the shadow. */
    progress: Math.min(1, l / (2 * w)),
  };
}

export function PageFlip({
  pages,
  onSpreadChange,
  layout = "auto",
  aspect = 0.75,
  controls = false,
  showThrough = 0.18,
  paperColor,
  backColor,
  label = "Book",
  ref,
  className,
}: PageFlipProps) {
  const reduceMotion = useReducedMotion();
  const bookRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const frameRef = useRef<HTMLDivElement>(null);
  /** Narrow frames show one page at a time; the spine sits off to the left. */
  const [single, setSingle] = useState(layout === "single");
  const singleRef = useRef(layout === "single");
  // The spread on two pages, or the page on one.
  const [spread, setSpread] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  /** The spread a committed turn is heading for, so the book recenters with it. */
  const [heading, setHeading] = useState<number | null>(null);
  const turnRef = useRef<Turn | null>(null);
  const pressRef = useRef<{
    start: Pt;
    dragging: boolean;
    back?: boolean;
  } | null>(null);
  const animRef = useRef<ReturnType<typeof animate> | null>(null);
  const playingRef = useRef(false);
  /** A turn that will finish on its own: presses wait for it. */
  const committingRef = useRef(false);
  const onSpreadChangeRef = useRef(onSpreadChange);
  onSpreadChangeRef.current = onSpreadChange;

  const spreads = single ? pages.length : Math.floor(pages.length / 2) + 1;

  useLayoutEffect(() => {
    const book = bookRef.current;
    const frame = frameRef.current;
    if (!(book && frame)) {
      return;
    }
    const measure = () => {
      const narrow =
        layout === "auto"
          ? frame.clientWidth < SINGLE_BELOW
          : layout === "single";
      if (narrow !== singleRef.current) {
        singleRef.current = narrow;
        setSingle(narrow);
        // Keep the same page in view when the layout changes.
        setSpread((s) => (narrow ? Math.max(0, 2 * s - 1) : Math.ceil(s / 2)));
      }
      setSize({ w: book.clientWidth / 2, h: book.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(book);
    return () => observer.disconnect();
  }, [layout, aspect]);

  useEffect(() => () => animRef.current?.stop(), []);

  const stop = () => {
    animRef.current?.stop();
    playingRef.current = false;
  };

  const setAt = useCallback((next: Turn | null) => {
    turnRef.current = next;
    setTurn(next);
  }, []);

  /** Keeps the corner where paper can reach: the page stays on its spine. */
  const reach = useCallback(
    (p: Pt, corner: Pt) => {
      const { w, h } = size;
      const spineSame = { x: w, y: corner.y };
      const spineOther = { x: w, y: corner.y === 0 ? h : 0 };
      return within(within(p, spineSame, w), spineOther, Math.hypot(w, h));
    },
    [size]
  );

  const cornerFor = (dir: 1 | -1, y: number): Pt => ({
    x: dir === 1 ? 2 * size.w : 0,
    y: y < size.h / 2 ? 0 : size.h,
  });

  /** Runs the corner from where it is to `to`, lifting it on the way over. */
  const run = (from: Turn, to: Pt, complete: boolean) => {
    stop();
    const start = from.at;
    const lift = complete ? size.h * 0.14 * (from.corner.y === 0 ? 1 : -1) : 0;
    committingRef.current = complete;
    const next = spread + from.dir;
    if (complete) {
      setHeading(next);
    }
    playingRef.current = true;
    animRef.current = animate(0, 1, {
      ...(complete ? TURN : SETTLE),
      onUpdate: (t) => {
        const p = lerp(start, to, t);
        setAt({
          ...from,
          at: { x: p.x, y: p.y + Math.sin(Math.PI * t) * lift },
        });
      },
      onComplete: () => {
        playingRef.current = false;
        committingRef.current = false;
        setAt(null);
        setHeading(null);
        if (complete) {
          setSpread(next);
          onSpreadChangeRef.current?.(next);
        }
      },
    });
  };

  /** The page in the air falls back to where it came from. */
  const fallBack = (from: Turn) => {
    setHeading(null);
    run(from, from.corner, false);
  };

  const canTurn = (dir: 1 | -1) =>
    dir === 1 ? spread < spreads - 1 : spread > 0;

  const go = (dir: 1 | -1) => {
    // The other way while a page is in the air: it falls back.
    if (committingRef.current && turnRef.current?.dir === -dir) {
      fallBack(turnRef.current);
      return;
    }
    if (!(canTurn(dir) && size.w) || committingRef.current) {
      return;
    }
    if (reduceMotion) {
      setSpread(spread + dir);
      onSpreadChangeRef.current?.(spread + dir);
      return;
    }
    const corner = cornerFor(dir, size.h);
    run(
      { dir, corner, at: { x: corner.x - dir * 1, y: corner.y - 1 } },
      { x: corner.x - dir * 2 * size.w, y: corner.y },
      true
    );
  };

  const local = (event: PointerEvent): Pt => {
    const rect = bookRef.current?.getBoundingClientRect();
    if (!(rect?.width && size.w)) {
      return { x: 0, y: 0 };
    }
    // Under a CSS scale the screen and the book disagree on what a pixel is.
    const k = (2 * size.w) / rect.width;
    return {
      x: (event.clientX - rect.left) * k,
      y: (event.clientY - rect.top) * k,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !size.w || pressRef.current) {
      return;
    }
    const p = local(event);
    // A page already in the air can be caught.
    if (committingRef.current && turnRef.current) {
      stop();
      committingRef.current = false;
      setHeading(null);
      event.currentTarget.setPointerCapture(event.pointerId);
      pressRef.current = { start: p, dragging: false };
      return;
    }
    // On one page, its left edge goes back and the rest turns forward.
    const backZone = single && p.x < size.w * 1.3;
    const dir: 1 | -1 = p.x >= size.w && !backZone ? 1 : -1;
    if (!canTurn(dir)) {
      return;
    }
    if (reduceMotion) {
      // No corner to drag: a press turns the page in place.
      go(dir);
      return;
    }
    stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    pressRef.current = { start: p, dragging: false };
    if (single && dir === -1) {
      pressRef.current = { start: p, dragging: false, back: true };
      return;
    }
    const current = turnRef.current;
    const corner = current?.dir === dir ? current.corner : cornerFor(dir, p.y);
    setAt({ dir, corner, at: current?.dir === dir ? current.at : corner });
  };

  /** A corner near the pointer lifts a little, inviting the turn. */
  const peek = (p: Pt) => {
    const dir: 1 | -1 = p.x >= size.w ? 1 : -1;
    const corner = cornerFor(dir, p.y);
    const near = canTurn(dir) && len(sub(p, corner)) < PEEK_ZONE;
    const current = turnRef.current;
    if (!near) {
      if (current) {
        run(current, current.corner, false);
      }
      return;
    }
    stop();
    const toward = sub(p, corner);
    const l = Math.max(1, len(toward));
    const lift = Math.min(PEEK_MAX, l * 0.6 + 14);
    setAt({
      dir,
      corner,
      at: reach(
        {
          x: corner.x + (toward.x / l) * lift,
          y: corner.y + (toward.y / l) * lift,
        },
        corner
      ),
    });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const p = local(event);
    const press = pressRef.current;
    const current = turnRef.current;
    if (press?.back) {
      press.dragging ||= len(sub(p, press.start)) >= DRAG_SLOP;
      return;
    }
    if (press && current) {
      if (!press.dragging && len(sub(p, press.start)) < DRAG_SLOP) {
        return;
      }
      press.dragging = true;
      setAt({ ...current, at: reach(p, current.corner) });
      return;
    }
    if (event.pointerType === "mouse" && !playingRef.current && !reduceMotion) {
      peek(p);
    }
  };

  const onPointerUp = () => {
    const press = pressRef.current;
    const current = turnRef.current;
    pressRef.current = null;
    if (press?.back) {
      if (!press.dragging) {
        go(-1);
      }
      return;
    }
    // Only a press that started on the page turns it: a release after a
    // right click, or a press that began outside, leaves a peek to settle.
    if (!(press && current)) {
      return;
    }
    // A tap turns the page; a drag turns it once the corner crosses the spine.
    const crossed =
      current.dir === 1 ? current.at.x < size.w : current.at.x > size.w;
    const complete = press.dragging ? crossed : true;
    run(
      current,
      complete
        ? {
            x: current.corner.x - current.dir * 2 * size.w,
            y: current.corner.y,
          }
        : current.corner,
      complete
    );
  };

  const onPointerLeave = () => {
    const current = turnRef.current;
    if (!pressRef.current && current && !playingRef.current) {
      run(current, current.corner, false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const dirs: Record<string, 1 | -1> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      PageDown: 1,
      PageUp: -1,
    };
    const dir = dirs[event.key];
    if (dir && !event.defaultPrevented) {
      event.preventDefault();
      go(dir);
    }
  };

  useImperativeHandle(ref, () => ({
    turn: go,
    hold: (x, y) => {
      if (reduceMotion || !size.w || pressRef.current) {
        return;
      }
      if (committingRef.current || !canTurn(1)) {
        return;
      }
      stop();
      const corner = cornerFor(1, size.h);
      setAt({
        dir: 1,
        corner,
        at: reach({ x: size.w * (1 + x), y: size.h * y }, corner),
      });
    },
    drop: () => {
      const current = turnRef.current;
      if (!current || pressRef.current || committingRef.current) {
        return;
      }
      if (current.at.x < size.w * 1.5) {
        run(
          current,
          { x: current.corner.x - 2 * size.w, y: current.corner.y },
          true
        );
      } else {
        fallBack(current);
      }
    },
  }));

  const fold = turn && size.w ? foldStyles(turn, size.w, size.h) : null;
  const { left, right, turning, back } = single
    ? onePage(pages, spread, showThrough, turn?.dir)
    : twoPages(pages, spread, turn?.dir);
  // A closed book sits centered: the cover alone, or the back alone.
  const shift = single ? 0 : centerShift(twoPages(pages, heading ?? spread));
  const first = single ? spread + 1 : Math.max(1, 2 * spread);
  const last = single ? spread + 1 : Math.min(pages.length, 2 * spread + 1);

  const place = `${first === last ? `${first}` : `${first}–${last}`} of ${pages.length}`;

  return (
    <div
      className={cn(
        "flex w-full max-w-2xl flex-col items-center overflow-x-clip",
        className
      )}
      ref={frameRef}
      style={
        {
          "--paper": paperColor,
          "--paper-back": backColor ?? paperColor,
        } as CSSProperties
      }
    >
      <div
        className={cn(
          "shrink-0 motion-reduce:transition-none",
          single
            ? "w-[200%] self-start"
            : "w-full transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
        )}
        style={{ transform: `translateX(${single ? -50 : shift * 100}%)` }}
      >
        <div
          aria-label={`${label}. Use the arrow keys to turn the page.`}
          aria-roledescription="book"
          className="group/book relative w-full cursor-grab touch-none select-none outline-none active:cursor-grabbing"
          onKeyDown={onKeyDown}
          onPointerCancel={onPointerUp}
          onPointerDown={onPointerDown}
          onPointerLeave={onPointerLeave}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          ref={bookRef}
          role="group"
          style={{ aspectRatio: 2 * aspect }}
          tabIndex={0}
        >
          {left !== undefined && <Paper side="left">{left}</Paper>}
          {right !== undefined && <Paper side="right">{right}</Paper>}
          {turn && fold && (
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-y-0 w-1/2",
                turn.dir === 1
                  ? "left-1/2 rounded-r-[28px]"
                  : "left-0 rounded-l-[28px]"
              )}
              style={fold.cast}
            />
          )}
          {turn && fold && turning !== undefined && (
            <Paper side={turn.dir === 1 ? "right" : "left"} style={fold.front}>
              {turning}
            </Paper>
          )}
          {turn && !fold && turning !== undefined && (
            <Paper side={turn.dir === 1 ? "right" : "left"}>{turning}</Paper>
          )}
          {turn && fold && back !== undefined && back !== HIDDEN && (
            // The shadow sits on a wrapper: a clip on the same element would cut it off.
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                filter: `drop-shadow(0 ${2 + fold.progress * 6}px ${6 + fold.progress * 10}px rgb(0 0 0 / ${0.12 + (1 - fold.progress) * 0.1}))`,
              }}
            >
              <Paper
                back
                bend={fold.bend}
                side={turn.dir === 1 ? "right" : "left"}
                style={fold.flap}
              >
                {back}
              </Paper>
            </div>
          )}
          {/* The focus ring sits on the pages, not on the empty half beside them. */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-0 opacity-0 ring-2 ring-foreground ring-inset group-focus-visible/book:opacity-100",
              left === undefined
                ? "left-1/2 rounded-l-[6px]"
                : "left-0 rounded-l-[28px]",
              right === undefined
                ? "right-1/2 rounded-r-[6px]"
                : "right-0 rounded-r-[28px]"
            )}
          />
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {`Page ${place}`}
      </p>

      {controls && (
        <div className="mt-4 flex items-center gap-2 text-[13px] text-muted-foreground">
          <NavButton
            disabled={spread === 0}
            label="Previous page"
            onClick={() => go(-1)}
            onKeyDown={onKeyDown}
          >
            <path d="M10 4 6 8l4 4" />
          </NavButton>
          <span className="min-w-20 text-center tabular-nums">{place}</span>
          <NavButton
            disabled={spread === spreads - 1}
            label="Next page"
            onClick={() => go(1)}
            onKeyDown={onKeyDown}
          >
            <path d="m6 4 4 4-4 4" />
          </NavButton>
        </div>
      )}
    </div>
  );
}

function Paper({
  side,
  back = false,
  bend,
  style,
  children,
}: {
  side: "left" | "right";
  back?: boolean;
  /** Shade of the fold, over the back of a turning sheet. */
  bend?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "@container absolute top-0 h-full w-1/2 origin-top-left overflow-hidden",
        // The back of a sheet is a shade darker, so a fold reads as paper.
        back ? "bg-(--back)" : "bg-(--front)",
        "[--back:var(--paper-back,#f1efe9)] [--front:var(--paper,#fbfaf7)] dark:[--back:var(--paper-back,#46464d)] dark:[--front:var(--paper,#18181b)]",
        // Tight at the spine, round on the outside.
        side === "left"
          ? "left-0 rounded-l-[28px] rounded-r-[6px]"
          : "left-1/2 rounded-r-[28px] rounded-l-[6px]"
      )}
      style={style}
    >
      {/* The back of a page reads the right way round once it's folded over. */}
      <div className={cn("size-full", back && "-scale-x-100")}>{children}</div>
      {/* The gutter: paper curving into the spine. */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 w-[8%] from-black/[0.07] to-transparent dark:from-black/40",
          side === "left" ? "right-0 bg-linear-to-l" : "left-0 bg-linear-to-r"
        )}
      />
      {bend && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: bend }}
        />
      )}
    </div>
  );
}

function NavButton({
  children,
  label,
  disabled,
  onClick,
  onKeyDown,
}: {
  children: ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}) {
  return (
    <button
      // aria-disabled, not disabled: the last press keeps focus on the button,
      // so the arrow keys keep working.
      aria-disabled={disabled || undefined}
      aria-label={label}
      className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-foreground/[.07] text-foreground transition-[scale,opacity,background-color] duration-200 ease-out hover:bg-foreground/[.11] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:scale-[.94] aria-disabled:cursor-default aria-disabled:opacity-40"
      onClick={disabled ? undefined : onClick}
      onKeyDown={onKeyDown}
      type="button"
    >
      <svg
        aria-hidden="true"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        viewBox="0 0 16 16"
      >
        {children}
      </svg>
    </button>
  );
}
