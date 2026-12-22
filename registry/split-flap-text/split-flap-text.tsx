"use client";

// Based on Split Flap Text by Kokonut UI (https://kokonutui.com/docs/texts/split-flap-text), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import {
  type CSSProperties,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

/** The order the flaps are printed in. A tile can only flip forward. */
const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-/&!?";
/** One flap falling, in ms. Quick, so long trips round the drum still feel brisk. */
const FLIP = 56;
/** Tiles start a beat apart, left to right. */
const STAGGER = 40;

export interface SplitFlapTextProps {
  /** Show this text. Leave out to cycle through `words`. */
  text?: string;
  /** Lines to cycle through when `text` isn't set. */
  words?: string[];
  /** Time each word stays up, in ms. */
  interval?: number;
  /** Tiles always shown, so the board doesn't change width. Defaults to the longest word. */
  length?: number;
  /**
   * The characters printed on the drum, in flipping order. Add accents or
   * symbols, or shorten it for quicker trips. Anything not on it shows blank.
   */
  charset?: string;
  /** Colour of the flaps. */
  tileColor?: string;
  /** Colour of the letters. */
  textColor?: string;
  /** Classes for the whole board. Set the font size here. */
  className?: string;
  /** Classes for each tile, to recolor the board. */
  tileClassName?: string;
}

/** The drum's characters: a blank is always there, and repeats would trap it in a loop. */
const toDrum = (charset: string) => [
  ...new Set(charset.includes(" ") ? charset : ` ${charset}`),
];

/** Characters as the drum can show them: as typed, else in capitals, else blank. */
const clean = (value: string, drum: string[]) =>
  [...value]
    .flatMap((c) => (drum.includes(c) ? c : [...c.toUpperCase()]))
    .map((c) => (drum.includes(c) ? c : " "));

/** Real boards print wide letters narrower so they fit the flap. */
const CONDENSE: Record<string, number> = { W: 0.72, M: 0.82, "&": 0.9 };

function Half({
  char,
  half,
  className,
  ref,
  style,
}: {
  char: string;
  half: "top" | "bottom";
  className?: string;
  ref?: Ref<HTMLSpanElement>;
  style?: CSSProperties;
}) {
  return (
    <span
      className={cn(
        "backface-hidden absolute inset-x-0 h-1/2 overflow-hidden bg-inherit",
        half === "top"
          ? "top-0 rounded-t-[0.12em]"
          : "bottom-0 rounded-b-[0.12em]",
        className
      )}
      ref={ref}
      style={style}
    >
      <span
        className={cn(
          "absolute inset-x-0 flex h-[200%] items-center justify-center",
          half === "top" ? "top-0" : "bottom-0"
        )}
      >
        <span style={{ transform: CONDENSE[char] ? `scaleX(${CONDENSE[char]})` : undefined }}>
          {char}
        </span>
      </span>
    </span>
  );
}

interface Flip {
  id: number;
  from: string;
  to: string;
}

