"use client";

// Based on Stay Picker by Kokonut UI (https://kokonutui.com/docs/inputs/stay-picker), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const DAY_MS = 86_400_000;
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** Height of one week row, in px. The pill is drawn in the same units. */
const ROW = 52;

export interface Night {
  /** Price of the night. */
  price: number;
  /** Sold out: you can't sleep here this night, but you can check out. */
  blocked?: boolean;
}

export interface StayPickerProps {
  /** First month shown, as YYYY-MM. */
  month: string;
  /** Price and availability for one night, by date (YYYY-MM-DD). */
  getNight: (date: string) => Night;
  /** Fewest nights one booking can be. */
  minNights?: number;
  /** Most nights one booking can be. Left out, there is no limit. */
  maxNights?: number;
  /** Put before every price. */
  currency?: string;
  /** Colour of check-in, check-out and the Reserve button. By default near black, near white in the dark theme. */
  selectedColor?: string;
  /** Text on `selectedColor`. */
  selectedTextColor?: string;
  /** Colour of a booked stay and of the month's lowest price. By default emerald. */
  bookedColor?: string;
  /** Text on `bookedColor`. */
  bookedTextColor?: string;
  /** Colour of the hints over the total. By default orange. */
  noteColor?: string;
  /** Called when Reserve is pressed. */
  onReserve?: (stay: {
    checkIn: string;
    checkOut: string;
    total: number;
  }) => void;
  /** Classes for the card. */
  className?: string;
}

/** Days since 1970, so ranges can cross months. */
const dayOf = (y: number, m: number, d: number) => Date.UTC(y, m, d) / DAY_MS;

const isoOf = (day: number) =>
  new Date(day * DAY_MS).toISOString().slice(0, 10);

const shortDate = (day: number) => {
  const date = new Date(day * DAY_MS);
  return `${MONTHS[date.getUTCMonth()].slice(0, 3)} ${date.getUTCDate()}`;
};

function useMonth(initial: string) {
  const [y, m] = initial.split("-").map(Number);
  return useState({ year: y, month: m - 1 });
}

interface Segment {
  row: number;
  from: number;
  to: number;
  roundLeft: boolean;
  roundRight: boolean;
}

const ARROW_STEP: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/**
 * Where a stay from `from` can end if you aim for `to`: it can't run
 * through a sold-out night, and it can't be shorter than the minimum or
 * longer than the maximum.
 */
function settleStay(
  from: number,
  to: number,
  minNights: number,
  maxNights: number,
  blocked: (day: number) => boolean | undefined
): { end: number | null; note: string | null } {
  let end = to;
  let note: string | null = null;
  if (to - from > maxNights) {
    end = from + maxNights;
    note = `${maxNights}-night maximum`;
  }
  for (let d = from; d < end; d++) {
    if (blocked(d)) {
      end = d;
      note = `Sold out from ${shortDate(d)}`;
      break;
    }
  }
  if (end - from >= minNights) {
    return { end, note };
  }
  for (let d = from; d < from + minNights; d++) {
    if (blocked(d)) {
      return {
        end: null,
        note: `${minNights}-night minimum, ${shortDate(d)} is sold out`,
      };
    }
  }
  const added = from + minNights - to;
  return {
    end: from + minNights,
    note:
      added > 0
        ? `${minNights}-night minimum, added ${added === 1 ? "a night" : `${added} nights`}`
        : note,
  };
}

/**
 * One row of the pill as a clip over a full-width bar, so it grows and
 * shrinks on the GPU. Ends are round only where the stay starts or stops.
 */
function clipFor(s: Segment) {
  const left = (s.from / 7) * 100;
  const right = 100 - ((s.to + 1) / 7) * 100;
  const l = s.roundLeft ? "22px" : "0px";
  const r = s.roundRight ? "22px" : "0px";
  return `inset(0% ${right}% 0% ${left}% round ${l} ${r} ${r} ${l})`;
}

