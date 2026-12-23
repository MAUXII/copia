"use client"

// Rebuilt from Playful icon animations by Sunnyboss (https://x.com/Sunnyboss__/status/2112375923551170955). The drawings and jokes are Copia's own.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { motion, MotionConfig, type Easing, type Variants } from "motion/react"
import { cn } from "@/lib/utils"

export type PlayfulIconName = "fishbowl" | "letter" | "cactus" | "toaster" | "clock" | "camera" | "mushroom" | "egg" | "ufo"

export type PlayfulIconsProps = {
  /** Which icons to show, in order. */
  icons?: PlayfulIconName[]
  /** Icons per row. */
  columns?: number
  /** Side of one tile, in px. */
  tile?: number
  /** Corner radius of the whole grid, in px. */
  radius?: number
  /** Background of each tile. The tones of the drawing are worked out from it. */
  colors?: Partial<Record<PlayfulIconName, string>>
  /** Plays every joke in a loop, each at its own moment. */
  playing?: boolean
  /** Seconds one joke takes. */
  duration?: number
  /** Called with the icon that was pressed. */
  onSelect?: (icon: PlayfulIconName) => void
  /** Extra classes for the root element. */
  className?: string
}

const STAGGER = 95 // ms between neighbours when a wave runs over the grid
const HOME = { type: "spring", stiffness: 380, damping: 24 } as const

/** One moving part: where it goes and when, from 0 to 1 of the joke. It ends where it began, so it can loop. */
type Track = { at: number[]; ease?: Easing | Easing[] } & Partial<Record<"x" | "y" | "rotate" | "scale" | "scaleX" | "scaleY" | "opacity", number[]>>

function part({ at, ease = "easeInOut", ...values }: Track): Variants {
  const rest: Record<string, number> = {}
  for (const [key, list] of Object.entries(values)) rest[key] = list[0]
  return {
    rest: { ...rest, transition: HOME },
    play: (duration: number) => ({ ...values, transition: { duration, times: at, ease, repeat: Infinity } }),
  }
}

