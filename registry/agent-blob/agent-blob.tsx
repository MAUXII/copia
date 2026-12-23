"use client"

// Rebuilt from a liquid task pill by Bryce (https://x.com/_bryceking/status/2101065283712729168). Only the video was used.
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type BlobAgent = {
  id: string
  title: string
  /** What it does or did last. */
  note?: string
  state?: "running" | "waiting" | "done"
}

export type BlobSide = "left" | "right" | "top" | "bottom"

export type AgentBlobProps = {
  agents: BlobAgent[]
  /** Where it hangs at first. */
  side?: BlobSide
  /** How far along that side, from 0 to 1. */
  along?: number
  /** Opens the list. Leave it out and a press does. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSelect?: (id: string) => void
  title?: string
  /** Height of the pill, in px. */
  size?: number
  /** How far it can be pulled before it lets go of the edge, in px. */
  reach?: number
  /** The blob. The text colour of the theme when left out. */
  color?: string
  /** What is written on it. */
  inkColor?: string
  /** The drop that says an agent waits for you. */
  waitingColor?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 360, damping: 32 } as const
const FIELD = 360

/**
 * A drop that floats over the page and counts your running agents. It hangs from any edge, stretches when
 * you pull it, and lets go with a snap. Press it and it swells into the list. An agent that waits for you
 * drips out as a drop of its own.
 */