/** The stay, cut into one segment per week row it crosses. */
function segmentsFor(
  start: number | null,
  end: number | null,
  first: number,
  daysIn: number,
  lead: number
) {
  const segments: Segment[] = [];
  if (start === null || end === null) {
    return segments;
  }
  const a = Math.max(start, first);
  const b = Math.min(end, first + daysIn - 1);
  const ia = a - first + lead;
  const ib = b - first + lead;
  for (
    let row = Math.floor(ia / 7);
    a <= b && row <= Math.floor(ib / 7);
    row++
  ) {
    const from = Math.max(ia, row * 7);
    const to = Math.min(ib, row * 7 + 6);
    segments.push({
      row,
      from: from % 7,
      to: to % 7,
      roundLeft: from === ia && a === start,
      roundRight: to === ib && b === end,
    });
  }
  return segments;
}

const plural = (nights: number) =>
  `${nights} ${nights === 1 ? "night" : "nights"}`;

function summaryFor(
  start: number | null,
  end: number | null,
  reserved: boolean
) {
  if (start === null) {
    return "Pick a check-in night";
  }
  if (end === null) {
    return "Now pick check-out";
  }
  if (reserved) {
    return `Booked · ${shortDate(start)} – ${shortDate(end)}`;
  }
  return `${shortDate(start)} – ${shortDate(end)} · ${plural(end - start)}`;
}

/**
 * How long the booked colour takes to travel the stay, and where each row
 * of it starts, so it reads as one fill running night by night.
 */
function sweepFor(segments: Segment[]) {
  const cells = segments.map((s) => s.to - s.from + 1);
  const count = cells.reduce((sum, n) => sum + n, 0);
  const total = Math.min(Math.max(count * 0.07, 0.32), 0.7);
  // One ease-out across the whole stay: the fill leaves check-in fast and
  // settles into check-out, however many rows it crosses. This is the time
  // at which a cubic ease-out has covered `share` of the stay.
  const at = (share: number) => total * (1 - Math.cbrt(1 - share));
  let before = 0;
  const steps = cells.map((n) => {
    const from = at(before / count);
    before += n;
    return { delay: from, duration: at(before / count) - from };
  });
  return { total, steps };
}

function dayTone(edge: boolean, blocked: boolean | undefined) {
  if (edge) {
    return "";
  }
  return blocked
    ? "text-foreground/35 line-through decoration-foreground/20"
    : "text-foreground";
}

function priceTone(edge: boolean, cheap: boolean, booked: boolean) {
  if (edge && booked) {
    return "text-(--stay-on-accent)/75 dark:text-(--stay-on-accent)/70";
  }
  if (edge) {
    return "text-(--stay-on-ink)/70 dark:text-(--stay-on-ink)/60";
  }
  return cheap
    ? "text-(--stay-low)"
    : "text-muted-foreground/80";
}