// Tones: a is the shape, b its deeper part, c the brightest one, d the ink.
const A = { fill: "var(--a)" }
const B = { fill: "var(--b)" }
const C = { fill: "var(--c)" }
const D = { fill: "var(--d)" }
const line = (tone: "a" | "b" | "c" | "d", strokeWidth: number): CSSProperties => ({ fill: "none", stroke: `var(--${tone})`, strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" })
/** Turns or grows a part around a point of its own box. */
const from = (originX: number, originY: number, style?: CSSProperties) => ({ ...style, originX, originY })

type Icon = {
  label: string
  ground: string
  /** Lightness, chroma and hue turn of a, b, c and d. */
  tones: [string, string, string, string]
  art: (duration: number) => ReactNode
}

const tone = (l: number, c: number, turn = 0) => `oklch(from var(--ground) ${l} calc(c * ${c}) calc(h + ${turn}))`

const ICONS: Record<PlayfulIconName, Icon> = {
  // The fish leaps out, takes the long way round and dives back in.
  fishbowl: {
    label: "Fishbowl",
    ground: "#bfecfd",
    tones: [tone(0.79, 2.2), tone(0.63, 3.4, 22), tone(0.97, 0.4), tone(0.4, 2.6, 30)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      const fish = (
        <>
          <path d="M45 74c5-9 18-9 25-1l9-7c2 6 2 11 0 16l-9-6c-7 8-20 8-25-2Z" style={B} />
          <circle cx="53" cy="72.5" r="2.2" style={C} />
        </>
      )
      return (
        <>
          <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.16, 0.24, 0.6, 0.68, 0.8, 1], scaleY: [1, 0.96, 1.03, 1, 0.94, 1.03, 1], scaleX: [1, 1.02, 0.99, 1, 1.04, 0.99, 1] })}>
            <path d="M39 38h42a5 5 0 0 1 3 9c9 6 14 15 14 25 0 13-8 21-17 26a8 8 0 0 1-4 1H43a8 8 0 0 1-4-1c-9-5-17-13-17-26 0-10 5-19 14-25a5 5 0 0 1 3-9Z" style={C} />
            <motion.path
              d="M25 62c6 4 12 4 18 0s12-4 17 0 12 4 18 0 12-4 17 0c2 3 3 6 3 10 0 13-8 21-17 26a8 8 0 0 1-4 1H43a8 8 0 0 1-4-1c-9-5-17-13-17-26 0-4 1-7 3-10Z"
              style={from(0.5, 1, A)}
              {...move({ at: [0, 0.18, 0.28, 0.42, 0.6, 0.67, 0.8, 1], scaleY: [1, 1, 1.1, 0.98, 1, 1.16, 0.96, 1] })}
            />
          </motion.g>
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.14, 0.24, 0.4, 0.56, 0.66, 0.82, 1], x: [0, -7, -9, 0, 12, 14, 4, 0], y: [0, 8, -16, -52, -30, 4, 6, 0], rotate: [0, 38, 78, 178, 262, 282, 352, 360], ease: ["easeInOut", "easeIn", "easeOut", "easeIn", "linear", "easeOut", "easeInOut"] })}>
            {fish}
          </motion.g>
          {[
            [44, -10, -22, 0.24],
            [57, 5, -27, 0.24],
            [74, 11, -20, 0.63],
            [66, -7, -24, 0.63],
          ].map(([x, dx, dy, at]) => (
            <motion.circle key={`${x}`} cx={x} cy={60} r="2.6" style={A} {...move({ at: [0, at, at + 0.02, at + 0.12, at + 0.24, 1], opacity: [0, 0, 1, 1, 0, 0], x: [0, 0, 0, dx * 0.7, dx, 0], y: [0, 0, 0, dy, 2, 0], ease: "easeOut" })} />
          ))}
        </>
      )
    },
  },
  // The letter would rather stay inside.
  letter: {
    label: "Letter",
    ground: "#e61fa6",
    tones: [tone(0.81, 0.62), tone(0.71, 0.82), tone(0.98, 0.06), tone(0.38, 0.62)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      const look = [0, 0.3, 0.36, 0.5, 0.56, 0.7, 0.78, 1]
      return (
        <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.1, 0.2, 0.78, 0.86, 0.94, 1], scaleY: [1, 0.93, 1.03, 1, 0.92, 1.03, 1], scaleX: [1, 1.03, 0.99, 1, 1.04, 0.99, 1] })}>
          <path d="M24 58a6 6 0 0 1 6-6h60a6 6 0 0 1 6 6v29H24Z" style={D} />
          <motion.path d="M24 57a5 5 0 0 1 2-4.5l30-21a7 7 0 0 1 8 0l30 21a5 5 0 0 1 2 4.5Z" style={from(0.5, 1, D)} {...move({ at: [0, 0.16, 0.24, 0.76, 0.82, 1], scaleY: [0, 0, 1, 1, 0, 0] })} />
          <motion.g {...move({ at: [0, 0.12, 0.26, 0.34, 0.72, 0.84, 1], y: [0, 1, -33, -29, -30, 1, 0], ease: "easeInOut" })}>
            <rect x="33" y="54" width="54" height="38" rx="6" style={C} />
            <motion.g {...move({ at: look, x: [0, 0, -5, -5, 5, 5, 0, 0] })}>
              <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.4, 0.43, 0.46, 0.62, 0.65, 0.68, 1], scaleY: [1, 1, 0.1, 1, 1, 0.1, 1, 1] })}>
                <circle cx="51" cy="65" r="3.6" style={D} />
                <circle cx="69" cy="65" r="3.6" style={D} />
              </motion.g>
              <circle cx="60" cy="72" r="2.2" style={D} />
            </motion.g>
          </motion.g>
          <path d="M24 56 60 78l36-22v31a9 9 0 0 1-9 9H33a9 9 0 0 1-9-9Z" style={A} />
          <path d="M27 93 60 71l33 22a9 9 0 0 1-6 3H33a9 9 0 0 1-6-3Z" style={B} />
          <motion.g style={from(0.5, 0)} {...move({ at: [0, 0.08, 0.16, 0.82, 0.9, 1], scaleY: [1, 1, 0, 0, 1, 1], opacity: [1, 1, 0, 0, 1, 1] })}>
            <path d="M24 57c0-3 3-5 6-5h60c3 0 6 2 6 5L63 79a5 5 0 0 1-6 0Z" style={B} />
          </motion.g>
        </motion.g>
      )
    },
  },
  // Shades on, and a little flexing.
  cactus: {
    label: "Cactus",
    ground: "#d6ffce",
    tones: [tone(0.71, 2.5), tone(0.57, 2.3), tone(0.9, 2.5, -6), tone(0.33, 1.4)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      const at = [0, 0.18, 0.3, 0.4, 0.5, 0.6, 0.72, 0.86, 1]
      return (
        <>
          <motion.g style={from(0.5, 1)} {...move({ at, scaleY: [1, 0.95, 1.05, 0.99, 1.05, 0.99, 1.03, 1, 1] })}>
            <motion.g style={from(1, 0.8)} {...move({ at, rotate: [0, -12, 20, 6, 22, 6, 18, 0, 0], scale: [1, 1, 1.12, 1, 1.12, 1, 1.08, 1, 1] })}>
              <path d="M49 67H38a7 7 0 0 1-7-7V50" style={line("a", 11)} />
            </motion.g>
            <motion.g style={from(0, 0.8)} {...move({ at, rotate: [0, 12, -20, -6, -22, -6, -18, 0, 0], scale: [1, 1, 1.12, 1, 1.12, 1, 1.08, 1, 1] })}>
              <path d="M71 61h11a7 7 0 0 0 7-7V44" style={line("a", 11)} />
            </motion.g>
            <path d="M46 82V41a14 14 0 0 1 28 0v41Z" style={A} />
            <path d="M52 68v5M60 71v5M68 67v5" style={line("b", 2.6)} />
            <circle cx="54.5" cy="46" r="2.6" style={D} />
            <circle cx="65.5" cy="46" r="2.6" style={D} />
            <motion.path d="M54 55q6 5 12 0" style={from(0.5, 0, line("d", 2.6))} {...move({ at, scaleX: [1, 0.7, 1.2, 1.2, 1.2, 1.2, 1.2, 1, 1] })} />
            <motion.g {...move({ at: [0, 0.04, 0.16, 0.22, 0.28, 0.86, 0.97, 1], y: [-40, -40, 3, -3, 0, 0, -40, -40], opacity: [0, 1, 1, 1, 1, 1, 0, 0], ease: "easeIn" })}>
              <path d="M45 41h30v3c0 5-3 8-7 8s-6-3-7-7h-2c-1 4-3 7-7 7s-7-3-7-8Z" style={D} />
              <path d="M50 44.5h4M65.5 44.5h4" style={line("c", 1.8)} />
            </motion.g>
          </motion.g>
          <path d="M39 80h42a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-1l-2 9a6 6 0 0 1-6 5H48a6 6 0 0 1-6-5l-2-9h-1a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3Z" style={B} />
        </>
      )
    },
  },
  // Toast with ambitions.
  toaster: {
    label: "Toaster",
    ground: "#dc483d",
    tones: [tone(0.85, 0.42), tone(0.4, 0.82), tone(0.93, 0.28, 30), tone(0.3, 0.6)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      return (
        <>
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.16, 0.24, 0.44, 0.62, 0.72, 0.8, 1], y: [0, 9, 7, -33, 8, 3, 0, 0], rotate: [0, 0, 0, 180, 360, 360, 360, 360], ease: ["easeInOut", "linear", "easeOut", "easeIn", "easeOut", "easeInOut", "linear"] })}>
            <path d="M42 45c-5-2-6-12 3-14 8-2 22-2 30 0 9 2 8 12 3 14v28a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4Z" style={C} />
            <circle cx="53" cy="42" r="2.7" style={D} />
            <circle cx="67" cy="42" r="2.7" style={D} />
            <path d="M55 48q5 5 10 0" style={line("d", 2.6)} />
          </motion.g>
          <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.16, 0.24, 0.32, 0.6, 0.66, 0.76, 1], scaleY: [1, 0.9, 1.07, 1, 1, 0.9, 1.04, 1], scaleX: [1, 1.04, 0.97, 1, 1, 1.05, 0.98, 1] })}>
            <rect x="34" y="92" width="12" height="9" rx="3" style={B} />
            <rect x="74" y="92" width="12" height="9" rx="3" style={B} />
            <path d="M26 70a14 14 0 0 1 14-14h40a14 14 0 0 1 14 14v17a9 9 0 0 1-9 9H35a9 9 0 0 1-9-9Z" style={A} />
            <path d="M40 56h40a14 14 0 0 1 12 7H28a14 14 0 0 1 12-7Z" style={B} />
            <rect x="82" y="69" width="4.5" height="19" rx="2.2" style={B} />
            <motion.rect x="78" y="69" width="12.5" height="6.5" rx="3" style={D} {...move({ at: [0, 0.14, 0.23, 0.27, 1], y: [0, 12, 12, 0, 0] })} />
            <circle cx="37" cy="86" r="3.4" style={B} />
          </motion.g>
        </>
      )
    },
  },
  // It rings so hard that it takes off.
  clock: {
    label: "Alarm clock",
    ground: "#fdebb0",
    tones: [tone(0.8, 2), tone(0.67, 2.1, -22), tone(0.98, 0.35), tone(0.38, 1, -30)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      const at = [0, 0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.72, 0.84, 1]
      return (
        <>
          <motion.g style={from(0.5, 1)} {...move({ at, rotate: [0, 0, -9, 9, -9, 9, -9, 9, -9, 9, -7, 3, 0, 0], y: [0, 3, -3, -6, -9, -12, -13, -13, -11, -8, -4, 0, 0, 0] })}>
            <motion.path d="M42 90l-6 9" style={from(1, 0, line("d", 6))} {...move({ at: [0, 0.16, 0.3, 0.44, 0.58, 0.72, 1], rotate: [0, 28, -22, 28, -22, 0, 0] })} />
            <motion.path d="M78 90l6 9" style={from(0, 0, line("d", 6))} {...move({ at: [0, 0.16, 0.3, 0.44, 0.58, 0.72, 1], rotate: [0, -28, 22, -28, 22, 0, 0] })} />
            <motion.path d="M60 34V25" style={from(0.5, 1, line("d", 5))} {...move({ at, rotate: [0, 0, 42, -42, 42, -42, 42, -42, 42, -42, 30, 0, 0, 0] })} />
            <path d="M28 46a13 13 0 0 1 21-14Z" style={B} />
            <path d="M92 46a13 13 0 0 0-21-14Z" style={B} />
            <circle cx="60" cy="67" r="31" style={A} />
            <circle cx="60" cy="67" r="23" style={C} />
            <motion.path d="M60 67V52" style={from(0.5, 1, line("d", 4.4))} {...move({ at: [0, 0.12, 0.7, 0.8, 1], rotate: [0, 0, 760, 720, 720] })} />
            <motion.path d="M60 67h10" style={from(0, 0.5, line("d", 4.4))} {...move({ at: [0, 0.12, 0.7, 0.8, 1], rotate: [0, 0, 380, 360, 360] })} />
            <circle cx="60" cy="67" r="3.6" style={D} />
          </motion.g>
          {[-1, 1].map((s) => (
            <motion.path
              key={s}
              d={s < 0 ? "M22 34q-5 5-5 12M14 29q-7 7-7 17" : "M98 34q5 5 5 12M106 29q7 7 7 17"}
              style={line("b", 3.6)}
              {...move({ at: [0, 0.14, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1], opacity: [0, 0, 1, 0.25, 1, 0.25, 1, 0, 0], x: [0, 0, 0, s * 2, 0, s * 2, 0, 0, 0] })}
            />
          ))}
        </>
      )
    },
  },
  // The camera is the one who winks.
  camera: {
    label: "Camera",
    ground: "#2b87f0",
    tones: [tone(0.86, 0.5, -28), tone(0.72, 0.8, -18), tone(0.99, 0.05), tone(0.37, 0.72, 4)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      const wink = [0, 0.42, 0.48, 0.62, 0.7, 1]
      return (
        <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.12, 0.26, 0.42, 0.5, 0.62, 0.76, 1], scaleY: [1, 1.02, 1, 1, 0.93, 1.03, 1, 1], rotate: [0, -4, -4, -4, 5, 5, 0, 0] })}>
          <motion.rect x="73" y="34" width="15" height="12" rx="4" style={D} {...move({ at: wink, y: [0, 0, 6, 0, 0, 0] })} />
          <path d="M44 41l4-7a6 6 0 0 1 5-3h14a6 6 0 0 1 5 3l4 7Z" style={B} />
          <rect x="21" y="40" width="78" height="56" rx="13" style={A} />
          <path d="M21 80h78v3a13 13 0 0 1-13 13H34a13 13 0 0 1-13-13Z" style={B} />
          <circle cx="60" cy="69" r="23" style={D} />
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.14, 0.38, 0.47, 0.6, 0.7, 1], scaleY: [1, 1.08, 1.08, 0.08, 0.08, 1, 1], scaleX: [1, 1.08, 1.08, 1.12, 1.12, 1, 1] })}>
            <circle cx="60" cy="69" r="16.5" style={C} />
            <motion.g {...move({ at: [0, 0.1, 0.2, 0.28, 0.36, 0.7, 1], x: [0, -6, -6, 6, 0, 0, 0], y: [0, 0, 0, 0, 0, 0, 0] })}>
              <circle cx="60" cy="69" r="9" style={D} />
              <circle cx="63.5" cy="65.5" r="3" style={C} />
            </motion.g>
          </motion.g>
          <circle cx="33" cy="51" r="3.4" style={D} />
          <motion.path
            d="M88 22v-12M101 30l8-9M106 43h11M75 27l-6-9"
            style={from(0.2, 0.9, line("c", 4))}
            {...move({ at: [0, 0.46, 0.5, 0.6, 0.72, 1], opacity: [0, 0, 1, 1, 0, 0], scale: [0.5, 0.5, 1, 1.1, 1.2, 0.5] })}
          />
        </motion.g>
      )
    },
  },
  // A mushroom with manners.
  mushroom: {
    label: "Mushroom",
    ground: "#fbcff1",
    tones: [tone(0.63, 4.2, 14), tone(0.8, 2.2), tone(0.985, 0.25), tone(0.36, 1.9)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      return (
        <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.12, 0.26, 0.4, 0.62, 0.76, 0.86, 1], rotate: [0, 0, 4, 9, 9, 0, 0, 0], scaleY: [1, 0.94, 1.02, 0.97, 0.97, 1, 0.94, 1] })}>
          <path d="M44 58a16 16 0 0 1 32 0c0 12 1 22 6 32 2 5-1 9-6 9H44c-5 0-8-4-6-9 5-10 6-20 6-32Z" style={C} />
          <motion.path d="M54 49q3-5 6-1 3-5 6 0" style={from(0.5, 1, line("d", 2.4))} {...move({ at: [0, 0.2, 0.3, 0.7, 0.78, 1], scaleY: [0, 0, 1, 1, 0, 0] })} />
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.42, 0.46, 0.5, 0.56, 0.6, 1], scaleY: [1, 1, 0.1, 1, 0.1, 1, 1] })}>
            <circle cx="52.5" cy="72" r="3.2" style={D} />
            <circle cx="67.5" cy="72" r="3.2" style={D} />
          </motion.g>
          <circle cx="46" cy="79" r="3.2" style={B} />
          <circle cx="74" cy="79" r="3.2" style={B} />
          <path d="M56 78q4 4 8 0" style={line("d", 2.5)} />
          <motion.g style={from(0.8, 1)} {...move({ at: [0, 0.12, 0.28, 0.4, 0.62, 0.78, 0.86, 1], y: [0, 3, -13, -12, -12, -4, 3, 0], x: [0, 0, 1, 2, 2, 0, 0, 0], rotate: [0, 0, 20, 26, 26, 4, 0, 0] })}>
            <path d="M60 20c23 0 39 17 39 34 0 6-3 9-9 9H30c-6 0-9-3-9-9 0-17 16-34 39-34Z" style={A} />
            <path d="M21.3 55c5.7 2 72 2 77.4 0-.6 5-3.7 8-8.7 8H30c-5 0-8-3-8.7-8Z" style={D} opacity="0.28" />
            <circle cx="42" cy="44" r="6.5" style={C} />
            <circle cx="63" cy="33" r="5" style={C} />
            <circle cx="79" cy="48" r="7.5" style={C} />
          </motion.g>
        </motion.g>
      )
    },
  },
  // Somebody checks the weather first.
  egg: {
    label: "Egg",
    ground: "#3bc24c",
    tones: [tone(0.96, 0.32), tone(0.87, 0.6, -10), tone(0.9, 0.95, -48), tone(0.36, 0.6)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      return (
        <motion.g style={from(0.5, 1)} {...move({ at: [0, 0.06, 0.11, 0.16, 0.21, 0.28, 0.8, 0.88, 1], rotate: [0, -7, 7, -7, 5, 0, 0, 0, 0], scaleY: [1, 1, 1, 1, 0.95, 1, 1, 0.95, 1] })}>
          <g transform="translate(7.2 12) scale(0.88)">
          <path d="M34 60h52v9H34Z" style={D} />
          <motion.g {...move({ at: [0, 0.2, 0.32, 0.4, 0.72, 0.84, 1], y: [16, 16, -13, -9, -9, 16, 16] })}>
            <path d="M60 20c1-6 6-8 9-5-3 0-4 3-5 6Z" style={C} />
            <circle cx="60" cy="42" r="21" style={C} />
            <motion.g {...move({ at: [0, 0.38, 0.44, 0.54, 0.6, 0.72, 1], x: [0, 0, -6, -6, 6, 6, 0] })}>
              <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.48, 0.51, 0.54, 0.64, 0.67, 0.7, 1], scaleY: [1, 1, 0.1, 1, 1, 0.1, 1, 1] })}>
                <circle cx="52" cy="40" r="3.2" style={D} />
                <circle cx="68" cy="40" r="3.2" style={D} />
              </motion.g>
              <path d="M55.5 45h9L60 51Z" style={{ fill: "oklch(from var(--ground) 0.7 c 50)" }} />
            </motion.g>
          </motion.g>
          <path d="M27 68c0-3 .3-5 .8-8l7 1 8 7 8-8 9 8 8-8 9 8 8-7 7-1c.5 3 .8 5 .8 8 0 19-14 32-32.8 32S27 87 27 68Z" style={A} />
          <path d="M31 82c6 11 17 15 29 15s23-4 29-15c-4 12-15 18-29 18s-25-6-29-18Z" style={B} />
          <motion.g style={from(0.95, 1)} {...move({ at: [0, 0.2, 0.32, 0.4, 0.72, 0.84, 0.88, 1], y: [0, 0, -32, -28, -28, 0, 0, 0], rotate: [0, 0, 20, 15, 15, 0, 0, 0] })}>
            <path d="M27.8 60C31 39 44 21 60 21s29 18 32.2 39l-7 1-8 7-9-8-8 8-9-8-8 8-8-7Z" style={A} />
          </motion.g>
          <motion.path d="M28 60l7 1 8 7 8-8 9 8 8-8 9 8 8-7 7-1" style={line("b", 2)} {...move({ at: [0, 0.19, 0.2, 0.86, 0.88, 1], opacity: [1, 1, 0, 0, 1, 1] })} />
          </g>
        </motion.g>
      )
    },
  },
  // Catch and release.
  ufo: {
    label: "Flying saucer",
    ground: "#dccfff",
    tones: [tone(0.6, 3.6), tone(0.72, 2.4), tone(0.985, 0.2), tone(0.34, 2)],
    art: (duration) => {
      const move = (track: Track) => ({ variants: part(track), custom: duration })
      return (
        <>
          <motion.path
            d="M46 52h28l16 50H30Z"
            style={from(0.5, 0, C)}
            {...move({ at: [0, 0.14, 0.24, 0.7, 0.78, 1], scaleY: [0, 0, 1, 1, 0, 0], opacity: [0, 0.9, 0.9, 0.9, 0, 0], ease: "easeOut" })}
          />
          <path d="M22 102h76" style={line("b", 5)} />
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.22, 0.32, 0.44, 0.56, 0.68, 0.78, 0.84, 0.9, 1], y: [0, 0, -10, -27, -29, -25, 0, -4, 0, 0], rotate: [0, 0, -14, 12, -12, 8, 0, 0, 0, 0], ease: ["linear", "easeInOut", "easeInOut", "easeInOut", "easeInOut", "easeIn", "easeOut", "easeIn", "linear"] })}>
            <motion.path d="M53 92v7M66 92v7" style={from(0.5, 0, line("d", 3.4))} {...move({ at: [0, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.78, 1], rotate: [0, 0, 22, -22, 22, -22, 22, 0, 0] })} />
            <circle cx="52" cy="87" r="6.5" style={C} />
            <circle cx="60" cy="84" r="7.5" style={C} />
            <circle cx="67" cy="87" r="6.5" style={C} />
            <circle cx="59" cy="90" r="6" style={C} />
            <path d="M52 82a6.5 6.5 0 0 0-4 11M67 93.5a6.5 6.5 0 0 0 4-11.5M55 78.8a7.5 7.5 0 0 1 10 0" style={line("b", 1.6)} />
            <ellipse cx="73" cy="82" rx="5" ry="5.8" style={D} />
            <path d="M69 78l-4-2" style={line("d", 3)} />
            <circle cx="74.5" cy="81" r="1.3" style={C} />
          </motion.g>
          <motion.g style={from(0.5, 0.5)} {...move({ at: [0, 0.12, 0.24, 0.4, 0.55, 0.7, 0.84, 1], y: [0, -5, 1, -2, 1, -2, -5, 0], rotate: [0, -7, 3, -3, 3, -2, 6, 0] })}>
            <path d="M41 41a19 19 0 0 1 38 0Z" style={C} />
            <circle cx="60" cy="34" r="6" style={B} />
            <circle cx="57.5" cy="33" r="1.5" style={D} />
            <circle cx="62.5" cy="33" r="1.5" style={D} />
            <path d="M60 38c22 0 40 5 40 11S82 60 60 60 20 55 20 49s18-11 40-11Z" style={A} />
            <path d="M20.5 51C24 56 40 60 60 60s36-4 39.5-9c-6 4-20 6.5-39.5 6.5S26.5 55 20.5 51Z" style={D} opacity="0.35" />
            {[34, 51, 69, 86].map((x, i) => (
              <motion.circle key={x} cx={x} cy={i % 3 ? 51.5 : 49.5} r="2.8" style={C} {...move({ at: [0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1], opacity: i % 2 ? [1, 1, 0.3, 1, 0.3, 1, 1, 1] : [1, 0.3, 1, 0.3, 1, 0.3, 1, 1] })} />
            ))}
          </motion.g>
        </>
      )
    },
  },
}

