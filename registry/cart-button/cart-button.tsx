"use client";

// Based on Cart Button by Kokonut UI (https://kokonutui.com/docs/buttons/cart-button), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { Minus, Plus, Trash2 } from "lucide-react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** Press and hold + or −: wait, then repeat faster and faster. */
const HOLD_DELAY = 380;
const REPEAT_FIRST = 150;
const REPEAT_FASTEST = 55;
/** How long "Limit n per order" stays up. */
const LIMIT_FOR = 1600;

// The throw, in px inside the 356 x 92 pill.
const WIDTH = 356;
const HEIGHT = 92;
const ITEM = 26;
/** Centre of the + and the −, where items leave from and go back to. */
const PLUS_X = WIDTH - 46;
const MINUS_X = PLUS_X - 62;
const MID_Y = HEIGHT / 2;
/** How far a thrown item rises above the straight line, and how long it flies. */
const ARC = 84;
const FLIGHT = 0.5;
/** Most items in the air for one change, and the wait between them. */
const MAX_FLIGHTS = 5;
const FLIGHT_GAP = 0.07;
/** Where items rest in the basket (centres); the rest sink behind the front. */
const SLOTS = [
  { x: 43, y: 36 },
  { x: 65, y: 37 },
  { x: 54, y: 26 },
];
const SUNK = { x: 54, y: 48 };
const LAND = { type: "spring", stiffness: 520, damping: 16 } as const;

export interface CartButtonProps {
  /** Controlled quantity. Leave out to let the button keep its own. */
  quantity?: number;
  /** Starting quantity when uncontrolled. */
  defaultQuantity?: number;
  /** Most of this item one order can hold. */
  max?: number;
  /** Item name, shown under the label and used in the button labels for screen readers. */
  name?: string;
  /** Text while the cart holds none. */
  label?: string;
  /** Words after the count. */
  countLabel?: string;
  /** Called with the new quantity on every step. */
  onQuantityChange?: (quantity: number) => void;
  /** What drops into the basket, drawn in a 26px square. Defaults to a ball in `itemColor`. */
  item?: ReactNode;
  /** Colour of the default item. */
  itemColor?: string;
  /** Colour of the pill. Defaults to the theme's muted tone. */
  color?: string;
  /** Fill of the + button. Defaults to the theme's foreground. */
  buttonColor?: string;
  /** Icon of the + button. Defaults to the theme's background. */
  buttonTextColor?: string;
  /** Extra classes for the root. */
  className?: string;
}

interface Flight {
  id: number;
  /** "in" flies to the basket, "out" back to the −. */
  way: "in" | "out";
  /** Taken back while still in the air: it returns to where it came from. */
  recalled: boolean;
  slot: { x: number; y: number };
  delay: number;
}

const slotFor = (index: number) => SLOTS[index] ?? SUNK;

/**
 * "Add to cart" that opens into a stepper in place. Every step throws the item: up from the +,
 * over the label and down into the basket, which dips under it while the count rolls. The + never
 * moves, so a second tap lands where the first did. At one, − turns into a bin; holding + or −
 * repeats, and a hold on − stops at one rather than emptying the line.
 */
