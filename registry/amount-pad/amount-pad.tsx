"use client";
// Based on Amount Pad by Kokonut UI (https://kokonutui.com/docs/inputs/amount-pad), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { Delete } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const MAX_WHOLE_DIGITS = 7;
const DIGIT = /^\d$/;
const KEY_LABELS: Record<string, string> = {
  back: "Delete",
  ".": "Decimal point",
};
/** How long delete has to be held to clear the whole amount, ms. */
const HOLD_TO_CLEAR = 450;
const NO_PRESETS: number[] = [];
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";
/** Send folding into a circle, and opening again. */
const MORPH = { type: "spring", stiffness: 280, damping: 22 } as const;
const POP = { type: "spring", stiffness: 520, damping: 16 } as const;
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const;
const STILL = { duration: 0 } as const;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];

export interface AmountPadProps {
  /** Who the money goes to. Initials show until `avatar` loads. Leave it out to hide the row. */
  recipient?: { name: string; handle?: string; avatar?: string };
  /** Currency sign drawn before the amount. */
  currency?: string;
  /** Largest amount allowed in one go. */
  max?: number;
  /** Shown under the amount until you hit a cap. You cannot type more than this either. */
  balance?: number;
  /** One-tap amounts, shown under the amount. None unless you pass some. */
  presets?: number[];
  /** Called with the amount when Send is pressed. */
  onSend?: (amount: number) => void;
  /** Fill of the button once sent. Defaults to emerald, one shade per theme. */
  successColor?: string;
  /** Colour of the "Up to" message. Defaults to red, one shade per theme. */
  errorColor?: string;
  /** Tint of the initials and the circle behind them. Defaults to orange, one shade per theme. */
  avatarColor?: string;
  /** Classes for the card. */
  className?: string;
}

/** One typed character, with an id that follows it as commas move around. */
interface Char {
  id: number;
  char: string;
}

interface Glyph {
  key: string;
  char: string;
  kind: "digit" | "sep" | "ghost";
}

const toNumber = (chars: Char[]) =>
  Number.parseFloat(chars.map((c) => c.char).join("") || "0");

