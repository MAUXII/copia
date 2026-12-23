"use client"

// Rebuilt from iOS keyboard as a typewriter by Soybean° (https://x.com/soybonjour/status/2125285106591936993).
import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type TypewriterKeyboardHandle = {
  /** Taps the key for a character, "\n" for return or "\b" for delete, as a finger would. */
  press: (key: string) => void
}

export type TypewriterKeyboardProps = {
  /** The typed text. */
  value?: string
  /** The text at first, when `value` is not set. */
  defaultValue?: string
  /** Called with the whole text after every key. */
  onChange?: (value: string) => void
  /** Accessible name of the text field behind the keys. */
  label?: string
  /** Milliseconds between pressing a key and its lever striking the paper. */
  strikeDelay?: number
  /** The plate under the keys. Without it, cool grey on light and near black on dark. */
  plateColor?: string
  /** Rings, levers and joints. */
  metalColor?: string
  /** Face of the keys. */
  capColor?: string
  /** Letters on the keys and on the paper. */
  inkColor?: string
  /** Face of the delete key. */
  deleteColor?: string
  /** The strip of paper. */
  paperColor?: string
  /** Presses keys from code. */
  ref?: Ref<TypewriterKeyboardHandle>
  /** Extra classes for the root element. */
  className?: string
}

// Measured on the clip, where a key is 125 wide on a pitch of 142, and scaled to a 436px plate.
const PLATE = { w: 436, h: 236 }
const KEY = 36
const PITCH = 41
const ROWS = [58, 102, 146, 190]
const BARS = 17
const BAR_X = (i: number) => 92 + i * 15.75
/** Where the levers end, hidden between the lower rows. */
const BAR_END = [184, 142, 168, 128]
/** How far a key dips and a lever drops. */
const DIP = 8
const DROP = 7
/** A tap from code or a very quick finger still stays down this long. */
const TAP_MS = 120

/** Characters on one line of the paper. */
const LINE = 18
const LINE_HEIGHT = 20
const MARGIN = 18
const PAPER_H = 54

const LAYERS = {
  abc: ["qwertyuiop", "asdfghjkl", "zxcvbnm"],
  num: ["1234567890", "-/:;()$&@", ",?!'\"#+"],
}
type Layer = keyof typeof LAYERS

type KeySpec = { id: string; x: number; y: number; w: number; char?: string; face: ReactNode }

const icon = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const

function keysFor(layer: Layer): KeySpec[] {
  const [a, b, c] = LAYERS[layer]
  const row = (chars: string, x: number, y: number) =>
    [...chars].map((char, i): KeySpec => ({ id: `${y}-${i}`, x: x + i * PITCH, y, w: KEY, char, face: char.toUpperCase() }))
  return [
    ...row(a, 33.5, ROWS[0]),
    ...row(b, 54, ROWS[1]),
    ...row(c, 95, ROWS[2]),
    {
      id: "shift", x: 42.75, y: ROWS[2], w: 54.5,
      face: <svg viewBox="0 0 20 20" className="size-[19px]"><path {...icon} d="M10 2.5 3.5 9.500h3.300v7h6.400v-7h3.300Z" /></svg>,
    },
    {
      id: "delete", x: 393.25, y: ROWS[2], w: 54.5,
      face: <svg viewBox="0 0 24 18" className="w-[23px]"><path {...icon} strokeWidth={1.7} d="M8 2.500h11.500a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8L2 9Zm3.5 4 5 5m0-5-5 5" /></svg>,
    },
    { id: "layer", x: 42.75, y: ROWS[3], w: 54.5, face: <span className="text-[13px] tracking-tight">{layer === "abc" ? "123" : "ABC"}</span> },
    { id: "dot", x: 95, y: ROWS[3], w: KEY, char: ".", face: "." },
    { id: "space", x: 219.75, y: ROWS[3], w: 200.5, char: " ", face: null },
    {
      id: "return", x: 374.25, y: ROWS[3], w: 92.5, char: "\n",
      face: <svg viewBox="0 0 24 18" className="w-[24px]"><path {...icon} d="M20.5 2.500v5.500a2 2 0 0 1-2 2H4m4.5-4.500L4 10l4.5 4.5" /></svg>,
    },
  ]
}
const KEYS = { abc: keysFor("abc"), num: keysFor("num") }