export function CartButton({
  quantity,
  defaultQuantity = 0,
  max = 9,
  name = "item",
  label = "Add to cart",
  countLabel = "in cart",
  onQuantityChange,
  item,
  itemColor = "#ff7a1a",
  color,
  buttonColor,
  buttonTextColor,
  className,
}: CartButtonProps) {
  const [ownQuantity, setOwnQuantity] = useState(defaultQuantity);
  const value = quantity ?? ownQuantity;
  const reduceMotion = Boolean(useReducedMotion());
  const [limitHits, setLimitHits] = useState(0);
  const [showLimit, setShowLimit] = useState(false);

  // Whatever changes the quantity, a press or the parent, throws the difference.
  const [air, setAir] = useState<{
    seen: number;
    next: number;
    direction: number;
    flights: Flight[];
  }>({ seen: value, next: 0, direction: 1, flights: [] });
  if (air.seen !== value) {
    const delta = value - air.seen;
    let flights = air.flights;
    let next = air.next;
    if (reduceMotion) {
      flights = [];
    } else if (delta > 0) {
      const count = Math.min(delta, MAX_FLIGHTS);
      const thrown = Array.from({ length: count }, (_, i): Flight => ({
        id: next + i,
        way: "in",
        recalled: false,
        slot: slotFor(value - count + i),
        delay: i * FLIGHT_GAP,
      }));
      flights = [...flights, ...thrown];
      next += count;
    } else {
      // Items still on their way turn round first; the rest jump out.
      let left = Math.min(-delta, MAX_FLIGHTS);
      flights = flights.toReversed().map((flight) => {
        if (left > 0 && flight.way === "in" && !flight.recalled) {
          left -= 1;
          return { ...flight, recalled: true };
        }
        return flight;
      }).toReversed();
      const thrown = Array.from({ length: left }, (_, i): Flight => ({
        id: next + i,
        way: "out",
        recalled: false,
        slot: slotFor(value + left - 1 - i),
        delay: i * FLIGHT_GAP,
      }));
      flights = [...flights, ...thrown];
      next += left;
    }
    setAir({ seen: value, next, direction: Math.sign(delta), flights });
  }
  // The basket and the count only know what has landed.
  const landed = Math.max(
    0,
    value - air.flights.filter((f) => f.way === "in" && !f.recalled).length
  );

  const valueRef = useRef(value);
  useLayoutEffect(() => {
    valueRef.current = value;
  });
  const holdRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  // A touch press waiting to turn out a tap, a hold, or the start of a scroll.
  const touchRef = useRef<number | null>(null);
  const limitRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const plusRef = useRef<HTMLButtonElement>(null);
  const focusPlus = useRef(false);

  // The basket's answer to a landing: it dips, tips to one side and springs back.
  const dip = useMotionValue(0);
  const tip = useMotionValue(0);
  const settle = (flight: Flight) => {
    setAir((prev) => ({
      ...prev,
      flights: prev.flights.filter((f) => f.id !== flight.id),
    }));
    if (flight.way === "in" && !flight.recalled) {
      dip.jump(6);
      tip.jump(flight.id % 2 ? 4 : -4);
      animate(dip, 0, LAND);
      animate(tip, 0, LAND);
    }
  };

  const open = value > 0;

  const commit = useCallback(
    (next: number) => {
      const clamped = Math.min(max, Math.max(0, next));
      if (clamped === valueRef.current) {
        return;
      }
      if (quantity === undefined) {
        valueRef.current = clamped;
        setOwnQuantity(clamped);
      }
      onQuantityChange?.(clamped);
    },
    [max, quantity, onQuantityChange]
  );

  const hitLimit = useCallback(() => {
    setLimitHits((hits) => hits + 1);
    setShowLimit(true);
    clearTimeout(limitRef.current);
    limitRef.current = setTimeout(() => setShowLimit(false), LIMIT_FOR);
  }, []);

  /** One step; returns false when the step can't happen. */
  const step = useCallback(
    (delta: number) => {
      if (delta > 0 && valueRef.current >= max) {
        hitLimit();
        return false;
      }
      if (delta < 0 && valueRef.current === 1) {
        // The last one out: − leaves, so focus goes to the + next to it.
        focusPlus.current = true;
      }
      commit(valueRef.current + delta);
      return true;
    },
    [commit, hitLimit, max]
  );

  const stopHold = useCallback(() => {
    clearTimeout(holdRef.current);
    touchRef.current = null;
  }, []);

  // A touch that was neither cancelled by a scroll nor held long enough to
  // repeat counts as one tap when the finger lifts.
  const endPress = () => {
    const delta = touchRef.current;
    stopHold();
    if (delta !== null) {
      step(delta);
    }
  };

  const startHold = (delta: number) => (event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    stopHold();
    let interval = REPEAT_FIRST;
    const tick = () => {
      // A hold on − stops at one: emptying the line takes its own tap.
      if (delta < 0 && valueRef.current <= 1) {
        return;
      }
      if (!step(delta)) {
        return;
      }
      interval = Math.max(REPEAT_FASTEST, interval * 0.82);
      holdRef.current = setTimeout(tick, interval);
    };
    // In a list, a finger landing on + may be starting a scroll, so touch
    // waits for the lift (or the hold) instead of stepping on contact.
    if (event.pointerType === "touch") {
      touchRef.current = delta;
      holdRef.current = setTimeout(() => {
        touchRef.current = null;
        if (step(delta)) {
          holdRef.current = setTimeout(tick, REPEAT_FIRST);
        }
      }, HOLD_DELAY);
      return;
    }
    if (!step(delta)) {
      return;
    }
    holdRef.current = setTimeout(tick, HOLD_DELAY);
  };

  // Mouse presses step on pointerdown, touch on release; Enter and Space
  // arrive as a click.
  const keyStep = (delta: number) => (event: MouseEvent) => {
    if (event.detail === 0) {
      step(delta);
    }
  };

  useEffect(() => {
    if (value === 0) {
      clearTimeout(holdRef.current);
      if (focusPlus.current) {
        // After the press settles, or the browser drops focus on the removed −.
        requestAnimationFrame(() => plusRef.current?.focus());
      }
    }
    focusPlus.current = false;
  }, [value]);

  useEffect(
    () => () => {
      clearTimeout(holdRef.current);
      clearTimeout(limitRef.current);
    },
    []
  );

  const atMax = value >= max;
  const fade = reduceMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: EASE_OUT };
  const token = item ?? <Ball color={itemColor} />;

  return (
    <div
      className={cn("relative inline-flex text-foreground", className)}
      style={{ width: WIDTH, height: HEIGHT }}
    >
      <AnimatePresence>
        {showLimit && (
          <motion.span
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-none absolute right-4 bottom-full mb-2.5 rounded-full bg-foreground px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-background"
            exit={{ opacity: 0, y: 2 }}
            initial={{ opacity: 0, y: 4 }}
            role="status"
            transition={fade}
          >
            Limit {max} per order
          </motion.span>
        )}
      </AnimatePresence>

      <fieldset
        className={cn(
          "relative size-full min-w-0 rounded-full bg-muted transition-[scale] duration-200 ease-[cubic-bezier(.23,1,.32,1)]",
          "active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100"
        )}
        style={{ backgroundColor: color }}
      >
        <legend className="sr-only">{`Quantity of ${name}`}</legend>
        {/* While empty, the whole pill adds one. The + is the real button. */}
        {!open && (
          <div
            aria-hidden
            className="absolute inset-0 cursor-pointer rounded-full"
            onClick={() => step(1)}
          />
        )}

        <div className="pointer-events-none absolute inset-y-0 left-[102px] flex flex-col justify-center">
          <motion.div
            animate={
              limitHits > 0 && !reduceMotion
                ? { x: [0, -3, 3, -2, 2, 0] }
                : undefined
            }
            aria-hidden
            className="relative h-6 text-[19px] leading-6 font-semibold tracking-[-0.015em] whitespace-nowrap"
            key={limitHits}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <AnimatePresence custom={air.direction} initial={false}>
              <motion.span
                animate="rest"
                className="absolute top-0 left-0 flex gap-[.28em]"
                custom={air.direction}
                exit="out"
                initial="in"
                key={landed > 0 ? "count" : "label"}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.24, ease: EASE_OUT }
                }
                variants={ROLL}
              >
                {landed > 0 ? (
                  <>
                    <RollingText
                      direction={air.direction}
                      reduceMotion={reduceMotion}
                      text={String(landed)}
                    />
                    {countLabel}
                  </>
                ) : (
                  label
                )}
              </motion.span>
            </AnimatePresence>
          </motion.div>
          <span className="max-w-[128px] truncate text-[13px] text-muted-foreground">
            {name}
          </span>
        </div>
        <output aria-live="polite" className="sr-only">
          {`${value} ${name} in cart`}
        </output>

        {/* Back rim, then what is inside, then the front: an item drops between them. */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ y: dip, rotate: tip, transformOrigin: "54px 70px" }}
        >
          <svg className="absolute top-[18px] left-[22px] size-16 overflow-visible" fill="none" viewBox="0 0 64 64">
            <path
              d="M14 26C15 7 24 1 32 1S49 7 50 26"
              stroke="currentColor"
              strokeLinecap="round"
              strokeOpacity=".32"
              strokeWidth="3.5"
            />
          </svg>
          {SLOTS.map((slot, i) => (
            <Resting key={i} show={landed > i} slot={slot}>
              {token}
            </Resting>
          )).toReversed()}
        </motion.div>
        {air.flights.map((flight) => (
          <Thrown flight={flight} key={flight.id} onDone={settle}>
            {token}
          </Thrown>
        ))}
        <motion.svg
          aria-hidden
          className="pointer-events-none absolute top-[18px] left-[22px] size-16 overflow-visible"
          fill="none"
          style={{ y: dip, rotate: tip, transformOrigin: "32px 52px" }}
          viewBox="0 0 64 64"
        >
          <path
            d="M6 26h52a4 4 0 0 1 3.9 4.9l-4.6 20.4A9 9 0 0 1 48.5 58H15.5a9 9 0 0 1-8.8-6.7L2.1 30.900A4 4 0 0 1 6 26Z"
            fill="currentColor"
          />
          <path
            className="stroke-muted"
            d="M22 36l1.6 12M32 36v12M42 36l-1.6 12"
            strokeLinecap="round"
            strokeWidth="3.5"
            style={{ stroke: color }}
          />
        </motion.svg>

        <AnimatePresence initial={false}>
          {open && (
            <motion.button
              animate={{ opacity: 1, x: 0, scale: 1 }}
              aria-label={value === 1 ? `Remove ${name}` : `One less ${name}`}
              className="absolute top-[22px] right-[84px] flex size-12 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-foreground/[.08] transition-[background-color,scale] duration-150 select-none active:scale-[.94] motion-reduce:active:scale-100 hover:bg-foreground/[.13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"
              exit={{ opacity: 0, x: 62, scale: 0.8 }}
              initial={{ opacity: 0, x: 62, scale: 0.8 }}
              onClick={keyStep(-1)}
              onLostPointerCapture={stopHold}
              onPointerCancel={stopHold}
              onPointerDown={startHold(-1)}
              onPointerUp={endPress}
              transition={{ ...fade, duration: reduceMotion ? 0 : 0.32 }}
              type="button"
            >
              <MinusGlyph bin={value === 1} reduceMotion={reduceMotion} />
            </motion.button>
          )}
        </AnimatePresence>
        <button
          aria-disabled={atMax}
          aria-label={open ? `One more ${name}` : `${label}: ${name}`}
          className="absolute top-[18px] right-[18px] flex size-14 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-foreground text-background transition-[scale] duration-150 select-none active:scale-[.94] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"
          onClick={keyStep(1)}
          onLostPointerCapture={stopHold}
          onPointerCancel={stopHold}
          onPointerDown={startHold(1)}
          onPointerUp={endPress}
          ref={plusRef}
          style={{ backgroundColor: buttonColor, color: buttonTextColor }}
          type="button"
        >
          <Plus
            aria-hidden
            className={cn(
              "size-6 transition-opacity duration-150",
              atMax && "opacity-35"
            )}
            strokeWidth={2.4}
          />
        </button>
      </fieldset>
    </div>
  );
}