const money = (value: number, currency: string) =>
  `${currency}${value.toLocaleString("en-US", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/** What typing `key` does to the amount: the new characters, or null if it can't take it. */
function typeKey(
  chars: Char[],
  key: string,
  make: (char: string) => Char
): Char[] | null {
  const point = chars.findIndex((c) => c.char === ".");
  if (key === ".") {
    if (point !== -1) {
      return null;
    }
    return chars.length === 0 ? [make("0"), make(".")] : [...chars, make(".")];
  }
  const centsFull = point !== -1 && chars.length - point > 2;
  const wholeFull = point === -1 && chars.length >= MAX_WHOLE_DIGITS;
  if (centsFull || wholeFull) {
    return null;
  }
  // A lone leading zero is replaced, not followed.
  return chars.length === 1 && chars[0].char === "0"
    ? [make(key)]
    : [...chars, make(key)];
}

/**
 * Lays typed characters out as an amount: commas every three whole digits,
 * keyed by the digit they sit in front of, and faint zeros after the point
 * for the cents still to come.
 */
function layout(chars: Char[]): Glyph[] {
  const point = chars.findIndex((c) => c.char === ".");
  const whole = point === -1 ? chars : chars.slice(0, point);
  const glyphs: Glyph[] = [];

  whole.forEach((c, index) => {
    const fromRight = whole.length - index;
    if (index > 0 && fromRight % 3 === 0) {
      glyphs.push({ key: `comma-${c.id}`, char: ",", kind: "sep" });
    }
    glyphs.push({ key: `d-${c.id}`, char: c.char, kind: "digit" });
  });

  if (point !== -1) {
    const cents = chars.slice(point + 1);
    glyphs.push({ key: `d-${chars[point].id}`, char: ".", kind: "sep" });
    for (const c of cents) {
      glyphs.push({ key: `d-${c.id}`, char: c.char, kind: "digit" });
    }
    for (let i = cents.length; i < 2; i++) {
      glyphs.push({ key: `ghost-${i}`, char: "0", kind: "ghost" });
    }
  }
  return glyphs;
}

export function AmountPad({
  recipient,
  currency = "$",
  max = Number.POSITIVE_INFINITY,
  balance,
  presets = NO_PRESETS,
  onSend,
  successColor,
  errorColor,
  avatarColor,
  className,
}: AmountPadProps) {
  const [chars, setChars] = useState<Char[]>([]);
  const [capped, setCapped] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();

  const nextId = useRef(1);
  const frameRef = useRef<HTMLDivElement>(null);
  const amountRef = useRef<HTMLDivElement>(null);
  const capTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const fit = useMotionValue(1);
  const shakeX = useMotionValue(0);

  const value = toNumber(chars);
  const empty = chars.length === 0;
  const limit = Math.min(max, balance ?? Number.POSITIVE_INFINITY);

  useEffect(
    () => () => {
      clearTimeout(capTimer.current);
      clearTimeout(sentTimer.current);
      clearTimeout(holdTimer.current);
    },
    []
  );

  // The amount shrinks to stay on one line as it grows, and grows back as
  // digits are deleted. offsetWidth leaves out digits still on their way out.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const amount = amountRef.current;
    if (!(frame && amount)) {
      return;
    }
    const measure = () => {
      const target = Math.min(1, frame.clientWidth / amount.offsetWidth);
      animate(
        fit,
        target,
        reduceMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 380, damping: 34 }
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(amount);
    return () => observer.disconnect();
  }, [fit, reduceMotion]);

  const refuse = useCallback(
    (showCap: boolean) => {
      if (showCap) {
        setCapped(true);
        clearTimeout(capTimer.current);
        capTimer.current = setTimeout(() => setCapped(false), 1800);
      }
      if (!reduceMotion) {
        animate(shakeX, [0, -10, 9, -6, 4, 0], {
          duration: 0.36,
          ease: "easeOut",
        });
      }
    },
    [reduceMotion, shakeX]
  );

  const make = (char: string): Char => {
    const id = nextId.current;
    nextId.current += 1;
    return { id, char };
  };

  // Touching the pad after a send keeps what you type: the pending reset
  // would otherwise wipe it.
  const clearSent = () => {
    clearTimeout(sentTimer.current);
    setSent(null);
  };

  const press = (key: string) => {
    clearSent();
    if (key === "back") {
      setChars((current) => current.slice(0, -1));
      setCapped(false);
      return;
    }

    const next = typeKey(chars, key, make);
    if (!next) {
      refuse(false);
    } else if (toNumber(next) > limit) {
      refuse(true);
    } else {
      setChars(next);
    }
  };

  // Holding delete clears the lot. The click that ends the hold is skipped.
  const startHold = () => {
    held.current = false;
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      held.current = true;
      clearSent();
      setCapped(false);
      setChars([]);
    }, HOLD_TO_CLEAR);
  };
  const endHold = () => clearTimeout(holdTimer.current);

  const preset = (amount: number) => {
    clearSent();
    setCapped(false);
    setChars([...String(Math.min(amount, limit))].map(make));
  };

  const send = () => {
    if (sent !== null) {
      return;
    }
    if (empty || value <= 0) {
      refuse(false);
      return;
    }
    onSend?.(value);
    setSent(value);
    clearTimeout(sentTimer.current);
    sentTimer.current = setTimeout(() => {
      setChars([]);
      setSent(null);
    }, 1600);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    let key: string | null = null;
    if (DIGIT.test(event.key) || event.key === ".") {
      key = event.key;
    } else if (event.key === ",") {
      key = ".";
    } else if (event.key === "Backspace") {
      key = "back";
    }
    // Enter is left alone: on a focused key or Send it already clicks it.
    if (key) {
      event.preventDefault();
      press(key);
    }
  };

  const glyphs = layout(chars);
  const digitIn = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 30, mass: 0.8 };
  const slide = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 500, damping: 40 };

  const isSent = sent !== null;
  // One quiet line under the amount: the balance, a cap, or where it went.
  let line: { key: string; text: string } = { key: "balance", text: "" };
  if (capped) {
    line = {
      key: "cap",
      text:
        limit === max
          ? `Up to ${money(max, currency)} per transfer`
          : `Up to ${money(limit, currency)}, your balance`,
    };
  } else if (isSent) {
    line = {
      key: "sent",
      text: recipient ? `Sent to ${recipient.name}` : "Sent",
    };
  } else if (balance !== undefined) {
    line.text = `Balance ${currency}${balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  return (
    // Typing anywhere in the pad goes to the amount; the keys themselves are buttons.
    <div
      className={cn(
        "@container w-full max-w-[480px] rounded-[28px] bg-muted p-5 text-foreground",
        className
      )}
      onKeyDown={onKeyDown}
    >
      {/* Wide enough, and the keys move beside the amount. */}
      <div className="grid gap-x-6 gap-y-4 @min-[400px]:grid-cols-[minmax(0,1fr)_186px] @min-[400px]:grid-rows-[1fr_auto]">
        <div className="flex min-w-0 flex-col">
          {recipient && (
            <div className="flex items-center gap-3">
              <span
                className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-100 font-semibold text-orange-700 text-sm dark:bg-orange-500/15 dark:text-orange-300"
                style={
                  avatarColor
                    ? {
                        color: avatarColor,
                        backgroundColor: `color-mix(in oklab, ${avatarColor} 15%, transparent)`,
                      }
                    : undefined
                }
              >
                {recipient.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)}
                {recipient.avatar && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-center bg-cover"
                    style={{ backgroundImage: `url("${recipient.avatar}")` }}
                  />
                )}
              </span>
              <div className="grid min-w-0 gap-0.5">
                <p className="truncate font-semibold text-[17px] leading-tight tracking-[-0.01em]">
                  <span className="sr-only">Send to </span>
                  {recipient.name}
                </p>
                {recipient.handle && (
                  <p className="truncate text-[13px] text-muted-foreground leading-tight">
                    {recipient.handle}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="my-auto pt-6 pb-2 @min-[400px]:py-0">
            <div
              className="flex h-16 items-center justify-center @min-[400px]:justify-start"
              ref={frameRef}
            >
              <output aria-live="polite" className="sr-only">
                {isSent
                  ? `Sent ${money(sent, currency)}`
                  : money(value, currency)}
              </output>
              <motion.div
                aria-hidden="true"
                className="flex origin-center items-baseline whitespace-nowrap font-semibold text-[56px] tabular-nums leading-none tracking-[-0.035em] @min-[400px]:origin-left"
                ref={amountRef}
                style={{ scale: fit, x: shakeX }}
              >
                <span
                  className={cn(
                    "mr-0.5 transition-colors duration-200",
                    empty ? "text-foreground/25" : "text-foreground/45"
                  )}
                >
                  {currency}
                </span>
                <AnimatePresence initial={false} mode="popLayout">
                  {empty && (
                    <motion.span
                      animate={{ opacity: 1 }}
                      className="text-foreground/25"
                      exit={{ opacity: 0, transition: { duration: 0.08 } }}
                      initial={{ opacity: 0 }}
                      key="placeholder"
                      transition={{ duration: 0.15 }}
                    >
                      0
                    </motion.span>
                  )}
                  {glyphs.map((glyph) => (
                    <motion.span
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      className={cn(
                        "inline-block",
                        glyph.kind === "ghost" && "text-foreground/25",
                        glyph.kind === "sep" && "text-foreground/45"
                      )}
                      exit={{
                        opacity: 0,
                        y: 18,
                        filter: "blur(2px)",
                        transition: { duration: 0.14, ease: EASE_OUT },
                      }}
                      initial={{ opacity: 0, y: -22, filter: "blur(2px)" }}
                      key={glyph.key}
                      layout="position"
                      transition={{
                        default: digitIn,
                        layout: slide,
                        filter: { duration: 0.16 },
                      }}
                    >
                      {glyph.char}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </motion.div>
            </div>

            <div className="relative mt-1 h-5 overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_82%,transparent)] text-center text-[13px] text-muted-foreground leading-5 @min-[400px]:text-left">
              <AnimatePresence initial={false}>
                <motion.p
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "absolute inset-x-0 top-0 truncate tabular-nums",
                    capped && "text-red-600 dark:text-red-400"
                  )}
                  exit={{ opacity: 0, y: -20 }}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  key={line.key}
                  style={capped ? { color: errorColor } : undefined}
                  transition={reduceMotion ? STILL : ROLL}
                >
                  {line.text}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          {presets.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 @min-[400px]:justify-start">
              {presets.map((amount) => (
                <button
                  className={cn(
                    "h-8 cursor-pointer rounded-full bg-foreground/[.06] px-3 font-medium text-[13px] tabular-nums transition-[background-color,scale] duration-150 hover:bg-foreground/[.09] active:scale-[.96] motion-reduce:active:scale-100",
                    FOCUS
                  )}
                  key={amount}
                  onClick={() => preset(amount)}
                  type="button"
                >
                  {money(amount, currency)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-0.5 @min-[400px]:col-start-2 @min-[400px]:row-span-2 @min-[400px]:row-start-1">
          {KEYS.map((key) => (
            <button
              aria-label={KEY_LABELS[key] ?? key}
              className="group/key grid h-[60px] cursor-pointer touch-manipulation select-none place-items-center rounded-full font-medium text-2xl tabular-nums focus-visible:outline-2 focus-visible:outline-foreground/80 focus-visible:-outline-offset-2"
              key={key}
              onClick={() => {
                if (key === "back" && held.current) {
                  held.current = false;
                  return;
                }
                press(key);
              }}
              {...(key === "back" && {
                onPointerDown: startHold,
                onPointerUp: endHold,
                onPointerCancel: endHold,
                onPointerLeave: () => {
                  endHold();
                  held.current = false;
                },
              })}
              type="button"
            >
              <span
                className={cn(
                  "grid size-14 place-items-center rounded-full",
                  "[transition:background-color_.25s_ease-out,scale_.3s_cubic-bezier(.23,1,.32,1)] group-hover/key:bg-foreground/[.05]",
                  "group-active/key:scale-[.92] group-active/key:bg-foreground/[.12] group-active/key:[transition-duration:0s,.1s] motion-reduce:group-active/key:scale-100"
                )}
              >
                {key === "back" ? (
                  <Delete
                    aria-hidden
                    className="size-6 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                ) : (
                  key
                )}
              </span>
            </button>
          ))}
        </div>

        <button
          aria-disabled={empty}
          aria-label={
            isSent
              ? `Sent ${money(sent, currency)}`
              : `Send ${empty ? "" : money(value, currency)}`.trim()
          }
          className={cn(
            "relative flex h-11 cursor-pointer justify-center rounded-full font-semibold text-[15px] tracking-[-0.01em] transition-[scale] duration-200 ease-out active:scale-[.97] motion-reduce:active:scale-100 @min-[400px]:justify-start",
            FOCUS
          )}
          data-send=""
          onClick={send}
          type="button"
        >
          {/* The pill itself: it folds into a circle around the tick. */}
          <motion.span
            animate={{ width: isSent ? 44 : "100%" }}
            aria-hidden="true"
            className={cn(
              "relative grid h-11 place-items-center overflow-hidden rounded-full transition-colors duration-200 ease-out",
              isSent &&
                "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950",
              !isSent && empty && "bg-foreground/[.06] text-muted-foreground",
              !(isSent || empty) && "bg-foreground text-background"
            )}
            initial={false}
            style={
              isSent && successColor
                ? ({
                    "--sent": successColor,
                    backgroundColor: "var(--sent)",
                    // Black or white, whichever reads on the chosen colour.
                    color:
                      "oklch(from var(--sent) clamp(0, (0.7 - l) * 1000, 1) 0 0)",
                  } as CSSProperties)
                : undefined
            }
            transition={reduceMotion ? STILL : MORPH}
          >
            <AnimatePresence initial={false}>
              {isSent ? (
                <motion.svg
                  animate={{ scale: 1, opacity: 1 }}
                  className="col-start-1 row-start-1 size-5"
                  exit={{ scale: 0.4, opacity: 0 }}
                  fill="none"
                  initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
                  key="sent"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  transition={reduceMotion ? STILL : { ...POP, delay: 0.09 }}
                  viewBox="0 0 20 20"
                >
                  <motion.path
                    animate={{ pathLength: 1 }}
                    d="m4.5 10.5 3.7 3.7 7.3-8"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    transition={
                      reduceMotion
                        ? STILL
                        : { duration: 0.3, delay: 0.12, ease: EASE_OUT }
                    }
                  />
                </motion.svg>
              ) : (
                <motion.span
                  animate={{ y: 0, opacity: 1 }}
                  className="col-start-1 row-start-1"
                  exit={{ y: -20, opacity: 0 }}
                  initial={reduceMotion ? false : { y: 20, opacity: 0 }}
                  key="send"
                  transition={reduceMotion ? STILL : ROLL}
                >
                  Send
                </motion.span>
              )}
            </AnimatePresence>
          </motion.span>
        </button>
      </div>
    </div>
  );
}