function DayCell({
  day,
  cell,
  label,
  night,
  cheap,
  edge,
  hoverEnd,
  inStay,
  booked,
  dim,
  edgeDelay,
  focusable,
  money,
  onKeyDown,
}: {
  day: number;
  cell: number;
  label: number;
  night: Night;
  cheap: number;
  edge: boolean;
  hoverEnd: boolean;
  inStay: boolean;
  /** The stay is reserved: its ends turn green, the rest of the month rests. */
  booked: boolean;
  dim: boolean;
  /** When this end turns green, so check-out waits for the fill to arrive. */
  edgeDelay: number;
  focusable: boolean;
  money: (n: number) => string;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, day: number) => void;
}) {
  return (
    <button
      aria-label={`${shortDate(day)}, ${night.blocked ? "sold out" : `${money(night.price)} a night`}`}
      aria-pressed={edge}
      className={cn(
        "group absolute flex flex-col items-center justify-center outline-none transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
        dim && "opacity-35"
      )}
      data-day={day}
      onKeyDown={(event) => onKeyDown(event, day)}
      style={{
        left: `${((cell % 7) / 7) * 100}%`,
        top: Math.floor(cell / 7) * ROW,
        width: `${100 / 7}%`,
        height: ROW,
      }}
      tabIndex={focusable ? 0 : -1}
      type="button"
    >
      <span
        className={cn(
          "relative flex size-11 flex-col items-center justify-center rounded-full leading-none [transition:background-color_.15s,color_.15s,scale_.22s_cubic-bezier(.23,1,.32,1)] group-active:scale-[.94] motion-reduce:group-active:scale-100",
          "group-focus-visible:ring-2 group-focus-visible:ring-ring",
          edge &&
            !booked &&
            "bg-(--stay-ink) text-(--stay-on-ink)",
          edge &&
            booked &&
            "bg-(--stay-accent) text-(--stay-on-accent)",
          hoverEnd && "ring-1 ring-(--stay-ink) ring-inset",
          !(edge || inStay || night.blocked) &&
            "group-hover:bg-foreground/[.06]"
        )}
        style={
          booked && edge
            ? { transitionDelay: `${edgeDelay}s`, transitionDuration: "250ms" }
            : undefined
        }
      >
        {night.blocked && !edge && (
          <span
            aria-hidden="true"
            className="absolute inset-1 rounded-full text-foreground/10"
            style={{
              backgroundImage:
                "repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 5px)",
            }}
          />
        )}
        <span
          className={cn(
            "relative font-semibold text-sm tabular-nums tracking-[-0.01em]",
            dayTone(edge, night.blocked)
          )}
        >
          {label}
        </span>
        {!night.blocked && (
          <span
            className={cn(
              "relative mt-1 text-[10px] tabular-nums",
              priceTone(edge, night.price <= cheap, booked)
            )}
          >
            {night.price}
          </span>
        )}
      </span>
    </button>
  );
}

/**
 * Reserving fills the stay in green, check-in to check-out, running from
 * row to row as if the pill were drawn again.
 */
function BookedFill({
  segments,
  reduceMotion,
}: {
  segments: Segment[];
  reduceMotion: boolean;
}) {
  const sweep = sweepFor(segments);
  return (
    <AnimatePresence>
      {segments.map((s, i) => (
        <motion.div
          animate={{ clipPath: clipFor(s), opacity: 1 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-11 bg-(--stay-accent-tint)"
          exit={{
            opacity: 0,
            transition: { duration: 0.18, ease: EASE_OUT },
          }}
          // Reduced motion: the green fades in where it lands, no travel.
          initial={
            reduceMotion
              ? { clipPath: clipFor(s), opacity: 0 }
              : {
                  clipPath: clipFor({
                    ...s,
                    to: s.from,
                    roundLeft: true,
                    roundRight: true,
                  }),
                  opacity: 1,
                }
          }
          key={s.row}
          style={{ top: s.row * ROW + (ROW - 44) / 2 }}
          transition={
            reduceMotion
              ? { duration: 0.2, ease: EASE_OUT }
              : {
                  delay: sweep.steps[i].delay,
                  duration: sweep.steps[i].duration,
                  ease: segments.length === 1 ? EASE_OUT : "linear",
                }
          }
        />
      ))}
    </AnimatePresence>
  );
}

/** Its check draws once the green fill reaches check-out. */
function buttonTone(ready: boolean, reserved: boolean, confirmed: boolean) {
  if (confirmed) {
    return "bg-foreground/[.09] text-foreground hover:bg-foreground/[.13]";
  }
  if (reserved) {
    return "bg-(--stay-accent) text-(--stay-on-accent)";
  }
  return ready
    ? "bg-(--stay-ink) text-(--stay-on-ink) hover:bg-(--stay-ink-hover)"
    : "bg-foreground/[.07] text-foreground/35";
}

/**
 * Reserve, then a check that draws once the green fill reaches check-out,
 * then the way back to the month once the stay is booked.
 */
function ReserveButton({
  ready,
  reserved,
  confirmed,
  delay,
  reduceMotion,
  onReserve,
  onChange,
}: {
  ready: boolean;
  reserved: boolean;
  confirmed: boolean;
  delay: number;
  reduceMotion: boolean;
  onReserve: () => void;
  onChange: () => void;
}) {
  let label = "Reserve";
  if (confirmed) {
    label = "Change dates";
  } else if (reserved) {
    label = "Reserved";
  }
  return (
    <button
      aria-disabled={!ready || (reserved && !confirmed)}
      className={cn(
        "flex h-11 min-w-[7.75rem] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 font-semibold text-[15px] tracking-[-0.01em] outline-none [transition:background-color_.2s,color_.2s,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100 aria-disabled:cursor-default aria-disabled:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-(--stay-surface) focus-visible:ring-offset-2",
        buttonTone(ready, reserved, confirmed)
      )}
      onClick={() => {
        if (confirmed) {
          onChange();
        } else if (ready && !reserved) {
          onReserve();
        }
      }}
      type="button"
    >
      {reserved && !confirmed && (
        <svg
          aria-hidden="true"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
          viewBox="0 0 24 24"
        >
          <motion.path
            animate={{ pathLength: 1 }}
            d="M20 6 9 17l-5-5"
            initial={{ pathLength: reduceMotion ? 1 : 0 }}
            transition={{
              delay: reduceMotion ? 0 : delay,
              duration: reduceMotion ? 0 : 0.25,
              ease: EASE_OUT,
            }}
          />
        </svg>
      )}
      {label}
    </button>
  );
}

/** Slides one way in and on out, so the leaving month follows the latest direction. */
const slide = (distance: number): Variants => ({
  enter: (direction: number) => ({ opacity: 0, x: distance * direction }),
  rest: { opacity: 1, x: 0 },
  leave: (direction: number) => ({ opacity: 0, x: -distance * direction }),
});
const TITLE_SLIDE = slide(12);
const GRID_SLIDE = slide(16);

/** Tracks an element's height, so a parent can animate to it. */
function useHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) =>
      setHeight(entry.borderBoxSize[0].blockSize)
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, height] as const;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const longDate = (day: number) =>
  `${DAY_NAMES[new Date(day * DAY_MS).getUTCDay()]}, ${shortDate(day)}`;

