"use client"

// Rebuilt from the ID card by Tobias Whetton (https://x.com/TobiasWhetton/status/2112689798167269563). Only the video was used.
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, animate, motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type HoloBadgePerson = {
  name: string
  /** A portrait, best cut out and black and white. It is printed into the card. */
  photo: string
  /** Small name and value pairs. The first four fit beside the portrait. */
  fields: [label: string, value: string][]
  /** The number at the top and in the coded lines. Defaults to the place in the list. */
  number?: string
}

export type HoloBadgeProps = {
  people: HoloBadgePerson[]
  /** Who is on the card. Leave it out to let the names below choose. */
  value?: number
  onChange?: (index: number) => void
  /** Up to three short lines at the top left. The first one also names the sleeve. */
  issuer: string[]
  /** Letters punched down the right side, and the start of the coded lines. */
  code?: string
  /** A picture printed behind everything, in one colour. */
  backdrop?: string
  /** In the sleeve or out of it. Leave it out and a press or a pull changes it. */
  tucked?: boolean
  onTuckedChange?: (tucked: boolean) => void
  /** Strength of the coloured light. */
  sheen?: number
  /** How far the card turns after the pointer, in degrees. */
  tilt?: number
  /** Turns slowly by itself until someone points at it. */
  sway?: boolean
  /** Card, left to right. */
  leftColor?: string
  middleColor?: string
  rightColor?: string
  /** Printed words and the portrait. */
  inkColor?: string
  labelColor?: string
  /** The emblem. */
  accentColor?: string
  /** The small second portrait. */
  goldColor?: string
  sleeveColor?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 210, damping: 24 } as const
/** The lines and small peaks that only show where the light falls. */
const MARKS = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='84' viewBox='0 0 120 84' fill='none' stroke='black'><g stroke-width='.55'>${[0, 6, 12, 18, 24, 30, 36].map((y) => `<path d='M0 ${y + 4}C20 ${y - 10} 40 ${y + 18} 60 ${y + 4}S100 ${y - 10} 120 ${y + 4}'/>`).join("")}</g><g stroke-width='.8' stroke-linejoin='round'><path d='M16 76l14-22 8 12 6-8 12 18z'/><path d='M76 76l14-22 8 12 6-8 12 18z'/></g></svg>`,
)}")`
const RAINBOW = "linear-gradient(105deg,#ff5fa8,#ffb14d,#f6f45a,#5cf2a0,#45d4ff,#7d7bff,#ff5fd2,#ffb14d,#f6f45a,#5cf2a0,#45d4ff,#7d7bff)"

/** Pads a word the way passports do. */
const coded = (text: string, length: number) => (text.toUpperCase().replace(/[^A-Z0-9<]/g, "<") + "<".repeat(length)).slice(0, length)

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function Emblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" aria-hidden className={className} fill="currentColor">
      <circle cx="47" cy="10" r="6.5" />
      <path d="M1 42 21 8l5 7 4-4 9 14 4-5 20 22h-9l-3-5-3 5h-5l-6-11-5 11h-6l4-13-7-8-7 21h-5l3-11-8 11z" />
    </svg>
  )
}

