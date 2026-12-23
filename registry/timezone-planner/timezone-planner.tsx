"use client";
// Based on Time Zone Planner by Kokonut UI (https://kokonutui.com/docs/inputs/timezone-planner), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const DAY = 1440;
const STEP = 15;
const MIN_DURATION = 30;
const MAX_DURATION = 480;
// Local hours that count as asleep, whatever the working day is.
const NIGHT_FROM = 22;
const NIGHT_TO = 7;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const DIGIT = /\d/;
const OFFSET = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/;
const GLIDE = { type: "spring", duration: 0.5, bounce: 0.15 } as const;
/** A work block filling its bar, and the puck landing where everyone works. */
const SWELL = { type: "spring", stiffness: 420, damping: 17 } as const;
const STILL = { duration: 0 } as const;
/** Flick projection: how far the puck coasts on release, in seconds of its speed. */
const COAST = 0.14;
/** How much of a drag past either end of the day still shows. */
const RUBBER = 0.25;
/** Gap between a work block at rest and the edge of its bar, px. */
const INSET = 7;
/** Between the kicks of the blocks once everyone is in, s. */
const STAGGER = 0.06;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";

export interface PlannerPerson {
  id: string;
  city: string;
  /** IANA zone, such as "America/New_York". */
  timeZone: string;
  /** Read out with the city, and shown when `showNames` is on. */
  name?: string;
  /** Start of their working day, in local hours. */
  workStart?: number;
  /** End of their working day, in local hours. */
  workEnd?: number;
}

export interface PlannerSlot {
  start: Date;
  end: Date;
  /** Ids of the people for whom the whole slot is in working hours. */
  available: string[];
}

export interface TimezonePlannerProps {
  /** One bar each. The first person is "you": the bars run on their clock. Three read best. */
  people: PlannerPerson[];
  /** The day to plan. Defaults to today. */
  date?: Date;
  /** Start of the meeting in minutes after midnight, on the first person's clock. */
  defaultStart?: number;
  /** Length of the meeting in minutes. The puck is as wide as the meeting is long. */
  defaultDuration?: number;
  /** Called when the slot settles: after a drag, a key press or Best time. */
  onChange?: (slot: PlannerSlot) => void;
  /** Shows times as 4:00 pm instead of 16:00. */
  hour12?: boolean;
  /** Heading above the bars, with the day and a "Best time" button beside it. */
  title?: string;
  /** Adds buttons that make the meeting shorter or longer. The + and - keys always do. */
  resizable?: boolean;
  /** Shows each person's name next to their city. */
  showNames?: boolean;
  /** Shows Working, Early, Late or Asleep next to each city. */
  showStatus?: boolean;
  /** Shades the hours each city sleeps through. */
  showNight?: boolean;
  /** Marks the current time on the bars when the planned day is today. */
  showNow?: boolean;
  /** Fill of the working hours. Defaults to emerald, one shade per theme. */
  workColor?: string;
  /** Colour of the current time mark. */
  nowColor?: string;
  /** Classes for the card. */
  className?: string;
}

type Status = "working" | "early" | "late" | "asleep";

const STATUS_LABEL: Record<Status, string> = {
  working: "Working",
  early: "Early",
  late: "Late",
  asleep: "Asleep",
};

interface Day {
  /** Each person's offset from the first person, in minutes. */
  shifts: number[];
  weekday: number;
  label: string;
  /** Minutes after midnight on your clock, when the day is today. */
  now: number | null;
  /** The instant of midnight on your clock, for building Dates. */
  midnight: number;
}

interface Segment {
  from: number;
  to: number;
  kind: "work" | "night" | "off";
}

