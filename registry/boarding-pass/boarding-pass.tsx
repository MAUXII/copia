"use client";
// Based on Boarding Pass by Kokonut UI (https://kokonutui.com/docs/cards/boarding-pass), MIT. See licenses/kokonutui.md.

import { Plane } from "lucide-react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** Radius of the notches on either side of the tear line, in px. */
const NOTCH = 10;
/** Distance between the perforations along the tear line, in px. */
const PERF = 10;
/** An update landing knocks the pass; this brings it back. */
const NUDGE = { type: "spring", stiffness: 420, damping: 16 } as const;

export type FlightStatus = "on-time" | "delayed" | "gate-change" | "boarding";

export interface Flight {
  airline: string;
  number: string;
  /** `city` is optional and sits next to the time. */
  from: { code: string; time: string; city?: string };
  to: { code: string; time: string; city?: string };
  gate: string;
  boards: string;
  seat: string;
  status: FlightStatus;
  /** Boarding group, as a fourth field. Left out, it isn't shown. */
  group?: string;
  /** Shown on the stub, next to the barcode. */
  passenger?: string;
  /** Shown on the stub, under the passenger. */
  date?: string;
  /** One line under the fields, like "Delayed 25 min". */
  note?: string;
}

export interface BoardingPassProps {
  /** The flight as it is now. Pass a new object and what differs rolls over. */
  flight: Flight;
  /**
   * What the pass said when it was issued. Values that differ are marked from
   * the first render, so changes survive a reload. Defaults to the first
   * `flight` the pass was given.
   */
  issued?: Flight;
  /** Colour of the card. Defaults to the theme's muted surface. */
  paperColor?: string;
  /** Colour of the values and the barcode. Defaults to the theme's foreground. */
  inkColor?: string;
  /** Colour of changed values and the gate change pill. Defaults to #f54900 or #ca3500, and #ff8904 in dark. */
  changedColor?: string;
  /** Colour of the "On time" pill. Defaults to #007a55, and #00d492 in dark. */
  onTimeColor?: string;
  /** Colour of the "Delayed" pill. Defaults to #c10007, and #ff6467 in dark. */
  delayedColor?: string;
  /** Colour of the "Boarding" pill. Defaults to #0069a8, and #00bcff in dark. */
  boardingColor?: string;
  /** Classes for the root element. */
  className?: string;
}