export function AgentBlob({
  agents,
  side = "right",
  along = 0.5,
  open: openProp,
  onOpenChange,
  onSelect,
  title = "Agents",
  size = 40,
  reach = 74,
  color = "var(--foreground)",
  inkColor = "var(--background)",
  waitingColor = "#ff9d2e",
  className,
}: AgentBlobProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const tail = useRef<HTMLSpanElement>(null)
  const drop = useRef<HTMLSpanElement>(null)
  const neck = useRef<HTMLSpanElement>(null)
  const walls = useRef<Record<BlobSide, HTMLSpanElement | null>>({ left: null, right: null, top: null, bottom: null })
  const face = useRef<HTMLButtonElement>(null)
  const badge = useRef<HTMLSpanElement>(null)
  const byKey = useRef(false)
  const [own, setOwn] = useState(false)
  const [box, setBox] = useState({ x: 0, y: 0, w: 0, h: 0 })
  const open = openProp ?? own
  const running = agents.filter((a) => (a.state ?? "running") === "running").length
  const waiting = agents.filter((a) => a.state === "waiting").length

  // Everything that moves on every frame lives here, not in React.
  const sim = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lx: 0, ly: 0, held: false, wall: side as BlobSide | null, hung: true, at: along, drip: 0, dripV: 0, w: 0, h: 0, frame: 0, last: 0, waiting: 0 })
  const width = size * 1.62
  const em = size * 0.35

  const paint = useCallback(() => {
    const s = sim.current
    const speed = Math.min(1, Math.hypot(s.vx, s.vy) / 2600)
    const angle = Math.atan2(s.vy, s.vx)
    const half = FIELD / 2
    if (field.current) field.current.style.transform = `translate(${s.x - half}px, ${s.y - half}px)`
    const upright = s.wall === "left" || s.wall === "right"
    const away = { left: s.x, right: s.w - s.x, top: s.y, bottom: s.h - s.y }
    const deep = upright ? width / 2 : size / 2
    const gap = s.wall ? Math.max(0, away[s.wall] - deep) : Infinity
    // On the edge it draws in a little, so it reads as a tab and not as a pill.
    const near = s.wall && s.hung ? Math.max(0, 1 - gap / 30) : 0
    if (pill.current) {
      const squash = speed * 0.16
      pill.current.style.transform = `rotate(${angle}rad) scale(${1 + squash}, ${1 - squash * 0.7}) rotate(${-angle}rad)`
      pill.current.style.width = `${width * (1 - near * 0.12)}px`
      pill.current.style.marginLeft = `${(-width * (1 - near * 0.12)) / 2}px`
    }
    if (tail.current) tail.current.style.transform = `translate(${s.lx - s.x}px, ${s.ly - s.y}px) scale(${0.86 - speed * 0.25})`
    for (const w of ["left", "right", "top", "bottom"] as const) {
      const el = walls.current[w]
      if (!el) continue
      const d = away[w] + half
      el.style.transform = w === "left" ? `translateX(${half - away.left - 40 - 1}px)` : w === "right" ? `translateX(${half + away.right + 1}px)` : w === "top" ? `translateY(${half - away.top - 40 - 1}px)` : `translateY(${half + away.bottom + 1}px)`
      el.style.opacity = d < FIELD + 40 ? "1" : "0"
    }
    if (neck.current) {
      const on = s.wall && s.hung
      neck.current.style.opacity = on ? "1" : "0"
      if (on && s.wall) {
        // The neck gets thin as it gets long. The filter rounds it into the edge and into the pill.
        const thick = Math.max(0, 1 - gap / reach) ** 0.85 * size * 0.94
        const long = gap + deep + 6
        const turn = { right: 0, bottom: 90, left: 180, top: 270 }[s.wall]
        neck.current.style.width = `${long}px`
        neck.current.style.height = `${thick}px`
        neck.current.style.marginTop = `${-thick / 2}px`
        neck.current.style.transform = `rotate(${turn}deg)`
      }
    }
    const side = s.x > s.w / 2 ? -1 : 1
    const dx = side * s.drip * (width / 2 + size * 0.42)
    const dy = -s.drip * size * 0.42
    if (drop.current) drop.current.style.transform = `translate(${dx}px, ${dy}px) scale(${0.3 + s.drip * 0.7})`
    if (badge.current) {
      badge.current.style.transform = `translate(${s.x + dx}px, ${s.y + dy}px) translate(-50%, -50%) scale(${0.3 + s.drip * 0.7})`
      badge.current.style.opacity = `${Math.max(0, s.drip * 2 - 1)}`
    }
    if (face.current) face.current.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`
  }, [reach, size, width])

  const rest = useCallback(() => {
    const s = sim.current
    if (!s.wall || s.held) return
    const deep = s.wall === "left" || s.wall === "right" ? width * 0.42 : size / 2
    const keep = size * 1.1
    const slide = (long: number) => Math.min(Math.max(keep, long - keep), Math.max(keep, s.at * long))
    s.tx = s.wall === "left" ? deep : s.wall === "right" ? s.w - deep : slide(s.w)
    s.ty = s.wall === "top" ? deep : s.wall === "bottom" ? s.h - deep : slide(s.h)
  }, [size, width])

  const run = useCallback(() => {
    const s = sim.current
    if (s.frame) return
    s.last = 0
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - (s.last || now - 16)) / 1000)
      s.last = now
      const [k, c] = s.held ? [1500, 62] : [300, 21]
      for (let i = 0; i < 2; i++) {
        const h = dt / 2
        s.vx += ((s.tx - s.x) * k - s.vx * c) * h
        s.vy += ((s.ty - s.y) * k - s.vy * c) * h
        s.x += s.vx * h
        s.y += s.vy * h
        s.dripV += ((s.waiting ? 1 : 0) - s.drip) * 260 * h - s.dripV * 17 * h
        s.drip += s.dripV * h
      }
      const lag = Math.min(1, dt * 13)
      s.lx += (s.x - s.lx) * lag
      s.ly += (s.y - s.ly) * lag
      if (s.held && s.wall && s.hung) {
        const gap = { left: s.x, right: s.w - s.x, top: s.y, bottom: s.h - s.y }[s.wall] - (s.wall === "left" || s.wall === "right" ? width / 2 : size / 2)
        if (gap > reach) s.hung = false
      }
      if (s.held && !s.hung) {
        // It grabs an edge again as soon as it comes close enough.
        const away = { left: s.x - width / 2, right: s.w - s.x - width / 2, top: s.y - size / 2, bottom: s.h - s.y - size / 2 }
        const close = (Object.keys(away) as BlobSide[]).sort((a, b) => away[a] - away[b])[0]
        if (away[close] < 12) {
          s.wall = close
          s.hung = true
        }
      }
      paint()
      const still = !s.held && Math.hypot(s.vx, s.vy) < 2 && Math.hypot(s.tx - s.x, s.ty - s.y) < 0.2 && Math.hypot(s.lx - s.x, s.ly - s.y) < 0.3 && Math.abs(s.dripV) < 0.01 && Math.abs((s.waiting ? 1 : 0) - s.drip) < 0.01
      s.frame = still ? 0 : requestAnimationFrame(step)
    }
    s.frame = requestAnimationFrame(step)
  }, [paint, reach, size, width])

  useEffect(() => {
    const el = root.current
    const s = sim.current
    if (!el) return
    const read = () => {
      const first = !s.w
      s.w = el.offsetWidth
      s.h = el.offsetHeight
      rest()
      if (first) {
        el.style.visibility = "visible"
        s.x = s.lx = s.tx
        s.y = s.ly = s.ty
      } else if (!s.wall) {
        s.tx = Math.min(s.w - width / 2 - 8, s.tx)
        s.ty = Math.min(s.h - size / 2 - 8, s.ty)
      }
      paint()
      run()
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(s.frame)
      s.frame = 0
    }
  }, [paint, rest, run, size, width])

  useEffect(() => {
    sim.current.waiting = waiting
    run()
  }, [waiting, run])
  useEffect(() => {
    Object.assign(sim.current, { wall: side, hung: true, at: along })
    rest()
    run()
  }, [side, along, rest, run])

  const show = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  // The list grows out of the blob and stays inside the page.
  useEffect(() => {
    const el = root.current
    const s = sim.current
    if (!open || !el) return
    const w = Math.min(em * 24.5, s.w - 24)
    const h = Math.min(em * (4.6 + agents.length * 4.05), s.h - 24)
    setBox({ x: Math.min(s.w - w - 12, Math.max(12, s.x - w / 2)), y: Math.min(s.h - h - 12, Math.max(12, s.y - h / 2)), w, h })
    const press = (e: globalThis.PointerEvent) => !el.contains(e.target as Node) && show(false)
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      show(false)
      face.current?.focus()
    }
    addEventListener("pointerdown", press)
    addEventListener("keydown", key)
    return () => {
      removeEventListener("pointerdown", press)
      removeEventListener("keydown", key)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, agents.length])

  const hand = useRef<{ id: number; dx: number; dy: number; sx: number; sy: number; moved: boolean; far: boolean; px: number; py: number; t: number; vx: number; vy: number } | null>(null)
  const local = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const grab = (e: PointerEvent) => {
    if (e.button) return
    const p = local(e)
    const s = sim.current
    // Taken over in the middle of another drag, it still has to settle when you let go
    hand.current = { id: e.pointerId, dx: s.x - p.x, dy: s.y - p.y, sx: p.x, sy: p.y, moved: !!hand.current?.moved, far: false, px: p.x, py: p.y, t: e.timeStamp, vx: 0, vy: 0 }
    if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const pull = (e: PointerEvent) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    const p = local(e)
    const s = sim.current
    if (!h.far && Math.hypot(p.x - h.sx, p.y - h.sy) < 5) return
    h.moved = h.far = true
    s.held = true
    const dt = Math.max(1, e.timeStamp - h.t) / 1000
    h.vx = h.vx * 0.6 + ((p.x - h.px) / dt) * 0.4
    h.vy = h.vy * 0.6 + ((p.y - h.py) / dt) * 0.4
    Object.assign(h, { px: p.x, py: p.y, t: e.timeStamp })
    s.tx = Math.min(s.w - width * 0.42, Math.max(width * 0.42, p.x + h.dx))
    s.ty = Math.min(s.h - size / 2, Math.max(size / 2, p.y + h.dy))
    run()
  }
  const dragged = useRef(-Infinity)
  const letGo = (e: PointerEvent) => {
    const h = hand.current
    const s = sim.current
    if (h?.id !== e.pointerId) return
    hand.current = null
    if (!h.moved) return
    if (h.far) dragged.current = performance.now()
    s.held = false
    const x = s.tx + h.vx * 0.1
    const y = s.ty + h.vy * 0.1
    const away = { left: x - width / 2, right: s.w - x - width / 2, top: y - size / 2, bottom: s.h - y - size / 2 }
    const close = (Object.keys(away) as BlobSide[]).sort((a, b) => away[a] - away[b])[0]
    if (away[close] < reach) {
      s.wall = close
      s.hung = true
      s.at = close === "left" || close === "right" ? y / s.h : x / s.w
      rest()
    } else {
      s.wall = null
      s.hung = false
      s.tx = x
      s.ty = y
    }
    run()
  }
  const key = (e: KeyboardEvent) => {
    const to = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "top", ArrowDown: "bottom" } as Record<string, BlobSide>)[e.key]
    if (!to) return
    e.preventDefault()
    const s = sim.current
    s.at = to === "left" || to === "right" ? s.y / s.h : s.x / s.w
    s.wall = to
    s.hung = true
    rest()
    run()
  }

  const s = sim.current
  const shape = "absolute top-1/2 left-1/2 bg-[var(--blob)]"
  return (
    <div ref={root} className={cn("pointer-events-none absolute inset-0 overflow-clip", className)} style={{ ["--blob" as string]: color, fontSize: em, visibility: "hidden" }}>
      <svg aria-hidden className="absolute size-0">
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -11" />
        </filter>
      </svg>
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: open ? 0 : 1 }} transition={{ duration: reduce ? 0 : open ? 0.1 : 0.16, delay: open || reduce ? 0 : 0.14 }}>
        <div ref={field} aria-hidden className="absolute top-0 left-0" style={{ width: FIELD, height: FIELD, filter: `url(#${id})` }}>
          <span ref={(el) => void (walls.current.left = el)} className="absolute inset-y-0 left-0 w-10 bg-[var(--blob)]" />
          <span ref={(el) => void (walls.current.right = el)} className="absolute inset-y-0 left-0 w-10 bg-[var(--blob)]" />
          <span ref={(el) => void (walls.current.top = el)} className="absolute inset-x-0 top-0 h-10 bg-[var(--blob)]" />
          <span ref={(el) => void (walls.current.bottom = el)} className="absolute inset-x-0 top-0 h-10 bg-[var(--blob)]" />
          <span ref={neck} className={cn(shape, "origin-left")} />
          <span ref={tail} className={cn(shape, "rounded-full")} style={{ width: size, height: size, margin: -size / 2 }} />
          <span ref={pill} className={cn(shape, "rounded-full")} style={{ width, height: size, marginTop: -size / 2, marginLeft: -width / 2 }} />
          <span ref={drop} className="absolute top-1/2 left-1/2 rounded-full" style={{ width: size * 0.6, height: size * 0.6, margin: -size * 0.3, backgroundColor: color }} />
        </div>
        <button
          ref={face}
          type="button"
          aria-expanded={open}
          aria-label={`${title}: ${running} running${waiting ? `, ${waiting} waiting for you` : ""}. Open the list`}
          tabIndex={open ? -1 : 0}
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onKeyDown={key}
          onClick={(e) => {
            // The click that ends a drag must not open it
            if (e.detail && performance.now() - dragged.current < 80) return
            byKey.current = e.detail === 0
            show(true)
          }}
          className={cn("absolute top-0 left-0 grid cursor-grab touch-none place-items-center rounded-full outline-offset-4 outline-ring select-none focus-visible:outline-2 active:cursor-grabbing", !open && "pointer-events-auto")}
          style={{ width, height: size, color: inkColor }}
        >
          <svg viewBox="0 0 40 40" className="col-start-1 row-start-1" style={{ width: size, height: size }} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <circle cx={20} cy={20} r={12} opacity={0.22} />
            {running > 0 && <path d="M20 8A12 12 0 0 1 32 20" className="origin-center animate-spin [animation-duration:1.5s] motion-reduce:animate-none" />}
          </svg>
          <span className="relative col-start-1 row-start-1 grid font-semibold tabular-nums" style={{ fontSize: size * 0.34 }}>
            <AnimatePresence initial={false}>
              <motion.span key={running} className="col-start-1 row-start-1 text-center" initial={{ opacity: 0, y: reduce ? 0 : 7, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: reduce ? 0 : -7, filter: "blur(3px)" }} transition={{ duration: 0.2 }}>
                {running || <Check strokeWidth={3} style={{ width: size * 0.36, height: size * 0.36 }} />}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
        <span ref={badge} aria-hidden className="absolute top-0 left-0 grid place-items-center rounded-full font-semibold text-black tabular-nums" style={{ width: size * 0.46, height: size * 0.46, fontSize: size * 0.27, backgroundColor: waitingColor }}>
          {waiting || 1}
        </span>
      </motion.div>

      <AnimatePresence>
        {open && box.w > 0 && (
          <motion.div
            role="dialog"
            aria-label={title}
            initial={{ x: s.x - width / 2, y: s.y - size / 2, width, height: size, borderRadius: size / 2 }}
            animate={{ x: box.x, y: box.y, width: box.w, height: box.h, borderRadius: em * 1.85 }}
            exit={{ x: s.x - width / 2, y: s.y - size / 2, width, height: size, borderRadius: size / 2, opacity: 0, transition: reduce ? { duration: 0 } : { ...SPRING, opacity: { delay: 0.2, duration: 0.12 } } }}
            transition={reduce ? { duration: 0 } : SPRING}
            className="pointer-events-auto absolute top-0 left-0 overflow-hidden shadow-[0_1.4em_3.4em_-1.2em_rgb(0_0_0/.5)]"
            style={{ backgroundColor: color, color: inkColor }}
          >
            <motion.div className="absolute top-0 left-1/2 flex -translate-x-1/2 flex-col p-[.55em]" style={{ width: box.w, height: box.h }} initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(8px)", transition: { duration: 0.12 } }} transition={{ duration: reduce ? 0 : 0.24, delay: reduce ? 0 : 0.08 }}>
              <div className="flex items-center justify-between py-[.35em] pr-[.2em] pl-[.85em]">
                <span className="font-medium">
                  {title} <span className="ml-[.3em] opacity-50 tabular-nums">{agents.length}</span>
                </span>
                <button type="button" autoFocus={byKey.current} aria-label="Close" onClick={() => show(false)} className="grid size-[2.3em] cursor-pointer place-items-center rounded-full opacity-60 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current">
                  <X className="size-[1.15em]" />
                </button>
              </div>
              <ul className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
                {[...agents]
                  .sort((a, b) => Number(b.state === "waiting") - Number(a.state === "waiting"))
                  .map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => onSelect?.(a.id)} className="flex w-full cursor-pointer items-center gap-[.85em] rounded-[1.3em] px-[.85em] py-[.7em] text-left transition-colors outline-none hover:bg-[color-mix(in_oklab,currentColor_10%,transparent)] focus-visible:bg-[color-mix(in_oklab,currentColor_14%,transparent)]">
                        <span className="grid size-[1.4em] shrink-0 place-items-center">
                          {a.state === "waiting" ? (
                            <span className="size-[.7em] rounded-full" style={{ backgroundColor: waitingColor }} />
                          ) : a.state === "done" ? (
                            <Check className="size-[1.1em] opacity-60" />
                          ) : (
                            <motion.span className="size-[1.1em] rounded-full border-2 border-current/25 border-t-current" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }} />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">
                          <span className="block truncate font-medium">{a.title}</span>
                          {a.note && <span className="block truncate text-[.9em] opacity-55">{a.note}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