interface Grab {
  pointer: number;
  /** The minute under the pointer, not held to the day. */
  at: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const snap = (v: number) => Math.round(v / STEP) * STEP;
const mod = (v: number, m: number) => ((v % m) + m) % m;
const pad = (n: number) => String(n).padStart(2, "0");
const percent = (minutes: number) => `${(minutes / DAY) * 100}%`;

function clock(minutes: number, hour12 = false) {
  const m = mod(Math.round(minutes), DAY);
  const hour = Math.floor(m / 60);
  return `${hour12 ? hour % 12 || 12 : pad(hour)}:${pad(m % 60)}`;
}
const half = (minutes: number) =>
  mod(Math.round(minutes), DAY) < DAY / 2 ? "am" : "pm";

function offsetOf(timeZone: string, at: Date) {
  const name =
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = OFFSET.exec(name);
  if (!match) {
    return 0;
  }
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** Wall-clock fields of an instant in a zone. */
function fieldsIn(timeZone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

function buildDay(zones: string[], date: Date, today: Date): Day {
  const ref = zones[0] || "UTC";
  const f = fieldsIn(ref, date);
  // Noon on the planned day, so the offsets are that day's (DST included).
  const noon = new Date(Date.UTC(f.year, f.month - 1, f.day, 12));
  const refOffset = offsetOf(ref, noon);
  const shifts = zones.map((zone) => offsetOf(zone || "UTC", noon) - refOffset);
  const t = fieldsIn(ref, today);
  const sameDay = t.year === f.year && t.month === f.month && t.day === f.day;
  return {
    shifts,
    weekday: f.weekday,
    label: new Intl.DateTimeFormat("en-US", {
      timeZone: ref,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(noon),
    now: sameDay ? t.minutes : null,
    midnight: Date.UTC(f.year, f.month - 1, f.day) - refOffset * 60_000,
  };
}

function kindAt(local: number, start: number, end: number): Segment["kind"] {
  const hour = mod(local, DAY) / 60;
  if (hour >= start && hour < end) {
    return "work";
  }
  if (hour >= NIGHT_FROM || hour < NIGHT_TO) {
    return "night";
  }
  return "off";
}

/** One person's bar, cut wherever their day changes kind. */
function segmentsFor(person: PlannerPerson, shift: number): Segment[] {
  const start = person.workStart ?? 9;
  const end = person.workEnd ?? 18;
  const segments: Segment[] = [];
  for (let m = 0; m < DAY; m += STEP) {
    const kind = kindAt(m + shift, start, end);
    const last = segments.at(-1);
    if (last && last.kind === kind) {
      last.to = m + STEP;
    } else {
      segments.push({ from: m, to: m + STEP, kind });
    }
  }
  return segments;
}

function statusFor(
  person: PlannerPerson,
  shift: number,
  start: number,
  duration: number
): Status {
  const workStart = (person.workStart ?? 9) * 60;
  const workEnd = (person.workEnd ?? 18) * 60;
  const local = start + shift;
  const day = Math.floor(local / DAY) * DAY;
  if (local >= day + workStart && local + duration <= day + workEnd) {
    return "working";
  }
  const kind = kindAt(local, workStart / 60, workEnd / 60);
  if (kind === "night") {
    return "asleep";
  }
  return mod(local, DAY) < workStart ? "early" : "late";
}

/** Minutes of the slot that fall outside someone's working day. */
function outsideMinutes(
  person: PlannerPerson,
  shift: number,
  start: number,
  duration: number
) {
  let outside = 0;
  const workStart = person.workStart ?? 9;
  const workEnd = person.workEnd ?? 18;
  for (let m = start; m < start + duration; m += STEP) {
    if (kindAt(m + shift, workStart, workEnd) !== "work") {
      outside += STEP;
    }
  }
  return outside;
}

/** The slot that keeps the most people inside their working day. */
function bestStart(
  people: PlannerPerson[],
  shifts: number[],
  duration: number
) {
  let best = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let s = 0; s <= DAY - duration; s += STEP) {
    let score = 0;
    people.forEach((person, i) => {
      const shift = shifts[i] ?? 0;
      if (statusFor(person, shift, s, duration) === "working") {
        score += 10_000;
      }
      score -= outsideMinutes(person, shift, s, duration);
    });
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

/** Digits thin out at the top and bottom of their wheel instead of being cut. */
const WHEEL_FADE =
  "linear-gradient(180deg, transparent 0, #000 20%, #000 80%, transparent 100%)";

/** Each digit rolls on its own wheel; separators sit still. */
function Rolling({ value }: { value: string }) {
  const chars = value.split("");
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-[1.25em] align-top leading-[1.25em] tabular-nums"
    >
      {chars.map((char, i) => {
        const key = chars.length - i;
        if (!DIGIT.test(char)) {
          return (
            <span className="whitespace-pre" key={`s${key}`}>
              {char}
            </span>
          );
        }
        return (
          <span
            className="relative inline-block h-[1.25em] overflow-hidden leading-[1.25em]"
            key={`d${key}`}
            style={{ maskImage: WHEEL_FADE, WebkitMaskImage: WHEEL_FADE }}
          >
            <span className="invisible">0</span>
            <span
              className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
              style={{ transform: `translateY(-${Number(char) * 10}%)` }}
            >
              {DIGITS.map((d) => (
                <span className="block h-[1.25em] leading-[1.25em]" key={d}>
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** One person's day. Their work block fills the bar while the meeting is inside it. */
function Bar({
  segments,
  lit,
  everyone,
  index,
  night,
  reduce,
}: {
  segments: Segment[];
  lit: boolean;
  everyone: boolean;
  index: number;
  night: boolean;
  reduce: boolean;
}) {
  const swell = useMotionValue(lit ? 1 : 0);
  const kick = useMotionValue(0);
  useEffect(() => {
    const run = animate(swell, lit ? 1 : 0, reduce ? STILL : SWELL);
    return () => run.stop();
  }, [swell, lit, reduce]);
  // The moment the last person is in, the blocks kick one after another.
  useEffect(() => {
    if (!everyone || reduce) {
      return;
    }
    const run = animate(kick, 0, {
      ...SWELL,
      velocity: 9,
      delay: index * STAGGER,
    });
    return () => run.stop();
  }, [kick, everyone, index, reduce]);
  const inset = useTransform(
    [swell, kick],
    ([s, k]: number[]) => INSET * (1 - s) - k * 14
  );

  return (
    <div className="relative h-full" data-bar={lit ? "in" : "out"}>
      <div className="absolute inset-0 overflow-hidden rounded-[18px] bg-foreground/[.07]">
        {segments.map(
          (segment) =>
            night &&
            segment.kind === "night" && (
              <span
                className="absolute inset-y-0 bg-foreground/[.06]"
                key={segment.from}
                style={{
                  left: percent(segment.from),
                  width: percent(segment.to - segment.from),
                }}
              />
            )
        )}
      </div>
      {segments.map(
        (segment) =>
          segment.kind === "work" && (
            <motion.span
              className={cn(
                "absolute rounded-[14px] bg-(--work) transition-opacity duration-200",
                lit ? "opacity-100" : "opacity-25"
              )}
              key={segment.from}
              style={{
                left: percent(segment.from),
                width: percent(segment.to - segment.from),
                top: inset,
                bottom: inset,
              }}
            />
          )
      )}
    </div>
  );
}

/**
 * One meeting across several days. Each bar is a city's 24 hours, one puck stands
 * across all of them, and dragging it rolls every clock at once. A city's working
 * hours fill their bar while the meeting is inside them.
 */
export function TimezonePlanner({
  people,
  date,
  defaultStart = 16 * 60,
  defaultDuration = 60,
  onChange,
  hour12 = false,
  title,
  resizable = false,
  showNames = false,
  showStatus = false,
  showNight = false,
  showNow = false,
  workColor,
  nowColor = "#ff6900",
  className,
}: TimezonePlannerProps) {
  const reduce = useReducedMotion() ?? false;
  const [day, setDay] = useState<Day | null>(null);
  const [slot, setSlot] = useState({
    start: defaultStart,
    duration: defaultDuration,
  });
  const [dragging, setDragging] = useState(false);

  const start = useMotionValue(defaultStart);
  // Where the puck is held, in minutes from its start.
  const hold = useMotionValue(0);
  const pop = useMotionValue(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const puckRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<Grab | null>(null);
  const glideRef = useRef<ReturnType<typeof animate> | null>(null);
  const holdRef = useRef<ReturnType<typeof animate> | null>(null);
  const { duration } = slot;
  const latest = DAY - duration;

  // Offsets depend on the day (DST) and "now" on the clock, so both wait for
  // the browser rather than differ between server and client.
  const dateKey = date?.getTime();
  // Keyed on the zones, so a new array with the same people doesn't rebuild.
  const zonesKey = people.map((person) => person.timeZone).join("|");
  useEffect(() => {
    const now = new Date();
    setDay(
      buildDay(
        zonesKey.split("|"),
        dateKey === undefined ? now : new Date(dateKey),
        now
      )
    );
  }, [zonesKey, dateKey]);

  const segments = useMemo(
    () =>
      day
        ? people.map((person, i) => segmentsFor(person, day.shifts[i] ?? 0))
        : [],
    [day, people]
  );

  // Runs every frame of a drag or glide: only re-render when the readout moves.
  useMotionValueEvent(start, "change", (value) => {
    const next = clamp(snap(value), 0, latest);
    setSlot((prev) =>
      prev.start === next ? prev : { ...prev, start: next }
    );
  });

  useEffect(
    () => () => {
      glideRef.current?.stop();
      holdRef.current?.stop();
    },
    []
  );

  const commit = (from: number, d: number) => {
    if (!day) {
      return;
    }
    onChange?.({
      start: new Date(day.midnight + from * 60_000),
      end: new Date(day.midnight + (from + d) * 60_000),
      available: people
        .filter(
          (person, i) =>
            statusFor(person, day.shifts[i] ?? 0, from, d) === "working"
        )
        .map((person) => person.id),
    });
  };

  /** Springs the puck to a time, carrying any fling. */
  const glideTo = (target: number, velocity = 0) => {
    glideRef.current?.stop();
    const to = clamp(snap(target), 0, latest);
    glideRef.current = animate(
      start,
      to,
      reduce ? STILL : { ...GLIDE, velocity }
    );
    commit(to, duration);
  };

  /** Pointer position as minutes on the bars. */
  const minutesAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    return rect?.width ? ((clientX - rect.left) / rect.width) * DAY : 0;
  };

  const follow = useCallback(() => {
    const grab = grabRef.current;
    if (!grab) {
      return;
    }
    const raw = grab.at - hold.get();
    const held = clamp(raw, 0, latest);
    start.set(held + (raw - held) * RUBBER);
  }, [hold, start, latest]);
  useMotionValueEvent(hold, "change", follow);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!day || grabRef.current || event.button !== 0) {
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A scripted pointer has nothing to capture.
    }
    if (event.isTrusted) {
      // The arrow keys carry on from where the pointer left off.
      puckRef.current?.focus({ preventScroll: true });
      event.preventDefault();
    }
    glideRef.current?.stop();
    holdRef.current?.stop();
    const at = minutesAt(event.clientX);
    const into = at - start.get();
    hold.jump(into);
    grabRef.current = { pointer: event.pointerId, at };
    setDragging(true);
    // Half of a finger either side of a thin puck still grabs it where it is.
    const reach = Math.max(0, fingerReach(trackRef.current) - duration / 2);
    if (into < -reach || into > duration + reach) {
      // A press anywhere else brings the meeting there, then keeps following
      // the pointer if it drags on.
      holdRef.current = animate(hold, duration / 2, reduce ? STILL : GLIDE);
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const grab = grabRef.current;
    if (grab?.pointer !== event.pointerId) {
      return;
    }
    grab.at = minutesAt(event.clientX);
    follow();
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const grab = grabRef.current;
    if (grab?.pointer !== event.pointerId) {
      return;
    }
    grabRef.current = null;
    setDragging(false);
    const travelling = holdRef.current?.state === "running";
    holdRef.current?.stop();
    holdRef.current = null;
    const velocity = start.getVelocity();
    if (travelling) {
      glideTo(grab.at - duration / 2, velocity);
      return;
    }
    // A fling coasts on a little, then settles on the quarter hour.
    glideTo(start.get() + clamp(velocity * COAST, -120, 120), velocity);
  };

  const resize = (by: number) => {
    const d = clamp(duration + by, MIN_DURATION, MAX_DURATION);
    const from = Math.min(snap(start.get()), DAY - d);
    glideRef.current?.stop();
    start.set(from);
    setSlot({ start: from, duration: d });
    commit(from, d);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const step = event.shiftKey ? 60 : STEP;
    const s = slot.start;
    const moves: Record<string, number> = {
      ArrowLeft: s - step,
      ArrowDown: s - step,
      ArrowRight: s + step,
      ArrowUp: s + step,
      PageDown: s - 60,
      PageUp: s + 60,
      Home: 0,
      End: latest,
    };
    if (["-", "+", "="].includes(event.key)) {
      event.preventDefault();
      resize(event.key === "-" ? -STEP : STEP);
      return;
    }
    if (!(event.key in moves)) {
      return;
    }
    event.preventDefault();
    // Keys move instantly: they repeat too often to animate.
    glideRef.current?.stop();
    const to = clamp(moves[event.key], 0, latest);
    start.set(to);
    commit(to, duration);
  };

  const statuses = day
    ? people.map((person, i) =>
        statusFor(person, day.shifts[i] ?? 0, slot.start, duration)
      )
    : [];
  const available = statuses.filter((s) => s === "working").length;
  const everyone = day !== null && available === people.length;
  const best = useMemo(
    () => (day && title ? bestStart(people, day.shifts, duration) : null),
    [day, title, people, duration]
  );
  const atBest = best === slot.start;
  const readout = (minutes: number) =>
    `${clock(minutes, hour12)}${hour12 ? ` ${half(minutes)}` : ""}`;

  useEffect(() => {
    if (!everyone || reduce) {
      return;
    }
    const run = animate(pop, 0, { ...SWELL, velocity: 10 });
    return () => run.stop();
  }, [pop, everyone, reduce]);

  const left = useTransform(start, (s) => percent(s));
  const reachOut = useTransform(pop, (p) => -7 - p * 16);
  const hours = Math.floor(duration / 60);
  const length = [hours && `${hours} h`, duration % 60 && `${duration % 60} min`]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cn(
        "@container w-[460px] max-w-full select-none rounded-[28px] bg-muted p-5 text-foreground",
        "[--work:var(--color-emerald-500)] dark:[--work:var(--color-emerald-400)]",
        className
      )}
      style={workColor ? ({ "--work": workColor } as CSSProperties) : undefined}
    >
      {title && (
        <div className="mb-5 flex items-center gap-2">
          <b className="font-semibold text-[17px] tracking-[-0.01em]">
            {title}
          </b>
          <span className="text-[13px] text-muted-foreground">
            {day?.label}
          </span>
          <button
            className={cn(
              "ml-auto h-9 cursor-pointer rounded-full bg-foreground px-4 font-semibold text-[13px] text-background transition-[background-color,color,scale] duration-200 enabled:active:scale-[.97] disabled:cursor-default disabled:bg-foreground/[.07] disabled:text-foreground",
              FOCUS
            )}
            disabled={best === null || atBest}
            onClick={() => best !== null && glideTo(best)}
            type="button"
          >
            Best time
          </button>
        </div>
      )}

      <div
        className="grid gap-x-3"
        style={{
          gridTemplateColumns: `${104 + (showNames ? 34 : 0) + (showStatus ? 40 : 0)}px minmax(0, 1fr)`,
        }}
      >
        <ul className="grid gap-3">
          {people.map((person, i) => {
            const local = slot.start + (day?.shifts[i] ?? 0);
            const dayShift = Math.floor(local / DAY);
            const status = statuses[i];
            const notes = [
              day && dayShift !== 0 && WEEKDAYS[mod(day.weekday + dayShift, 7)],
              showNames && person.name,
              showStatus && status && STATUS_LABEL[status],
            ].filter(Boolean);
            return (
              <li
                className="flex h-16 min-w-0 flex-col justify-center"
                key={person.id}
              >
                <span
                  className={cn(
                    "flex items-baseline font-semibold text-[30px] leading-none tracking-[-0.03em] transition-[color,opacity] duration-200",
                    !day && "opacity-0",
                    status !== "working" && "text-muted-foreground"
                  )}
                >
                  <Rolling value={clock(local, hour12)} />
                  {hour12 && (
                    <span
                      aria-hidden="true"
                      className="ml-1 font-medium text-[13px] tracking-normal"
                    >
                      {half(local)}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="truncate text-[13px] text-muted-foreground leading-[18px]"
                >
                  {[person.city, ...notes].join(" · ")}
                </span>
                <span className="sr-only">
                  {[
                    person.name,
                    person.city,
                    day && `${readout(local)} to ${readout(local + duration)}`,
                    status && STATUS_LABEL[status],
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </li>
            );
          })}
        </ul>

        <div
          className={cn(
            "relative touch-pan-y",
            dragging ? "cursor-grabbing" : "cursor-grab"
          )}
          data-track=""
          onPointerCancel={onPointerUp}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          ref={trackRef}
        >
          <div className="grid h-full auto-rows-fr gap-3">
            {people.map((person, i) => (
              <Bar
                everyone={everyone}
                index={i}
                key={person.id}
                lit={statuses[i] === "working"}
                night={showNight}
                reduce={reduce}
                segments={segments[i] ?? []}
              />
            ))}
          </div>

          {showNow && day?.now != null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full"
              style={{ left: percent(day.now), background: nowColor }}
            />
          )}

          <motion.div
            aria-label="Meeting time"
            aria-valuemax={latest}
            aria-valuemin={0}
            aria-valuenow={slot.start}
            aria-valuetext={`${readout(slot.start)} to ${readout(slot.start + duration)} ${people[0]?.city ?? ""} time, ${available} of ${people.length} in working hours`}
            className={cn("absolute rounded-full", FOCUS, "focus-visible:outline-offset-5")}
            onKeyDown={onKeyDown}
            ref={puckRef}
            role="slider"
            style={{
              left,
              width: percent(duration),
              top: reachOut,
              bottom: reachOut,
            }}
            tabIndex={0}
          >
            {/* The ring in the card's colour cuts the puck out of the bars. */}
            <span
              className={cn(
                "absolute inset-y-0 left-1/2 w-full min-w-3 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_4px_var(--muted)] transition-[scale] duration-200 ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none",
                dragging && "scale-x-[1.2] scale-y-[.97]"
              )}
            />
          </motion.div>
        </div>
      </div>

      {resizable && (
        <div className="mt-5 flex items-center justify-end gap-1 text-[13px]">
          <StepButton
            disabled={duration <= MIN_DURATION}
            label="Shorter"
            onClick={() => resize(-STEP)}
          >
            −
          </StepButton>
          <span className="min-w-20 text-center font-medium tabular-nums">
            {length}
          </span>
          <StepButton
            disabled={duration >= MAX_DURATION}
            label="Longer"
            onClick={() => resize(STEP)}
          >
            +
          </StepButton>
        </div>
      )}
    </div>
  );
}

/** Half of a 44 px finger target, in minutes on the bars. */
const fingerReach = (track: HTMLElement | null) =>
  track?.offsetWidth ? (22 / track.offsetWidth) * DAY : 0;

function StepButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: string;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "grid size-9 cursor-pointer place-items-center rounded-full bg-foreground/[.07] text-[17px] transition-[opacity,scale] duration-200 enabled:active:scale-[.92] disabled:cursor-default disabled:opacity-40",
        FOCUS
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}