const STATUS: Record<FlightStatus, { label: string; tone: string }> = {
  "on-time": {
    label: "On time",
    tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  "gate-change": {
    label: "Gate change",
    tone: "bg-orange-500/12 text-orange-700 dark:text-orange-400",
  },
  delayed: {
    label: "Delayed",
    tone: "bg-red-500/12 text-red-700 dark:text-red-400",
  },
  boarding: {
    label: "Boarding",
    tone: "bg-sky-500/12 text-sky-700 dark:text-sky-400",
  },
};

/** Remembers the value before the last change, so it can sit struck under the new one. */
function usePrevious(value: string) {
  const [state, setState] = useState({
    now: value,
    was: null as string | null,
  });
  if (state.now !== value) {
    setState({ now: value, was: state.now });
  }
  return state.was;
}

/**
 * A value where only the characters that changed roll over, one after
 * another, like a departures board updating one slot.
 */
function Flap({
  value,
  className,
  color,
  reduceMotion,
}: {
  value: string;
  className?: string;
  color?: string;
  reduceMotion: boolean;
}) {
  const was = usePrevious(value);
  let changed = 0;
  return (
    <span className={cn("inline-flex", className)} style={{ color }}>
      <span className="sr-only">{value}</span>
      {[...value].map((char, i) => {
        const moved = was !== null && was[i] !== char;
        const order = moved ? changed++ : 0;
        return (
          <span
            aria-hidden="true"
            className="relative inline-block overflow-hidden"
            key={i}
          >
            <AnimatePresence initial={was !== null} mode="popLayout">
              <motion.span
                animate={{ y: "0%", opacity: 1 }}
                className="inline-block whitespace-pre"
                exit={{ y: "100%", opacity: 0 }}
                initial={{ y: "-100%", opacity: 0 }}
                key={char}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.32, delay: order * 0.06, ease: EASE_OUT }
                }
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}

/** Label, with the old value struck through beside it, over the current value. */
function Field({
  label,
  value,
  previous,
  reduceMotion,
  end,
  inkColor,
  changedColor,
}: {
  label: string;
  value: string;
  previous: string;
  reduceMotion: boolean;
  /** Aligned to the right edge, for the last field. */
  end?: boolean;
  inkColor?: string;
  changedColor?: string;
}) {
  const changed = previous !== value;
  return (
    <div className={cn("flex min-w-0 flex-col", end && "items-end")}>
      <p className="flex gap-1.5 whitespace-nowrap text-[13px] text-muted-foreground leading-[18px]">
        {label}
        <AnimatePresence initial={false}>
          {changed && (
            <motion.span
              animate={{ opacity: 1, y: 0 }}
              className="tabular-nums line-through opacity-70"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0, y: 8 }}
              transition={{
                duration: reduceMotion ? 0 : 0.24,
                delay: reduceMotion ? 0 : 0.25,
                ease: EASE_OUT,
              }}
            >
              <span className="sr-only">was </span>
              {previous}
            </motion.span>
          )}
        </AnimatePresence>
      </p>
      <Flap
        className={cn(
          "mt-0.5 font-semibold text-[22px] tabular-nums leading-7 tracking-[-0.02em] transition-colors duration-300 ease-out",
          changed && "text-orange-600 dark:text-orange-400"
        )}
        color={changed ? changedColor : inkColor}
        reduceMotion={reduceMotion}
        value={value}
      />
    </div>
  );
}

/** Code over its time, on either side of the plane. */
function Stop({
  stop,
  issuedTime,
  reduceMotion,
  end,
  inkColor,
  changedColor,
}: {
  stop: Flight["from"];
  issuedTime: string;
  reduceMotion: boolean;
  end?: boolean;
  inkColor?: string;
  changedColor?: string;
}) {
  const changed = stop.time !== issuedTime;
  return (
    <div className={cn("min-w-0", end && "text-right")}>
      <p
        className={cn(
          "font-semibold text-[52px] leading-[52px] tracking-[-0.045em]",
          !end && "-ml-0.5"
        )}
        style={{ color: inkColor }}
      >
        {stop.code}
      </p>
      <p
        className={cn(
          "mt-1 flex gap-1.5 text-[15px] text-muted-foreground leading-5",
          end && "flex-row-reverse"
        )}
      >
        <Flap
          className={cn(
            "tabular-nums transition-colors duration-300 ease-out",
            changed && "text-orange-700 dark:text-orange-400"
          )}
          color={changed ? changedColor : undefined}
          reduceMotion={reduceMotion}
          value={stop.time}
        />
        {stop.city && <span className="truncate">{stop.city}</span>}
      </p>
    </div>
  );
}

/** The pill springs to the width of its next label while the two trade places. */
function StatusPill({
  label,
  tone,
  color,
  reduceMotion,
}: {
  label: string;
  tone: string;
  color?: string;
  reduceMotion: boolean;
}) {
  const sizer = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = sizer.current;
    if (!el) {
      return;
    }
    // Fires on start, on a new label and when the font arrives.
    const observer = new ResizeObserver(() => setWidth(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.span
      animate={{ width: width ?? "auto" }}
      aria-hidden="true"
      className={cn(
        "relative block h-7 shrink-0 overflow-hidden rounded-full font-medium text-[13px] leading-7 transition-colors duration-300",
        tone
      )}
      initial={false}
      style={
        color
          ? {
              color,
              backgroundColor: `color-mix(in oklab, ${color} 12%, transparent)`,
            }
          : undefined
      }
      transition={
        reduceMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 420, damping: 32 }
      }
    >
      <span className="invisible inline-block whitespace-nowrap px-3" ref={sizer}>
        {label}
      </span>
      <AnimatePresence initial={false}>
        <motion.span
          animate={{ opacity: 1, y: 0 }}
          className="absolute inset-0 flex justify-center whitespace-nowrap"
          exit={{ opacity: 0, y: -8 }}
          initial={{ opacity: 0, y: 8 }}
          key={label}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: EASE_OUT }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

/** A barcode drawn from the passenger and flight, so each pass gets its own. */
function Barcode({ seed, color }: { seed: string; color?: string }) {
  let n = 7;
  for (const c of seed) {
    n = (n * 31 + c.charCodeAt(0)) % 2_147_483_647;
  }
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 200) {
    n = (n * 16_807) % 2_147_483_647;
    const w = 1 + (n % 3) * 0.75;
    n = (n * 16_807) % 2_147_483_647;
    const gap = 2 + (n % 2);
    bars.push({ x, w: Math.min(w, 200 - x) });
    x += w + gap;
  }
  return (
    <svg
      aria-hidden="true"
      className="block h-8 w-full opacity-60"
      preserveAspectRatio="none"
      style={{ color }}
      viewBox="0 0 200 40"
    >
      {bars.map((b) => (
        <rect fill="currentColor" height="40" key={b.x} width={b.w} x={b.x} />
      ))}
    </svg>
  );
}

/**
 * A boarding pass that keeps itself current. When the gate or times change,
 * the pass takes a small knock, only the characters that moved roll over, the new
 * value turns orange, and the old one stays beside its label, struck through.
 */
export function BoardingPass({
  flight: current,
  issued: issuedProp,
  paperColor,
  inkColor,
  changedColor,
  onTimeColor,
  delayedColor,
  boardingColor,
  className,
}: BoardingPassProps) {
  const reduceMotion = Boolean(useReducedMotion());
  // What the pass said when it was issued: the baseline for "changed". A
  // different flight or passenger is a new pass, not a changed one.
  const pass = `${current.number}|${current.passenger ?? ""}|${current.from.code}|${current.to.code}`;
  const [first, setFirst] = useState({ pass, flight: current });
  if (first.pass !== pass) {
    setFirst({ pass, flight: current });
  }
  const issued = issuedProp ?? first.flight;
  const cardRef = useRef<HTMLDivElement>(null);
  const tearRef = useRef<HTMLDivElement>(null);
  const [tearY, setTearY] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      if (tearRef.current) {
        setTearY(tearRef.current.offsetTop);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (cardRef.current) {
      observer.observe(cardRef.current);
    }
    return () => observer.disconnect();
  }, []);

  // Every update that lands knocks the pass, and a spring brings it back.
  const update = JSON.stringify([
    current.gate,
    current.boards,
    current.seat,
    current.group,
    current.from.time,
    current.to.time,
    current.status,
  ]);
  const landed = useRef({ pass, update });
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  useEffect(() => {
    const last = landed.current;
    landed.current = { pass, update };
    if (last.pass !== pass || last.update === update || reduceMotion) {
      return;
    }
    animate(y, 0, { ...NUDGE, velocity: 190 });
    animate(rotate, 0, { ...NUDGE, velocity: -48 });
  }, [pass, update, reduceMotion, y, rotate]);

  const status = STATUS[current.status];
  const statusColor = {
    "on-time": onTimeColor,
    "gate-change": changedColor,
    delayed: delayedColor,
    boarding: boardingColor,
  }[current.status];
  const fade = { duration: reduceMotion ? 0 : 0.22, ease: EASE_OUT };
  // Holes, not paint: two notches and a row of perforations are cut from the pass.
  const holes = [
    `radial-gradient(circle ${NOTCH}px at 0 ${tearY}px, #0000 97%, #000 100%)`,
    `radial-gradient(circle ${NOTCH}px at 100% ${tearY}px, #0000 97%, #000 100%)`,
    `radial-gradient(circle 1.5px at 50% ${tearY}px, #0000 80%, #000 100%)`,
  ].join(", ");
  const maskSize = `100% 100%, 100% 100%, ${PERF}px 100%`;
  const maskRepeat = "no-repeat, no-repeat, round no-repeat";
  const fields = [
    { label: "Gate", now: current.gate, was: issued.gate },
    { label: "Boards", now: current.boards, was: issued.boards },
    { label: "Seat", now: current.seat, was: issued.seat },
    ...(current.group
      ? [{ label: "Group", now: current.group, was: issued.group ?? current.group }]
      : []),
  ];
  const news = [
    status.label,
    ...fields
      .filter((field) => field.now !== field.was)
      .map((field) => `${field.label} ${field.now}, was ${field.was}`),
    current.note,
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <motion.div
      className={cn(
        "relative w-full max-w-[360px] rounded-[28px] bg-muted text-foreground",
        className
      )}
      ref={cardRef}
      style={{
        y,
        rotate,
        backgroundColor: paperColor,
        maskImage: holes,
        WebkitMaskImage: holes,
        maskSize,
        WebkitMaskSize: maskSize,
        maskRepeat,
        WebkitMaskRepeat: maskRepeat,
        maskComposite: "intersect",
        WebkitMaskComposite: "source-in",
      }}
    >
      <p className="sr-only" role="status">
        {news}
      </p>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-[13px] text-muted-foreground">
            <span
              className="font-semibold text-foreground"
              style={{ color: inkColor }}
            >
              {current.airline}
            </span>{" "}
            {current.number}
          </p>
          <StatusPill
            color={statusColor}
            label={status.label}
            reduceMotion={reduceMotion}
            tone={status.tone}
          />
        </div>

        <div className="mt-4 flex items-start justify-between gap-3">
          <Stop
            changedColor={changedColor}
            inkColor={inkColor}
            issuedTime={issued.from.time}
            reduceMotion={reduceMotion}
            stop={current.from}
          />
          <Plane
            aria-hidden
            className="mt-[13px] size-[26px] shrink-0 rotate-45 text-foreground/30"
            fill="currentColor"
            strokeWidth={0}
          />
          <Stop
            changedColor={changedColor}
            end
            inkColor={inkColor}
            issuedTime={issued.to.time}
            reduceMotion={reduceMotion}
            stop={current.to}
          />
        </div>

        <div
          className="mt-5 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${fields.length}, 1fr)` }}
        >
          {fields.map((field, i) => (
            <Field
              changedColor={changedColor}
              end={i === fields.length - 1}
              inkColor={inkColor}
              key={field.label}
              label={field.label}
              previous={field.was}
              reduceMotion={reduceMotion}
              value={field.now}
            />
          ))}
        </div>

        {current.note && (
          <div className="relative mt-3 h-[18px] text-[13px]">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                animate={{ opacity: 1, y: 0 }}
                className="truncate text-muted-foreground"
                exit={{ opacity: 0, y: -4 }}
                initial={{ opacity: 0, y: 4 }}
                key={current.note}
                transition={fade}
              >
                {current.note}
              </motion.p>
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Where the stub tears off. The holes are in the mask. */}
      <div ref={tearRef} />

      <div className="flex items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <Barcode
            color={inkColor}
            seed={`${current.passenger ?? current.seat}${current.number}`}
          />
        </div>
        {(current.passenger || current.date) && (
          <div className="shrink-0 text-right text-[13px] leading-[18px]">
            {current.passenger && (
              <p className="font-semibold" style={{ color: inkColor }}>
                {current.passenger}
              </p>
            )}
            {current.date && (
              <p className="text-muted-foreground tabular-nums">
                {current.date}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