/** Swaps what is inside with a blur, like print that has not dried. */
function Print({ id, children, className }: { id: string | number; children: ReactNode; className?: string }) {
  const reduce = useStill()
  const wet = { opacity: 0, filter: reduce ? "blur(0px)" : "blur(6px)" }
  return (
    <span className={cn("grid [&>*]:[grid-area:1/1]", className)}>
      <AnimatePresence initial={false}>
        <motion.span key={id} initial={wet} animate={{ opacity: 1, filter: "blur(0px)" }} exit={wet} transition={{ duration: 0.3 }}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * A membership card with light that moves over it as it turns. A dark sleeve comes up over it to change
 * the person, and you can pull the card out of it, or push it back in.
 */
export function HoloBadge({
  people,
  value,
  onChange,
  issuer,
  code = "MEMBER",
  backdrop,
  tucked: tuckedProp,
  onTuckedChange,
  sheen = 1,
  tilt = 13,
  sway = true,
  leftColor = "#a6e0f3",
  middleColor = "#dff5ea",
  rightColor = "#f7c6da",
  inkColor = "#12141a",
  labelColor = "#3a57cc",
  accentColor = "#e2352b",
  goldColor = "#d3a024",
  sleeveColor = "#1f1d1b",
  className,
}: HoloBadgeProps) {
  const reduce = useStill()
  const id = useId()
  const [own, setOwn] = useState(value ?? 0)
  const [ownTucked, setOwnTucked] = useState(false)
  const active = Math.min(value ?? own, people.length - 1)
  const tucked = tuckedProp ?? ownTucked
  /** Who is printed now. It lags behind `active` until the sleeve hides the change. */
  const [printed, setPrinted] = useState(active)
  const person = people[Math.min(printed, people.length - 1)]
  const number = person.number ?? String(printed + 1).padStart(2, "0")

  const root = useRef<HTMLDivElement>(null)
  const lift = useMotionValue(0)
  const drift = useMotionValue(0)
  const cover = useMotionValue(tucked ? 1 : 0)
  const [rx, ry] = [useMotionValue(0), useMotionValue(0)]
  const seen = useRef({ x: 0, y: 0, vx: 0, vy: 0, near: false, touched: false, clock: 0 })
  const hand = useRef<{ x: number; y: number; moved: boolean; em: number } | null>(null)
  const latest = useRef({ tucked, active, first: true })
  const run = useRef(0)

  const em = () => (root.current ? parseFloat(getComputedStyle(root.current).fontSize) : 16)
  const go = useCallback((mv: typeof lift, to: number, quick = false) => animate(mv, to, reduce ? { duration: 0 } : quick ? { duration: 0.42, ease: [0.3, 0.7, 0.2, 1] } : SPRING), [reduce])

  // One small play for every change: the sleeve comes, the print changes under it, the card comes out.
  useEffect(() => {
    const was = latest.current
    const swap = was.active !== active
    if (!was.first && !swap && was.tucked === tucked) return
    latest.current = { tucked, active, first: false }
    if (was.first) return
    const turn = ++run.current
    const wait = (ms: number) => new Promise<boolean>((done) => setTimeout(() => done(run.current === turn), reduce ? 0 : ms))
    void (async () => {
      if (swap || tucked) {
        go(lift, 0)
        go(cover, 1, true)
        if (!(await wait(swap ? 300 : 0))) return
      }
      if (swap) {
        setPrinted(active)
        if (!(await wait(420))) return
      }
      if (tucked) return
      go(lift, -2.7)
      if (!(await wait(330))) return
      go(cover, 0, true)
      if (!(await wait(90))) return
      go(lift, 0)
    })()
  }, [active, tucked, reduce, go, lift, cover])

  const tuck = (next: boolean) => {
    if (tuckedProp === undefined) setOwnTucked(next)
    onTuckedChange?.(next)
  }
  const choose = (i: number) => {
    if (value === undefined) setOwn(i)
    if (i !== active) onChange?.(i)
  }

  useAnimationFrame((_, delta) => {
    const m = seen.current
    const dt = Math.min(delta, 34) / 1000
    if (reduce) return
    if (!m.near && sway && !m.touched) {
      m.clock += dt
      m.x = Math.sin(m.clock * 1.25) * 0.62
      m.y = Math.sin(m.clock * 0.9 + 0.6) * 0.36
    } else if (!m.near) m.x = m.y = 0
    const quiet = latest.current.tucked ? 0.45 : 1
    m.vx += ((m.x * tilt * quiet - ry.get()) * 130 - m.vx * 17) * dt
    m.vy += ((-m.y * tilt * 0.8 * quiet - rx.get()) * 130 - m.vy * 17) * dt
    ry.set(ry.get() + m.vx * dt)
    rx.set(rx.get() + m.vy * dt)
  })

  const point = (e: PointerEvent<HTMLElement>) => {
    const box = root.current?.getBoundingClientRect()
    if (!box) return
    const m = seen.current
    m.near = m.touched = true
    m.x = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1))
    m.y = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1))
    if (tucked && !hand.current && e.pointerType === "mouse" && lift.get() > -0.5 && !lift.isAnimating()) go(lift, -1.5)
    const h = hand.current
    if (!h) return
    const [dx, dy] = [(e.clientX - h.x) / h.em, (e.clientY - h.y) / h.em]
    if (Math.hypot(dx, dy) > 0.5) h.moved = true
    if (!h.moved) return
    drift.set(dx * 0.1)
    if (tucked) lift.set(dy < 0 ? Math.max(dy, -11) : dy * 0.12)
    else {
      lift.set(dy < 0 ? dy * 0.12 : Math.min(dy * 0.15, 0.5))
      // Pushed down, the sleeve rises to meet it.
      cover.set(Math.min(1, Math.max(0, dy / 6.5)))
    }
  }
  const drop = (e: PointerEvent<HTMLElement>, cancel = false) => {
    const h = hand.current
    hand.current = null
    if (e.pointerType !== "mouse") seen.current.near = false
    if (!h) return
    go(drift, 0)
    const dy = (e.clientY - h.y) / h.em
    const turned = !cancel && (!h.moved || (tucked ? dy < -4 : dy > 4))
    if (turned) return tuck(!tucked)
    go(lift, 0)
    go(cover, tucked ? 1 : 0, true)
  }

  const cardY = useTransform(lift, (v) => `${v}em`)
  const cardX = useTransform(drift, (v) => `${v}em`)
  const sleeveY = useTransform(cover, (v) => `${(1 - v) * 1.8}em`)
  const lightX = useTransform(ry, (v) => `${50 + v * 4.4}%`)
  const lightY = useTransform(rx, (v) => `${50 - v * 4.4}%`)
  const slide = useTransform([rx, ry], ([a, b]: number[]) => `${50 + b * 3.1 + a * 1.4}% 50%`)
  const glareX = useTransform(ry, (v) => `${50 - v * 5.5}% 50%`)
  const mono = "font-mono tracking-[-.02em]"
  const [first, ...rest] = person.name.split(" ")
  const lines = [`${coded(`${code}<${rest.join("<")}<<${first}`, 30)}`, `${coded(`${number}<${person.fields.map((f) => f[1]).join("")}`, 26)}<<${number.slice(-2)}`]
  const onNames = (e: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!way) return
    e.preventDefault()
    const next = (active + way + people.length) % people.length
    choose(next)
    document.getElementById(`${id}${next}`)?.focus()
  }

  return (
    <div
      ref={root}
      className={cn("relative flex w-[33.6em] flex-col items-center gap-[2em] [line-height:1] text-[14px] select-none", className)}
      style={{ "--ink": inkColor, "--label": labelColor, "--sleeve": sleeveColor, "--gold": goldColor } as CSSProperties}
    >
      <div className="relative h-[20.2em] w-[32em] [perspective:70em]" onPointerMove={point} onPointerLeave={() => {
        seen.current.near = false
        if (tucked && !hand.current) go(lift, 0)
      }}>
        {/* The back of the sleeve */}
        <motion.div aria-hidden style={{ opacity: cover, y: sleeveY }} className="absolute inset-x-[-.8em] top-[.5em] bottom-[-.7em] rounded-[1em] bg-(--sleeve) shadow-[0_2.4em_3.4em_-1.6em_rgb(0_0_0/.5)] [filter:brightness(.82)]" />
        <motion.div
          role="button"
          tabIndex={0}
          aria-pressed={tucked}
          aria-label={`Card of ${person.name}. ${tucked ? "Take it out" : "Put it in the sleeve"}`}
          onPointerDown={(e) => {
            if (e.button) return
            e.currentTarget.setPointerCapture(e.pointerId)
            hand.current = { x: e.clientX, y: e.clientY, moved: false, em: em() }
          }}
          onPointerUp={drop}
          onPointerCancel={(e) => drop(e, true)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return
            e.preventDefault()
            tuck(!tucked)
          }}
          className="absolute inset-0 cursor-grab touch-none overflow-hidden rounded-[1.15em] text-(--ink) shadow-[0_1.6em_3em_-1.2em_rgb(0_0_0/.45),0_0_0_1px_rgb(0_0_0/.05)] outline-offset-4 outline-ring [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 active:cursor-grabbing"
          style={{ rotateX: rx, rotateY: ry, x: cardX, y: cardY, background: `linear-gradient(100deg, ${leftColor}, ${middleColor} 52%, ${rightColor} 92%)` }}
        >
          {backdrop && <div aria-hidden className="absolute inset-0 bg-cover bg-bottom opacity-60 mix-blend-soft-light" style={{ backgroundImage: `url(${backdrop})` }} />}
          {backdrop && <div aria-hidden className="absolute inset-0 bg-cover bg-bottom opacity-[.42] mix-blend-multiply [mask-image:linear-gradient(transparent,#000_40%)]" style={{ backgroundImage: `linear-gradient(100deg, color-mix(in oklab, ${leftColor}, ${labelColor} 45%), color-mix(in oklab, ${middleColor}, ${inkColor} 38%) 50%, color-mix(in oklab, ${rightColor}, ${labelColor} 34%)), url(${backdrop})`, backgroundBlendMode: "screen" }} />}
          {/* Light lies under the ink, so the words stay black: a wash of colour, white foil inside a moving spot, a soft glare */}
          <motion.div aria-hidden className="absolute inset-0 bg-[length:260%_100%] mix-blend-soft-light" style={{ backgroundImage: RAINBOW, backgroundPosition: slide, opacity: 0.3 * sheen }} />
          <motion.div aria-hidden className="absolute inset-0" style={{ "--lx": lightX, "--ly": lightY, opacity: Math.min(1, 0.85 * sheen), maskImage: "radial-gradient(58% 80% at var(--lx) var(--ly), #000 20%, rgb(0 0 0 / .22))" } as unknown as CSSProperties}>
            <motion.div className="absolute inset-0 bg-[length:180%_100%] [mask-size:9.6em_6.72em]" style={{ backgroundImage: `linear-gradient(rgb(255 255 255 / .72), rgb(255 255 255 / .72)), ${RAINBOW}`, backgroundPosition: slide, maskImage: MARKS }} />
          </motion.div>
          <motion.div aria-hidden className="absolute inset-0 bg-[length:300%_100%] mix-blend-soft-light [background-image:linear-gradient(112deg,transparent_38%,rgb(255_255_255/.9)_48%,rgb(255_255_255/.2)_53%,rgb(255_255_255/.6)_56%,transparent_64%)]" style={{ backgroundPosition: glareX, opacity: Math.min(1, 0.8 * sheen) }} />
          <div aria-hidden className="absolute inset-0 opacity-[.07] [background:repeating-linear-gradient(90deg,var(--ink)_0_1px,transparent_1px_5.33em),repeating-linear-gradient(var(--ink)_0_1px,transparent_1px_5.05em)]" />

          <div className="absolute top-[1.35em] left-[1.6em] grid gap-[.42em] text-[.86em] font-medium tracking-[-.01em]">
            {issuer.slice(0, 3).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
          <div className="absolute top-[1.15em] right-[1.5em] flex items-center gap-[.7em]">
            <Print id={number} className="text-[2.3em] font-light tracking-[-.04em] tabular-nums">
              {number}
            </Print>
            <span style={{ color: accentColor }}>
              <Emblem className="h-[2.5em] w-auto" />
            </span>
          </div>

          <Print id={person.photo} className="absolute bottom-[4em] left-[1.3em] w-[9em]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={person.photo} alt="" draggable={false} className="block aspect-[5/6] w-full object-cover mix-blend-multiply contrast-[1.12] grayscale [mask-image:linear-gradient(#000_72%,transparent_98%)]" />
          </Print>
          <div className="absolute top-[5.5em] left-[11.3em] grid w-[16em] grid-cols-2 gap-x-[.8em] gap-y-[1em]">
            {([["Member", person.name], ...person.fields.slice(0, 4)] as [string, string][]).map(([label, words], i) => (
              <span key={label} className={cn("grid gap-[.4em]", mono, !i && "col-span-2")}>
                <span className="text-[.68em] text-(--label)">{label}</span>
                <Print id={`${printed}${words}`} className="text-[1.02em] whitespace-nowrap">
                  {words}
                </Print>
              </span>
            ))}
          </div>
          <Print id={printed} className={cn("absolute bottom-[1.25em] left-[1.6em] text-[1.06em] whitespace-pre", mono, "tracking-[.035em]")}>
            {lines[0]}
            <br />
            <span className="mt-[.35em] inline-block">{lines[1]}</span>
          </Print>

          {/* Letters made of punched holes */}
          <span aria-hidden className="absolute top-[4.9em] right-[1.15em] h-[9.4em] rotate-180 bg-clip-text text-center text-[1em] text-transparent [background-image:radial-gradient(circle,var(--ink)_36%,transparent_44%)] [background-size:.27em_.27em] [writing-mode:vertical-rl]">
            <b className="text-[2.5em] leading-[.9] font-black tracking-[.02em]">{code.slice(0, 6)}</b>
          </span>
          {/* A second, golden portrait */}
          <span aria-hidden className="absolute right-[1.2em] bottom-[1.2em] flex items-center">
            <span className="h-[2.1em] w-[2.6em] opacity-80 [background:repeating-linear-gradient(var(--gold)_0_.13em,transparent_.13em_.42em)] [mask-image:linear-gradient(90deg,transparent,#000)]" />
            <span className="relative h-[3.3em] w-[2.9em] overflow-hidden [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]">
              <motion.span className="absolute inset-0 bg-[length:240%_100%] [background-image:linear-gradient(105deg,color-mix(in_oklab,var(--gold),black_22%),color-mix(in_oklab,var(--gold),white_52%)_30%,var(--gold)_50%,color-mix(in_oklab,var(--gold),white_66%)_65%,color-mix(in_oklab,var(--gold),black_26%))]" style={{ backgroundPosition: slide }} />
              <Print id={person.photo} className="absolute inset-x-[-.25em] top-[.1em]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={person.photo} alt="" draggable={false} className="block w-full mix-blend-multiply contrast-125 grayscale" />
              </Print>
            </span>
          </span>

          <div aria-hidden className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/.5)]" />
        </motion.div>

        {/* The front of the sleeve */}
        <motion.div aria-hidden style={{ opacity: cover, y: sleeveY }} className="pointer-events-none absolute inset-x-[-.8em] top-[7em] bottom-[-.7em] [filter:drop-shadow(0_-.1em_.3em_rgb(0_0_0/.25))]">
          <div
            className="absolute inset-0 grid place-items-center rounded-b-[1em] bg-(--sleeve) [clip-path:polygon(0_.4em,.12em_.12em,.4em_0,calc(50%-3em)_0,50%_1.5em,calc(50%+3em)_0,calc(100%-.4em)_0,calc(100%-.12em)_.12em,100%_.4em,100%_100%,0_100%)]"
          >
            <div className="absolute inset-0 rounded-b-[1em] [background:linear-gradient(rgb(255_255_255/.09),transparent_60%),radial-gradient(80%_100%_at_30%_0,rgb(255_255_255/.05),transparent)]" />
            <span className="relative flex items-center gap-[.5em] text-black/50 [filter:drop-shadow(0_1px_0_rgb(255_255_255/.13))]">
              <Emblem className="h-[2.6em] w-auto" />
              <span className="text-[1.5em] font-semibold tracking-[-.04em]">{issuer[0]}</span>
            </span>
          </div>
        </motion.div>
      </div>

      <div className="flex items-center gap-[.6em] text-[max(1em,12px)] font-medium">
        <div role="radiogroup" aria-label="Whose card" onKeyDown={onNames} className="flex rounded-full bg-muted p-[.25em]">
          {people.map((p, i) => (
            <button
              key={p.name}
              id={`${id}${i}`}
              type="button"
              role="radio"
              aria-checked={i === active}
              tabIndex={i === active ? 0 : -1}
              onClick={() => choose(i)}
              className={cn("relative h-[2.3em] cursor-pointer touch-manipulation rounded-full px-[1.1em] outline-ring transition-colors focus-visible:outline-2", i === active ? "text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {i === active && <motion.span layoutId={`${id}pill`} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-foreground" />}
              <span className="relative">{p.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => tuck(!tucked)} className="grid h-[2.8em] w-[6.4em] cursor-pointer touch-manipulation place-items-center rounded-full bg-muted text-muted-foreground outline-ring transition-colors hover:text-foreground focus-visible:outline-2">
          {tucked ? "Take out" : "Tuck in"}
        </button>
      </div>
    </div>
  )
}