/** A booking code made from the dates, so the same stay reads the same. */
function codeFor(start: number, end: number) {
  const n = (start * 2_654_435_761 + end * 40_503) % 2_147_483_647;
  const code = n.toString(36).toUpperCase().padStart(6, "0").slice(-6);
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

/**
 * The booked step: the month folds away and the stay is left on its own,
 * the pill from the calendar now a short bar between the two dates.
 */
function BookedStay({
  start,
  end,
  reduceMotion,
}: {
  start: number;
  end: number;
  reduceMotion: boolean;
}) {
  const nights = end - start;
  // Reduced motion keeps the fade and drops the rise.
  const enter = (delay: number) => ({
    animate: { opacity: 1, transform: "translateY(0px)" },
    initial: {
      opacity: 0,
      transform: `translateY(${reduceMotion ? 0 : 6}px)`,
    },
    transition: { duration: 0.3, delay, ease: EASE_OUT },
  });
  return (
    <div aria-live="polite" className="px-1 pt-1 pb-2">
      <motion.div className="flex items-center gap-3" {...enter(0.05)}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--stay-accent) text-(--stay-on-accent)">
          <svg
            aria-hidden="true"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.5}
            viewBox="0 0 24 24"
          >
            <motion.path
              animate={{ pathLength: 1 }}
              d="M20 6 9 17l-5-5"
              initial={{ pathLength: reduceMotion ? 1 : 0 }}
              transition={{
                delay: reduceMotion ? 0 : 0.2,
                duration: reduceMotion ? 0 : 0.3,
                ease: EASE_OUT,
              }}
            />
          </svg>
        </span>
        <div className="min-w-0 leading-tight">
          <p className="font-semibold text-[17px] text-foreground tracking-[-0.01em]">
            You&apos;re booked
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Confirmation{" "}
            <span className="font-medium text-foreground tabular-nums">
              {codeFor(start, end)}
            </span>
          </p>
        </div>
      </motion.div>

      <motion.div
        className="mt-5 grid grid-cols-[auto_1fr_auto] items-end gap-3"
        {...enter(0.12)}
      >
        <div className="leading-tight">
          <p className="text-[13px] text-muted-foreground">Check-in</p>
          <p className="mt-1 font-semibold text-[15px] text-foreground tabular-nums tracking-[-0.01em]">
            {longDate(start)}
          </p>
        </div>
        <div className="relative mb-px h-6">
          <motion.div
            animate={{ clipPath: "inset(0% 0% 0% 0% round 12px)" }}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-(--stay-accent-tint) font-semibold text-(--stay-accent-text) text-[13px] tabular-nums"
            initial={{
              clipPath: reduceMotion
                ? "inset(0% 0% 0% 0% round 12px)"
                : "inset(0% 100% 0% 0% round 12px)",
            }}
            transition={{
              delay: reduceMotion ? 0 : 0.22,
              duration: reduceMotion ? 0 : 0.3,
              ease: EASE_OUT,
            }}
          >
            {plural(nights)}
          </motion.div>
        </div>
        <div className="text-right leading-tight">
          <p className="text-[13px] text-muted-foreground">Check-out</p>
          <p className="mt-1 font-semibold text-[15px] text-foreground tabular-nums tracking-[-0.01em]">
            {longDate(end)}
          </p>
        </div>
      </motion.div>
    </div>
  );
}