function find(char: string): { layer: Layer; key: KeySpec } | null {
  for (const layer of ["abc", "num"] as const) {
    const key = KEYS[layer].find((k) => k.char === char.toLowerCase())
    if (key) return { layer, key }
  }
  return null
}

/** Breaks the text into the lines of the paper. */
function linesOf(text: string) {
  return text.split("\n").flatMap((line) => line.match(new RegExp(`.{1,${LINE}}`, "gu")) ?? [""])
}

/** Every letter sits a hair off the line and takes ink a little differently, as on a real machine. */
function Printed({ line }: { line: string }) {
  return [...line].map((char, i) => {
    const n = Math.sin((i + 1) * 12.9898 + char.charCodeAt(0) * 4.1) * 43758.5
    const r = n - Math.floor(n)
    return (
      <span key={i} className="inline-block w-[1ch] text-center" style={{ transform: `translateY(${((r - 0.5) * 1.3).toFixed(2)}px)`, opacity: 0.78 + r * 0.22 }}>
        {char === " " ? "\u00a0" : char}
      </span>
    )
  })
}

/**
 * A typewriter you type on: round keys that dip on their levers, and a strip of
 * paper that takes each letter when the lever strikes and steps aside for the next.
 * Press the keys, or point at it and use your own keyboard.
 */
