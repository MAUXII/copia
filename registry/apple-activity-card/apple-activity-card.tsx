"use client";

// Based on Apple Activity Card by Kokonut UI (https://kokonutui.com/docs/cards/apple-activity-card), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import {
  animate,
  AnimatePresence,
  MotionConfig,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { type CSSProperties, useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type ActivityData = {
  /** Name of the ring, such as "Move". */
  label: string;
  /** Start of the ring's gradient, and its number. */
  color: string;
  /** End of the gradient. Defaults to a lighter `color`. */
  colorEnd?: string;
  /** Outer diameter in px. Defaults to 200, then 40 less for each ring inside. */
  size?: number;
  /** Can go past `target`: the ring keeps going for another lap. */
  current: number;
  /** The goal: one full lap. */
  target: number;
  /** Unit after the numbers, such as "cal". */
  unit: string;
};

/** An activity with every default filled in. */
type Ring = Required<ActivityData>;

export type AppleActivityCardProps = {
  /** Rings, outermost first. */
  activities: ActivityData[];
  /** Ring whose number shows while none is pointed at or focused. */
  heroIndex?: number;
  /** Controlled ring in focus, or null for none. Leave out to follow the pointer and the keyboard. */
  active?: number | null;
  /** Called when the pointer or the keyboard moves to a ring, or leaves it (null). */
  onActiveChange?: (index: number | null) => void;
  /** Heading above the rings. */
  title?: string;
  /** Heading level for the title, to fit the page outline. */
  titleAs?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  /** List every ring with its numbers instead of the one large number. */
  details?: boolean;
  /** Overrides the colour of the outer ring. */
  outerColor?: string;
  /** Overrides the colour of the second ring. */
  middleColor?: string;
  /** Overrides the colour of the third ring. */
  innerColor?: string;
  className?: string;
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const STROKE = 16;
// Rings draw one after another, this far apart (s).
const STAGGER = 0.18;
// Time for the first lap; anything past the goal adds up to OVER_S more.
const DRAW_S = 1.2;
const OVER_S = 0.6;
// More than three laps would just be a solid ring.
const MAX_LAPS = 3;

// Added by Copia: the kick a closed ring gives itself and its neighbours, and
// how long it takes to reach each one (s).
const KICK = { type: "spring", stiffness: 520, damping: 16 } as const;
const KICK_STEP = 0.07;
// The number moving over to another ring.
const SWITCH_S = 0.6;
const LABEL_IN = { type: "spring", stiffness: 420, damping: 32 } as const;
const LABEL_OUT = { type: "spring", stiffness: 680, damping: 42 } as const;

/** Progress in laps (1 = goal), capped so a huge value stays legible. */
const ratioOf = (data: Ring) =>
  data.target > 0
    ? Math.min(Math.max(data.current / data.target, 0), MAX_LAPS)
    : 0;

/** Duration of one ring's draw; its count-up runs on the same clock. */
const drawSeconds = (ratio: number) =>
  DRAW_S + OVER_S * Math.min(Math.max(ratio - 1, 0), 1);

interface RingNodes {
  base: SVGCircleElement | null;
  lap: SVGCircleElement | null;
  cap: SVGGElement | null;
  pulse: SVGCircleElement | null;
}

/**
 * Write one frame of a ring's draw straight to the DOM: `p` is progress in
 * laps. Past the goal the first lap stays full and a second circle draws
 * the overflow on top of it, led by a shadowed end cap, as on the Watch.
 */
function paintRing(
  nodes: RingNodes,
  size: number,
  p: number
) {
  const radius = (size - STROKE) / 2;
  const circumference = radius * 2 * Math.PI;
  nodes.base?.setAttribute(
    "stroke-dashoffset",
    `${(1 - Math.min(p, 1)) * circumference}`
  );
  const over = p > 1;
  // How far into the latest lap; a whole number of laps is a full lap.
  const rest = over ? p - Math.floor(p) || 1 : 0;
  if (nodes.lap) {
    nodes.lap.setAttribute(
      "stroke-dashoffset",
      `${(1 - rest) * circumference}`
    );
    nodes.lap.style.opacity = over ? "1" : "0";
  }
  if (nodes.cap) {
    nodes.cap.style.transform = `rotate(${rest * 360}deg)`;
    nodes.cap.style.opacity = over ? "1" : "0";
  }
}

function CircleProgress({
  data,
  index,
  inView,
  reduceMotion,
  dimmed,
  onActive,
  kick,
  onCount,
  onGoal,
}: {
  data: Ring;
  index: number;
  inView: boolean;
  reduceMotion: boolean;
  dimmed: boolean;
  onActive: (active: boolean) => void;
  /** Goes up when a ring closes: `from` is the ring that did. */
  kick: { id: number; from: number };
  onCount: (index: number, value: number) => void;
  onGoal: (index: number) => void;
}) {
  const radius = (data.size - STROKE) / 2;
  const circumference = radius * 2 * Math.PI;
  const center = data.size / 2;
  const ratio = ratioOf(data);
  const progressLabel = `${data.label}: ${data.current} of ${data.target} ${data.unit}, ${Math.round(ratio * 100)}%`;

  const gradientId = useId();
  const shadowId = useId();
  const nodes = useRef<RingNodes>({
    base: null,
    lap: null,
    cap: null,
    pulse: null,
  });

  // Where the ring last stood, so new values carry on from there instead of
  // redrawing from empty. Null until the first draw.
  const shown = useRef<number | null>(null);
  // Keyed on the values, not the object: a parent re-rendering with the same
  // numbers in a fresh array must not restart the draw.
  const { size, current, target } = data;

  useEffect(() => {
    if (!inView) {
      return;
    }
    const ringNodes = { ...nodes.current };
    // Count in step with the ring, landing exactly on the real value.
    const paint = (p: number) => {
      paintRing(ringNodes, size, p);
      const perLap = ratio > 0 ? current / ratio : target;
      onCount(index, p === ratio ? current : Math.round(p * perLap));
    };
    if (reduceMotion || (ratio === 0 && shown.current === null)) {
      paint(ratio);
      shown.current = ratio;
      return;
    }
    const from = shown.current;
    // First draw: start from zero right away, so the number doesn't show its
    // final value while the ring waits for its turn.
    if (from === null) {
      paint(0);
    }
    let pulsed = (from ?? 0) >= 1;
    const controls = animate(from ?? 0, ratio, {
      duration: drawSeconds(ratio),
      delay: from === null ? index * STAGGER : 0,
      ease: EASE_OUT,
      onUpdate: (p) => {
        shown.current = p;
        paint(p);
        // The goal is hit: the cap pulses once at the top of the ring.
        if (!pulsed && p >= 1) {
          pulsed = true;
          onGoal(index);
          ringNodes.pulse?.animate(
            [
              { transform: "scale(1)", opacity: 0.6 },
              { transform: "scale(2.4)", opacity: 0 },
            ],
            { duration: 560, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
          );
        }
      },
    });
    return () => controls.stop();
  }, [inView, reduceMotion, size, current, target, ratio, index, onCount, onGoal]);

  // A ring closed: this one takes the kick after the ones between them.
  const bump = useMotionValue(1);
  const wait = Math.abs(index - kick.from) * KICK_STEP;
  useEffect(() => {
    if (kick.id === 0 || reduceMotion) {
      return;
    }
    const run = animate(bump, 1, { ...KICK, velocity: wait ? 1.1 : 1.6, delay: wait });
    return () => run.stop();
    // Only a new kick starts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kick.id]);

  return (
    <motion.div
      animate={inView ? { opacity: 1, transform: "scale(1)" } : undefined}
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      initial={{ opacity: 0, transform: "scale(0.96)" }}
      transition={{ duration: 0.3, delay: index * STAGGER, ease: EASE_OUT }}
    >
      <motion.div style={{ scale: bump }}>
      <svg
        aria-label={progressLabel}
        className={cn(
          "-rotate-90 overflow-visible rounded-full outline-none transition-opacity duration-200 ease-out focus-visible:ring-2 focus-visible:ring-foreground/80",
          // Neon hues wash out on white, so light mode caps their lightness
          // (hue and chroma kept) and the gradient deepens instead of fading.
          "[--ring-from:oklch(from_var(--ring)_min(l,0.8)_c_h)] [--ring-to:oklch(from_var(--ring)_min(l,0.7)_c_h)]",
          "dark:[--ring-from:var(--ring)] dark:[--ring-to:var(--ring-end)]",
          dimmed && "opacity-25"
        )}
        height={data.size}
        onBlur={() => onActive(false)}
        onFocus={() => onActive(true)}
        role="img"
        style={
          { "--ring": data.color, "--ring-end": data.colorEnd } as CSSProperties
        }
        // Focusable so keyboard users get the same dimming, and the number, as hover.
        tabIndex={0}
        viewBox={`0 0 ${data.size} ${data.size}`}
        width={data.size}
      >
        <title>{progressLabel}</title>
        <defs>
          <linearGradient id={gradientId} x1="0%" x2="100%" y1="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: "var(--ring-from)" }} />
            <stop offset="100%" style={{ stopColor: "var(--ring-to)" }} />
          </linearGradient>
          {/* Lets the second lap read as lying on top of the first. */}
          <filter height="300%" id={shadowId} width="300%" x="-100%" y="-100%">
            <feDropShadow
              dx="0"
              dy="-2.5"
              floodColor="#000"
              floodOpacity="0.5"
              stdDeviation="2"
            />
          </filter>
        </defs>

        {/* The track is the ring's hover target, so each ring only reacts
            over its own band. */}
        <circle
          className="text-foreground/[.07]"
          cx={center}
          cy={center}
          fill="none"
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") {
              onActive(true);
            }
          }}
          onPointerLeave={() => onActive(false)}
          pointerEvents="stroke"
          r={radius}
          stroke="currentColor"
          strokeWidth={STROKE}
        />
        <circle
          cx={center}
          cy={center}
          fill="none"
          pointerEvents="none"
          r={radius}
          ref={(node) => {
            nodes.current.base = node;
          }}
          stroke={`url(#${gradientId})`}
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
          strokeLinecap="round"
          strokeWidth={STROKE}
        />
        <circle
          cx={center}
          cy={center}
          fill="none"
          pointerEvents="none"
          r={radius}
          ref={(node) => {
            nodes.current.lap = node;
          }}
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
          strokeLinecap="round"
          strokeWidth={STROKE}
          style={{ opacity: 0, stroke: "var(--ring-to)" }}
        />
        {/* End cap of the overflow lap; its shadow shows it passing over
            the start of the ring. */}
        <g
          pointerEvents="none"
          ref={(node) => {
            nodes.current.cap = node;
          }}
          style={{
            opacity: 0,
            transformBox: "view-box",
            transformOrigin: "center",
          }}
        >
          <circle
            cx={center + radius}
            cy={center}
            filter={`url(#${shadowId})`}
            r={STROKE / 2}
            style={{ fill: "var(--ring-to)" }}
          />
        </g>
        {/* Goal pulse, at the top of the ring where the first lap closes. */}
        <circle
          cx={center + radius}
          cy={center}
          fill="none"
          pointerEvents="none"
          r={STROKE / 2}
          ref={(node) => {
            nodes.current.pulse = node;
          }}
          strokeWidth={2}
          style={{
            opacity: 0,
            stroke: "var(--ring-to)",
            transformBox: "fill-box",
            transformOrigin: "center",
          }}
        />
      </svg>
      </motion.div>
    </motion.div>
  );
}

function DetailedActivityInfo({
  activities,
  inView,
  active,
  onActive,
  countRef,
}: {
  activities: Ring[];
  inView: boolean;
  active: number | null;
  onActive: (index: number | null) => void;
  countRef: (index: number, node: HTMLSpanElement | null) => void;
}) {
  return (
    <motion.ul
      animate={
        inView ? { opacity: 1, transform: "translateX(0px)" } : undefined
      }
      className="flex flex-col gap-5"
      initial={{ opacity: 0, transform: "translateX(16px)" }}
      transition={{ duration: 0.5, delay: 0.3, ease: EASE_OUT }}
    >
      {activities.map((activity, index) => (
        <li
          className={cn(
            "flex flex-col transition-opacity duration-200 ease-out",
            active !== null && active !== index && "opacity-40"
          )}
          key={activity.label}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") {
              onActive(index);
            }
          }}
          onPointerLeave={() => onActive(null)}
        >
          <span className="text-[13px] text-muted-foreground">
            {activity.label}
          </span>
          {/* The ring hues are too light for text on white, so light mode
              sets them to a fixed, deeper lightness with the same hue and
              chroma (3:1 or better for this large text). */}
          <span
            className="font-semibold text-2xl text-[oklch(from_var(--activity-color)_0.6_c_h)] tabular-nums dark:text-(--activity-color)"
            style={{ "--activity-color": activity.color } as CSSProperties}
          >
            <span className="sr-only">
              {activity.current} of {activity.target} {activity.unit}
            </span>
            <span aria-hidden="true">
              <span
                ref={(node) => countRef(index, node)}
              />
              /{activity.target}
              <span className="ml-1 text-base text-muted-foreground">
                {activity.unit}
              </span>
            </span>
          </span>
        </li>
      ))}
    </motion.ul>
  );
}