/** The running line over the total: a hint, the stay, or the booking. */
function StatusLine({
  note,
  summary,
  reserved,
  reduceMotion,
}: {
  note: string | null;
  summary: string;
  reserved: boolean;
  reduceMotion: boolean;
}) {
  const fade = { duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT };
  return (
    <div aria-live="polite" className="relative h-[18px] text-[13px] leading-[18px]">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.p
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "truncate",
            note && "text-(--stay-note)",
            !note && reserved && "text-(--stay-accent-text)",
            !(note || reserved) && "text-muted-foreground"
          )}
          exit={{ opacity: 0, y: -4 }}
          initial={{ opacity: 0, y: 4 }}
          key={note ?? summary}
          transition={fade}
        >
          {note ?? summary}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/**
 * A date range for booking stays. Every night shows its price, sold-out
 * nights are hatched, and the stay is drawn as one pill that wraps from
 * row to row as you drag across the weeks.
 */
export function StayPicker({
  month: initialMonth,
  getNight,
  minNights = 2,
  maxNights = Number.POSITIVE_INFINITY,
  currency = "$",
  selectedColor,
  selectedTextColor,
  bookedColor,
  bookedTextColor,
  noteColor,
  onReserve,
  className,
}: StayPickerProps) {
  const [view, setView] = useMonth(initialMonth);
  const [direction, setDirection] = useState(1);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [reserved, setReserved] = useState(false);
  // Reserving plays in the month first, then the card moves on to the booking.
  const [confirmed, setConfirmed] = useState(false);
  const [stepRef, stepHeight] = useHeight();
  const reduceMotion = Boolean(useReducedMotion());

  // The pointer that is drawing the stay, if any.
  const dragging = useRef<number | null>(null);
  // The month grid is keyed, so a ref on it goes null once the old month
  // finishes leaving; the card itself stays put.
  const rootRef = useRef<HTMLDivElement>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const confirmTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(noteTimer.current);
      clearTimeout(confirmTimer.current);
    },
    []
  );

  const first = dayOf(view.year, view.month, 1);
  const daysIn = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const lead = (new Date(first * DAY_MS).getUTCDay() + 6) % 7;
  const rows = Math.ceil((lead + daysIn) / 7);
  const nights = new Map<number, Night>();
  const nightOf = (day: number) => {
    let night = nights.get(day);
    if (!night) {
      night = getNight(isoOf(day));
      nights.set(day, night);
    }
    return night;
  };

  const days = Array.from({ length: daysIn }, (_, i) => first + i);
  const prices = days
    .filter((d) => !nightOf(d).blocked)
    .map((d) => nightOf(d).price);
  // The month's lowest price is marked, so the good nights stand out.
  const cheap = prices.length ? Math.min(...prices) : 0;

  const say = (text: string) => {
    setNote(text);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 2600);
  };

  const settle = (from: number, to: number, speak: boolean) => {
    const result = settleStay(
      from,
      to,
      minNights,
      Math.max(minNights, maxNights),
      (d) => nightOf(d).blocked
    );
    if (speak && result.note) {
      say(result.note);
    }
    return result.end;
  };

  const picking = start !== null && end === null;
  const shownEnd =
    picking && hover !== null && hover > start
      ? settle(start, hover, false)
      : end;

  const begin = (day: number) => {
    if (nightOf(day).blocked) {
      say("Sold out that night");
      return;
    }
    setStart(day);
    setEnd(null);
    setReserved(false);
  };

  const choose = (day: number) => {
    if (start === null || end !== null || day <= start) {
      begin(day);
      return;
    }
    const out = settle(start, day, true);
    if (out === null) {
      return;
    }
    setEnd(out);
    setHover(null);
  };

  const dayAt = (event: PointerEvent) => {
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const cell = el?.closest<HTMLElement>("[data-day]");
    // A captured drag can end up over another picker.
    return cell && rootRef.current?.contains(cell)
      ? Number(cell.dataset.day)
      : null;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || dragging.current !== null) {
      return;
    }
    const day = dayAt(event);
    if (day === null) {
      return;
    }
    dragging.current = event.pointerId;
    // A press on a fresh day starts a stay; a press while picking ends one.
    if (start === null || end !== null || day <= start) {
      begin(day);
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Scripted pointers can't be captured; the drag still works.
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== null && dragging.current !== event.pointerId) {
      return;
    }
    const day = dayAt(event);
    if (day === null) {
      return;
    }
    if (start !== null && end === null) {
      setHover(day);
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== event.pointerId) {
      return;
    }
    dragging.current = null;
    const day = dayAt(event);
    if (day !== null && start !== null && day > start && end === null) {
      choose(day);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, day: number) => {
    if (event.key in ARROW_STEP) {
      event.preventDefault();
      const next = day + ARROW_STEP[event.key];
      const focusDay = () =>
        rootRef.current
          ?.querySelector<HTMLElement>(`[data-day="${next}"]`)
          ?.focus();
      if (next < first || next >= first + daysIn) {
        // Off the edge of the month: turn the page, then land on the day.
        go(next < first ? -1 : 1);
        requestAnimationFrame(focusDay);
      } else {
        focusDay();
      }
      if (start !== null && end === null) {
        setHover(next);
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(day);
    }
  };

  const go = (delta: number) => {
    setDirection(delta);
    setView(({ year, month }) => {
      const m = month + delta;
      return { year: year + Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
    });
  };

  const segments = segmentsFor(start, shownEnd ?? null, first, daysIn, lead);

  const stayNights =
    start !== null && end !== null
      ? Array.from({ length: end - start }, (_, i) => nightOf(start + i).price)
      : [];
  const total = stayNights.reduce((sum, p) => sum + p, 0);
  const money = (n: number) => `${currency}${n.toLocaleString("en-US")}`;

  const spring = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, duration: 0.35, bounce: 0 };
  const fade = { duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT };
  // Changing step keeps its fade even with reduced motion; only travel goes.
  const stepFade = { duration: 0.18, ease: EASE_OUT };

  const colors: Record<string, string> = {};
  if (selectedColor) {
    colors["--stay-ink"] = selectedColor;
    colors["--stay-ink-hover"] =
      `color-mix(in oklab, ${selectedColor} 88%, var(--stay-on-ink))`;
  }
  if (selectedTextColor) {
    colors["--stay-on-ink"] = selectedTextColor;
  }
  if (bookedColor) {
    colors["--stay-accent"] = bookedColor;
    colors["--stay-accent-text"] = bookedColor;
    colors["--stay-low"] = bookedColor;
    colors["--stay-accent-tint"] =
      `color-mix(in oklab, ${bookedColor} 20%, var(--stay-surface))`;
  }
  if (bookedTextColor) {
    colors["--stay-on-accent"] = bookedTextColor;
  }
  if (noteColor) {
    colors["--stay-note"] = noteColor;
  }

  const summary = summaryFor(start, end, reserved);
  const sweep = sweepFor(segments);
  // The one day Tab lands on: check-in when it's in this month, else the 1st.
  const tabDay =
    start !== null && start >= first && start < first + daysIn ? start : first;

  return (
    <div
      className={cn(
        "w-full max-w-sm select-none rounded-[28px] bg-muted p-5 text-foreground",
        "[--stay-ink-hover:var(--color-zinc-800)] [--stay-ink:var(--color-zinc-900)] [--stay-on-ink:var(--color-white)] [--stay-surface:var(--muted)]",
        "dark:[--stay-ink-hover:var(--color-white)] dark:[--stay-ink:var(--color-zinc-100)] dark:[--stay-on-ink:var(--color-zinc-900)]",
        "[--stay-accent-text:var(--color-emerald-700)] [--stay-accent-tint:var(--color-emerald-100)] [--stay-accent:var(--color-emerald-600)] [--stay-low:var(--color-emerald-600)] [--stay-note:var(--color-orange-600)] [--stay-on-accent:var(--color-white)]",
        "dark:[--stay-accent-text:var(--color-emerald-400)] dark:[--stay-accent-tint:var(--color-emerald-950)] dark:[--stay-accent:var(--color-emerald-500)] dark:[--stay-low:var(--color-emerald-400)] dark:[--stay-note:var(--color-orange-400)] dark:[--stay-on-accent:var(--color-emerald-950)]",
        className
      )}
      ref={rootRef}
      style={colors as CSSProperties}
    >
      {/* The card's height follows its step, so booking folds the month
        away into the stay instead of jumping. */}
      <motion.div
        animate={{ height: stepHeight ?? "auto" }}
        className="relative -m-1 overflow-hidden p-1"
        initial={false}
        transition={spring}
      >
        <div ref={stepRef}>
          <AnimatePresence initial={false} mode="popLayout">
            {confirmed && start !== null && end !== null ? (
              <motion.div
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                initial={{ opacity: 1 }}
                key="booked"
                transition={stepFade}
              >
                <BookedStay
                  end={end}
                  reduceMotion={reduceMotion}
                  start={start}
                />
              </motion.div>
            ) : (
              <motion.div
                animate={{ opacity: 1, filter: "blur(0px)" }}
                // A touch of blur, so the month and the booking read as one
                // change rather than two layers crossing.
                exit={{ opacity: 0, filter: "blur(2px)" }}
                initial={{ opacity: 0, filter: "blur(2px)" }}
                key="pick"
                transition={stepFade}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="relative h-6 flex-1 overflow-hidden">
                    <AnimatePresence
                      custom={direction}
                      initial={false}
                      mode="popLayout"
                    >
                      <motion.p
                        animate="rest"
                        className="font-semibold text-[17px] text-foreground leading-6 tracking-[-0.01em]"
                        custom={direction}
                        exit="leave"
                        initial="enter"
                        key={`${view.year}-${view.month}`}
                        transition={fade}
                        variants={TITLE_SLIDE}
                      >
                        {MONTHS[view.month]} {view.year}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                  <div className="flex gap-1">
                    {[-1, 1].map((delta) => (
                      <button
                        aria-label={delta < 0 ? "Previous month" : "Next month"}
                        className="flex size-8 items-center justify-center cursor-pointer rounded-full text-muted-foreground outline-none [transition:background-color_.15s,color_.15s,scale_.22s_cubic-bezier(.23,1,.32,1)] hover:bg-foreground/[.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[.92] motion-reduce:active:scale-100"
                        key={delta}
                        onClick={() => go(delta)}
                        type="button"
                      >
                        {delta < 0 ? (
                          <ChevronLeft aria-hidden className="size-4" />
                        ) : (
                          <ChevronRight aria-hidden className="size-4" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-7 text-center text-[11px] text-muted-foreground/80">
                  {WEEKDAYS.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <AnimatePresence
                  custom={direction}
                  initial={false}
                  mode="popLayout"
                >
                  <motion.div
                    animate="rest"
                    className="mt-1"
                    custom={direction}
                    exit="leave"
                    initial="enter"
                    key={`${view.year}-${view.month}`}
                    transition={fade}
                    variants={GRID_SLIDE}
                  >
                    <div
                      className="relative touch-none"
                      // Booked stays are locked until you choose to change them.
                      inert={reserved}
                      onPointerCancel={() => {
                        dragging.current = null;
                      }}
                      onPointerDown={onPointerDown}
                      onPointerLeave={() => {
                        if (dragging.current === null) {
                          setHover(null);
                        }
                      }}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      style={{ height: rows * ROW }}
                    >
                      {/* The stay: one pill per row, ends rounded only where the stay
                      really starts and stops, so it reads as a single shape. */}
                      {segments.map((s) => (
                        <motion.div
                          animate={{ clipPath: clipFor(s), opacity: 1 }}
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute inset-x-0 h-11 bg-foreground/[.08]",
                            picking && "bg-foreground/[.06]"
                          )}
                          initial={{
                            clipPath: clipFor({
                              ...s,
                              to: s.from,
                              roundLeft: true,
                              roundRight: true,
                            }),
                            opacity: 0,
                          }}
                          key={s.row}
                          style={{ top: s.row * ROW + (ROW - 44) / 2 }}
                          transition={{ ...spring, opacity: fade }}
                        />
                      ))}

                      {/* Reserving fills the stay in green, check-in to check-out,
                      running from row to row like the pill was drawn. */}
                      <BookedFill
                        reduceMotion={reduceMotion}
                        segments={reserved ? segments : []}
                      />

                      {days.map((day, i) => (
                        <DayCell
                          booked={reserved}
                          cell={i + lead}
                          cheap={cheap}
                          day={day}
                          dim={
                            reserved &&
                            !(
                              start !== null &&
                              end !== null &&
                              day >= start &&
                              day <= end
                            )
                          }
                          edge={
                            day === start ||
                            day === end ||
                            (day === shownEnd && !picking)
                          }
                          edgeDelay={
                            day === end && !reduceMotion ? sweep.total : 0
                          }
                          focusable={day === tabDay}
                          hoverEnd={picking && day === shownEnd}
                          inStay={
                            start !== null &&
                            shownEnd != null &&
                            day > start &&
                            day < shownEnd
                          }
                          key={day}
                          label={i + 1}
                          money={money}
                          night={nightOf(day)}
                          onKeyDown={onKeyDown}
                        />
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <div className="min-w-0 flex-1">
          <StatusLine
            note={note}
            reduceMotion={reduceMotion}
            reserved={reserved && !confirmed}
            summary={confirmed ? "Total" : summary}
          />
          <div className="relative h-7 overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                animate={{ opacity: 1, y: 0 }}
                className="font-semibold text-[22px] text-foreground tabular-nums leading-7 tracking-[-0.03em]"
                exit={{ opacity: 0, y: -10 }}
                initial={{ opacity: 0, y: 10 }}
                key={end === null ? `from-${cheap}` : total}
                transition={fade}
              >
                {end === null ? `From ${money(cheap)}` : money(total)}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        <ReserveButton
          confirmed={confirmed}
          delay={sweep.total}
          onChange={() => {
            clearTimeout(confirmTimer.current);
            setConfirmed(false);
            setReserved(false);
          }}
          onReserve={() => {
            if (start === null || end === null) {
              return;
            }
            onReserve?.({ checkIn: isoOf(start), checkOut: isoOf(end), total });
            clearTimeout(noteTimer.current);
            setNote(null);
            setReserved(true);
            // Let the fill reach check-out and the check draw, then move on.
            confirmTimer.current = setTimeout(
              () => setConfirmed(true),
              (reduceMotion ? 0.4 : sweep.total + 0.5) * 1000
            );
          }}
          ready={end !== null}
          reduceMotion={reduceMotion}
          reserved={reserved}
        />
      </div>
    </div>
  );
}
