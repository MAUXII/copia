"use client";

// Based on Currency Transfer by Kokonut UI (https://kokonutui.com/docs/cards/currency-transfer), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { CheckIcon, CopyIcon, RotateCcwIcon, XIcon } from "lucide-react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type TransferStatus = "processing" | "completed" | "failed";

export interface TransferAccount {
  /** Amount sent from / received into this account. */
  amount: number;
  /** ISO currency code, e.g. "USD". */
  currency: string;
  /** Short symbol, e.g. "$". Defaults to the currency's own symbol. */
  symbol?: string;
  /** Bank or account name, e.g. "Chase Bank". */
  bank: string;
  /** Last digits of the account number, shown masked. */
  last4?: string;
  /** Account holder, shown on the receiving side, e.g. "Lena Fischer". */
  name?: string;
  /** Picture of the holder, shown over the initials on the receiving side. */
  avatar?: string;
}

export interface CurrencyTransferProps {
  /** Sending account and amount. */
  from: TransferAccount;
  /** Receiving account and amount. Its `name` labels the card. */
  to: TransferAccount;
  /** Units of `to.currency` per one unit of `from.currency`. Left out, worked out from the two amounts. */
  rate?: number;
  /** Transaction reference, copyable from a footer. No footer without it or `timestamp`. */
  txnId?: string;
  /** When the rate was locked, e.g. "10:45 AM". */
  timestamp?: string;
  /**
   * Controlled status. While "processing" the steps run up to the last
   * one and wait there. Leave unset for a demo that completes on its own.
   */
  status?: TransferStatus;
  /** BCP 47 locale for amounts, symbols and the rate. */
  locale?: string;
  /** Shows a Retry button when the transfer has failed. */
  onRetry?: () => void;
  /** Lists all four steps with their details, in place of the live line and the track. */
  showSteps?: boolean;
  /** Shows the status as a pill next to the name. */
  showBadge?: boolean;
  /** Finished steps, the track and the spinner. Left out, the theme's foreground. */
  accentColor?: string;
  /** The tick on a finished step. Left out, the theme's background. */
  accentTextColor?: string;
  /** Everything that says it arrived, and the copied tick. Left out, an emerald for each theme. */
  successColor?: string;
  /** Everything that says it failed. Left out, a red for each theme. */
  errorColor?: string;
  /** Extra classes for the root element. */
  className?: string;
}

const EASE_OUT_CSS = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT_CSS = "cubic-bezier(0.77, 0, 0.175, 1)";
// Each step takes this long in the demo, and while processing.
const STEP_MS = 1100;
// Steps done at first render: the payment has already been taken.
const FIRST_DONE = 1;
// While processing, the run waits on the last step (arrival).
const WAIT_AT = 3;
const DIGIT_STAGGER_MS = 30;
// Longer than a UI transition on purpose: it is the one moment the card
// explains (the money changing currency), and it happens once.
const DIGIT_ROLL_MS = 550;
// How long the rail takes to reach the next step; that step's spinner
// waits for it, so progress reads as flowing down the line.
const RAIL_MS = 350;
const COPIED_MS = 1500;
const SOFT = { type: "spring", stiffness: 260, damping: 24 } as const; // a segment filling
const TRIP = { type: "spring", stiffness: 170, damping: 20 } as const; // the tick to the picture
const POP = { type: "spring", stiffness: 520, damping: 16 } as const; // a landing
const ROLL = { type: "spring", stiffness: 420, damping: 32 } as const; // the live line
const STILL = { duration: 0 } as const;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";
const NOT_LETTER = /[^\p{L}]+/u;

/** Decimals the currency is written with: 2 for USD, 0 for JPY. */
function decimalsOf(currency: string) {
  try {
    return (
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    // Not an ISO 4217 code.
    return 2;
  }
}

const amountOf = (account: TransferAccount, locale: string) =>
  formatNumber(account.amount, locale, decimalsOf(account.currency));

function formatNumber(value: number, locale: string, digits: number) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function getCurrencySymbol(currency: string, locale: string) {
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return (
      parts.find((part) => part.type === "currency")?.value ??
      currency.charAt(0)
    );
  } catch {
    // Not an ISO 4217 code.
    return currency.charAt(0);
  }
}

const symbolOf = (account: TransferAccount, locale: string) =>
  account.symbol ?? getCurrencySymbol(account.currency, locale);

const initialsOf = (name: string) =>
  name
    .split(NOT_LETTER)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

