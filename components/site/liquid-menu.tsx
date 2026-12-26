"use client"

import { motion, useReducedMotion, useSpring, useTransform, type Easing } from "motion/react"
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

const PAD = 16
const GAP = 10
/** The drop, before it opens. */
const DROP = 54
const OPENING = { duration: 0.62, times: [0, 0.3, 0.74, 1], ease: ["easeIn", [0.3, 0, 0.2, 1], "easeInOut"] as Easing[] }
const Close = createContext<() => void>(() => {})

/** Closes the menu a row sits in. */
export const useCloseMenu = () => useContext(Close)

/**
 * Joins flat shapes into one liquid: they pull together when they are close.
 * It is runny while the drop falls and firm at rest, so the panel ends with clean edges.
 */
function Liquid({ id, open, calm }: { id: string; open: boolean; calm: boolean }) {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <motion.feGaussianBlur in="SourceGraphic" result="soft" initial={false} animate={{ stdDeviation: !open ? 7 : calm ? 2.5 : [8, 9, 7, 2.5] }} transition={open && !calm ? OPENING : { duration: 0.1 }} />
        <feColorMatrix in="soft" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9.6" />
      </filter>
    </svg>
  )
}

type Props = {
  /** What the button shows. */
  trigger: (open: boolean) => React.ReactNode
  label?: string
  kind: "menu" | "listbox"
  width: number
  align?: "start" | "end"
  /** Also open when a mouse rests on it. */
  hover?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  children: React.ReactNode
}

