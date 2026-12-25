"use client"

// Made by Copia. The idea of named cursors on one board comes from Figma (https://www.figma.com).
import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LiquidPerson = {
  id: string
  name: string
  color: string
  /** Letters on the colour. White by default. */
  textColor?: string
  /** Place on the board, 0 to 1. Leave both out while this person is away. */
  x?: number
  y?: number
  /** What they say right now. The name tag grows to hold it. */
  message?: string
}
export type LiquidCursorHandle = {
  /** Throw drops from somebody's cursor. */
  splash: (id: string) => void
}

export type LiquidCursorProps = {
  /** The board. */
  children?: ReactNode
  /** Everybody else. Pass new places as often as you get them, they are smoothed here. */
  people?: LiquidPerson[]
  /** You. Leave it out to only watch the others. */
  me?: { name: string; color: string; textColor?: string }
  /** Your place, 0 to 1, or null when you leave. Send this to the others. */
  onMove?: (place: { x: number; y: number } | null) => void
  /** What you type after "/", letter by letter, and an empty text once it is gone. */
  onMessage?: (message: string) => void
  /** Called when you press on the board. */
  onSplash?: (place: { x: number; y: number }) => void
  /** How late the name tag comes after the cursor, 0 to 2. */
  lag?: number
  /** How far the drops hold on to each other, 0 to 2. */
  goo?: number
  ref?: Ref<LiquidCursorHandle>
  className?: string
}

/** Drops between the cursor and its tag. */
const BEADS = 4
const SPLASH = 7
type Drop = { x: number; y: number; vx: number; vy: number; r: number; age: number }
type Body = { x: number; y: number; tx: number; ty: number; vx: number; vy: number; w: number; vw: number; h: number; on: number; placed: boolean; beads: { x: number; y: number; vx: number; vy: number }[]; drops: Drop[] }
type Parts = { g?: SVGGElement | null; label?: HTMLElement | null; arrow?: SVGSVGElement | null }

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * Named cursors made of liquid. The name hangs on the cursor by a thread, comes late, and swings to rest. Two
 * people who meet melt into each other. Press "/" to talk.
 */