const ROLL = {
  in: (dir: number) => ({ y: dir * 16, opacity: 0 }),
  rest: { y: 0, opacity: 1 },
  out: (dir: number) => ({ y: dir * -16, opacity: 0 }),
};

/** The default item: a plain ball, lit from the top left. */
function Ball({ color }: { color: string }) {
  return (
    <span
      className="block size-full rounded-full"
      style={{
        background: `radial-gradient(60% 60% at 32% 26%, color-mix(in oklab, ${color}, white 45%), transparent 75%), radial-gradient(90% 90% at 50% 40%, ${color} 55%, color-mix(in oklab, ${color}, black 28%))`,
      }}
    />
  );
}

/** An item lying in the basket. It takes over exactly where a thrown one stops. */
function Resting({
  show,
  slot,
  children,
}: {
  show: boolean;
  slot: { x: number; y: number };
  children: ReactNode;
}) {
  return (
    <span
      className="absolute"
      style={{
        left: slot.x - ITEM / 2,
        top: slot.y - ITEM / 2,
        width: ITEM,
        height: ITEM,
        visibility: show ? undefined : "hidden",
      }}
    >
      {children}
    </span>
  );
}

/** An item in the air: fast sideways at first, then it falls almost straight down. */
function Thrown({
  flight,
  onDone,
  children,
}: {
  flight: Flight;
  onDone: (flight: Flight) => void;
  children: ReactNode;
}) {
  const { way, recalled, slot, delay } = flight;
  // 0 = at the button, 1 = in the basket.
  const trip = useMotionValue(way === "in" ? 0 : 1);
  const buttonX = way === "in" ? PLUS_X : MINUS_X;
  const x = useTransform(
    trip,
    (p) => buttonX + (slot.x - buttonX) * (1 - (1 - p) ** 1.7) - ITEM / 2
  );
  const y = useTransform(
    trip,
    (p) => MID_Y + (slot.y - MID_Y) * p - ARC * 4 * p * (1 - p) - ITEM / 2
  );
  const scale = useTransform(trip, [0, 0.16, 1], [0.3, 1, 1]);
  const rotate = useTransform(trip, [0, 1], [220, 0]);

  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const to = way === "in" && !recalled ? 1 : 0;
    const run = animate(trip, to, {
      duration: FLIGHT * Math.max(0.2, Math.abs(to - trip.get())),
      delay: recalled ? 0 : delay,
      ease: "linear",
      onComplete: () =>
        done.current({ id: flight.id, way, recalled, slot, delay }),
    });
    return () => run.stop();
  }, [trip, way, recalled, delay, slot, flight.id]);

  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute top-0 left-0"
      style={{ x, y, scale, rotate, width: ITEM, height: ITEM }}
    >
      {children}
    </motion.span>
  );
}