function Tile({
  target,
  drum,
  delay,
  reduceMotion,
  className,
}: {
  target: string;
  drum: string[];
  delay: number;
  reduceMotion: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(target);
  const [flip, setFlip] = useState<Flip | null>(null);
  const shownRef = useRef(target);
  // Keeps counting across targets, so every flip mounts fresh flaps.
  const idRef = useRef(0);
  const topRef = useRef<HTMLSpanElement>(null);
  const bottomRef = useRef<HTMLSpanElement>(null);
  const shadeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (reduceMotion) {
      shownRef.current = target;
      setShown(target);
      setFlip(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    // Step through the drum one flap at a time until the target is up.
    const step = () => {
      const from = shownRef.current;
      if (from === target) {
        setShown(target);
        setFlip(null);
        return;
      }
      const to = drum[(drum.indexOf(from) + 1) % drum.length];
      idRef.current += 1;
      setFlip({ id: idRef.current, from, to });
      // The flap is on its way: if the target changes now, carry on from here
      // instead of flipping the same letter twice.
      shownRef.current = to;
      timer = setTimeout(() => {
        setShown(to);
        step();
      }, FLIP);
    };
    timer = setTimeout(step, delay);
    return () => clearTimeout(timer);
  }, [target, drum, delay, reduceMotion]);

  // The top flap falls on its hinge, the bottom of the next letter lands,
  // and the lower half darkens for a moment under the falling flap.
  useLayoutEffect(() => {
    if (!flip) {
      return;
    }
    const half = FLIP / 2;
    topRef.current?.animate(
      [{ transform: "rotateX(0deg)" }, { transform: "rotateX(-90deg)" }],
      {
        duration: half,
        easing: "cubic-bezier(0.5, 0, 0.9, 0.6)",
        fill: "forwards",
      }
    );
    bottomRef.current?.animate(
      [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }],
      {
        duration: half,
        delay: half,
        easing: "cubic-bezier(0.2, 0.6, 0.3, 1)",
        fill: "both",
      }
    );
    shadeRef.current?.animate(
      [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }],
      {
        duration: FLIP,
        easing: "linear",
      }
    );
  }, [flip]);

  const front = flip ? flip.to : shown;
  const back = flip ? flip.from : shown;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-block h-[1.15em] w-[0.72em] rounded-[0.12em] bg-(color:--flap-tile) text-(color:--flap-text) shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)] [perspective:5em]",
        className
      )}
    >
      {/* Still halves: the next letter's top, the old letter's bottom. */}
      <Half char={front} half="top" />
      <Half char={back} half="bottom" />
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 rounded-b-[0.12em] bg-black/50 opacity-0"
        ref={shadeRef}
      />
      {flip && (
        <>
          <Half
            char={flip.from}
            half="top"
            key={`t-${flip.id}`}
            ref={topRef}
            style={{ transformOrigin: "50% 100%" }}
          />
          <Half
            char={flip.to}
            half="bottom"
            key={`b-${flip.id}`}
            ref={bottomRef}
            style={{ transformOrigin: "50% 0%", transform: "rotateX(90deg)" }}
          />
        </>
      )}
      {/* The hinge. */}
      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-[0.04em] -translate-y-1/2 bg-black/70" />
    </span>
  );
}

/**
 * Departure-board lettering. Each tile flips through its drum only as far
 * as its new letter, the tiles start a beat apart, and the flaps fall on a
 * real hinge with the half below darkening under them.
 */
export function SplitFlapText({
  text,
  words = ["NOW BOARDING", "GATE 12", "ON TIME", "LAST CALL"],
  interval = 3800,
  length,
  charset = CHARSET,
  tileColor = "#18181b",
  textColor = "#fafafa",
  className,
  tileClassName,
}: SplitFlapTextProps) {
  const drum = useMemo(() => toDrum(charset), [charset]);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);
    const onChange = () => setReduceMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (text !== undefined || words.length < 2) {
      return;
    }
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % words.length),
      interval
    );
    return () => window.clearInterval(id);
  }, [text, words.length, interval]);

  const value = clean(text ?? words[index % words.length] ?? "", drum);
  const size =
    length ??
    Math.max(
      value.length,
      ...(text === undefined ? words.map((w) => clean(w, drum).length) : [0])
    );
  const padded = [
    ...value,
    ...Array<string>(Math.max(0, size - value.length)).fill(" "),
  ];

  return (
    <span
      className={cn(
        "relative inline-flex gap-[0.08em] font-semibold text-3xl tabular-nums leading-none sm:text-5xl",
        className
      )}
      style={
        { "--flap-tile": tileColor, "--flap-text": textColor } as CSSProperties
      }
    >
      {/* Only announce text the app sets; a board cycling on its own would
          talk over the reader every few seconds. */}
      <span
        aria-live={text === undefined ? "off" : "polite"}
        className="sr-only"
      >
        {value.join("")}
      </span>
      {padded.map((char, i) => (
        <Tile
          className={tileClassName}
          delay={i * STAGGER}
          drum={drum}
          key={i.toString()}
          reduceMotion={reduceMotion}
          target={char}
        />
      ))}
    </span>
  );
}
