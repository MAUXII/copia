"use client"

/* eslint-disable @next/next/no-img-element */
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SlideshowItem = { id: string; src: string; alt: string; title: string; text?: string }

export type GridSlideshowProps = {
  items: SlideshowItem[]
  /** Big title over the grid. */
  title: string
  columns?: number
  /** Item that is open. Null shows the grid. */
  value?: string | null
  onValueChange?: (id: string | null) => void
  /** Seconds that the change takes. */
  duration?: number
  className?: string
}

const EASE = [0.76, 0, 0.18, 1] as const

/** One line that comes up from behind an edge, and leaves over it. */
function Line({ children, className, delay = 0, calm }: { children: string; className?: string; delay?: number; calm: boolean }) {
  return (
    <span className={cn("-mb-[0.16em] block overflow-hidden pb-[0.16em]", className)}>
      <motion.span className="block" initial={{ y: calm ? 0 : "115%", opacity: calm ? 0 : 1 }} animate={{ y: 0, opacity: 1 }} exit={{ y: calm ? 0 : "-115%", opacity: calm ? 0 : 1 }} transition={{ duration: calm ? 0.15 : 0.7, delay: calm ? 0 : delay, ease: EASE }}>
        {children}
      </motion.span>
    </span>
  )
}

/** Press a photo of the grid and all of them move: they line up in one column, and yours is the slide. Close it, and each goes home. */
export function GridSlideshow({ items, title, columns = 4, value, onValueChange, duration = 0.95, className }: GridSlideshowProps) {
  const [own, setOwn] = useState<string | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [from, setFrom] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const wheel = useRef(0)
  const calm = !!useReducedMotion()
  const id = value === undefined ? own : value
  const at = items.findIndex((item) => item.id === id)
  const open = at >= 0
  // The photo that everything moves around, also on the way back.
  if (open && at !== from) setFrom(at)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const choose = (next: string | null) => {
    setOwn(next)
    onValueChange?.(next)
    // The photo that was pressed leaves the reach of the keyboard, so the focus goes to the box, and back when it closes.
    const el = root.current
    if (!el?.contains(document.activeElement)) return
    if (next) el.focus({ preventScroll: true })
    else requestAnimationFrame(() => el.querySelector<HTMLElement>(`[data-photo="${from}"]`)?.focus({ preventScroll: true }))
  }
  const step = (by: number) => open && items[at + by] && choose(items[at + by].id)
  const keys = (e: KeyboardEvent) => {
    if (!open) return
    if (e.key === "Escape") choose(null)
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (by) {
      e.preventDefault()
      step(by)
    }
  }

  const { w, h } = box
  const rows = Math.ceil(items.length / columns)
  const small = w < 620 && h > w * 0.9
  const gap = Math.max(8, w * 0.014)
  const pad = Math.max(16, w * 0.03)
  // Grid seats. The title keeps its own band at the top.
  const band = Math.min(h * 0.26, w * 0.17)
  const cw = Math.min((w - pad * 2 - gap * (columns - 1)) / columns, ((h - band - pad - gap * (rows - 1)) / rows) * 1.35)
  const ch = cw / 1.35
  const gx = (w - cw * columns - gap * (columns - 1)) / 2
  const gy = band + Math.max(0, (h - band - pad - ch * rows - gap * (rows - 1)) / 2)
  // The slide: on the right, or at the top in a narrow box.
  const sw = small ? w - pad * 2 : w * 0.56
  const sh = small ? h * 0.52 : h - pad * 2
  const sx = w - pad - sw
  const item = items[open ? at : from]
  const button = "grid size-10 cursor-pointer place-items-center rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:cursor-default disabled:opacity-35"
  return (
    <div
      ref={root}
      role="group"
      tabIndex={-1}
      aria-label={title}
      onKeyDown={keys}
      onWheel={(e) => {
        if (!open || Math.abs(e.deltaY) < 12 || e.timeStamp - wheel.current < 750) return
        wheel.current = e.timeStamp
        step(Math.sign(e.deltaY))
      }}
      className={cn("relative h-full w-full overflow-hidden bg-background text-foreground outline-none [container-type:inline-size]", className)}
    >
      <div className="absolute inset-x-0 top-0 flex items-end justify-center" style={{ height: band, paddingBottom: gap * 1.6 }}>
        <AnimatePresence initial={false}>{!open && <h2 key="title" className="text-[clamp(30px,9cqw,104px)] leading-none font-medium tracking-[-0.055em]"><Line calm={calm}>{title}</Line></h2>}</AnimatePresence>
      </div>

      {w > 0 && items.map((photo, i) => {
        const away = Math.abs(i - from)
        const seat = open
          ? { x: sx, y: pad + (i - at) * (sh + pad), width: sw, height: sh }
          : { x: gx + (i % columns) * (cw + gap), y: gy + Math.floor(i / columns) * (ch + gap), width: cw, height: ch }
        return (
          <motion.button
            key={photo.id}
            type="button"
            data-photo={i}
            inert={open && i !== at}
            aria-label={open ? `Close ${photo.title}` : photo.title}
            onClick={() => choose(open ? null : photo.id)}
            initial={false}
            animate={seat}
            whileTap={calm ? undefined : { scale: 0.985 }}
            transition={calm ? { duration: 0 } : { duration, ease: EASE, delay: Math.min(away, 8) * 0.018 }}
            className="absolute top-0 left-0 cursor-pointer overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring"
            style={{ zIndex: i === from ? 5 : 1 }}
          >
            <img src={photo.src} alt="" draggable={false} className="size-full object-cover" />
          </motion.button>
        )
      })}

      <div className={cn("pointer-events-none absolute flex flex-col justify-between", !open && "invisible delay-300 [transition:visibility_0s_0.8s]")} style={small ? { left: pad, right: pad, bottom: pad, top: pad + sh + pad } : { left: pad, top: pad, bottom: pad, width: w - sw - pad * 3 }}>
        <div className={cn(!small && "mt-auto mb-auto")} aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            {open && (
              <motion.div key={item.id} exit={{ transition: { duration: 0.7 } }}>
                <h3 className="text-[clamp(26px,5.4cqw,64px)] leading-[0.98] font-medium tracking-[-0.05em]"><Line calm={calm} delay={0.12}>{item.title}</Line></h3>
                {item.text && <motion.p initial={{ opacity: 0, y: calm ? 0 : 14 }} animate={{ opacity: 1, y: 0, transition: { delay: calm ? 0 : 0.45, duration: 0.4 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }} className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-muted-foreground">{item.text}</motion.p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          {[
            { label: "Previous photo", icon: <ArrowUp className="size-4.5" />, act: () => step(-1), off: at <= 0 },
            { label: "Next photo", icon: <ArrowDown className="size-4.5" />, act: () => step(1), off: at >= items.length - 1 },
            { label: "Back to the grid", icon: <X className="size-4.5" />, act: () => choose(null), off: false },
          ].map((b, i) => (
            <motion.button key={b.label} type="button" aria-label={b.label} disabled={!open || b.off} onClick={b.act} initial={false} animate={{ scale: open ? 1 : 0 }} transition={calm ? { duration: 0 } : { duration: 0.5, ease: EASE, delay: open ? 0.4 + i * 0.05 : 0 }} className={button}>{b.icon}</motion.button>
          ))}
          <span className="ml-2 text-[14px] whitespace-nowrap text-muted-foreground tabular-nums">{open && `${at + 1} / ${items.length}`}</span>
        </div>
      </div>
    </div>
  )
}