/** − at two or more; a bin at one, since the next tap empties the line. */
function MinusGlyph({
  bin,
  reduceMotion,
}: {
  bin: boolean;
  reduceMotion: boolean;
}) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        className="flex"
        exit={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }}
        initial={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }}
        key={bin ? "bin" : "minus"}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.16 }}
      >
        {bin ? (
          <Trash2 aria-hidden className="size-[18px]" />
        ) : (
          <Minus aria-hidden className="size-5" strokeWidth={2.4} />
        )}
      </motion.span>
    </AnimatePresence>
  );
}

/** Each character rolls on its own, keyed by its place from the right. */
function RollingText({
  text,
  direction,
  reduceMotion,
}: {
  text: string;
  direction: number;
  reduceMotion: boolean;
}) {
  const places = text.split("").map((char, index) => ({
    char,
    place: text.length - index,
  }));
  return (
    <span className="inline-flex tabular-nums">
      {places.map(({ char, place }) => (
        <span className="relative inline-block" key={place}>
          <AnimatePresence custom={direction} initial={false} mode="popLayout">
            <motion.span
              animate="rest"
              className="inline-block"
              custom={direction}
              exit={reduceMotion ? { opacity: 0 } : "out"}
              initial={reduceMotion ? { opacity: 0 } : "in"}
              key={char}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.24, ease: EASE_OUT }
              }
              variants={ROLL}
            >
              {char}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}
