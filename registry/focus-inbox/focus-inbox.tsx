"use client"

// Rebuilt from Notification stack for focus mode by Gabriel Avédikian (https://x.com/dimtri_G/status/2122411451453419950).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Moon } from "lucide-react"
import { cn } from "@/lib/utils"

export type FocusInboxMessage = {
  id: string
  /** Who it is from. */
  name: string
  /** The message, one line. */
  text: string
  /** Short time, such as "2m". */
  time?: string
  /** Colour of the face, and of the glow when it lands. */
  color: string
  /** Silhouette of the face. Follows from the id when left out. */
  shape?: keyof typeof SHAPES
  /** Your own picture instead of the face, as any CSS background: `url(/me.webp) center/cover`. */
  picture?: string
  /** This one may come through while Focus is on. */
  allowed?: boolean
}

export type FocusInboxProps = {
  /** Newest first. Add one while Focus is on and it shows for a moment, then joins the others. */
  messages: FocusInboxMessage[]
  /** Controlled state of the switch. Leave out to let the panel keep it. */
  focus?: boolean
  /** Starting state when uncontrolled. */
  defaultFocus?: boolean
  onFocusChange?: (focus: boolean) => void
  /** Name of the switch. */
  label?: string
  /** Line shown while messages are held back. */
  silencedLabel?: string
  /** Badge on messages that may come through. */
  allowedLabel?: string
  /** Fill of the switch when it is on. Defaults to the theme's foreground. */
  switchColor?: string
  /** Colour of the eyes. */
  eyeColor?: string
  className?: string
}

const SHAPES = {
  circle: "50%",
  square: "36%",
  leaf: "72% 26% 72% 26%",
  drop: "56% 56% 44% 44%",
  shield: "40% 40% 58% 58%",
} as const
const TURNS = Object.keys(SHAPES) as (keyof typeof SHAPES)[]
/** The same id always gets the same silhouette. */
const shapeOf = (id: string) => TURNS[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TURNS.length]
const LEAN = { circle: 8, square: -7, leaf: 6, drop: 0, shield: -10 } as const

const PAD = 14 // around the rows
const ROW = 56
const GAP = 8
const FACE = 32
const SMALL = 16 // a face in the pill
const STEP = 10 // from one face in the pill to the next
const SHOWN = 5 // faces the pill shows; the count goes on
const HUSH = 50 // room for the silenced line
const STAGGER = 150 // ms between two flights
const LOOK = 1100 // ms a new message stays before it is put away

type Spring = { x: number; v: number }
type Item = { open: Spring; fly: Spring; slot: Spring; land: Spring; silent: boolean; start: number; landed: boolean }

const spring = (x: number): Spring => ({ x, v: 0 })
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function pull(s: Spring, to: number, stiffness: number, damping: number, dt: number) {
  s.v += (-stiffness * (s.x - to) - damping * s.v) * dt
  s.x += s.v * dt
  if (Math.abs(s.x - to) < 0.0008 && Math.abs(s.v) < 0.008) {
    s.x = to
    s.v = 0
    return false
  }
  return true
}

/**
 * An inbox with a Focus switch. Turn it on and every face leaves its message and flies
 * into the switch's row, where the pill counts it; turn it off and they pour out again.
 * Every value is a spring, so a press halfway sends them back from where they are.
 */
