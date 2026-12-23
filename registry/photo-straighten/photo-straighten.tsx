"use client";

// Based on Photo Straighten by Kokonut UI (https://kokonutui.com/docs/media/photo-straighten), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { RotateCcw, Wand2 } from "lucide-react";
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const MAX = 45;
const MIN = -45;
// Ruler spacing: px per degree.
const PX = 9;
// A throw keeps going for this long, in seconds of its release speed.
const THROW = 0.18;
// Releases this close to level land on 0.
const SNAP = 0.6;
const SETTLE = { type: "spring", duration: 0.45, bounce: 0.1 } as const;
// How long the grid stays after a keyboard step, in ms.
const KEY_GRID_MS = 600;
// Shorter lines than this, in px, are a tap, not a horizon.
const MIN_LINE = 24;
const TICKS = Array.from({ length: MAX * 2 + 1 }, (_, i) => i - MAX);

export interface PhotoStraightenHandle {
  /**
   * Turns the ruler to an angle. Springs there, or takes `seconds` to
   * get there at the pace of a slow drag.
   */
  turnTo: (degrees: number, seconds?: number) => void;
}

export interface PhotoStraightenProps {
  /** The photo to straighten. */
  src: string;
  /** Alt text of the photo. */
  alt: string;
  /** Width over height of the crop. */
  aspectRatio?: number;
  /**
   * Degrees the photo is tilted by before any correction; what Auto undoes.
   * The component applies this tilt itself, so leave it at 0 for a file
   * that is already crooked.
   */
  tilt?: number;
  /** Correction to start from, in degrees. */
  defaultAngle?: number;
  /** Called with the correction, in degrees, each time it changes. */
  onAngleChange?: (degrees: number) => void;
  /**
   * Lets people draw a line along the horizon (or anything upright) on the
   * photo; it levels to that line, and Auto comes back to it.
   */
  drawHorizon?: boolean;
  /** Colour of "Level" and of the zero mark. Defaults to emerald, lighter in the dark theme. */
  levelColor?: string;
  /** Extra classes for the card. */
  className?: string;
  /** Handle to turn the ruler from code. */
  ref?: Ref<PhotoStraightenHandle>;
}