/** One large number that follows the ring in focus, and one quiet line. */
function Hero({
  ring,
  hero,
  inView,
  countRef,
}: {
  ring: Ring;
  hero: number;
  inView: boolean;
  countRef: (node: HTMLSpanElement | null) => void;
}) {
  const line = `${ring.label} · ${ring.target.toLocaleString("en-US")} ${ring.unit} goal`;
  return (
    <motion.div
      animate={
        inView ? { opacity: 1, transform: "translateX(0px)" } : undefined
      }
      aria-hidden="true"
      className="min-w-0"
      initial={{ opacity: 0, transform: "translateX(16px)" }}
      transition={{ duration: 0.5, delay: 0.3, ease: EASE_OUT }}
    >
      <span
        className="block font-semibold text-[72px] text-[oklch(from_var(--activity-color)_min(l,0.6)_c_h)] tabular-nums leading-none tracking-[-0.045em] transition-colors duration-200 dark:text-(--activity-color)"
        ref={countRef}
        style={{ "--activity-color": ring.color } as CSSProperties}
      />
      <span className="relative mt-2.5 block h-5 overflow-hidden text-[15px] text-muted-foreground leading-5">
        <AnimatePresence initial={false}>
          <motion.span
            animate={{ y: 0, opacity: 1, transition: LABEL_IN }}
            className="absolute inset-x-0 top-0 truncate"
            exit={{ y: -20, opacity: 0, transition: LABEL_OUT }}
            initial={{ y: 20, opacity: 0 }}
            key={hero}
          >
            {line}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.div>
  );
}