export function TypewriterKeyboard({
  value,
  defaultValue = "",
  onChange,
  label = "Typewriter",
  strikeDelay = 220,
  plateColor,
  metalColor = "#85878d",
  capColor = "#ececf2",
  inkColor = "#2b2c30",
  deleteColor = "#cb1b39",
  paperColor = "#fbfaf4",
  ref,
  className,
}: TypewriterKeyboardProps) {
  const reduce = Boolean(useReducedMotion())
  const ids = useId()
  const [own, setOwn] = useState(defaultValue)
  const text = value ?? own
  const [printed, setPrinted] = useState(text)
  const [layer, setLayer] = useState<Layer>("abc")
  const [shift, setShift] = useState(false)
  const [down, setDown] = useState<ReadonlySet<string>>(new Set())

  const field = useRef<HTMLTextAreaElement>(null)
  const hovered = useRef(false)
  const paper = useRef<HTMLDivElement>(null)
  const bars = useRef<(SVGGElement | null)[]>([])
  const pressedAt = useRef(new Map<string, number>())
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  // Several keys can land before React renders again, so the newest text lives here.
  const latest = useRef(text)
  useEffect(() => {
    latest.current = text
  }, [text])

  const later = useCallback((ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      run()
    }, ms)
    timers.current.add(timer)
  }, [])
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  // The letter reaches the paper when its lever does. Fast typing overlaps and stays in order.
  useEffect(() => later(reduce ? 0 : strikeDelay, () => setPrinted(text)), [text, reduce, strikeDelay, later])

  const commit = useCallback(
    (next: string) => {
      latest.current = next
      setOwn(next)
      onChange?.(next)
    },
    [onChange],
  )

  const lower = useCallback(
    (key: KeySpec) => {
      pressedAt.current.set(key.id, performance.now())
      setDown((d) => new Set(d).add(key.id))
      if (reduce || key.id === "shift" || key.id === "layer") return
      // The second beat: the nearest lever drops, just after the key is back up.
      const bar = Math.min(BARS - 1, Math.max(0, Math.round((key.x - BAR_X(0)) / 15.75)))
      bars.current[bar]?.animate(
        [{ transform: "none" }, { transform: `translateY(${DROP}px)`, offset: 0.3 }, { transform: `translateY(${DROP}px)`, offset: 0.55 }, { transform: "none" }],
        { duration: 170, delay: Math.max(0, strikeDelay - 40), easing: "ease-out" },
      )
      paper.current?.animate([{ transform: "none" }, { transform: "translateY(-1.5px)", offset: 0.3 }, { transform: "none" }], { duration: 90, delay: strikeDelay })
    },
    [reduce, strikeDelay],
  )
  const raise = useCallback(
    (id: string) => {
      const since = pressedAt.current.get(id)
      if (since === undefined) return
      later(Math.max(0, TAP_MS - (performance.now() - since)), () => {
        // Pressed again in the meantime: that press lifts it.
        if (pressedAt.current.get(id) !== since) return
        pressedAt.current.delete(id)
        setDown((d) => {
          const next = new Set(d)
          next.delete(id)
          return next
        })
      })
    },
    [later],
  )

  /** What a key does to the text, for presses that don't come through the field. */
  const act = useCallback(
    (key: KeySpec) => {
      if (key.id === "shift") setShift((s) => !s)
      else if (key.id === "layer") setLayer((l) => (l === "abc" ? "num" : "abc"))
      else if (key.id === "delete") commit([...latest.current].slice(0, -1).join(""))
      else if (key.char) {
        commit(latest.current + (shift ? key.char.toUpperCase() : key.char))
        setShift(false)
      }
    },
    [commit, shift],
  )

  /** The key that carries a character, turning the keyboard to its layer when needed. */
  const locate = useCallback((name: string) => {
    if (name === "\b" || name === "Backspace") return KEYS.abc.find((k) => k.id === "delete")!
    if (name === "Shift") return KEYS.abc.find((k) => k.id === "shift")!
    const hit = find(name === "Enter" ? "\n" : name)
    if (hit && !["dot", "space", "return"].includes(hit.key.id)) setLayer(hit.layer)
    return hit?.key ?? null
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      press: (name) => {
        const key = locate(name)
        if (key) {
          lower(key)
          raise(key.id)
        }
        commit(name === "\b" ? [...latest.current].slice(0, -1).join("") : latest.current + name)
      },
    }),
    [commit, locate, lower, raise],
  )

  // Point at it and type: the first key moves focus to the field, which then receives it.
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      const busy = document.activeElement?.closest("input, textarea, select, [contenteditable=true]")
      if (!hovered.current || busy || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.length !== 1 && e.key !== "Backspace") return
      const el = field.current
      if (!el) return
      el.focus({ preventScroll: true })
      el.setSelectionRange(el.value.length, el.value.length)
      const key = locate(e.key)
      if (key) lower(key)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [locate, lower])

  const onFieldKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = locate(e.key)
    if (key && !(e.repeat && key.id === "shift")) lower(key)
  }

  const onKeyPointer = (e: PointerEvent<HTMLButtonElement>, key: KeySpec) => {
    if (e.button !== 0) return
    // Keeps the caret in the field, so your own keyboard goes on working.
    e.preventDefault()
    if (e.isTrusted) field.current?.focus({ preventScroll: true })
    lower(key)
    act(key)
  }

  const lines = useMemo(() => linesOf(printed), [printed])
  const column = [...lines[lines.length - 1]].length
  const at = useMotionValue(column)
  const x = useTransform(at, (c) => `calc(${(-c - 0.5).toFixed(3)} * 1ch)`)
  const before = useRef(column)
  useEffect(() => {
    // One letter is a crisp step; a new line sweeps the paper back.
    const far = Math.abs(column - before.current) > 1
    before.current = column
    if (reduce) {
      at.set(column)
      return
    }
    const run = animate(at, column, far ? { type: "spring", stiffness: 190, damping: 24 } : { type: "spring", stiffness: 900, damping: 46 })
    return () => run.stop()
  }, [at, column, reduce])

  const style = {
    "--metal": metalColor,
    "--metal-light": `color-mix(in oklab, ${metalColor} 45%, white)`,
    "--metal-dark": `color-mix(in oklab, ${metalColor} 52%, black)`,
    "--cap": capColor,
    ...(plateColor ? { "--plate": plateColor } : null),
    width: PLATE.w,
    height: PLATE.h + PAPER_H,
  } as CSSProperties

  return (
    <div
      className={cn("group/type relative select-none [--plate:#dadae2] dark:[--plate:#2a2b30]", className)}
      style={style}
      onPointerEnter={() => (hovered.current = true)}
      onPointerLeave={() => (hovered.current = false)}
    >
      <textarea
        ref={field}
        aria-label={label}
        value={text}
        inputMode="none"
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
        className="pointer-events-none absolute top-1/2 left-1/2 size-px resize-none opacity-0"
        onChange={(e) => commit(e.target.value)}
        onKeyDown={onFieldKey}
        onKeyUp={(e) => {
          const key = locate(e.key)
          if (key) raise(key.id)
        }}
        onBlur={() => [...pressedAt.current.keys()].forEach(raise)}
      />

      {/* The roller the paper is wound on. */}
      <div aria-hidden className="absolute rounded-[5px]" style={{ left: 14, right: 14, top: PAPER_H - 11, height: 22, background: "linear-gradient(#6a6c71, #3a3b3f 22%, #1c1d20 60%, #0f1012)", boxShadow: "0 1px 3px rgb(0 0 0 / 0.35)" }}>
        <span className="absolute inset-y-1 -left-2 w-2 rounded-l-[3px] bg-[linear-gradient(var(--metal-light),var(--metal)_40%,var(--metal-dark))]" />
        <span className="absolute inset-y-1 -right-2 w-2 rounded-r-[3px] bg-[linear-gradient(var(--metal-light),var(--metal)_40%,var(--metal-dark))]" />
      </div>

      {/* The paper moves, not the lever: every letter lands over the same spot. */}
      <motion.div
        aria-hidden
        className="absolute font-bold"
        style={{ left: PLATE.w / 2, top: 0, x, fontFamily: '"American Typewriter", "Courier Prime", "Courier New", Courier, monospace', fontSize: 16, color: inkColor }}
      >
        <div
          ref={paper}
          className="relative overflow-hidden rounded-t-[2px]"
          style={{
            marginLeft: -MARGIN,
            width: `calc(${LINE}ch + ${MARGIN * 2}px)`,
            height: PAPER_H + 6,
            backgroundColor: paperColor,
            backgroundImage: "linear-gradient(rgb(0 0 0 / 0.05), transparent 30%, transparent 62%, rgb(0 0 0 / 0.13) 88%)",
            boxShadow: "0 -1px 0 rgb(255 255 255 / 0.5), 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 3px 8px rgb(0 0 0 / 0.22)",
          }}
        >
          {lines.slice(-4).map((line, i, shown) => (
            <div
              key={lines.length - shown.length + i}
              className="absolute whitespace-nowrap transition-[bottom,opacity] duration-200 ease-out"
              style={{ left: MARGIN, bottom: 12 + (shown.length - 1 - i) * LINE_HEIGHT, lineHeight: `${LINE_HEIGHT}px`, opacity: i === shown.length - 1 ? 1 : 0.5 }}
            >
              <Printed line={line} />
            </div>
          ))}
        </div>
      </motion.div>

      <div
        className="absolute inset-x-0 bottom-0 rounded-[28px] bg-(--plate) shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.2),0_14px_30px_-14px_rgb(0_0_0/0.45)] group-has-[textarea:focus-visible]/type:outline-2 group-has-[textarea:focus-visible]/type:outline-offset-3 group-has-[textarea:focus-visible]/type:outline-ring"
        style={{ height: PLATE.h }}
      >
        <svg aria-hidden viewBox={`0 0 ${PLATE.w} ${PLATE.h}`} className="absolute inset-0 size-full rounded-[inherit]">
          <defs>
            <linearGradient id={`${ids}m`}>
              <stop offset="0" stopColor="var(--metal-dark)" />
              <stop offset="0.16" stopColor="var(--metal-light)" />
              <stop offset="0.36" stopColor="var(--metal)" />
              <stop offset="0.62" stopColor="color-mix(in oklab, var(--metal) 78%, black)" />
              <stop offset="1" stopColor="color-mix(in oklab, var(--metal) 34%, black)" />
            </linearGradient>
            <linearGradient id={`${ids}h`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#1d1e21" />
              <stop offset="0.35" stopColor="color-mix(in oklab, var(--metal) 80%, black)" />
              <stop offset="1" stopColor="color-mix(in oklab, var(--metal) 85%, black)" />
            </linearGradient>
            <filter colorInterpolationFilters="sRGB" id={`${ids}b`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <filter colorInterpolationFilters="sRGB" id={`${ids}s`} x="-20%" y="-10%" width="140%" height="130%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          {/* Shade under the machinery. */}
          <g fill="#0d1112" filter={`url(#${ids}b)`}>
            <path d="M96 26h250l22 60 24 116H52l22-116Z" opacity="0.34" />
            <rect x="24" y="172" width="396" height="42" rx="20" opacity="0.22" />
          </g>
          {/* Shadows the levers drop on the plate. */}
          <g stroke="#0d1112" strokeWidth="5" opacity="0.4" filter={`url(#${ids}s)`}>
            {Array.from({ length: BARS }, (_, i) => (
              <path key={i} d={`M${BAR_X(i) + 5} 26V${BAR_END[i % 4]}`} />
            ))}
          </g>
          {/* Hooks and brackets under the space bar. */}
          {[138, 186, 262, 294].map((hx) => (
            <g key={hx}>
              <path d={`M${hx + 2.6} 218v-9c0-1 2.6-1 2.6 0v9.500a5 5 0 0 1-7.6 3.500Z`} fill="var(--metal-dark)" />
              <path d={`M${hx - 2.4} 190h4.800v31a3.5 3.5 0 0 1-4.8 0Z`} fill={`url(#${ids}m)`} />
            </g>
          ))}
          {[158, 278].map((bx) => (
            <g key={bx}>
              <rect x={bx - 14} y="196" width="28" height="18" rx="4" fill="var(--metal)" stroke="var(--metal-dark)" />
              <path d={`M${bx - 4} 198v14M${bx} 198v14M${bx + 4} 198v14`} stroke="var(--metal-dark)" strokeWidth="1.6" />
              <circle cx={bx - 10} cy="210" r="1.5" fill="var(--metal-dark)" />
              <circle cx={bx + 10} cy="210" r="1.5" fill="var(--metal-dark)" />
            </g>
          ))}
          {/* The levers, each hooked through its slot. */}
          {Array.from({ length: BARS }, (_, i) => {
            const bx = BAR_X(i)
            // Seen from the middle, the outer ones show more of their inner side.
            const lean = ((8 - i) / 8) * 1.6
            const cx = bx - 1.4 - lean
            return (
              <g key={i}>
                <rect x={bx - 2.6} y="10" width="6.8" height="21" rx="3.4" fill="#08090a" />
                <path d={`M${bx - 3} 13a3.8 3.8 0 0 1 7.6 0`} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.6" />
                <g ref={(node) => void (bars.current[i] = node)}>
                  {/* It comes out of the slot, bends over its lip and runs down. */}
                  <path d={`M${bx + 2.4} 13.5C${cx} 13 ${cx} 18 ${cx} 28`} fill="none" stroke={`url(#${ids}h)`} strokeWidth="4.8" />
                  <path d={`M${bx + 0.4} 15.5C${cx - 1.3} 16 ${cx - 1.3} 20 ${cx - 1.3} 28`} fill="none" stroke="var(--metal-light)" strokeWidth="1.1" opacity="0.85" />
                  <rect x={cx - 2.4} y="27" width="4.8" height={BAR_END[i % 4] - 27} fill={`url(#${ids}m)`} />
                </g>
              </g>
            )
          })}
          {/* Outer rods and the joints between the rows. */}
          {[31, 74, 156, 280, 360].map((rx, i) => (
            <g key={rx}>
              <rect x={rx - 2.4} y={i % 4 === 0 ? 100 : 110} width="4.8" height={i % 4 === 0 ? 88 : 78} fill={`url(#${ids}m)`} />
              {[i % 2 ? 110 : 100, 137].map((jy) => (
                <g key={jy}>
                  <rect x={rx - 5} y={jy - 4} width="10" height="8" rx="2.5" fill="var(--metal-dark)" />
                  <rect x={rx - 5} y={jy - 4} width="3.5" height="8" rx="1.7" fill="var(--metal-light)" />
                  <rect x={rx + 2} y={jy - 3} width="2.5" height="6" rx="1.2" fill="var(--metal)" />
                </g>
              ))}
            </g>
          ))}
        </svg>
        {/* The guide the levers strike through. */}
        <span aria-hidden className="absolute -top-[5px] left-1/2 h-[9px] w-[18px] -translate-x-1/2 rounded-[2px] bg-[linear-gradient(var(--metal-light),var(--metal)_45%,var(--metal-dark))] shadow-[0_1px_2px_rgb(0_0_0/0.4)] [clip-path:polygon(0_0,28%_0,28%_55%,72%_55%,72%_0,100%_0,100%_100%,0_100%)]" />

        {KEYS[layer].map((key) => {
          const isDown = down.has(key.id) || (key.id === "shift" && shift)
          return (
            <button
              key={key.id}
              type="button"
              tabIndex={-1}
              aria-hidden
              className={cn(
                "absolute cursor-pointer touch-manipulation outline-none transition-[transform,filter] will-change-transform before:absolute before:-inset-x-[2.5px] before:-inset-y-[4px]",
                isDown ? "duration-[60ms] ease-out" : "duration-[140ms] ease-[cubic-bezier(0.3,1.35,0.5,1)]",
              )}
              style={{
                left: key.x - key.w / 2,
                top: key.y - KEY / 2,
                width: key.w,
                height: KEY,
                color: inkColor,
                transform: isDown ? `translateY(${DIP}px) scale(0.95)` : "none",
                filter: isDown ? "brightness(0.82)" : "none",
              }}
              onPointerDown={(e) => onKeyPointer(e, key)}
              onPointerUp={() => raise(key.id)}
              onPointerLeave={() => raise(key.id)}
              onPointerCancel={() => raise(key.id)}
            >
              {/* The stem goes down with its key. */}
              {key.y < ROWS[3] && (
                <span className="absolute left-1/2 -z-10 h-[24px] w-[4.5px] -translate-x-1/2 bg-[linear-gradient(90deg,var(--metal-dark),var(--metal)_35%,var(--metal-dark))]" style={{ top: KEY - 4 }} />
              )}
              <span
                className="absolute inset-0 rounded-full transition-shadow duration-100"
                style={{
                  background: "linear-gradient(160deg, color-mix(in oklab, var(--metal) 30%, white), var(--metal) 50%, color-mix(in oklab, var(--metal) 72%, black))",
                  boxShadow: `0 0 0 0.5px color-mix(in oklab, var(--metal) 80%, black), inset 0 1px 0.5px rgb(255 255 255 / 0.65), ${isDown ? "0 1px 2px rgb(0 0 0 / 0.5)" : "0 1.5px 0 color-mix(in oklab, var(--metal) 62%, black), 3px 8px 8px rgb(0 0 0 / 0.36)"}`,
                }}
              />
              <span
                className="absolute inset-[3.5px] grid place-items-center rounded-full"
                style={{
                  background: `radial-gradient(120% 120% at 35% 20%, rgb(255 255 255 / 0.55), transparent 55%) ${key.id === "delete" ? deleteColor : "var(--cap)"}`,
                  boxShadow: "0 0 0 0.75px rgb(0 0 0 / 0.38), inset 0 1.5px 2px rgb(0 0 0 / 0.2), inset 0 -1px 1px rgb(255 255 255 / 0.6)",
                  fontFamily: '"Bookman Old Style", "URW Bookman", Rockwell, "Roboto Slab", Georgia, serif',
                  fontSize: 19,
                  WebkitTextStroke: "0.35px",
                  lineHeight: 1,
                }}
              >
                {key.face}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
