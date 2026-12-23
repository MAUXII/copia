"use client";
// Based on Clip Trimmer by Kokonut UI (https://kokonutui.com/docs/media/clip-trimmer), MIT. See licenses/kokonutui.md.

import { Pause, Play, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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

const FRAMES = 10;
// Handles pull to whole seconds within this many px.
const SNAP_PX = 5;
const ACCENT = "#f54900";
/** How the grips and the time bubble answer your hand. */
const GRIP = { type: "spring", stiffness: 520, damping: 22 } as const;
const STILL = { duration: 0 } as const;

type Part = "start" | "end" | "range" | "seek";

export interface ClipRange {
  /** Where the clip starts, in seconds. */
  start: number;
  /** Where the clip ends, in seconds. */
  end: number;
}

export interface ClipTrimmerHandle {
  /** Plays the kept range in a loop. */
  play: () => void;
  /** Stops playback. */
  pause: () => void;
  /**
   * Drags a handle to a time over `seconds` (0.7 by default), snapping and
   * showing the cut point like a hand would. Jumps under reduced motion.
   */
  trim: (part: "start" | "end", to: number, seconds?: number) => void;
}

export interface ClipTrimmerProps {
  /**
   * A wide image that is panned across to stand in for footage. Swap the
   * preview and filmstrip for your own video and frame grabs.
   */
  src: string;
  /** Describes the footage. */
  alt?: string;
  /** Clip length in seconds. */
  duration?: number;
  /** The kept range at the start. */
  defaultRange?: ClipRange;
  /** The shortest clip you can trim to, in seconds. */
  minLength?: number;
  /** Called each time the kept range changes. */
  onRangeChange?: (range: ClipRange) => void;
  /** Show a ruler under the strip; the second a handle snaps to lights up. */
  showRuler?: boolean;
  /** Show the kept length and the full length under the strip. */
  showDuration?: boolean;
  /** Show a Reset button on the picture while something is cut. */
  showReset?: boolean;
  /** Colour of the frame, its handles and the second a handle snapped to. */
  accentColor?: string;
  /** Colour of the grips on the handles, at 60% until you hold one. */
  gripColor?: string;
  /** Colour of the playhead. Defaults to #18181b, and #ffffff in dark. */
  playheadColor?: string;
  /** Gives your code `play()`, `pause()` and `trim()`. */
  ref?: Ref<ClipTrimmerHandle>;
  /** Classes for the root element. */
  className?: string;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const formatClock = (s: number) => {
  const tenths = Math.round(s * 10);
  const whole = Math.floor(tenths / 10);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${tenths % 10}`;
};

export function ClipTrimmer({
  src,
  alt = "",
  duration = 12,
  defaultRange = { start: 2.4, end: 9 },
  minLength = 1,
  onRangeChange,
  showRuler = false,
  showDuration = false,
  showReset = false,
  accentColor = ACCENT,
  gripColor = "#ffffff",
  playheadColor,
  ref,
  className,
}: ClipTrimmerProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const [range, setRange] = useState<ClipRange>(defaultRange);
  const [time, setTime] = useState(defaultRange.start);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState<Part | null>(null);
  const [snapped, setSnapped] = useState<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef(range);
  const timeRef = useRef(time);
  const drag = useRef<{
    part: Part;
    pointer: number;
    x: number;
    from: ClipRange;
    moved: boolean;
  } | null>(null);

  // The frame request of a trim() in progress.
  const glide = useRef(0);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);

  const commit = (next: ClipRange) => {
    const { start, end } = rangeRef.current;
    if (next.start === start && next.end === end) {
      return;
    }
    rangeRef.current = next;
    setRange(next);
    onRangeChange?.(next);
  };

  // Playback loops inside the kept range.
  useEffect(() => {
    if (!playing) {
      return;
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const { start, end } = rangeRef.current;
      let next = timeRef.current + (now - last) / 1000;
      last = now;
      if (next >= end || next < start) {
        next = start;
      }
      timeRef.current = next;
      setTime(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const seek = (t: number) => {
    const next = clamp(t, rangeRef.current.start, rangeRef.current.end);
    timeRef.current = next;
    setTime(next);
  };

  const pxPerSecond = () =>
    (stripRef.current?.getBoundingClientRect().width ?? 1) / duration;

  const secondsAt = (clientX: number) => {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) {
      return 0;
    }
    return clamp(((clientX - rect.left) / rect.width) * duration, 0, duration);
  };

  // A handle near a whole second pulls onto it, like a magnet.
  const snap = (t: number) => {
    const whole = Math.round(t);
    return Math.abs(whole - t) * pxPerSecond() < SNAP_PX ? whole : t;
  };

  const moveHandle = (part: "start" | "end", t: number) => {
    const { start, end } = rangeRef.current;
    const next =
      part === "start"
        ? { start: clamp(snap(t), 0, end - minLength), end }
        : { start, end: clamp(snap(t), start + minLength, duration) };
    commit(next);
    // The preview shows the frame you're cutting at.
    const at = part === "start" ? next.start : next.end;
    setSnapped(Number.isInteger(at) ? at : null);
    timeRef.current = at;
    setTime(at);
  };

  // Letting go of a handle: back to the start of what was kept.
  const release = () => {
    seek(rangeRef.current.start);
    setActive(null);
    setSnapped(null);
  };

  const stopGlide = () => {
    if (!glide.current) {
      return;
    }
    cancelAnimationFrame(glide.current);
    glide.current = 0;
    release();
  };

  useImperativeHandle(ref, () => ({
    play: () => {
      stopGlide();
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    trim: (part, to, seconds = 0.7) => {
      if (drag.current) {
        return;
      }
      stopGlide();
      setPlaying(false);
      setActive(part);
      const from = rangeRef.current[part];
      const still = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      let began = 0;
      const tick = (now: number) => {
        began ||= now;
        const t =
          still || seconds <= 0
            ? 1
            : Math.min(1, (now - began) / 1000 / seconds);
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        moveHandle(part, from + (to - from) * eased);
        if (t < 1) {
          glide.current = requestAnimationFrame(tick);
        } else {
          glide.current = 0;
          release();
        }
      };
      glide.current = requestAnimationFrame(tick);
    },
  }));

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || drag.current) {
      return;
    }
    stopGlide();
    const target = event.target as HTMLElement;
    const part = (target.closest("[data-part]")?.getAttribute("data-part") ??
      "seek") as Part;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      part,
      pointer: event.pointerId,
      x: event.clientX,
      from: rangeRef.current,
      moved: false,
    };
    setActive(part);
    if (part === "start" || part === "end") {
      setPlaying(false);
    } else if (part === "seek") {
      seek(secondsAt(event.clientX));
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) {
      return;
    }
    const dx = event.clientX - d.x;
    if (Math.abs(dx) > 3) {
      d.moved = true;
    }
    if (d.part === "start" || d.part === "end") {
      moveHandle(d.part, d.from[d.part] + dx / pxPerSecond());
    } else if (d.part === "range" && d.moved) {
      const length = d.from.end - d.from.start;
      const start = clamp(
        d.from.start + dx / pxPerSecond(),
        0,
        duration - length
      );
      const next = { start, end: start + length };
      commit(next);
      seek(timeRef.current);
    } else if (d.part === "seek") {
      seek(secondsAt(event.clientX));
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) {
      return;
    }
    // A tap inside the kept range moves the playhead.
    if (d.part === "range" && !d.moved) {
      seek(secondsAt(event.clientX));
    }
    drag.current = null;
    if (d.part === "start" || d.part === "end") {
      release();
    } else {
      setActive(null);
    }
  };

  const handleKeyDown =
    (part: "start" | "end" | "seek") => (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.shiftKey ? 1 : 0.1;
      const moves: Record<string, number> = {
        ArrowLeft: -step,
        ArrowDown: -step,
        ArrowRight: step,
        ArrowUp: step,
        Home: -duration,
        End: duration,
      };
      const move = moves[event.key];
      if (move === undefined) {
        return;
      }
      event.preventDefault();
      stopGlide();
      setPlaying(false);
      if (part === "seek") {
        seek(Math.round((timeRef.current + move) * 10) / 10);
        return;
      }
      const { start, end } = rangeRef.current;
      const from = part === "start" ? start : end;
      const t = Math.round((from + move) * 10) / 10;
      const next =
        part === "start"
          ? { start: clamp(t, 0, end - minLength), end }
          : { start, end: clamp(t, start + minLength, duration) };
      commit(next);
      seek(part === "start" ? next.start : next.end);
    };

  // As in a video editor: I cuts the start at the playhead, O the end.
  const handleMarkKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = event.key.toLowerCase();
    if (
      (key !== "i" && key !== "o") ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      drag.current
    ) {
      return;
    }
    event.preventDefault();
    stopGlide();
    const { start, end } = rangeRef.current;
    const t = Math.round(timeRef.current * 10) / 10;
    commit(
      key === "i"
        ? { start: clamp(t, 0, end - minLength), end }
        : { start, end: clamp(t, start + minLength, duration) }
    );
    seek(timeRef.current);
  };

  const togglePlay = () => {
    stopGlide();
    if (!playing && timeRef.current >= range.end - 0.05) {
      seek(range.start);
    }
    setPlaying((p) => !p);
  };

  const pct = (t: number) => (t / duration) * 100;
  const kept = range.end - range.start;
  const trimming = active === "start" || active === "end";
  const ticks = Array.from({ length: Math.floor(duration) + 1 }, (_, i) => i);
  // A longer, labelled tick every five seconds, like a tape ruler.
  const labelEvery = 5;

  const cut = range.start > 0 || range.end < duration;
  const spring = reduceMotion ? STILL : GRIP;

  return (
    <div
      className={cn(
        "w-full max-w-lg select-none overflow-hidden rounded-[28px] bg-muted text-foreground",
        className
      )}
      onKeyDown={handleMarkKey}
    >
      <div className="relative aspect-[2/1] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={alt}
          className="pointer-events-none absolute inset-0 size-full object-cover"
          draggable={false}
          src={src}
          style={{ objectPosition: `${pct(time)}% 50%` }}
        />
        <span className="absolute top-4 left-4 flex h-8 items-center rounded-full bg-black/35 px-3 font-semibold text-[13px] text-white tabular-nums tracking-[-0.01em] backdrop-blur-md">
          {formatClock(time)}
        </span>
        <AnimatePresence initial={false}>
          {showReset && cut && (
            <motion.button
              animate={{ opacity: 1, scale: 1 }}
              className="absolute top-4 right-4 flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-black/35 px-3 font-medium text-[13px] text-white backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              exit={{ opacity: 0, scale: 0.8 }}
              initial={{ opacity: 0, scale: 0.8 }}
              onClick={() => {
                stopGlide();
                commit({ start: 0, end: duration });
                seek(timeRef.current);
              }}
              transition={spring}
              type="button"
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            >
              <RotateCcw aria-hidden className="size-3.5" />
              Reset
            </motion.button>
          )}
        </AnimatePresence>
        {/* Steps back while you trim, out of the way of the time bubble. */}
        <motion.button
          animate={{ scale: trimming ? 0.8 : 1 }}
          aria-label={playing ? "Pause" : "Play"}
          className="absolute right-4 bottom-4 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          initial={false}
          onClick={togglePlay}
          style={{ originX: 1, originY: 0 }}
          transition={spring}
          type="button"
          whileTap={reduceMotion ? undefined : { scale: 0.94 }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              initial={{ opacity: 0, scale: 0.5 }}
              key={playing ? "pause" : "play"}
              transition={spring}
            >
              {playing ? (
                <Pause
                  aria-hidden
                  className="size-[18px]"
                  fill="currentColor"
                  strokeWidth={0}
                />
              ) : (
                <Play
                  aria-hidden
                  className="size-[18px] translate-x-px"
                  fill="currentColor"
                />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>

      <div className="px-10 py-5">
        <div
          className="relative h-[52px] cursor-pointer touch-none"
          onLostPointerCapture={endDrag}
          onPointerCancel={endDrag}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          ref={stripRef}
        >
          {/* Filmstrip: one wide shot, cut into frames. It runs a handle's width past
              the clip on both sides, so a handle at either end still sits on film. */}
          <div className="absolute inset-y-0 -inset-x-5 flex overflow-hidden rounded-[14px] bg-foreground/[.09]">
            {Array.from({ length: FRAMES }, (_, i) => (
              <div className="relative h-full flex-1" key={i}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt=""
                  className="pointer-events-none absolute inset-0 size-full object-cover"
                  draggable={false}
                  src={src}
                  style={{
                    objectPosition: `${(i / (FRAMES - 1)) * 100}% 50%`,
                  }}
                />
              </div>
            ))}
            {/* What gets cut fades into the card. */}
            <div className="pointer-events-none absolute inset-y-0 inset-x-5">
              <div
                className="absolute inset-y-0 -left-6 bg-muted/70"
                style={{ right: `${100 - pct(range.start)}%` }}
              />
              <div
                className="absolute inset-y-0 -right-6 bg-muted/70"
                style={{ left: `${pct(range.end)}%` }}
              />
            </div>
          </div>

          {/* Playhead */}
          <div
            className={cn(
              "pointer-events-none absolute -inset-y-1.5 left-0 z-10 w-full transition-opacity duration-150 ease-out",
              trimming ? "opacity-0" : "opacity-100"
            )}
            style={{ transform: `translateX(${pct(time)}%)` }}
          >
            <div
              aria-label="Playhead"
              aria-valuemax={range.end}
              aria-valuemin={range.start}
              aria-valuenow={Math.round(time * 10) / 10}
              aria-valuetext={`${time.toFixed(1)} seconds`}
              className="h-full w-[3px] -translate-x-1/2 rounded-full bg-zinc-900 ring-2 ring-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground dark:bg-white"
              onKeyDown={handleKeyDown("seek")}
              role="slider"
              style={{ backgroundColor: playheadColor }}
              tabIndex={0}
            />
          </div>

          {/* Kept range: the frame, its two handles and the drag area. */}
          <div
            className={cn(
              "absolute inset-y-0 border-y-4",
              active === "range" ? "cursor-grabbing" : "cursor-grab"
            )}
            data-part="range"
            style={{
              left: `${pct(range.start)}%`,
              width: `${pct(kept)}%`,
              borderColor: accentColor,
            }}
          >
            {(["start", "end"] as const).map((part) => {
              const held = active === part;
              return (
                <div
                  aria-label={part === "start" ? "Trim start" : "Trim end"}
                  aria-valuemax={
                    part === "start" ? range.end - minLength : duration
                  }
                  aria-valuemin={
                    part === "start" ? 0 : range.start + minLength
                  }
                  aria-valuenow={Math.round(range[part] * 10) / 10}
                  aria-valuetext={`${range[part].toFixed(1)} seconds`}
                  className={cn(
                    "absolute -inset-y-1 flex w-5 cursor-ew-resize items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                    part === "start"
                      ? "-left-5 rounded-l-[14px]"
                      : "-right-5 rounded-r-[14px]"
                  )}
                  data-part={part}
                  key={part}
                  onKeyDown={handleKeyDown(part)}
                  role="slider"
                  style={{ backgroundColor: accentColor }}
                  tabIndex={0}
                >
                  <motion.span
                    animate={{ scaleY: held ? 1.4 : 1 }}
                    className="h-5 w-1 rounded-full transition-colors duration-150 ease-out"
                    initial={false}
                    style={{
                      backgroundColor: held
                        ? gripColor
                        : `color-mix(in oklab, ${gripColor} 60%, transparent)`,
                    }}
                    transition={spring}
                  />
                  {/* The exact cut point, while trimming, centred on the cut. It pops out of
                      the handle and swells a little on the second it snaps to. */}
                  <span
                    className={cn(
                      "pointer-events-none absolute bottom-full mb-1.5",
                      part === "start"
                        ? "left-full -translate-x-1/2"
                        : "right-full translate-x-1/2"
                    )}
                  >
                    <motion.span
                      animate={{
                        opacity: held ? 1 : 0,
                        scale: held ? (snapped === null ? 1 : 1.1) : 0.5,
                        y: held ? 0 : 14,
                      }}
                      aria-hidden
                      className="flex h-7 origin-bottom items-center rounded-full bg-foreground px-2.5 font-semibold text-[13px] text-background tabular-nums tracking-[-0.01em]"
                      initial={false}
                      transition={spring}
                    >
                      {formatClock(range[part])}
                    </motion.span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ruler: whole seconds, the one a handle snapped to lights up. */}
        {showRuler && (
          <div aria-hidden className="relative mt-3 h-6">
            {ticks.map((s) => (
              <span
                className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
                key={s}
                style={{ left: `${pct(s)}%` }}
              >
                <span
                  className={cn(
                    "w-0.5 rounded-full bg-foreground/20 transition-colors duration-150 ease-out",
                    s % labelEvery === 0 ? "h-2" : "h-1"
                  )}
                  style={{
                    backgroundColor: snapped === s ? accentColor : undefined,
                  }}
                />
                {s % labelEvery === 0 && (
                  <span
                    className={cn(
                      "text-xs tabular-nums transition-colors duration-150 ease-out",
                      snapped === s
                        ? "text-orange-700 dark:text-orange-400"
                        : "text-muted-foreground"
                    )}
                    style={{
                      // The default accent has a more readable pair for text.
                      color:
                        snapped === s && accentColor !== ACCENT
                          ? accentColor
                          : undefined,
                    }}
                  >
                    {s}s
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {showDuration && (
          <p className="-mx-5 mt-3 text-[13px] text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">
              {kept.toFixed(1)}s
            </span>{" "}
            of {duration.toFixed(1)}s
          </p>
        )}
      </div>
    </div>
  );
}