/**
 * An odometer: each digit is a 0-9 strip in a one-digit window, moved with
 * translateY. Columns are keyed from the right so a changing length keeps
 * them aligned, and the right-most column moves first.
 */
function RollingNumber({ value }: { value: string }) {
  const chars = Array.from(value);
  return (
    <span aria-hidden="true" className="inline-flex select-none tabular-nums">
      {chars.map((char, index) => {
        const fromRight = chars.length - index;
        const digit = Number.parseInt(char, 10);
        if (Number.isNaN(digit)) {
          return <span key={`s-${fromRight}`}>{char}</span>;
        }
        return (
          <span
            className={cn("relative inline-block h-[1lh] overflow-hidden", FADED)}
            key={`d-${fromRight}`}
          >
            {/* Sizes the window to one digit. */}
            <span className="invisible">0</span>
            <span
              // Reduced motion is handled in CSS, so the server and the
              // client render the same markup.
              className="absolute inset-x-0 top-0 flex flex-col motion-reduce:transition-none!"
              style={{
                transform: `translateY(${-digit * 10}%)`,
                transition: `transform ${DIGIT_ROLL_MS}ms ${EASE_OUT_CSS} ${(fromRight - 1) * DIGIT_STAGGER_MS}ms`,
              }}
            >
              {"0123456789".split("").map((n) => (
                <span className="h-[1lh]" key={n}>
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Two symbols that crossfade. One closes as the other opens, so the visible one
 * always starts at the left edge and the digits slide to meet it.
 */
function SwapSymbol({
  from,
  to,
  showTo,
}: {
  from: string;
  to: string;
  showTo: boolean;
}) {
  return (
    <span aria-hidden="true" className="inline-flex">
      {[from, to].map((symbol, index) => {
        const shown = (index === 1) === showTo;
        return (
          <span
            className={cn(
              "inline-grid transition-[grid-template-columns,opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity]",
              shown ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0 blur-[3px]"
            )}
            key={index}
          >
            <span className="min-w-0 overflow-x-clip">{symbol}</span>
          </span>
        );
      })}
    </span>
  );
}

type StepState = "done" | "active" | "pending" | "failed";

const FADED =
  "[mask-image:linear-gradient(transparent,#000_18%,#000_82%,transparent)]";

type Colors = Pick<
  CurrencyTransferProps,
  "accentColor" | "accentTextColor" | "successColor" | "errorColor"
>;

function StepNode({ state, colors }: { state: StepState; colors: Colors }) {
  const fill =
    state === "done"
      ? colors.accentColor
      : state === "failed"
        ? colors.errorColor
        : undefined;
  return (
    <span className="relative flex size-5 shrink-0 items-center justify-center">
      {/* Pending: an empty ring. Active: the ring with a turning arc. */}
      <span
        className={cn(
          "absolute inset-0 rounded-full border-[1.5px] transition-colors duration-200 ease-out",
          (state === "pending" || state === "active") &&
            "border-foreground/15",
          state === "done" &&
            "border-foreground bg-foreground",
          state === "failed" && "border-red-500 bg-red-500"
        )}
        style={{ borderColor: fill, backgroundColor: fill }}
      />
      {state === "active" && (
        // Fades in once the rail has arrived, then turns. A quick turn
        // reads as fast progress; reduced motion keeps the still arc.
        <span
          className="absolute inset-0 animate-[copia-ct-in_200ms_ease-out_both] motion-reduce:animate-none"
          style={{ animationDelay: `${RAIL_MS - 100}ms` }}
        >
          <svg
            aria-hidden="true"
            className="size-full animate-spin text-foreground [animation-duration:750ms] motion-reduce:animate-none"
            fill="none"
            style={{ color: colors.accentColor }}
            viewBox="0 0 20 20"
          >
            <path
              d="M10 1.25A8.75 8.75 0 0 1 18.75 10"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.5"
            />
          </svg>
        </span>
      )}
      {state === "done" && (
        <svg
          aria-hidden="true"
          className="relative size-3 text-background"
          fill="none"
          style={{ color: colors.accentTextColor }}
          viewBox="0 0 12 12"
        >
          {/* The tick draws once, as the step finishes. */}
          <path
            className="animate-[copia-ct-draw_300ms_cubic-bezier(0.23,1,0.32,1)_both] motion-reduce:animate-none"
            d="M2.5 6.25 5 8.5l4.5-5"
            pathLength={1}
            stroke="currentColor"
            strokeDasharray="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.75"
          />
        </svg>
      )}
      {state === "failed" && (
        <XIcon
          aria-hidden="true"
          className="relative size-3 text-white"
          strokeWidth={3}
        />
      )}
    </span>
  );
}

/** The reference, with a copy button that confirms in place. */
function TxnId({ id, successColor }: { id: string; successColor?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const icon =
    "col-start-1 row-start-1 size-3 transition-[opacity,filter] duration-150 ease-out";
  return (
    <button
      aria-label={copied ? "Reference copied" : `Copy reference ${id}`}
      className="-mx-1.5 -my-1 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 cursor-pointer text-muted-foreground tabular-nums transition-colors duration-150 hover:bg-foreground/[.06] hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground/80"
      onClick={() => {
        navigator.clipboard
          ?.writeText(id)
          .then(() => setCopied(true))
          .catch(() => {
            // Clipboard blocked (permissions, insecure origin): no tick.
          });
      }}
      type="button"
    >
      {id}
      <span aria-hidden="true" className="grid size-3 place-items-center">
        <CopyIcon
          className={cn(icon, copied ? "opacity-0 blur-[2px]" : "opacity-60")}
        />
        <CheckIcon
          className={cn(
            icon,
            "text-emerald-600 dark:text-emerald-400",
            copied ? "opacity-100" : "opacity-0 blur-[2px]"
          )}
          strokeWidth={3}
          style={{ color: successColor }}
        />
      </span>
    </button>
  );
}

const STATUSES: TransferStatus[] = ["processing", "completed", "failed"];

const PILL: Record<TransferStatus, { label: string; className: string }> = {
  processing: {
    label: "In progress",
    className: "bg-foreground/[.06] text-muted-foreground",
  },
  completed: {
    label: "Arrived",
    className:
      "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
  },
  failed: {
    label: "Failed",
    className:
      "bg-red-500/10 text-red-700 dark:bg-red-400/10 dark:text-red-300",
  },
};

/**
 * Steps done so far. Runs a step at a time while processing and waits on
 * the last one; a fresh "processing" (a retry) starts over.
 */
function useProgress(status: TransferStatus) {
  const [progress, setProgress] = useState(FIRST_DONE);
  const [runFor, setRunFor] = useState(status);
  if (runFor !== status) {
    setRunFor(status);
    if (status === "processing") {
      setProgress(FIRST_DONE);
    }
  }
  useEffect(() => {
    if (status !== "processing" || progress >= WAIT_AT) {
      return;
    }
    const timer = setTimeout(() => setProgress((p) => p + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [status, progress]);
  return status === "completed" ? 4 : progress;
}

/** The step's title: the next one rolls in from below as the last one leaves on top. */
function LiveLine({ text, reduce }: { text: string; reduce: boolean }) {
  return (
    <span className={cn("relative block h-6 min-w-0 flex-1 overflow-hidden", FADED)}>
      <AnimatePresence initial={false}>
        <motion.span
          animate={{ y: 0, opacity: 1 }}
          className="absolute inset-x-0 top-0 block truncate leading-6"
          exit={{ y: -24, opacity: 0 }}
          initial={reduce ? false : { y: 24, opacity: 0 }}
          key={text}
          transition={reduce ? STILL : ROLL}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** One of the four segments. It fills, and swells for a moment when it is done. */
function Segment({
  index,
  state,
  status,
  colors,
  reduce,
}: {
  index: number;
  state: StepState;
  status: TransferStatus;
  colors: Colors;
  reduce: boolean;
}) {
  const swell = useMotionValue(1);
  const was = useRef({ state, status });
  useEffect(() => {
    const before = was.current;
    was.current = { state, status };
    const ended = status !== "processing" && before.status !== status;
    const filled = state === "done" && before.state !== "done";
    if (reduce || !(ended || filled)) {
      return;
    }
    // On arrival the swell runs back along the track, from the last segment.
    const delay = status === "completed" ? (3 - index) * 0.06 : 0;
    animate(swell, 1, { ...POP, velocity: 34, delay });
  }, [state, status, index, reduce, swell]);

  const fill = { done: 1, active: 0.3, pending: 0, failed: 1 }[state];
  const color =
    status === "completed"
      ? colors.successColor
      : state === "failed"
        ? colors.errorColor
        : colors.accentColor;
  return (
    <motion.span
      className="relative h-1 flex-1 overflow-hidden rounded-full bg-foreground/[.09]"
      style={{ scaleY: swell }}
    >
      <motion.span
        animate={{ scaleX: fill }}
        className={cn(
          "absolute inset-0 origin-left rounded-full transition-[background-color,opacity] duration-300 ease-out",
          status === "completed" && "bg-emerald-600 dark:bg-emerald-400",
          state === "failed" && "bg-red-500",
          status !== "completed" && state !== "failed" && "bg-foreground",
          // The money went back: what was done no longer counts.
          status === "failed" && state === "done" && "opacity-30"
        )}
        initial={false}
        style={{ backgroundColor: color }}
        transition={reduce ? STILL : SOFT}
      />
    </motion.span>
  );
}

/**
 * A transfer tracker. The amount rolls into the other currency while a live line and a track of four
 * segments say where the money is. When it arrives, the tick travels up to the recipient's picture.
 * Click the rate to read it the other way round.
 */
export function CurrencyTransfer({
  from,
  to,
  rate = to.amount / from.amount,
  txnId,
  timestamp,
  status,
  locale = "en-US",
  onRetry,
  showSteps = false,
  showBadge = false,
  accentColor,
  accentTextColor,
  successColor,
  errorColor,
  className,
}: CurrencyTransferProps) {
  const isControlled = status !== undefined;
  const [demoStatus, setDemoStatus] = useState<TransferStatus>("processing");
  const current = status ?? demoStatus;
  const done = useProgress(current);
  const [reversed, setReversed] = useState(false);
  const colors = { accentColor, accentTextColor, successColor, errorColor };

  // Demo only: once the run reaches the last step, the money arrives.
  useEffect(() => {
    if (isControlled || current !== "processing" || done < WAIT_AT) {
      return;
    }
    const timer = setTimeout(() => setDemoStatus("completed"), STEP_MS);
    return () => clearTimeout(timer);
  }, [isControlled, current, done]);

  const reduce = !!useReducedMotion();
  const id = useId();
  // A failed transfer is refunded, so the amount rolls back.
  const converted = done >= 2 && current !== "failed";
  const shown = converted ? to : from;
  const recipient = to.name ?? to.bank;
  const toAccount = `${to.bank}${to.last4 ? ` ••${to.last4}` : ""}`;
  const fromAccount = `${from.bank}${from.last4 ? ` ••${from.last4}` : ""}`;
  const rateText = reversed
    ? `1 ${to.currency} = ${formatNumber(1 / rate, locale, 4)} ${from.currency}`
    : `1 ${from.currency} = ${formatNumber(rate, locale, 4)} ${to.currency}`;
  const pillColor =
    current === "completed"
      ? successColor
      : current === "failed"
        ? errorColor
        : undefined;
  const arrived = current === "completed";

  const steps = [
    { id: "paid", title: "Payment received", detail: `From ${fromAccount}` },
    { id: "converted", title: `Converted to ${to.currency}`, detail: rateText },
    { id: "sent", title: `Sent to ${to.bank}`, detail: toAccount },
    {
      id: "arrived",
      title: arrived ? "Arrived" : "Arriving",
      detail: arrived
        ? `${recipient} can use it now`
        : "Usually within a minute",
    },
  ];

  const live =
    current === "failed"
      ? "Failed and refunded"
      : [
          "Receiving payment",
          `Converting to ${to.currency}`,
          `Sending to ${to.bank}`,
          "Arriving",
          "Arrived",
        ][done];

  const stateOf = (index: number): StepState => {
    if (index < done) {
      return "done";
    }
    if (index === done) {
      return current === "failed" ? "failed" : "active";
    }
    return "pending";
  };

  const node = (state: StepState) => (
    <motion.span
      className={cn(
        "flex rounded-full",
        state === "done" && "shadow-[0_0_0_3px_var(--muted)]"
      )}
      // Only the spinner and the tick travel; a cross pops where it is.
      layoutId={state === "failed" ? undefined : `${id}-node`}
      transition={reduce ? STILL : TRIP}
    >
      <StepNode
        colors={
          arrived
            ? { ...colors, accentColor: successColor ?? "var(--ct-arrived)" }
            : colors
        }
        state={state}
      />
    </motion.span>
  );

  const rateButton = (
    <button
      aria-label={`${rateText}. Show the rate the other way round`}
      className={cn(
        "-mx-1 cursor-pointer rounded-md px-1 text-left tabular-nums transition-colors duration-150 hover:text-foreground",
        FOCUS
      )}
      onClick={() => setReversed((r) => !r)}
      type="button"
    >
      <span
        className="block animate-[copia-ct-in_200ms_ease-out_both] motion-reduce:animate-none"
        key={rateText}
      >
        {rateText}
      </span>
    </button>
  );

  const retryButton = (
    <button
      className={cn(
        "flex h-11 cursor-pointer items-center gap-2 rounded-full bg-foreground px-5 font-semibold text-[15px] text-background tracking-[-0.01em] transition-[scale] duration-200 ease-out active:scale-[.97] motion-reduce:active:scale-100",
        FOCUS
      )}
      onClick={onRetry}
      type="button"
    >
      <RotateCcwIcon aria-hidden="true" className="size-4" strokeWidth={2.5} />
      Retry
    </button>
  );

  return (
    <div
      className={cn(
        "relative w-[340px] max-w-full rounded-[28px] bg-muted p-5 text-foreground [--ct-arrived:var(--color-emerald-600)] dark:[--ct-arrived:var(--color-emerald-400)]",
        className
      )}
    >
      {/* Tick draw and text blur-in; prefixed so they cannot clash with app
          CSS, and hoisted once however many cards are on the page. */}
      <style href="copia-currency-transfer" precedence="default">
        {
          "@keyframes copia-ct-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes copia-ct-in{from{opacity:0;filter:blur(2px)}}"
        }
      </style>
      <output aria-live="polite" className="sr-only">
        {arrived &&
          `Transfer arrived. ${amountOf(to, locale)} ${to.currency} to ${recipient}.`}
        {current === "failed" && `Transfer failed. Refunded to ${fromAccount}.`}
        {current === "processing" && steps[done - 1].title}
      </output>

      {/* Who it's for. The tick lands on the picture when the money does. */}
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          <motion.span
            animate={{ scale: arrived ? [1, 1.1, 1] : 1 }}
            aria-hidden="true"
            className="relative flex size-11 items-center justify-center overflow-hidden rounded-full bg-foreground/[.09] font-semibold text-sm"
            initial={false}
            transition={
              reduce
                ? STILL
                : { delay: 0.3, duration: 0.45, times: [0, 0.35, 1] }
            }
          >
            {initialsOf(recipient)}
            {to.avatar ? (
              <span
                className="absolute inset-0 rounded-full bg-center bg-cover"
                style={{ backgroundImage: `url(${JSON.stringify(to.avatar)})` }}
              />
            ) : null}
          </motion.span>
          {arrived && (
            <span
              aria-hidden="true"
              className="absolute -right-1.5 -bottom-1.5 rounded-full"
            >
              {node("done")}
            </span>
          )}
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <p className="truncate font-semibold text-[17px] leading-tight tracking-[-0.01em]">
            {recipient}
          </p>
          <p className="truncate text-[13px] text-muted-foreground leading-tight">
            {toAccount}
          </p>
        </div>
        {/* Every label sits in one cell, so the pill keeps its width and
            the words crossfade instead of snapping. */}
        {showBadge && (
          <span
            className={cn(
              "inline-grid h-7 shrink-0 items-center rounded-full px-2.5 font-medium text-xs transition-colors duration-200 ease-out",
              PILL[current].className
            )}
            style={
              pillColor
                ? {
                    color: pillColor,
                    backgroundColor: `color-mix(in srgb, ${pillColor} 10%, transparent)`,
                  }
                : undefined
            }
          >
            {STATUSES.map((key) => (
              <span
                aria-hidden={key !== current}
                className={cn(
                  "col-start-1 row-start-1 text-center transition-[opacity,filter] duration-200 ease-out motion-reduce:transition-[opacity]",
                  key === current ? "opacity-100" : "opacity-0 blur-[2px]"
                )}
                key={key}
              >
                {PILL[key].label}
              </span>
            ))}
          </span>
        )}
      </div>

      {/* The amount converts in place once the conversion step is done. */}
      <div className="mt-5">
        <p className="font-semibold text-[48px] leading-[56px] tracking-[-0.035em]">
          <span className="sr-only">
            {amountOf(shown, locale)} {shown.currency}
          </span>
          <SwapSymbol
            from={symbolOf(from, locale)}
            showTo={converted}
            to={symbolOf(to, locale)}
          />
          <RollingNumber value={amountOf(shown, locale)} />
        </p>
        <div className="mt-0.5 text-[13px] text-muted-foreground tabular-nums leading-5">
          {showSteps
            ? `${amountOf(from, locale)} ${from.currency} sent · ${amountOf(to, locale)} ${to.currency} received`
            : rateButton}
        </div>
      </div>

      {showSteps ? (
        <ol className="mt-6">
          {steps.map((step, index) => {
            const state = stateOf(index);
            const last = index === steps.length - 1;
            return (
              <li className="flex gap-3" key={step.id}>
                <div className="flex flex-col items-center">
                  <StepNode colors={colors} state={state} />
                  {!last && (
                    // When a step finishes, the rail runs down to the next one.
                    <span className="relative my-1 w-[1.5px] flex-1 overflow-hidden rounded-full bg-foreground/[.09]">
                      <span
                        className={cn(
                          "absolute inset-0 origin-top bg-foreground transition-[scale] motion-reduce:transition-none",
                          index < done ? "scale-y-100" : "scale-y-0"
                        )}
                        style={{
                          backgroundColor: accentColor,
                          transitionDuration: `${RAIL_MS}ms`,
                          transitionTimingFunction: EASE_IN_OUT_CSS,
                        }}
                      />
                    </span>
                  )}
                </div>
                <div className={cn("min-w-0 flex-1", !last && "pb-4")}>
                  <p
                    className={cn(
                      "font-medium text-sm leading-5 transition-colors duration-200 ease-out",
                      state === "pending"
                        ? "text-muted-foreground/70"
                        : "text-foreground",
                      state === "failed" && "text-red-600 dark:text-red-400"
                    )}
                    style={{ color: state === "failed" ? errorColor : undefined }}
                  >
                    {/* Keyed, so changed words blur in rather than snap. */}
                    <span
                      className="block animate-[copia-ct-in_200ms_ease-out_both] motion-reduce:animate-none"
                      key={state === "failed" ? "failed" : step.title}
                    >
                      {state === "failed" ? "Couldn't complete" : step.title}
                    </span>
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-[13px] tabular-nums transition-colors duration-200 ease-out",
                      state === "pending"
                        ? "text-muted-foreground/70"
                        : "text-muted-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "block",
                        // The rate blurs in inside its own button.
                        (state === "failed" || step.id !== "converted") &&
                          "animate-[copia-ct-in_200ms_ease-out_both] motion-reduce:animate-none"
                      )}
                      key={state === "failed" ? "failed" : step.id === "converted" ? "rate" : step.detail}
                    >
                      {state === "failed" ? (
                        `Refunded to ${fromAccount}`
                      ) : step.id === "converted" ? (
                        rateButton
                      ) : (
                        step.detail
                      )}
                    </span>
                  </p>
                  {state === "failed" && onRetry && (
                    <div className="mt-2">{retryButton}</div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <>
          <div aria-hidden="true" className="mt-5 flex gap-1.5">
            {steps.map((step, index) => (
              <Segment
                colors={colors}
                index={index}
                key={step.id}
                reduce={reduce}
                state={stateOf(index)}
                status={current}
              />
            ))}
          </div>
          <div className="mt-2.5 -mb-1 flex h-11 items-center font-medium text-[15px] tracking-[-0.01em]">
            <span aria-hidden="true" className="flex min-w-0 flex-1 items-center">
              {!arrived && (
                <motion.span
                  className="mr-2.5"
                  key={current === "failed" ? "failed" : "active"}
                  animate={{ scale: 1 }}
                  initial={reduce || current !== "failed" ? false : { scale: 0.4 }}
                  transition={POP}
                >
                  {node(current === "failed" ? "failed" : "active")}
                </motion.span>
              )}
              <motion.span
                className="flex min-w-0 flex-1"
                layout={reduce ? false : "position"}
                transition={SOFT}
              >
                <LiveLine reduce={reduce} text={live} />
              </motion.span>
            </span>
            <AnimatePresence initial={false}>
              {current === "failed" && onRetry && (
                <motion.span
                  animate={{ scale: 1, opacity: 1 }}
                  className="origin-right"
                  exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.12 } }}
                  initial={reduce ? false : { scale: 0.7, opacity: 0 }}
                  transition={reduce ? STILL : { ...POP, delay: 0.12 }}
                >
                  {retryButton}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </>
      )}

      {txnId || timestamp ? (
        <div className="mt-4 flex items-center justify-between text-[13px]">
          {txnId ? <TxnId id={txnId} successColor={successColor} /> : null}
          {timestamp ? (
            <span className="text-muted-foreground">
              Rate locked {timestamp}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