/** A button whose panel falls out of it as a drop, pinches off and opens. Escape, a click outside or a pick pulls it back. */
export function LiquidMenu({ trigger, label, kind, width, align = "start", hover, onOpenChange, className, children }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState({ w: 0, h: 0, W: width, H: 0, x: 0 })
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const calm = !!useReducedMotion()
  const byKey = useRef(false)
  const pinned = useRef(false)

  const change = useCallback(
    (next: boolean) => {
      setOpen(next)
      if (!next) pinned.current = false
      onOpenChange?.(next)
    },
    [onOpenChange],
  )
  const close = useCallback(() => {
    if (panel.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true })
    change(false)
  }, [change])

  // The panel keeps inside the screen, whatever side the button is on.
  useLayoutEffect(() => {
    const b = button.current
    const p = panel.current
    if (!b || !p) return
    const measure = () => {
      const at = b.getBoundingClientRect()
      const screen = document.documentElement.clientWidth
      const W = Math.min(width, screen - PAD * 2)
      const wish = align === "end" ? at.width - W : 0
      const x = Math.max(PAD - at.left, Math.min(wish, screen - PAD - W - at.left))
      setBox((o) => (o.w === at.width && o.h === at.height && o.W === W && o.H === p.offsetHeight && o.x === x ? o : { w: at.width, h: at.height, W, H: p.offsetHeight, x }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(b)
    watch.observe(p)
    window.addEventListener("resize", measure)
    return () => {
      watch.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [width, align, open])

  useEffect(() => {
    if (!open) return
    if (byKey.current) {
      const rows = panel.current?.querySelectorAll<HTMLElement>("[data-row]")
      const chosen = panel.current?.querySelector<HTMLElement>("[data-row][aria-selected=true],[data-row][aria-current]")
      ;(chosen ?? rows?.[0])?.focus({ preventScroll: true })
    }
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && change(false)
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close()
    window.addEventListener("pointerdown", outside)
    window.addEventListener("keydown", esc)
    return () => {
      window.removeEventListener("pointerdown", outside)
      window.removeEventListener("keydown", esc)
    }
  }, [open, change, close])

  const move = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" && e.target === button.current) {
        e.preventDefault()
        byKey.current = true
        change(true)
      }
      return
    }
    const rows = [...(panel.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: (at + 1) % rows.length, ArrowUp: at < 0 ? rows.length - 1 : (at - 1 + rows.length) % rows.length, Home: 0, End: rows.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    rows[to]?.focus({ preventScroll: true })
    rows[to]?.scrollIntoView({ block: "nearest" })
  }

  const { w, h, W, H, x } = box
  // The liquid lives in a box a little bigger than both shapes; it starts left of the button when the panel does.
  const left = Math.min(0, x)
  // Where the drop hangs: under the middle of the button, but inside the panel it becomes.
  const hang = Math.max(0, Math.min(W - DROP, w / 2 - DROP / 2 - x))
  const rest = { left: PAD - left + 8, top: PAD + 4, width: Math.max(0, w - 16), height: Math.max(0, h - 8), borderRadius: 18 }
  const edge = PAD - left + x
  const under = PAD + h + GAP
  const out = calm
    ? { left: edge, top: under, width: W, height: H, borderRadius: 22 }
    : {
        left: [rest.left, edge + hang, edge, edge],
        top: [rest.top, under + 10, under - 2, under],
        width: [rest.width, DROP, W, W],
        height: [rest.height, DROP, H + 7, H],
        borderRadius: [18, DROP / 2, 30, 22],
      }
  const cut = (l: number, r: number, bottom: number, radius: number) => `inset(0px ${r}px ${bottom}px ${l}px round ${radius}px)`
  const whole = cut(0, 0, 0, 22)
  const small = cut(hang, W - DROP - hang, Math.max(0, H - DROP), DROP / 2)

  return (
    <Close.Provider value={close}>
      <div
        ref={root}
        className={cn("relative", open && "z-50", className)}
        onKeyDown={move}
        onPointerEnter={(e) => hover && e.pointerType === "mouse" && change(true)}
        onPointerLeave={(e) => hover && e.pointerType === "mouse" && !pinned.current && change(false)}
        onBlur={(e) => open && e.relatedTarget && !root.current?.contains(e.relatedTarget) && change(false)}
      >
        <Liquid id={id} open={open} calm={calm} />
        <div
          aria-hidden
          className="pointer-events-none absolute text-[#ececee] dark:text-[#232327]"
          style={{
            left: left - PAD,
            top: -PAD,
            width: Math.max(w, x + W) - left + PAD * 2,
            height: h + GAP + H + PAD * 2,
            display: w ? undefined : "none",
            visibility: open ? "visible" : "hidden",
            transition: open ? undefined : "visibility 0s 0.34s",
            filter: `url(#${id})`,
          }}
        >
          <motion.span className="absolute bg-current" style={{ left: PAD - left, top: PAD, width: w, height: h, borderRadius: 18 }} initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: open ? 0.08 : 0.12, delay: open || calm ? 0 : 0.2 }} />
          {/* The neck: holds the drop to the button, then lets go. */}
          <motion.span
            className="absolute rounded-full bg-current"
            style={{ left: PAD - left + w / 2, top: PAD + h - 8, height: GAP + 30, x: "-50%" }}
            initial={false}
            animate={{ width: open && !calm ? [w * 0.6, 26, 12, 0] : 0, opacity: open ? 1 : 0 }}
            transition={{ duration: 0.4, times: open && !calm ? [0, 0.4, 0.75, 1] : undefined, ease: "easeInOut" }}
          />
          <motion.span
            className="absolute bg-current"
            initial={false}
            animate={open ? out : rest}
            transition={calm ? { duration: 0 } : open ? OPENING : { type: "spring", bounce: 0.1, duration: 0.36 }}
          />
        </div>
        <button
          ref={button}
          type="button"
          aria-label={label}
          aria-haspopup={kind}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={(e) => {
            byKey.current = e.detail === 0
            // The mouse opened it on the way in: the click keeps it, the next one closes it.
            if (hover && open && !pinned.current) pinned.current = true
            else {
              pinned.current = !open
              change(!open)
            }
          }}
          className="relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {trigger(open)}
        </button>
        {/* The padding is a bridge, so the pointer can cross the gap. */}
        <div className={cn("absolute", open ? "" : "pointer-events-none")} style={{ left: x, top: h, paddingTop: GAP, width: W }}>
          <motion.div
            ref={panel}
            id={`${id}-panel`}
            role={kind}
            aria-label={label}
            inert={!open}
            initial={false}
            // Cut to the drop as it opens, so no row shows before the liquid is under it.
            animate={open ? { opacity: calm ? 1 : [0, 0, 1, 1], clipPath: calm ? whole : [small, small, whole, whole] } : { opacity: 0, clipPath: whole }}
            transition={calm ? { duration: 0 } : open ? OPENING : { duration: 0.1 }}
            className="text-popover-foreground"
          >
            {children}
          </motion.div>
        </div>
      </div>
    </Close.Provider>
  )
}

/**
 * Rows with one highlight that flows between them: its two ends follow the
 * pointer (or the focus) at different speeds, so it stretches on the way.
 */
export function LiquidRows({ className, children }: { className?: string; children: React.ReactNode }) {
  const list = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  const calm = useReducedMotion()
  const top = useSpring(0, { stiffness: 620, damping: 40 })
  const bottom = useSpring(0, { stiffness: 620, damping: 40 })
  const first = useSpring(0, { stiffness: 300, damping: 30 })
  const last = useSpring(0, { stiffness: 300, damping: 30 })
  const y = useTransform(() => Math.min(top.get(), first.get()))
  const height = useTransform(() => Math.max(bottom.get(), last.get()) - Math.min(top.get(), first.get()))

  const follow = (target: EventTarget) => {
    const row = (target as HTMLElement).closest<HTMLElement>("[data-row]")
    if (!row || !list.current?.contains(row)) return
    const ends = [row.offsetTop, row.offsetTop + row.offsetHeight]
    const jump = !on || calm
    for (const [value, to] of [[top, ends[0]], [first, ends[0]], [bottom, ends[1]], [last, ends[1]]] as const) {
      if (jump) value.jump(to)
      else value.set(to)
    }
    setOn(true)
  }

  return (
    <div ref={list} className={cn("relative", className)} onPointerOver={(e) => e.pointerType === "mouse" && follow(e.target)} onFocus={(e) => follow(e.target)} onPointerLeave={() => setOn(false)}>
      <motion.span aria-hidden style={{ y, height }} className={cn("pointer-events-none absolute inset-x-1.5 top-0 rounded-2xl bg-foreground/[0.07] transition-opacity duration-150", on ? "opacity-100" : "opacity-0")} />
      {children}
    </div>
  )
}