export function LiquidCursor({ children, people = [], me, onMove, onMessage, onSplash, lag = 1, goo = 1, ref, className }: LiquidCursorProps) {
  const still = useStill()
  const id = useId()
  const [inside, setInside] = useState(false)
  const [talk, setTalk] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const later = useRef<ReturnType<typeof setTimeout>>(undefined)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const mine = useRef<{ x: number; y: number } | null>(null)
  const parts = useRef(new Map<string, Parts>())
  const bodies = useRef(new Map<string, Body>())
  const wake = useRef<() => void>(() => {})
  const own = `${id}me`
  const all: LiquidPerson[] = me ? [...people, { ...me, id: own, message: talk ?? undefined }] : people
  const latest = useRef({ all, lag, goo, still, inside })
  useEffect(() => {
    latest.current = { all, lag, goo, still, inside }
    wake.current()
  })

  useEffect(() => {
    const box = root.current!
    let frame = 0
    let last = 0
    let visible = true
    let [w, h, em] = [1, 1, 14]
    const step = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000)
      last = now
      let busy = false
      const alive = new Set(o.all.map((p) => p.id))
      for (const key of bodies.current.keys()) if (!alive.has(key)) bodies.current.delete(key)
      for (const p of o.all) {
        const el = parts.current.get(p.id)
        if (!el?.g || !el.label || !el.arrow) continue
        const isMe = p.id === own
        const at = isMe ? (o.inside ? mine.current : null) : p.x === undefined || p.y === undefined ? null : { x: p.x, y: p.y }
        let b = bodies.current.get(p.id)
        if (!b) bodies.current.set(p.id, (b = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, w: 0, vw: 0, h: 0, on: 0, placed: false, beads: Array.from({ length: BEADS }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })), drops: [] }))
        const [lw, lh] = [el.label.offsetWidth, el.label.offsetHeight]
        if (at) {
          b.x = at.x * w
          b.y = at.y * h
        }
        // Near the right or the lower edge the tag hangs on the other side.
        const [sx, sy] = [b.x + lw + em * 2.2 > w ? -1 : 1, b.y + lh + em * 2.4 > h ? -1 : 1]
        const goal = { x: b.x + sx * (lw / 2 + em * 0.95), y: b.y + sy * (lh / 2 + em * 1.2) }
        if (at && !b.placed) {
          b.placed = true
          b.tx = goal.x
          b.ty = goal.y
          b.vx = b.vy = 0
          for (const c of b.beads) Object.assign(c, { x: b.x, y: b.y, vx: 0, vy: 0 })
        }
        b.on += ((at ? 1 : 0) - b.on) * (o.still ? 1 : 1 - Math.exp(-dt * 11))
        if (!at && b.on < 0.01) b.placed = false
        if (o.still || o.lag <= 0) {
          b.tx = goal.x
          b.ty = goal.y
          b.vx = b.vy = b.vw = 0
          b.w = lw
          b.h = lh
        } else {
          const stiff = 150 / (0.3 + o.lag * 0.7) ** 2
          const damp = Math.sqrt(stiff) * 1.05
          for (let i = 0; i < 2; i++) {
            const q = dt / 2
            b.vx += ((goal.x - b.tx) * stiff - b.vx * damp) * q
            b.vy += ((goal.y - b.ty) * stiff - b.vy * damp) * q
            b.tx += b.vx * q
            b.ty += b.vy * q
            b.vw += ((lw - b.w) * 260 - b.vw * 19) * q
            b.w += b.vw * q
          }
          b.h += (lh - b.h) * (1 - Math.exp(-dt * 16))
        }
        const speed = Math.hypot(b.vx, b.vy)
        const pull = o.still ? 0 : Math.min(0.24, speed / 4200)
        const angle = Math.atan2(b.vy, b.vx)
        // The thread runs from the tail of the cursor to the nearest side of the tag.
        const tail = { x: b.x + em * 0.34, y: b.y + em * 0.52 }
        const hold = { x: b.tx - sx * Math.min(b.w * 0.34, b.w / 2 - b.h * 0.4), y: b.ty }
        const long = Math.hypot(hold.x - tail.x, hold.y - tail.y)
        b.beads.forEach((c, i) => {
          const t = (i + 1) / (BEADS + 1)
          const to = { x: tail.x + (hold.x - tail.x) * t, y: tail.y + (hold.y - tail.y) * t }
          if (o.still) Object.assign(c, { ...to, vx: 0, vy: 0 })
          else {
            c.vx += ((to.x - c.x) * 420 - c.vx * 24) * dt
            c.vy += ((to.y - c.y) * 420 - c.vy * 24) * dt
            c.x += c.vx * dt
            c.y += c.vy * dt
          }
        })
        const thin = Math.max(0.3, Math.min(1, (em * 5.2) / (long + em)))
        const node = el.g.children
        const plate = node[0] as SVGRectElement
        const turn = `rotate(${(angle * 180) / Math.PI}) scale(${1 + pull} ${1 - pull * 0.8}) rotate(${(-angle * 180) / Math.PI})`
        plate.setAttribute("transform", `translate(${b.tx} ${b.ty}) ${turn} scale(${b.on})`)
        plate.setAttribute("x", `${-b.w / 2}`)
        plate.setAttribute("y", `${-b.h / 2}`)
        plate.setAttribute("width", `${Math.max(0, b.w)}`)
        plate.setAttribute("height", `${b.h}`)
        plate.setAttribute("rx", `${b.h / 2}`)
        const head = node[1] as SVGCircleElement
        head.setAttribute("cx", `${b.x + em * 0.42}`)
        head.setAttribute("cy", `${b.y + em * 0.6}`)
        head.setAttribute("r", `${em * 0.42 * b.on}`)
        b.beads.forEach((c, i) => {
          const dot = node[2 + i] as SVGCircleElement
          dot.setAttribute("cx", `${c.x}`)
          dot.setAttribute("cy", `${c.y}`)
          dot.setAttribute("r", `${em * (0.42 + 0.14 * Math.abs(i - (BEADS - 1) / 2)) * thin * b.on}`)
        })
        for (let i = 0; i < SPLASH; i++) {
          const dot = node[2 + BEADS + i] as SVGCircleElement
          const d = b.drops[i]
          if (d) {
            d.age += dt
            d.vx *= Math.exp(-dt * 3.4)
            d.vy = d.vy * Math.exp(-dt * 3.4) + em * 26 * dt
            d.x += d.vx * dt
            d.y += d.vy * dt
          }
          dot.setAttribute("r", `${d ? d.r * Math.max(0, 1 - (d.age / 0.75) ** 2) : 0}`)
          if (d) {
            dot.setAttribute("cx", `${d.x}`)
            dot.setAttribute("cy", `${d.y}`)
          }
        }
        b.drops = b.drops.every((d) => d.age > 0.75) ? [] : b.drops
        el.label.style.transform = `translate(${b.tx - lw / 2}px,${b.ty - lh / 2}px) scale(${b.on})`
        el.label.style.opacity = `${b.on}`
        el.arrow.style.transform = `translate(${b.x}px,${b.y}px) scale(${b.on})`
        const rest = b.beads.every((c) => Math.abs(c.vx) + Math.abs(c.vy) < 1)
        if (speed > 0.6 || Math.abs(b.vw) > 0.5 || Math.abs(lw - b.w) > 0.2 || Math.hypot(goal.x - b.tx, goal.y - b.ty) > 0.2 || Math.abs((at ? 1 : 0) - b.on) > 0.004 || b.drops.length || !rest) busy = true
      }
      frame = busy && visible ? requestAnimationFrame(step) : 0
    }
    wake.current = () => {
      if (frame || !visible) return
      last = performance.now() - 8
      frame = requestAnimationFrame(step)
    }
    const watch = new ResizeObserver(() => {
      w = box.offsetWidth
      h = box.offsetHeight
      em = parseFloat(getComputedStyle(box).fontSize)
      wake.current()
    })
    watch.observe(box)
    const eye = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) wake.current()
    })
    eye.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      eye.disconnect()
      wake.current = () => {}
    }
  }, [own])

  const splash = (who: string) => {
    const b = bodies.current.get(who)
    if (!b || still) return
    const em = parseFloat(getComputedStyle(root.current!).fontSize)
    b.drops = Array.from({ length: SPLASH }, (_, i) => {
      const a = (i / SPLASH) * Math.PI * 2 + 0.4
      const v = em * (13 + (i % 3) * 5)
      return { x: b.x + em * 0.4, y: b.y + em * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - em * 5, r: em * (0.34 + (i % 3) * 0.12), age: 0 }
    })
    b.vx += em * 14
    b.vy -= em * 16
    wake.current()
  }
  useImperativeHandle(ref, () => ({ splash }))

  const say = (text: string | null) => {
    clearTimeout(later.current)
    if (text === null) setWriting(false)
    setTalk(text)
    onMessage?.(text ?? "")
  }
  const move = (e: PointerEvent) => {
    if (!me) return
    const r = root.current!.getBoundingClientRect()
    mine.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
    if (!inside) setInside(true)
    onMove?.(mine.current)
    wake.current()
  }
  const leave = () => {
    if (!me || !inside) return
    setInside(false)
    say(null)
    onMove?.(null)
  }
  // "/" opens the field wherever the focus is, as long as you are on the board and not writing elsewhere.
  useEffect(() => {
    if (!inside) return
    const open = (e: globalThis.KeyboardEvent) => {
      const el = e.target as Element
      if (e.key !== "/" || e.ctrlKey || e.metaKey || el.closest?.("input,textarea,select,[contenteditable]")) return
      e.preventDefault()
      clearTimeout(later.current)
      setTalk("")
      setWriting(true)
    }
    window.addEventListener("keydown", open)
    return () => window.removeEventListener("keydown", open)
  }, [inside])
  useEffect(() => {
    if (writing) field.current?.focus({ preventScroll: true })
  }, [writing])
  useEffect(() => () => clearTimeout(later.current), [])

  return (
    <div
      ref={root}
      onPointerMove={move}
      onPointerDown={(e) => {
        move(e)
        if (!me || e.button) return
        splash(own)
        onSplash?.(mine.current!)
      }}
      // A press must not take the field away in the middle of a word.
      onMouseDown={(e) => writing && e.preventDefault()}
      onPointerLeave={leave}
      onPointerCancel={leave}
      onPointerUp={(e) => e.pointerType !== "mouse" && leave()}
      className={cn("relative overflow-clip text-[14px]", me && inside && "cursor-none [&_*]:cursor-none", className)}
    >
      {children}
      <Goo id={id} strength={goo}>
        {all.map((p) => (
          <g key={p.id} fill={p.color} ref={(el) => void parts.current.set(p.id, { ...parts.current.get(p.id), g: el })}>
            <rect />
            {Array.from({ length: 1 + BEADS + SPLASH }, (_, i) => (
              <circle key={i} r={0} />
            ))}
          </g>
        ))}
      </Goo>
      <div className="pointer-events-none absolute inset-0 z-20 overflow-clip">
        {all.map((p) => (
          <span
            key={p.id}
            ref={(el) => void parts.current.set(p.id, { ...parts.current.get(p.id), label: el })}
            className="absolute top-0 left-0 flex h-[2.15em] items-center px-[.95em] font-medium tracking-[-.01em] whitespace-nowrap opacity-0"
            style={{ color: p.textColor ?? "#fff" }}
          >
            {p.id === own && writing && talk !== null ? (
              <span className="inline-grid">
                {/* The hidden copy gives the field its width */}
                <span aria-hidden className="invisible col-start-1 row-start-1 pr-[.15em] whitespace-pre">
                  {talk || "Say something"}
                </span>
                <input
                  ref={field}
                  aria-label="Message"
                  value={talk}
                  size={1}
                  maxLength={60}
                  placeholder="Say something"
                  onChange={(e) => say(e.target.value)}
                  onBlur={() => writing && say(null)}
                  onKeyDown={(e: KeyboardEvent) => {
                    if (e.key !== "Enter" && e.key !== "Escape") return
                    e.stopPropagation()
                    if (e.key === "Escape" || !talk) return say(null)
                    // Sent words stay for a moment.
                    setWriting(false)
                    later.current = setTimeout(() => say(null), 3500)
                  }}
                  className="col-start-1 row-start-1 w-full min-w-0 bg-transparent outline-none placeholder:text-current placeholder:opacity-65"
                />
              </span>
            ) : (
              p.message || p.name
            )}
          </span>
        ))}
        {all.map((p) => (
          <svg key={p.id} aria-hidden viewBox="0 0 20 20" ref={(el) => void parts.current.set(p.id, { ...parts.current.get(p.id), arrow: el })} className="absolute -top-[.08em] -left-[.08em] size-[1.5em] origin-top-left overflow-visible" style={{ transform: "scale(0)" }}>
            <path d="M1.2 1.2 17.6 7.7a.9.9 0 0 1-.1 1.7l-6.6 1.9-2.3 6.4a.9.9 0 0 1-1.7 0Z" fill={p.color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        ))}
      </div>
      <span role="status" className="sr-only">
        {people
          .filter((p) => p.message)
          .map((p) => `${p.name}: ${p.message}`)
          .join(". ")}
      </span>
    </div>
  )
}

/** Everything in here is blurred together and cut out again, so near shapes run into each other and mix their colours. */
function Goo({ id, strength, children }: { id: string; strength: number; children: ReactNode }) {
  const svg = useRef<SVGSVGElement>(null)
  const blur = useRef<SVGFEGaussianBlurElement>(null)
  useEffect(() => {
    const size = () => blur.current?.setAttribute("stdDeviation", `${Math.max(0.01, parseFloat(getComputedStyle(svg.current!).fontSize) * 0.36 * strength)}`)
    size()
    const watch = new ResizeObserver(size)
    watch.observe(svg.current!)
    return () => watch.disconnect()
  }, [strength])
  return (
    <svg ref={svg} aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full">
      <filter id={`${id}goo`} filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feGaussianBlur ref={blur} in="SourceGraphic" stdDeviation="5" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9.5" />
      </filter>
      <g filter={`url(#${id}goo)`}>{children}</g>
    </svg>
  )
}
