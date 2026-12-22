"use client";

// Based on Seat Map by Kokonut UI (https://kokonutui.com/docs/inputs/seat-map), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { Accessibility, X } from "lucide-react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// Your seats, the legend and the main button. The variables hold the
// colour props, when given.
const YOURS =
  "bg-[var(--seat-yours,var(--foreground))] text-[color:var(--seat-yours-text,var(--background))]";
const WARNING =
  "text-[color:var(--seat-warning,var(--color-orange-600))] dark:text-[color:var(--seat-warning,var(--color-orange-400))]";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";

const FILL = { type: "spring", stiffness: 520, damping: 22 } as const; // a seat lighting up
const EMPTY = { type: "spring", stiffness: 680, damping: 52 } as const; // and going out
const NUDGE = { type: "spring", stiffness: 520, damping: 16 } as const; // its neighbours
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const; // text and digits
const STILL = { duration: 0 } as const;
/** Wait between seats that change in one go, seconds. */
const STAGGER = 0.055;
// Group sizes offered by `quickPick`.
const GROUPS = [2, 3, 4, 5];

export interface SeatTier {
  /** Read out with each seat, and shown above its rows with `tierLabels`. */
  name: string;
  /** Price of one seat. */
  price: number;
  /** Row letters in this tier, front to back. */
  rows: string[];
}

export interface SeatMapHandle {
  /** Replaces the booking. Sold and unknown seats are skipped. */
  pick: (seats: string[]) => void;
}

export interface SeatMapProps {
  /** What is on. */
  title: string;
  /** When and where, under the title. */
  subtitle?: string;
  /** Price bands with their rows, front to back. */
  tiers: SeatTier[];
  /** Seats per block, left to right, with an aisle between blocks. */
  blocks?: number[];
  /** Seat ids already sold, like "D7". */
  taken?: string[];
  /** Seats with wheelchair space. */
  accessible?: string[];
  /** Seats picked at the start. */
  defaultSelected?: string[];
  /** Most seats one booking can hold. */
  maxSeats?: number;
  /** Written before every price. */
  currency?: string;
  /**
   * Offers buttons that find the most central group of 2 to 5 seats together,
   * without leaving a single seat stranded if it can be avoided.
   */
  quickPick?: boolean;
  /** Shows each row's letter on both sides. */
  rowLabels?: boolean;
  /** Shows each tier's name and price above its rows. */
  tierLabels?: boolean;
  /** Shows what free, yours and sold look like. */
  legend?: boolean;
  /** Lists your seats as chips that remove them. */
  chips?: boolean;
  /** Shows how many seats are left, next to the title. */
  seatsLeft?: boolean;
  /** A word under the screen, such as "Screen". */
  screenLabel?: string;
  /** A line under the seats, such as "Drag along a row to pick several". */
  hint?: string;
  /** Colour of your seats and the main button. Defaults to the theme's foreground. */
  selectedColor?: string;
  /** Text on `selectedColor`. Defaults to the theme's background. */
  selectedTextColor?: string;
  /** Colour of stranded seats and the notice. Defaults to orange per theme. */
  warningColor?: string;
  /** Called with the seat ids whenever the booking changes. */
  onChange?: (seats: string[]) => void;
  /** Called with the seat ids and the total when the main button is pressed. */
  onContinue?: (seats: string[], total: number) => void;
  /** Extra classes for the card. */
  className?: string;
  /** Handle to pick seats from code. */
  ref?: Ref<SeatMapHandle>;
}

const DEFAULT_BLOCKS = [3, 6, 3];
const NONE: string[] = [];

interface Seat {
  id: string;
  row: string;
  /** 1-based seat number across the row. */
  number: number;
  /** Index of the block (between aisles) the seat is in. */
  block: number;
  tier: SeatTier;
}

interface Paint {
  pointerId: number;
  row: string;
  from: number;
  mode: "add" | "remove";
  base: string[];
}

const sameSeats = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * The best run of `size` free seats: inside one block, stranding as few
 * neighbours as possible, then closest to the middle of the room.
 */