export function FocusInbox({
  messages,
  focus,
  defaultFocus = false,
  onFocusChange,
  label = "Focus",
  silencedLabel = "Notifications silenced",
  allowedLabel = "Allowed",
  switchColor,
  eyeColor = "#151517",
  className,
}: FocusInboxProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const [own, setOwn] = useState(defaultFocus)
  const on = focus ?? own
  const [peek, setPeek] = useState(false)
  const [count, setCount] = useState(0)

  // Messages that were taken away stay until their row has closed.
  const [rows, setRows] = useState(messages)
  const [seen, setSeen] = useState(messages)
  if (seen !== messages) {
    setSeen(messages)
    const next = [...messages]
    rows.forEach((row, i) => {
      if (!messages.some((m) => m.id === row.id)) next.splice(Math.min(i, next.length), 0, row)
    })
    setRows(next)
  }

  const held = on ? messages.filter((m) => !m.allowed).length : 0
  const peeking = peek && held > 0

  const panel = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLParagraphElement>(null)
  const pill = useRef<HTMLButtonElement>(null)
  const glow = useRef<HTMLSpanElement>(null)
  const rowEls = useRef(new Map<string, HTMLElement>())
  const faceEls = useRef(new Map<string, HTMLElement>())
  const items = useRef(new Map<string, Item>())
  const body = useRef({ height: spring(0), hush: spring(0), width: spring(0), kick: spring(1), glow: 0, tint: "", frame: 0, last: 0, ready: false, count: 0 })
  const view = useRef({ rows, live: messages, on, peeking, reduce: !!reduce })

  /** Moves everything by `dt` seconds and writes it to the page. True while something still moves. */
  const step = useCallback((dt: number, now: number) => {
    const el = panel.current
    if (!el) return false
    const { rows, live, on, reduce } = view.current
    const b = body.current
    const jump = reduce || !b.ready
    let moving = false
    const go = (s: Spring, to: number, k: number, c: number) => {
      if (jump) {
        s.x = to
        s.v = 0
        return
      }
      const n = Math.max(1, Math.ceil(dt / 0.006))
      let busy = false
      for (let i = 0; i < n; i++) busy = pull(s, to, k, c, dt / n)
      if (busy) moving = true
    }

    const quiet = live.filter((m) => items.current.get(m.id)?.silent)
    const extra = Math.max(0, quiet.length - SHOWN)
    let inside = 0
    let count = 0
    // Rows hang from the bottom, so what is above falls when one below closes.
    let up = PAD + ROW
    for (let i = rows.length - 1; i >= 0; i--) {
      const m = rows[i]
      const it = items.current.get(m.id)
      if (!it) continue
      const waiting = now < it.start && !jump
      if (waiting) moving = true
      const stays = live.some((l) => l.id === m.id)
      go(it.open, stays ? 1 : 0, 260, 28)
      if (!waiting) go(it.fly, it.silent ? 1 : 0, 170, 24)
      go(it.land, 1, 520, 17)
      if (it.silent && stays) go(it.slot, Math.max(0, quiet.length - 1 - quiet.indexOf(m) - extra), 300, 26)

      const u = clamp(it.fly.x)
      if (!it.landed && it.silent && u > 0.94) {
        it.landed = true
        if (!jump) {
          it.land.v = 9
          b.kick.v = 3.2
          b.glow = 1
          b.tint = m.color
        }
      } else if (it.landed && u < 0.9) {
        it.landed = false
        if (!jump) b.kick.v = -1.6
      }
      if (stays && u > 0.55) inside++
      if (stays && it.landed) count++

      const open = clamp(it.open.x, 0, 1.05)
      const gone = smooth(0.08, 0.6, u)
      const bottom = up + GAP - (1 - open) * 18
      up += (ROW + GAP) * open * (1 - smooth(0.12, 1, u))

      const row = rowEls.current.get(m.id)
      if (row) {
        const seen = clamp(open) * (1 - gone)
        row.style.bottom = `${bottom.toFixed(2)}px`
        row.style.opacity = seen.toFixed(3)
        row.style.filter = gone > 0.01 ? `blur(${(gone * 5).toFixed(2)}px)` : "none"
        row.style.transform = `scale(${(1 - gone * 0.05 - (1 - open) * 0.05).toFixed(4)})`
        row.style.visibility = seen < 0.01 ? "hidden" : "visible"
      }
      const face = faceEls.current.get(m.id)
      const slot = pill.current
      if (face && slot) {
        // Sideways first, then down: the way into the pill is a curve.
        const px = 1 - (1 - u) ** 2
        const py = u * u
        const toX = PAD + slot.offsetLeft + 5 + it.slot.x * STEP + SMALL / 2
        const fromX = PAD + 13 + FACE / 2
        const x = fromX + (toX - fromX) * px
        const y = bottom + ROW / 2 + (PAD + ROW / 2 - (bottom + ROW / 2)) * py
        const scale = (1 + (SMALL / FACE - 1) * smooth(0.25, 1, u)) * it.land.x * (0.5 + open * 0.5)
        const spin = Math.sin(Math.PI * u) * 58
        const buried = stays && quiet.length - 1 - quiet.indexOf(m) < extra ? u : 0
        face.style.transform = `translate(${(x - FACE / 2).toFixed(2)}px, ${(FACE / 2 - y).toFixed(2)}px) rotate(${spin.toFixed(2)}deg) scale(${scale.toFixed(4)})`
        face.style.opacity = (clamp(open) * (1 - buried)).toFixed(3)
        face.style.setProperty("--ring", `${(smooth(0.8, 1, u) * 3).toFixed(2)}px`)
      }
    }

    b.count = count
    const n = Math.min(SHOWN, inside)
    const counted = on && live.some((m) => !m.allowed)
    const digits = String(Math.max(1, b.count)).length
    const full = inside > 0 || (counted && view.current.peeking)
    go(b.width, full ? (n ? 5 + (n - 1) * STEP + SMALL + 5 : 8) + digits * 8 + 8 : 0, 420, 32)
    go(b.kick, 1, 460, 18)
    go(b.hush, counted ? 1 : 0, 190, 26)
    const need = up + PAD + HUSH * clamp(b.hush.x)
    go(b.height, need, 300, 30)
    const height = Math.max(b.height.x, need)
    b.glow = jump ? 0 : b.glow * Math.exp(-dt / 0.42)
    if (b.glow > 0.01) moving = true

    el.style.height = `${height.toFixed(2)}px`
    if (line.current) {
      const h = smooth(0.45, 1, b.hush.x)
      line.current.style.opacity = h.toFixed(3)
      line.current.style.filter = h < 0.99 ? `blur(${((1 - h) * 4).toFixed(2)}px)` : "none"
    }
    if (pill.current) {
      const w = Math.max(0, b.width.x)
      pill.current.style.width = `${w.toFixed(2)}px`
      pill.current.style.opacity = clamp(w / 26).toFixed(3)
      pill.current.style.transform = `scale(${b.kick.x.toFixed(4)})`
      pill.current.style.visibility = w < 1 ? "hidden" : "visible"
    }
    if (glow.current) {
      glow.current.style.opacity = b.glow > 0.01 ? b.glow.toFixed(3) : "0"
      glow.current.style.setProperty("--tint", b.tint || "transparent")
    }
    b.ready = true
    setCount(b.count)
    if (!moving && rows.length !== live.length) {
      const left = new Set(live.map((m) => m.id))
      items.current.forEach((_, key) => !left.has(key) && items.current.delete(key))
      setRows(live)
    }
    return moving
  }, [])

  const wake = useCallback(() => {
    const b = body.current
    if (b.frame) return
    b.last = performance.now()
    const tick = (now: number) => {
      const dt = clamp((now - b.last) / 1000, 0, 0.034)
      b.last = now
      b.frame = step(dt, now) ? requestAnimationFrame(tick) : 0
    }
    b.frame = requestAnimationFrame(tick)
  }, [step])

  useLayoutEffect(() => {
    const now = performance.now()
    const first = !body.current.ready
    view.current = { rows, live: messages, on, peeking, reduce: !!reduce }
    const quiet = (m: FocusInboxMessage) => on && !peeking && !m.allowed
    // In: the oldest leaves first. Out: the newest does.
    const leaving = rows.filter((m) => quiet(m) && !(items.current.get(m.id)?.silent ?? false)).reverse()
    const coming = rows.filter((m) => !quiet(m) && items.current.get(m.id)?.silent)
    for (const m of rows) {
      let it = items.current.get(m.id)
      const fresh = !it
      if (!it) {
        it = { open: spring(first ? 1 : 0), fly: spring(0), slot: spring(0), land: spring(1), silent: false, start: 0, landed: false }
        items.current.set(m.id, it)
      }
      const silent = quiet(m)
      if (silent === it.silent) continue
      it.silent = silent
      if (silent) {
        it.start = fresh && !first ? now + LOOK : now + leaving.indexOf(m) * STAGGER
        // A face that sets off takes the free place at the end of the pill.
        if (it.fly.x < 0.05) it.slot = spring(Math.min(SHOWN - 1, leaving.indexOf(m)))
      } else it.start = now + coming.indexOf(m) * (STAGGER * 0.8)
    }
    step(0, now)
    wake()
  }, [rows, messages, on, peeking, reduce, step, wake])

  useEffect(() => {
    const b = body.current
    return () => {
      cancelAnimationFrame(b.frame)
      b.frame = 0
    }
  }, [])

  // Now and then somebody blinks.
  useEffect(() => {
    if (reduce) return
    const timer = setInterval(() => {
      const faces = [...faceEls.current.values()]
      const eyes = faces[Math.floor(Math.random() * faces.length)]?.querySelector("[data-eyes]")
      eyes?.animate({ transform: ["scaleY(1)", "scaleY(.12)", "scaleY(1)"] }, { duration: 170, easing: "ease-in-out" })
    }, 1300)
    return () => clearInterval(timer)
  }, [reduce])

  const toggle = () => {
    setPeek(false)
    if (focus === undefined) setOwn(!on)
    onFocusChange?.(!on)
  }

  const start = PAD * 2 + ROW + messages.length * (ROW + GAP)

  return (
    <div
      ref={panel}
      role="group"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "Escape" && peeking) setPeek(false)
      }}
      className={cn(
        "relative w-[366px] max-w-full rounded-[28px] bg-muted text-foreground select-none dark:bg-muted/45",
        "[--pill:color-mix(in_oklab,var(--foreground)_8%,var(--background))] [--row:var(--background)]",
        "dark:[--pill:color-mix(in_oklab,var(--foreground)_22%,var(--background))] dark:[--row:color-mix(in_oklab,var(--foreground)_12%,var(--background))]",
        className,
      )}
      style={{ height: start }}
    >
      <p
        ref={line}
        aria-hidden
        className="absolute inset-x-0 top-[21px] text-center text-[13px] leading-5 text-muted-foreground"
        style={{ opacity: 0 }}
      >
        {silencedLabel}
      </p>

      <ul className="contents">
        {rows.map((m, i) => {
          const away = on && !peeking && !m.allowed
          return (
            <li
              key={m.id}
              ref={(el) => {
                if (el) rowEls.current.set(m.id, el)
                else rowEls.current.delete(m.id)
              }}
              aria-hidden={away || undefined}
              className="absolute inset-x-3.5 flex h-14 items-start rounded-[18px] bg-[var(--row)] pt-[9px] pr-4 pl-[57px]"
              style={{ bottom: PAD + ROW + GAP + (rows.length - 1 - i) * (ROW + GAP) }}
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[14px] leading-[19px] font-semibold tracking-[-0.01em]">
                  <span className="truncate">{m.name}</span>
                  {m.allowed && (
                    <span
                      className={cn(
                        "rounded-md bg-[var(--pill)] px-1.5 text-[11px] leading-[17px] font-medium tracking-normal text-muted-foreground transition-[opacity,scale] duration-300",
                        on ? "opacity-100" : "scale-90 opacity-0",
                      )}
                    >
                      {allowedLabel}
                    </span>
                  )}
                </span>
                <span className="block truncate text-[13px] leading-[19px] text-muted-foreground">{m.text}</span>
              </span>
              {m.time && <span className="pl-3 text-[12px] leading-[19px] text-muted-foreground/70 tabular-nums">{m.time}</span>}
            </li>
          )
        })}
      </ul>

      <div className="absolute inset-x-3.5 bottom-3.5 flex h-14 items-center rounded-[18px] bg-[var(--row)] pr-3.5 pl-[11px] transition-[scale] duration-200 ease-out has-[[role=switch]:active]:scale-[.98] motion-reduce:transition-none">
        <span
          aria-hidden
          className={cn(
            "grid size-9 place-items-center rounded-full transition-colors duration-300",
            on ? "bg-foreground/[.16] text-foreground" : "bg-foreground/[.06] text-muted-foreground",
          )}
        >
          <Moon className="size-4 transition-[fill,rotate] duration-300" style={{ fill: on ? "currentColor" : "transparent", rotate: on ? "-14deg" : "0deg" }} strokeWidth={1.75} />
        </span>
        <span id={`${id}l`} className="pr-3 pl-2.5 text-[14px] font-semibold tracking-[-0.01em]">
          {label}
        </span>
        <button
          ref={pill}
          type="button"
          aria-expanded={peeking}
          aria-label={peeking ? `Put ${held} away again` : `${held} silenced, show ${held === 1 ? "it" : "them"}`}
          tabIndex={held ? 0 : -1}
          onClick={() => setPeek(!peek)}
          className="relative z-10 h-6 cursor-pointer rounded-full bg-[var(--pill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"
          style={{ width: 0, visibility: "hidden" }}
        >
          <span
            ref={glow}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ opacity: 0, boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--tint) 70%, transparent), 0 0 12px color-mix(in srgb, var(--tint) 55%, transparent), 0 0 34px 6px color-mix(in srgb, var(--tint) 40%, transparent)" } as CSSProperties}
          />
          <span aria-hidden className="absolute inset-0 flex justify-end overflow-hidden rounded-full py-0.5 pr-2 text-[12px] leading-5 font-semibold tabular-nums">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={peeking ? held : Math.max(1, count)}
                className="block min-w-2 text-center"
                initial={reduce ? false : { y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? undefined : { y: -16, opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
              >
                {peeking ? held : Math.max(1, count)}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
        {/* The switch takes presses anywhere on the row. */}
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby={`${id}l`}
          onClick={toggle}
          className={cn(
            "group ml-auto h-7 w-[46px] cursor-pointer rounded-full p-[3px] transition-colors duration-300 after:absolute after:inset-0 after:rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
            on ? "bg-foreground" : "bg-foreground/[.14]",
          )}
          style={on && switchColor ? { backgroundColor: switchColor } : undefined}
        >
          <span
            className={cn(
              "block h-[22px] w-[22px] rounded-full transition-[translate,width,background-color] duration-[420ms] ease-[cubic-bezier(.3,1.35,.5,1)] group-active:w-[26px] motion-reduce:transition-none",
              on ? "translate-x-[18px] bg-background group-active:translate-x-[14px]" : "bg-background dark:bg-foreground",
            )}
          />
        </button>
      </div>

      <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 z-20">
        {/* The oldest lies at the bottom of the pile. */}
        {rows.map((m, i) => {
          const shape = m.shape ?? shapeOf(m.id)
          return (
            <span
              key={m.id}
              ref={(el) => {
                if (el) faceEls.current.set(m.id, el)
                else faceEls.current.delete(m.id)
              }}
              className="absolute bottom-0 left-0 size-8"
              style={{
                zIndex: rows.length - i,
                transform: `translate(${PAD + 13}px, ${FACE / 2 - (PAD + ROW * 1.5 + GAP + (rows.length - 1 - i) * (ROW + GAP))}px)`,
              }}
            >
              <span
                className="grid size-full place-items-center"
                style={{
                  borderRadius: SHAPES[shape],
                  rotate: `${LEAN[shape]}deg`,
                  background: m.picture ?? `radial-gradient(90% 80% at 50% 0%, color-mix(in srgb, #fff 16%, transparent), transparent), linear-gradient(transparent 55%, color-mix(in srgb, #000 12%, transparent)), ${m.color}`,
                  boxShadow: "0 0 0 var(--ring, 0px) var(--pill)",
                }}
              >
                {!m.picture && (
                  <span data-eyes className="flex -translate-y-0.5 gap-[4px]" style={{ rotate: `${8 - LEAN[shape]}deg` }}>
                    <i className="h-2 w-[3px] rounded-full" style={{ background: eyeColor }} />
                    <i className="h-2 w-[3px] rounded-full" style={{ background: eyeColor }} />
                  </span>
                )}
              </span>
            </span>
          )
        })}
      </div>

      <span className="sr-only" aria-live="polite">
        {held ? `${silencedLabel}: ${held}` : ""}
      </span>
    </div>
  )
}