/**
 * Activity rings with one large number. Each ring draws with its count, goes
 * on for another lap past the goal, and kicks the rings around it when it
 * closes. Point at a ring, or focus it, and the number becomes that ring's.
 */
export function AppleActivityCard({
  activities,
  heroIndex = 0,
  active: controlledActive,
  onActiveChange,
  title,
  titleAs = "h2",
  details = false,
  outerColor,
  middleColor,
  innerColor,
  className,
}: AppleActivityCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const Heading = motion[titleAs];
  const overrides = [outerColor, middleColor, innerColor];
  const rings = activities.map((activity, index): Ring => {
    const color = overrides[index] ?? activity.color;
    const lighter = `color-mix(in oklab, ${color} 74%, white)`;
    return {
      ...activity,
      color,
      colorEnd: overrides[index] ? lighter : (activity.colorEnd ?? lighter),
      size: activity.size ?? Math.max(200 - index * 40, STROKE * 2),
    };
  });
  const boxSize = rings.length ? Math.max(...rings.map((ring) => ring.size)) : 0;
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduceMotion = useReducedMotion() ?? false;
  const [ownActive, setOwnActive] = useState<number | null>(null);
  const [kick, setKick] = useState({ id: 0, from: 0 });
  const active = controlledActive === undefined ? ownActive : controlledActive;
  const hero = Math.min(Math.max(active ?? heroIndex, 0), Math.max(rings.length - 1, 0));

  // The ring last pointed at or focused, so leaving one never clears another.
  const reported = useRef<number | null>(null);
  const setActive = (index: number | null) => {
    reported.current = index;
    setOwnActive(index);
    onActiveChange?.(index);
  };

  // Every ring's live number, written straight to the DOM by the ring that owns it.
  const live = useRef<number[]>([]);
  const countNodes = useRef<(HTMLSpanElement | null)[]>([]);
  const heroNode = useRef<HTMLSpanElement | null>(null);
  // The large number: `from` is where it stood when it moved over to ring `index`.
  const heroNow = useRef({ index: hero, from: 0, t: 1, value: 0 });
  const paintHero = useCallback(() => {
    const now = heroNow.current;
    const goal = live.current[now.index] ?? 0;
    now.value = Math.round(now.from + (goal - now.from) * now.t);
    if (heroNode.current) {
      heroNode.current.textContent = now.value.toLocaleString("en-US");
    }
  }, []);
  const onCount = useCallback(
    (index: number, value: number) => {
      live.current[index] = value;
      const node = countNodes.current[index];
      if (node) {
        node.textContent = `${value}`;
      }
      if (index === heroNow.current.index) {
        paintHero();
      }
    },
    [paintHero]
  );
  const onGoal = useCallback(
    (from: number) => setKick((last) => ({ id: last.id + 1, from })),
    []
  );
  const heroRef = useCallback(
    (node: HTMLSpanElement | null) => {
      heroNode.current = node;
      paintHero();
    },
    [paintHero]
  );
  const countRef = (index: number, node: HTMLSpanElement | null) => {
    countNodes.current[index] = node;
    if (node) {
      node.textContent = `${live.current[index] ?? 0}`;
    }
  };

  useEffect(() => {
    const now = heroNow.current;
    if (now.index === hero) {
      return;
    }
    now.index = hero;
    now.from = now.value;
    now.t = 0;
    const controls = animate(0, 1, {
      duration: reduceMotion ? 0 : SWITCH_S,
      ease: EASE_OUT,
      onUpdate: (t) => {
        now.t = t;
        paintHero();
      },
    });
    return () => controls.stop();
  }, [hero, reduceMotion, paintHero]);

  return (
    <div
      className={cn(
        "@container relative w-full max-w-[440px] rounded-[28px] bg-muted p-6 text-foreground",
        className
      )}
      ref={ref}
    >
      {/* Reduced motion keeps the fades and drops the scale/slide. */}
      <MotionConfig reducedMotion="user">
        <div className="flex flex-col gap-5">
          {title && (
            <Heading
              animate={
                inView ? { opacity: 1, transform: "translateY(0px)" } : undefined
              }
              className="font-semibold text-[17px] leading-tight tracking-[-0.01em]"
              initial={{ opacity: 0, transform: "translateY(-12px)" }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            >
              {title}
            </Heading>
          )}

          <div className="flex @sm:flex-row flex-col items-center gap-7">
            <div
              className="relative shrink-0"
              style={{ width: boxSize, height: boxSize }}
            >
              {rings.map((ring, index) => (
                <CircleProgress
                  data={ring}
                  dimmed={active !== null && active !== index}
                  index={index}
                  inView={inView}
                  key={ring.label}
                  kick={kick}
                  onActive={(on) => {
                    if (on) {
                      setActive(index);
                    } else if (reported.current === index) {
                      setActive(null);
                    }
                  }}
                  onCount={onCount}
                  onGoal={onGoal}
                  reduceMotion={reduceMotion}
                />
              ))}
            </div>
            {details ? (
              <DetailedActivityInfo
                active={active}
                activities={rings}
                countRef={countRef}
                inView={inView}
                onActive={setActive}
              />
            ) : (
              rings.length > 0 && (
                <div className="@sm:w-auto @sm:flex-1 w-full min-w-0 @sm:text-left text-center">
                  <Hero countRef={heroRef} hero={hero} inView={inView} ring={rings[hero]} />
                </div>
              )
            )}
          </div>
        </div>
      </MotionConfig>
    </div>
  );
}