function findTogether(
  size: number,
  seats: Map<string, Seat>,
  rows: string[],
  perRow: number,
  isFree: (id: string) => boolean
) {
  const free = (row: string, number: number, block: number) => {
    const id = `${row}${number}`;
    return seats.get(id)?.block === block && isFree(id);
  };
  let best: string[] = [];
  let bestScore = Number.POSITIVE_INFINITY;
  rows.forEach((row, rowIndex) => {
    for (let from = 1; from + size - 1 <= perRow; from++) {
      const to = from + size - 1;
      const block = seats.get(`${row}${from}`)?.block ?? 0;
      const run = Array.from({ length: size }, (_, i) => from + i);
      if (!run.every((n) => free(row, n, block))) {
        continue;
      }
      const strands =
        Number(free(row, from - 1, block) && !free(row, from - 2, block)) +
        Number(free(row, to + 1, block) && !free(row, to + 2, block));
      const score =
        strands * 1000 +
        Math.abs((from + to) / 2 - (perRow + 1) / 2) +
        Math.abs(rowIndex - (rows.length - 1) / 2);
      if (score < bestScore) {
        bestScore = score;
        best = run.map((n) => `${row}${n}`);
      }
    }
  });
  return best;
}

export function SeatMap({
  title,
  subtitle,
  tiers,
  blocks = DEFAULT_BLOCKS,
  taken = NONE,
  accessible = NONE,
  defaultSelected = NONE,
  maxSeats = 8,
  currency = "$",
  quickPick = false,
  rowLabels = false,
  tierLabels = false,
  legend = false,
  chips = false,
  seatsLeft = false,
  screenLabel,
  hint,
  selectedColor,
  selectedTextColor,
  warningColor,
  onChange,
  onContinue,
  className,
  ref,
}: SeatMapProps) {
  const [chosen, setChosen] = useState<string[]>(defaultSelected);
  const [focused, setFocused] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const limitTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reduceMotion = useReducedMotion();
  // Seats that changed in one go light up in this order.
  const [order, setOrder] = useState<Map<string, number>>(() => new Map());
  const paintRef = useRef<Paint | null>(null);

  useEffect(() => () => clearTimeout(limitTimer.current), []);
  const gridRef = useRef<HTMLFieldSetElement>(null);

  const perRow = blocks.reduce((a, b) => a + b, 0);
  const takenSet = useMemo(() => new Set(taken), [taken]);
  const accessibleSet = useMemo(() => new Set(accessible), [accessible]);

  const seats = useMemo(() => {
    const map = new Map<string, Seat>();
    for (const tier of tiers) {
      for (const row of tier.rows) {
        let number = 1;
        blocks.forEach((size, block) => {
          for (let i = 0; i < size; i++) {
            map.set(`${row}${number}`, {
              id: `${row}${number}`,
              row,
              number,
              block,
              tier,
            });
            number += 1;
          }
        });
      }
    }
    return map;
  }, [tiers, blocks]);

  const rows = useMemo(() => tiers.flatMap((tier) => tier.rows), [tiers]);
  // A seat that sells, or leaves the map, drops out of the booking.
  const selected = useMemo(
    () => chosen.filter((id) => seats.has(id) && !takenSet.has(id)),
    [chosen, seats, takenSet]
  );
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  // The map runs front to back and left to right, so this comes out sorted.
  const picked = [...seats.values()].filter((seat) => selectedSet.has(seat.id));
  const left = [...seats.keys()].filter(
    (id) => !(takenSet.has(id) || selectedSet.has(id))
  ).length;
  const total = picked.reduce((sum, seat) => sum + seat.tier.price, 0);

  // A free seat boxed in by the booking on one side and a sold seat, the
  // booking or the aisle on the other is one nobody will buy.
  const stranded = useMemo(() => {
    const blocked = (id: string, block: number) => {
      const seat = seats.get(id);
      return (
        !seat || seat.block !== block || takenSet.has(id) || selectedSet.has(id)
      );
    };
    const result: string[] = [];
    for (const seat of seats.values()) {
      if (takenSet.has(seat.id) || selectedSet.has(seat.id)) {
        continue;
      }
      const left = `${seat.row}${seat.number - 1}`;
      const right = `${seat.row}${seat.number + 1}`;
      // Across an aisle does not count: the booking didn't box that one in.
      const touchesBooking = [left, right].some(
        (id) => selectedSet.has(id) && seats.get(id)?.block === seat.block
      );
      if (
        touchesBooking &&
        blocked(left, seat.block) &&
        blocked(right, seat.block)
      ) {
        result.push(seat.id);
      }
    }
    return result;
  }, [seats, takenSet, selectedSet]);
  const strandedSet = useMemo(() => new Set(stranded), [stranded]);

  const groups = useMemo(
    () =>
      quickPick
        ? GROUPS.filter((size) => size <= maxSeats).map((size) => ({
            size,
            ids: findTogether(
              size,
              seats,
              rows,
              perRow,
              (id) => !takenSet.has(id)
            ),
          }))
        : [],
    [quickPick, maxSeats, seats, rows, perRow, takenSet]
  );

  const update = (next: string[]) => {
    // A drag reports every pointer move; only a real change goes out.
    if (sameSeats(next, selected)) {
      return;
    }
    const changed = [
      ...next.filter((id) => !selectedSet.has(id)),
      ...selected.filter((id) => !next.includes(id)),
    ];
    setOrder(new Map(changed.map((id, index) => [id, index])));
    setChosen(next);
    onChange?.(next);
  };

  const paintRange = (paint: Paint, to: number) => {
    const direction = to < paint.from ? -1 : 1;
    const ids: string[] = [];
    // From where the drag began, so a full booking stops at the near end.
    for (let n = paint.from; n !== to + direction; n += direction) {
      const id = `${paint.row}${n}`;
      if (!takenSet.has(id)) {
        ids.push(id);
      }
    }
    if (paint.mode === "remove") {
      update(paint.base.filter((id) => !ids.includes(id)));
      return;
    }
    const next = [...new Set([...paint.base, ...ids])];
    if (next.length > maxSeats) {
      setLimitHit(true);
      clearTimeout(limitTimer.current);
      limitTimer.current = setTimeout(() => setLimitHit(false), 2000);
    }
    update(next.slice(0, Math.max(maxSeats, paint.base.length)));
  };

  const seatFrom = (target: EventTarget | null) => {
    const element =
      target instanceof Element
        ? target.closest<HTMLElement>("[data-seat]")
        : null;
    return element ? seats.get(element.dataset.seat ?? "") : undefined;
  };

  // The grid holds the pointer, not the seat, so the drag survives crossing
  // from one seat to the next.
  const onPointerDown = (event: PointerEvent<HTMLFieldSetElement>) => {
    const seat = seatFrom(event.target);
    if (!seat || takenSet.has(seat.id) || event.button !== 0) {
      return;
    }
    // One finger paints at a time.
    if (paintRef.current) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const paint: Paint = {
      pointerId: event.pointerId,
      row: seat.row,
      from: seat.number,
      mode: selectedSet.has(seat.id) ? "remove" : "add",
      base: selected,
    };
    paintRef.current = paint;
    paintRange(paint, seat.number);
  };

  const onPointerMove = (event: PointerEvent<HTMLFieldSetElement>) => {
    const paint = paintRef.current;
    if (paint?.pointerId !== event.pointerId) {
      return;
    }
    const seat = seatFrom(
      document.elementFromPoint(event.clientX, event.clientY)
    );
    if (seat && seat.row === paint.row) {
      paintRange(paint, seat.number);
    }
  };

  const endPaint = (event: PointerEvent<HTMLFieldSetElement>) => {
    if (paintRef.current?.pointerId === event.pointerId) {
      paintRef.current = null;
    }
  };

  // The browser took the touch over to scroll the page: that was not a pick.
  const cancelPaint = (event: PointerEvent<HTMLFieldSetElement>) => {
    const paint = paintRef.current;
    if (paint?.pointerId === event.pointerId) {
      update(paint.base);
      paintRef.current = null;
    }
  };

  // Clicks from a pointer are handled by the paint above; this is Enter and
  // Space on a focused seat.
  const onSeatClick = (event: MouseEvent<HTMLButtonElement>, seat: Seat) => {
    if (event.detail !== 0 || takenSet.has(seat.id)) {
      return;
    }
    const mode = selectedSet.has(seat.id) ? "remove" : "add";
    paintRange(
      {
        pointerId: -1,
        row: seat.row,
        from: seat.number,
        mode,
        base: selected,
      },
      seat.number
    );
  };

  const focusSeat = (id: string, preventScroll = false) =>
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-seat="${id}"]`)
      ?.focus({ preventScroll });

  const onGridKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    const seat = seatFrom(event.target);
    if (!seat) {
      return;
    }
    const rowIndex = rows.indexOf(seat.row);
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    const move = moves[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    const row =
      rows[Math.min(rows.length - 1, Math.max(0, rowIndex + move[0]))];
    const number = Math.min(perRow, Math.max(1, seat.number + move[1]));
    const id = `${row}${number}`;
    setFocused(id);
    focusSeat(id);
  };

  // The chip is about to leave; without this, focus would drop to the page.
  const removeChip = (id: string) => {
    update(selected.filter((other) => other !== id));
    focusSeat(id, true);
  };

  useImperativeHandle(ref, () => ({
    pick: (next) =>
      update(
        [...new Set(next)]
          .filter((id) => seats.has(id) && !takenSet.has(id))
          .slice(0, maxSeats)
      ),
  }));

  const tabStop =
    (focused && seats.has(focused) ? focused : null) ??
    picked[0]?.id ?? `${rows.at(-1)}${Math.ceil(perRow / 2)}`;

  // Seats are 28 px and shrink together when the card is too narrow for them.
  const columns = blocks
    .map((size) => `repeat(${size}, minmax(0, 28px))`)
    .join(" min(14px, 2.8vw) ");

  const money = (value: number) =>
    `${currency}${value.toLocaleString("en-US")}`;

  // One quiet line: the subtitle, until there is something to say.
  let notice: string | null = null;
  // The limit shows for two seconds, then makes way for a stranded seat.
  if (limitHit) {
    notice = `Up to ${maxSeats} seats per booking`;
  } else if (stranded.length > 2) {
    notice = `${stranded.length} seats would be left alone`;
  } else if (stranded.length > 0) {
    const names = stranded.map((id) =>
      rowLabels ? id : String(seats.get(id)?.number)
    );
    notice = `${names.length > 1 ? "Seats" : "Seat"} ${names.join(" and ")} would be left alone`;
  }
  const count = picked.length;

  return (
    <div
      className={cn(
        "w-fit min-w-[min(300px,100%)] max-w-full rounded-[28px] bg-muted p-5 text-foreground",
        className
      )}
      style={
        {
          "--seat-yours": selectedColor,
          "--seat-yours-text": selectedTextColor,
          "--seat-warning": warningColor,
        } as CSSProperties
      }
    >
      {/* The seats set the width of the card; long text never does. */}
      <div className="flex w-0 min-w-full items-baseline justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[17px] leading-tight tracking-[-0.01em]">
            {title}
          </p>
          <div
            aria-hidden={!notice}
            className="relative mt-0.5 h-5 overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_82%,transparent)] text-[13px] text-muted-foreground leading-5"
          >
            <AnimatePresence initial={false}>
              <RollLine
                className={notice ? WARNING : undefined}
                key={notice ? (limitHit ? "limit" : "stranded") : "subtitle"}
                reduce={!!reduceMotion}
              >
                {notice ?? subtitle}
              </RollLine>
            </AnimatePresence>
          </div>
          {subtitle && <span className="sr-only">{subtitle}</span>}
          <span aria-live="polite" className="sr-only">
            {!limitHit && stranded.length > 0
              ? `${stranded.join(", ")} would be left on ${stranded.length > 1 ? "their" : "its"} own. Try moving over one.`
              : notice}
          </span>
        </div>
        {seatsLeft && (
          <p className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
            {left} left
          </p>
        )}
      </div>

      {/* The screen, curved over the seats and lighting the front row. */}
      <div aria-hidden className="relative mx-auto mt-3 h-4 w-[88%]">
        <span className="absolute inset-x-[6%] top-1 h-10 bg-[radial-gradient(50%_100%_at_50%_0%,var(--foreground),transparent)] opacity-[.09]" />
        <svg
          className="absolute inset-0 h-2.5 w-full overflow-visible [mask-image:linear-gradient(90deg,transparent,#000_30%,#000_70%,transparent)]"
          preserveAspectRatio="none"
          viewBox="0 0 100 10"
        >
          <path
            className="stroke-foreground/50"
            d="M0 9 Q50 0 100 9"
            fill="none"
            strokeLinecap="round"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      {screenLabel && (
        <p className="relative text-center text-muted-foreground text-xs">
          {screenLabel}
        </p>
      )}

      <fieldset
        className="relative mt-3 min-w-0 touch-pan-y select-none"
        onKeyDown={onGridKeyDown}
        onLostPointerCapture={endPaint}
        onPointerCancel={cancelPaint}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPaint}
        ref={gridRef}
      >
        <legend className="sr-only">Seats</legend>
        {tiers.map((tier, tierIndex) => (
          <div
            className={cn(tierIndex > 0 && (tierLabels ? "mt-3" : "mt-[5px] max-[480px]:mt-[3px]"))}
            key={tier.name}
          >
            {tierLabels && (
              <p className="mb-1.5 text-center text-muted-foreground text-xs tabular-nums">
                {tier.name} · {money(tier.price)}
              </p>
            )}
            <div className="space-y-[5px] max-[480px]:space-y-[3px]">
              {tier.rows.map((row) => (
                <div className="flex items-center gap-2" key={row}>
                  {rowLabels && <RowLabel row={row} />}
                  <div
                    className="grid min-w-0 flex-1 justify-center gap-[5px] max-[480px]:gap-[3px]"
                    style={{ gridTemplateColumns: columns }}
                  >
                    {Array.from({ length: perRow }, (_, i) => {
                      const id = `${row}${i + 1}`;
                      const seat = seats.get(id);
                      if (!seat) {
                        return null;
                      }
                      // Aisles are empty grid tracks between blocks.
                      const column = i + 1 + seat.block;
                      const beside = (number: number) =>
                        seats.get(`${row}${number}`)?.block === seat.block &&
                        selectedSet.has(`${row}${number}`);
                      return (
                        <SeatButton
                          column={column}
                          delay={(order.get(id) ?? 0) * STAGGER}
                          isAccessible={accessibleSet.has(id)}
                          isSelected={selectedSet.has(id)}
                          isStranded={strandedSet.has(id)}
                          isTaken={takenSet.has(id)}
                          key={id}
                          label={`Row ${row}, seat ${seat.number}, ${tier.name}, ${money(tier.price)}${accessibleSet.has(id) ? ", wheelchair space" : ""}`}
                          leftOn={beside(seat.number - 1)}
                          onClick={(event) => onSeatClick(event, seat)}
                          onFocus={() => setFocused(id)}
                          reduce={!!reduceMotion}
                          rightOn={beside(seat.number + 1)}
                          seat={seat}
                          tabIndex={tabStop === id ? 0 : -1}
                        />
                      );
                    })}
                  </div>
                  {rowLabels && <RowLabel row={row} />}
                </div>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      {(legend || hint) && (
        <div className="mt-4 flex w-0 min-w-full flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-xs">
          {legend && (
            <>
              <Legend className="bg-foreground/[.09]" label="Free" />
              <Legend className={YOURS} label="Yours" />
              <Legend className="bg-foreground/[.04]" label="Sold" />
            </>
          )}
          {hint && <span>{hint}</span>}
        </div>
      )}

      {quickPick && (
        <div className="mt-4 flex w-0 min-w-full items-center gap-1.5 text-[13px] text-muted-foreground">
          <span className="mr-auto">Together</span>
          {groups.map(({ size, ids }) => (
            <button
              aria-label={`Pick ${size} seats together`}
              className={cn(
                "grid size-8 cursor-pointer place-items-center rounded-full bg-foreground/[.06] font-semibold text-foreground tabular-nums transition-[background-color,scale] duration-150 hover:bg-foreground/[.09] active:scale-[.94] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100",
                FOCUS
              )}
              disabled={ids.length === 0}
              key={size}
              onClick={() => update(ids)}
              type="button"
            >
              {size}
            </button>
          ))}
        </div>
      )}

      {chips && (
        <div className="mt-4 flex min-h-7 w-0 min-w-full flex-wrap gap-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {count === 0 && (
              <motion.p
                animate={{ opacity: 1 }}
                className="text-[13px] text-muted-foreground leading-7"
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                initial={{ opacity: 0 }}
                key="empty"
              >
                No seats yet
              </motion.p>
            )}
            {picked.map((seat) => (
              <motion.button
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                aria-label={`Remove ${seat.id}`}
                className={cn(
                  "group/chip inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-foreground/[.06] pr-1.5 pl-2.5 font-medium text-xs tabular-nums transition-colors duration-150 hover:bg-foreground/[.09]",
                  FOCUS
                )}
                exit={{
                  opacity: 0,
                  y: 6,
                  filter: "blur(2px)",
                  transition: { duration: 0.12 },
                }}
                initial={{ opacity: 0, y: -8, filter: "blur(2px)" }}
                key={seat.id}
                layout={reduceMotion ? false : "position"}
                onClick={() => removeChip(seat.id)}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                type="button"
              >
                {seat.id}
                <X
                  aria-hidden
                  className="size-3 text-muted-foreground group-hover/chip:text-foreground"
                />
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      )}

      <button
        aria-label={
          count > 0
            ? `Book ${count} ${count === 1 ? "seat" : "seats"}, ${money(total)}`
            : undefined
        }
        className={cn(
          "mt-4 block h-11 w-full rounded-full px-5 font-semibold text-[15px] tracking-[-0.01em]",
          "transition-[background-color,color,scale] duration-200 ease-out",
          FOCUS,
          count > 0
            ? cn(YOURS, "cursor-pointer active:scale-[.97] motion-reduce:active:scale-100")
            : "bg-foreground/[.06] text-muted-foreground"
        )}
        disabled={count === 0}
        onClick={() =>
          onContinue?.(
            picked.map((seat) => seat.id),
            total
          )
        }
        type="button"
      >
        <span className="relative block h-5 overflow-hidden leading-5">
          <AnimatePresence initial={false}>
            {count === 0 ? (
              <RollLine
                className="text-center"
                key="empty"
                reduce={!!reduceMotion}
              >
                Pick your seats
              </RollLine>
            ) : (
              <RollLine
                className="flex justify-between"
                key="booking"
                reduce={!!reduceMotion}
              >
                <span className="flex">
                  <span className="mr-[.28em]">Book</span>
                  <Rolling reduce={!!reduceMotion} text={String(count)} />
                  <span className="ml-[.28em]">seat</span>
                  <motion.span
                    animate={{ opacity: count > 1 ? 1 : 0 }}
                    initial={false}
                    transition={reduceMotion ? STILL : ROLL}
                  >
                    s
                  </motion.span>
                </span>
                <Rolling reduce={!!reduceMotion} text={money(total)} />
              </RollLine>
            )}
          </AnimatePresence>
        </span>
      </button>
    </div>
  );
}

function SeatButton({
  seat,
  column,
  label,
  delay,
  isTaken,
  isSelected,
  isStranded,
  isAccessible,
  leftOn,
  rightOn,
  reduce,
  tabIndex,
  onClick,
  onFocus,
}: {
  seat: Seat;
  column: number;
  label: string;
  /** Seconds before this seat reacts, when several change at once. */
  delay: number;
  isTaken: boolean;
  isSelected: boolean;
  isStranded: boolean;
  isAccessible: boolean;
  /** Whether the seat on that side, in the same block, is yours. */
  leftOn: boolean;
  rightOn: boolean;
  reduce: boolean;
  tabIndex: number;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onFocus: () => void;
}) {
  const x = useMotionValue(0);
  const was = useRef({ leftOn, rightOn });

  // A seat that lights up pushes the ones beside it, which spring back.
  useEffect(() => {
    const push =
      Number(leftOn && !was.current.leftOn) -
      Number(rightOn && !was.current.rightOn);
    was.current = { leftOn, rightOn };
    if (push !== 0 && !reduce) {
      animate(x, 0, { ...NUDGE, velocity: push * 110, delay });
    }
  }, [leftOn, rightOn, reduce, x, delay]);

  const inside = isAccessible ? (
    <Accessibility aria-hidden className="size-[56%]" strokeWidth={2} />
  ) : null;

  return (
    <motion.button
      aria-disabled={isTaken}
      aria-label={isTaken ? `${label}, sold` : label}
      aria-pressed={isSelected}
      className={cn(
        "@container relative grid aspect-square place-items-center rounded-[32%] text-muted-foreground transition-[background-color,box-shadow] duration-150 ease-out",
        FOCUS,
        isTaken
          ? "cursor-not-allowed bg-foreground/[.04]"
          : "cursor-pointer bg-foreground/[.09] hover:bg-foreground/[.16]",
        isStranded &&
          "shadow-[inset_0_0_0_1.5px_var(--seat-warning,var(--color-orange-600))] dark:shadow-[inset_0_0_0_1.5px_var(--seat-warning,var(--color-orange-400))]"
      )}
      data-seat={seat.id}
      onClick={onClick}
      onFocus={onFocus}
      style={{ gridColumn: column, x }}
      tabIndex={tabIndex}
      type="button"
    >
      {!isTaken && inside}
      {/* Yours: the colour grows out of the middle of the seat. */}
      {!isTaken && (
        <motion.span
          animate={{ scale: isSelected ? 1 : 0.3, opacity: isSelected ? 1 : 0 }}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 grid place-items-center rounded-[32%]",
            YOURS
          )}
          initial={false}
          transition={reduce ? STILL : { ...(isSelected ? FILL : EMPTY), delay }}
        >
          {inside ?? (
            // Left out where the seat is too small to hold it.
            <span className="@max-[20px]:hidden font-semibold text-xs tabular-nums leading-none">
              {seat.number}
            </span>
          )}
        </motion.span>
      )}
    </motion.button>
  );
}

function RowLabel({ row }: { row: string }) {
  return (
    <span className="w-3 text-center font-medium text-muted-foreground text-xs">
      {row}
    </span>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-3 rounded-[4px]", className)} />
      {label}
    </span>
  );
}

/** A line that rolls in from below while the one before it leaves on top. */
function RollLine({
  children,
  className,
  reduce,
}: {
  children: ReactNode;
  className?: string;
  reduce: boolean;
}) {
  return (
    <motion.span
      animate={{ y: 0, opacity: 1 }}
      className={cn("absolute inset-x-0 top-0 block truncate", className)}
      exit={{ y: -20, opacity: 0 }}
      initial={reduce ? false : { y: 20, opacity: 0 }}
      transition={reduce ? STILL : ROLL}
    >
      {children}
    </motion.span>
  );
}

/** Text whose digits sit on drums. Higher places start later, so a carry ripples left. */
function Rolling({ text, reduce }: { text: string; reduce: boolean }) {
  const chars = [...text];
  return (
    <span className="inline-flex tabular-nums">
      <AnimatePresence initial={false}>
        {chars.map((char, index) => {
          const fromRight = chars.length - index;
          const digit = /\d/.test(char);
          return (
            // Keyed from the right, so a new place opens on the left.
            <motion.span
              animate={{ width: "auto", opacity: 1 }}
              className="inline-block h-5 overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_82%,transparent)]"
              exit={{ width: 0, opacity: 0 }}
              initial={{ width: 0, opacity: 0 }}
              key={digit ? `d${fromRight}` : index === 0 ? "sign" : `s${fromRight}`}
              transition={reduce ? STILL : ROLL}
            >
              {digit ? (
                <motion.span
                  animate={{ y: -Number(char) * 20 }}
                  className="block"
                  initial={false}
                  transition={
                    reduce ? STILL : { ...ROLL, delay: (fromRight - 1) * 0.045 }
                  }
                >
                  {"0123456789".split("").map((n) => (
                    <span className="block h-5 leading-5" key={n}>
                      {n}
                    </span>
                  ))}
                </motion.span>
              ) : (
                <span className="block whitespace-pre leading-5">{char}</span>
              )}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </span>
  );
}