const ALL: PlayfulIconName[] = ["fishbowl", "letter", "cactus", "toaster", "clock", "camera", "mushroom", "egg", "ufo"]

/**
 * A grid of two-tone icons, each with a small joke of its own that plays while you point at it or
 * focus it. Press one and the joke spreads over the whole grid.
 */
export function PlayfulIcons({ icons = ALL, columns = 3, tile = 96, radius = 28, colors, playing = false, duration = 2, onSelect, className }: PlayfulIconsProps) {
  /** Tiles that play because of the wave or `playing`, as opposed to being pointed at. */
  const [wave, setWave] = useState<Record<number, boolean>>({})
  const [near, setNear] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const count = icons.length

  /** Runs over the grid from one tile, every tile once. Without a tile, each starts at its own moment and goes on. */
  const spread = (start?: number) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    for (let i = 0; i < count; i++) {
      const delay =
        start === undefined
          ? (((i * 5) % count) / count) * duration * 1000
          : Math.hypot((i % columns) - (start % columns), Math.floor(i / columns) - Math.floor(start / columns)) * STAGGER
      timers.current.push(setTimeout(() => setWave((w) => ({ ...w, [i]: true })), delay))
      if (start !== undefined) timers.current.push(setTimeout(() => setWave((w) => ({ ...w, [i]: false })), delay + duration * 1000))
    }
  }
  const latest = useRef(spread)
  useEffect(() => {
    latest.current = spread
  })
  useEffect(() => {
    if (!playing) return
    latest.current()
    const pending = timers
    return () => {
      pending.current.forEach(clearTimeout)
      setWave({})
    }
  }, [playing, count, columns])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn("isolate grid w-fit overflow-hidden", className)} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, ${tile}px))`, borderRadius: radius }}>
        {icons.map((name, i) => {
          const icon = ICONS[name]
          const on = !!wave[i] || near === i || focus === i
          const corners = { borderTopLeftRadius: i === 0 ? radius : 0, borderTopRightRadius: i === columns - 1 ? radius : 0, borderBottomLeftRadius: i === count - columns ? radius : 0, borderBottomRightRadius: i === count - 1 ? radius : 0 }
          return (
            <motion.button
              key={`${name}-${i}`}
              type="button"
              aria-label={icon.label}
              className="relative aspect-square cursor-pointer select-none [-webkit-tap-highlight-color:transparent] focus-visible:z-10 focus-visible:outline-3 focus-visible:-outline-offset-6 focus-visible:outline-(--d)"
              style={
                {
                  "--ground": colors?.[name] ?? icon.ground,
                  "--a": icon.tones[0],
                  "--b": icon.tones[1],
                  "--c": icon.tones[2],
                  "--d": icon.tones[3],
                  backgroundColor: "var(--ground)",
                  ...corners,
                } as CSSProperties
              }
              onPointerEnter={(e) => e.pointerType !== "touch" && setNear(i)}
              onPointerLeave={() => setNear((n) => (n === i ? null : n))}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setFocus(i)}
              onBlur={() => setFocus((n) => (n === i ? null : n))}
              onClick={() => {
                if (!playing) spread(i)
                onSelect?.(name)
              }}
              whileTap="pressed"
              initial="rest"
            >
              <motion.svg viewBox="0 0 120 120" aria-hidden className="block size-full" variants={{ rest: { scale: 1 }, pressed: { scale: 0.88 } }} transition={{ type: "spring", stiffness: 520, damping: 18 }}>
                <motion.g initial="rest" animate={on ? "play" : "rest"} custom={duration}>
                  {icon.art(duration)}
                </motion.g>
              </motion.svg>
            </motion.button>
          )
        })}
      </div>
    </MotionConfig>
  )
}