interface Line {
  id: number;
  rect: DOMRect;
  from: [number, number];
  to: [number, number];
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

// Past the end of the ruler it still moves, with growing resistance.
function rubber(a: number) {
  if (Math.abs(a) <= MAX) {
    return a;
  }
  const over = Math.abs(a) - MAX;
  return Math.sign(a) * (MAX + 3 * (1 - Math.exp(-over / 6)));
}

const formatAngle = (a: number) => {
  const v = Math.round(a * 10) / 10;
  if (v === 0) {
    return "0°";
  }
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}°`;
};

/** Degrees a drawn line is off level, or off plumb when it is nearer upright. */
function lineTilt({ from, to }: Line) {
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  return deg - Math.round(deg / 90) * 90;
}

export function PhotoStraighten({
  src,
  alt,
  aspectRatio = 4 / 3,
  tilt = 0,
  defaultAngle = 0,
  onAngleChange,
  drawHorizon = false,
  levelColor,
  className,
  ref,
}: PhotoStraightenProps) {
  const reduce = useReducedMotion();
  const angle = useMotionValue(clamp(defaultAngle, MIN, MAX));
  const settle = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{
    id: number;
    /** Px per degree on screen, which differs from PX inside a CSS scale. */
    px: number;
    x: number;
    from: number;
    samples: { x: number; t: number }[];
  } | null>(null);
  const [value, setValue] = useState(
    Math.round(clamp(defaultAngle, MIN, MAX) * 10) / 10
  );
  const [adjusting, setAdjusting] = useState(false);
  const [line, setLine] = useState<Line | null>(null);
  // The correction a drawn horizon asked for, for the photo it was drawn on.
  const [drawn, setDrawn] = useState<{ src: string; angle: number } | null>(
    null
  );
  const reported = useRef(value);
  const gridTimer = useRef<number | undefined>(undefined);
  const measured = drawn?.src === src ? drawn.angle : null;
  const correction = measured ?? clamp(-tilt, MIN, MAX);
  // With no tilt and no drawn line there is nothing to call level.
  const known = measured !== null || tilt !== 0;

  // The photo turns by its own tilt plus the correction, and grows just
  // enough that no corner of the crop ever shows a gap.
  const ratio = Math.max(aspectRatio, 1 / aspectRatio);
  const transform = useTransform(angle, (a) => {
    const turn = tilt + a;
    const rad = (Math.abs(turn) * Math.PI) / 180;
    const scale = Math.cos(rad) + ratio * Math.sin(rad);
    // Rounded so the server and the browser render identical markup.
    return `rotate(${turn}deg) scale(${Math.round(scale * 1e5) / 1e5})`;
  });
  const rulerX = useTransform(angle, (a) => -(a + MAX) * PX);

  useMotionValueEvent(angle, "change", (a) => {
    const v = Math.round(clamp(a, MIN, MAX) * 10) / 10;
    if (v === reported.current) {
      return;
    }
    reported.current = v;
    setValue(v);
    onAngleChange?.(v);
  });

  useEffect(
    () => () => {
      settle.current?.stop();
      window.clearTimeout(gridTimer.current);
    },
    []
  );

  const settleTo = (to: number, seconds?: number) => {
    settle.current?.stop();
    window.clearTimeout(gridTimer.current);
    if (reduce) {
      angle.set(to);
      setAdjusting(false);
      return;
    }
    setAdjusting(true);
    settle.current = animate(angle, to, {
      ...(seconds === undefined
        ? SETTLE
        : { duration: seconds, ease: "easeInOut" as const }),
      onComplete: () => {
        if (!drag.current) {
          setAdjusting(false);
        }
      },
    });
  };

  useImperativeHandle(ref, () => ({
    turnTo: (degrees, seconds) => {
      if (!drag.current) {
        settleTo(clamp(degrees, MIN, MAX), seconds);
      }
    },
  }));

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || drag.current) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    settle.current?.stop();
    window.clearTimeout(gridTimer.current);
    const { offsetWidth } = event.currentTarget;
    const scale =
      event.currentTarget.getBoundingClientRect().width / (offsetWidth || 1);
    drag.current = {
      id: event.pointerId,
      px: PX * (scale || 1),
      x: event.clientX,
      from: angle.get(),
      samples: [{ x: event.clientX, t: event.timeStamp }],
    };
    setAdjusting(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) {
      return;
    }
    // Dragging the ruler left turns the photo clockwise, like a dial.
    angle.set(rubber(d.from - (event.clientX - d.x) / d.px));
    d.samples.push({ x: event.clientX, t: event.timeStamp });
    if (d.samples.length > 5) {
      d.samples.shift();
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) {
      return;
    }
    drag.current = null;
    const first = d.samples[0];
    const dt = (event.timeStamp - first.t) / 1000;
    // Degrees per second at release, from the last few moves.
    const velocity =
      dt > 0 && dt < 0.15 ? -(event.clientX - first.x) / d.px / dt : 0;
    let to = clamp(angle.get() + velocity * THROW, MIN, MAX);
    if (Math.abs(to) < SNAP) {
      to = 0;
    } else {
      to = Math.round(to * 10) / 10;
    }
    settleTo(to);
  };

  const startLine = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || line) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    settle.current?.stop();
    const at: [number, number] = [event.clientX, event.clientY];
    setLine({
      id: event.pointerId,
      rect: event.currentTarget.getBoundingClientRect(),
      from: at,
      to: at,
    });
  };

  const moveLine = (event: PointerEvent<HTMLDivElement>) => {
    if (line?.id === event.pointerId) {
      setLine({ ...line, to: [event.clientX, event.clientY] });
    }
  };

  const endLine = (event: PointerEvent<HTMLDivElement>) => {
    if (line?.id !== event.pointerId) {
      return;
    }
    setLine(null);
    const finished: Line =
      event.type === "pointerup"
        ? { ...line, to: [event.clientX, event.clientY] }
        : { ...line, to: line.from };
    const { from, to } = finished;
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < MIN_LINE) {
      // Only a tap: finish the settle it interrupted, if there was one.
      if (adjusting) {
        settleTo(Math.round(clamp(angle.get(), MIN, MAX) * 10) / 10);
      }
      return;
    }
    const next = clamp(
      Math.round((angle.get() - lineTilt(finished)) * 10) / 10,
      MIN,
      MAX
    );
    setDrawn({ src, angle: next });
    settleTo(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Leave browser shortcuts such as Ctrl+0 alone.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const step = event.shiftKey ? 1 : 0.1;
    const moves: Record<string, number> = {
      ArrowLeft: -step,
      ArrowDown: -step,
      ArrowRight: step,
      ArrowUp: step,
    };
    if (event.key === "Home" || event.key === "0") {
      event.preventDefault();
      settleTo(0);
      return;
    }
    const move = moves[event.key];
    if (move === undefined) {
      return;
    }
    event.preventDefault();
    settle.current?.stop();
    angle.set(clamp(Math.round((angle.get() + move) * 10) / 10, MIN, MAX));
    setAdjusting(true);
    window.clearTimeout(gridTimer.current);
    gridTimer.current = window.setTimeout(() => {
      if (!drag.current) {
        setAdjusting(false);
      }
    }, KEY_GRID_MS);
  };

  const level = known && Math.abs(value - correction) < 0.05;
  const percent = (point: [number, number], rect: DOMRect) => ({
    x: `${((point[0] - rect.left) / rect.width) * 100}%`,
    y: `${((point[1] - rect.top) / rect.height) * 100}%`,
  });
  const start = line && percent(line.from, line.rect);
  const end = line && percent(line.to, line.rect);

  return (
    <div
      className={cn(
        "w-full max-w-lg select-none rounded-3xl border border-zinc-200 bg-white p-4 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100",
        className
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900",
          drawHorizon && "cursor-crosshair touch-none"
        )}
        onLostPointerCapture={drawHorizon ? endLine : undefined}
        onPointerCancel={drawHorizon ? endLine : undefined}
        onPointerDown={drawHorizon ? startLine : undefined}
        onPointerMove={drawHorizon ? moveLine : undefined}
        onPointerUp={drawHorizon ? endLine : undefined}
        style={{ aspectRatio }}
      >
        <motion.div className="absolute inset-0" style={{ transform }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={alt}
            className="pointer-events-none absolute inset-0 size-full object-cover"
            draggable={false}
            src={src}
          />
        </motion.div>

        {/* A grid to line the horizon up against, only while adjusting. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 transition-opacity duration-200 ease-out",
            adjusting ? "opacity-100" : "opacity-0"
          )}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <span
              className={cn(
                "absolute inset-x-0 h-px",
                i % 2 === 0 ? "bg-white/70" : "bg-white/25"
              )}
              key={`h${i}`}
              style={{ top: `${(i / 6) * 100}%` }}
            />
          ))}
          {[1, 2, 3, 4, 5].map((i) => (
            <span
              className={cn(
                "absolute inset-y-0 w-px",
                i % 2 === 0 ? "bg-white/70" : "bg-white/25"
              )}
              key={`v${i}`}
              style={{ left: `${(i / 6) * 100}%` }}
            />
          ))}
        </div>

        {start && end ? (
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full text-white drop-shadow-[0_0_2px_rgb(0_0_0/0.6)]"
          >
            <line
              stroke="currentColor"
              strokeWidth={2}
              x1={start.x}
              x2={end.x}
              y1={start.y}
              y2={end.y}
            />
            <circle cx={start.x} cy={start.y} fill="currentColor" r={4} />
            <circle cx={end.x} cy={end.y} fill="currentColor" r={4} />
          </svg>
        ) : null}

        {known ? (
          <span
            className={cn(
              "pointer-events-none absolute top-3 left-3 rounded-full px-2.5 py-1 font-medium text-[11px] text-white transition-colors duration-200 ease-out",
              level ? "bg-emerald-600/90" : "bg-black/55"
            )}
            style={
              level && levelColor
                ? {
                    backgroundColor: `color-mix(in srgb, ${levelColor} 90%, transparent)`,
                  }
                : undefined
            }
          >
            {level ? "Level" : "Crooked"}
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between px-1">
        <button
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-xs text-zinc-600 outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          disabled={!known}
          onClick={() => settleTo(correction)}
          type="button"
        >
          <Wand2 aria-hidden className="size-3.5" />
          Auto
        </button>
        <span
          className={cn(
            "font-medium text-sm tabular-nums transition-colors duration-200 ease-out",
            level && "text-emerald-700 dark:text-emerald-400"
          )}
          style={level ? { color: levelColor } : undefined}
        >
          {formatAngle(value)}
        </span>
        <button
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-xs text-zinc-600 outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          disabled={value === 0}
          onClick={() => settleTo(0)}
          type="button"
        >
          <RotateCcw aria-hidden className="size-3.5" />
          Reset
        </button>
      </div>

      {/* The ruler slides under a fixed centre mark. */}
      <div
        aria-label="Straighten"
        aria-valuemax={MAX}
        aria-valuemin={MIN}
        aria-valuenow={value}
        aria-valuetext={formatAngle(value)}
        className="relative mt-2 h-12 cursor-ew-resize touch-none overflow-hidden rounded-lg outline-none [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)] focus-visible:ring-2 focus-visible:ring-zinc-400"
        onDoubleClick={() => settleTo(0)}
        onKeyDown={handleKeyDown}
        onLostPointerCapture={endDrag}
        onPointerCancel={endDrag}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        role="slider"
        tabIndex={0}
      >
        <motion.div
          className="absolute top-0 left-1/2 h-full"
          style={{ x: rulerX, width: MAX * 2 * PX }}
        >
          {TICKS.map((deg) => {
            const major = deg % 5 === 0;
            return (
              <span
                className="absolute top-2 flex -translate-x-1/2 flex-col items-center"
                key={deg}
                style={{ left: (deg + MAX) * PX }}
              >
                <span
                  className={cn(
                    "w-px",
                    // Zero is the reference mark, in the level colour.
                    deg === 0 && "h-3 bg-emerald-600 dark:bg-emerald-400",
                    deg !== 0 &&
                      (major
                        ? "h-3 bg-zinc-400 dark:bg-zinc-500"
                        : "h-2 bg-zinc-300 dark:bg-zinc-700")
                  )}
                  style={deg === 0 ? { backgroundColor: levelColor } : undefined}
                />
                {deg % 15 === 0 && (
                  <span
                    className={cn(
                      "mt-1 text-[10px] tabular-nums",
                      deg === 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-zinc-400 dark:text-zinc-500"
                    )}
                    style={deg === 0 ? { color: levelColor } : undefined}
                  >
                    {deg}
                  </span>
                )}
              </span>
            );
          })}
        </motion.div>
        <span
          aria-hidden
          className="absolute top-1 left-1/2 h-5 w-0.5 -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100"
        />
      </div>
    </div>
  );
}
