"use client"

// Rebuilt from Dynamic Menu by DesignBookmark (https://designbookmark.com/motion/dynamic-menu).
import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react"
import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type DynamicMenuItem = {
  /** The link's text. */
  label: string
  /** Where it goes. */
  href: string
  /** A small note at the end of the row, such as a count. */
  badge?: string
}

export type DynamicMenuProps = {
  /** Shown in the bar, open or closed. */
  brand: ReactNode
  /** The links, top to bottom. */
  items: DynamicMenuItem[]
  /** Accessible name of the navigation. */
  label?: string
  /** Controlled state. Leave out to let the menu keep it. */
  open?: boolean
  /** Called with the new state: the bar, Escape, a press outside or a chosen link. */
  onOpenChange?: (open: boolean) => void
  /** Called when a link is chosen. Prevent the event's default to navigate yourself. */
  onSelect?: (item: DynamicMenuItem, event: MouseEvent<HTMLAnchorElement>) => void
  /** Width of the closed bar, in px. */
  closedWidth?: number
  /** Width of the open menu, in px. It never gets wider than its parent. */
  openWidth?: number
  /** Colour of the bar. Defaults to the theme's muted surface. */
  color?: string
  /** Text, lines and highlight. Defaults to the theme's foreground. */
  textColor?: string
  /** Classes for the menu. */
  className?: string
}

// Springs and sizes from the reference.
const WIDTH = { stiffness: 320, damping: 26 }
const HEIGHT = { stiffness: 240, damping: 22 } // softer, so the menu lands after it has widened
const CROSS = { stiffness: 380, damping: 24 }
const LINK = { stiffness: 260, damping: 22 }
const SLIDE = { type: "spring", stiffness: 560, damping: 34 } as const
const BAR = 52
const ROW = 48
const PAD = 14 // 4 above the links, 10 below

/** A spring that jumps straight to its target under reduced motion. */
function useSpringTo(target: number, options: { stiffness: number; damping: number }, reduce: boolean | null) {
  const value = useSpring(target, options)
  useEffect(() => {
    if (reduce) value.jump(target)
    else value.set(target)
  }, [value, target, reduce])
  return value
}

/**
 * A small bar that springs open into its own links. The width leads, the height follows, the two
 * lines cross and the links rise in one by one. A highlight slides to the link under the pointer.
 */
export function DynamicMenu({
  brand,
  items,
  label = "Main",
  open: openProp,
  onOpenChange,
  onSelect,
  closedWidth = 150,
  openWidth = 300,
  color,
  textColor,
  className,
}: DynamicMenuProps) {
  const id = useId()
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLButtonElement>(null)
  // `row` stays put while the highlight fades. `slide` is off for the first row it lands on: it appears there.
  const [light, setLight] = useState({ row: 0, on: false, slide: false })
  const lightUp = (row: number) => setLight((was) => ({ row, on: true, slide: was.on }))
  const lightOff = () => setLight((was) => ({ ...was, on: false }))

  const setOpen = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }

  const width = useSpringTo(open ? openWidth : closedWidth, WIDTH, reduce)
  const height = useSpringTo(open ? BAR + items.length * ROW + PAD : BAR, HEIGHT, reduce)
  const cross = useSpringTo(open ? 1 : 0, CROSS, reduce)
  const borderRadius = useTransform(cross, [0, 1], [26, 22])

  const close = useRef(() => {})
  useEffect(() => {
    close.current = () => setOpen(false)
  })
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close.current()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      if (root.current?.contains(document.activeElement)) head.current?.focus({ preventScroll: true })
      close.current()
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <motion.nav
      ref={root}
      aria-label={label}
      onBlur={(event: FocusEvent) => {
        // Tabbing out of the menu folds it away.
        if (open && event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false)
      }}
      className={cn(
        "relative max-w-full overflow-hidden bg-muted text-foreground select-none [transition:scale_.22s_cubic-bezier(.23,1,.32,1)] has-[button:active]:scale-[.97] motion-reduce:transition-none",
        "has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring has-[button:focus-visible]:ring-offset-2 has-[button:focus-visible]:ring-offset-background",
        className,
      )}
      style={{ width, height, borderRadius, backgroundColor: color, color: textColor }}
    >
      <button
        ref={head}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="absolute inset-x-0 top-0 flex h-[52px] cursor-pointer items-center justify-between pr-3.5 pl-5 text-[15px] font-semibold tracking-[-0.01em] outline-none"
      >
        <span className="truncate">{brand}</span>
        <span className="sr-only"> menu</span>
        <span aria-hidden className="relative size-6 shrink-0">
          <Line cross={cross} side={-1} />
          <Line cross={cross} side={1} />
        </span>
      </button>
      <div inert={!open} onPointerLeave={lightOff} className="absolute inset-x-2.5 top-14">
        <motion.span
          aria-hidden
          className="absolute inset-x-0 top-0 h-12 rounded-[14px] bg-current/[.07]"
          initial={false}
          animate={{ y: light.row * ROW, opacity: light.on && open ? 1 : 0 }}
          transition={{ y: light.slide && !reduce ? SLIDE : { duration: 0 }, opacity: { duration: 0.15 } }}
        />
        <ul id={id}>
          {items.map((item, i) => (
            <Row key={`${item.label}-${i}`} open={open} reduce={reduce} delay={open ? 80 + i * 50 : (items.length - 1 - i) * 30}>
              <a
                href={item.href}
                onPointerEnter={() => lightUp(i)}
                onFocus={(event) => event.target.matches(":focus-visible") && lightUp(i)}
                onBlur={lightOff}
                onClick={(event) => {
                  onSelect?.(item, event)
                  // The links go inert, so the focus goes back to the bar.
                  head.current?.focus({ preventScroll: true })
                  setOpen(false)
                }}
                className="flex h-12 items-center justify-between gap-3 rounded-[14px] px-2.5 text-[22px] font-semibold tracking-[-0.02em] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="truncate">{item.label}</span>
                {item.badge ? (
                  <span className="shrink-0 rounded-full bg-current/[.08] px-2 py-[3px] text-xs font-medium tracking-normal tabular-nums">
                    <span className="opacity-60">{item.badge}</span>
                  </span>
                ) : null}
              </a>
            </Row>
          ))}
        </ul>
      </div>
    </motion.nav>
  )
}

/** One of the two lines: 8 px apart at rest, they meet in the middle and turn 45 degrees each way. */
function Line({ cross, side }: { cross: MotionValue<number>; side: -1 | 1 }) {
  const range = [-0.1, 1.1] // a little past both ends, so the overshoot shows
  const y = useTransform(cross, range, [side * 4.4, side * -0.4])
  const rotate = useTransform(cross, range, [side * 4.5, side * -49.5])
  return <motion.i className="absolute inset-x-[3px] top-[11px] h-0.5 rounded-[2px] bg-current" style={{ y, rotate }} />
}

/** A link's place: it rises 18 px as it fades in, and drops away again. */
function Row({ open, delay, reduce, children }: { open: boolean; delay: number; reduce: boolean | null; children: ReactNode }) {
  const shown = useSpring(open ? 1 : 0, LINK)
  const opacity = useTransform(shown, [0, 1], [0, 1])
  const y = useTransform(shown, (v) => (1 - v) * 18)
  useEffect(() => {
    if (reduce) {
      shown.jump(open ? 1 : 0)
      return
    }
    const timer = setTimeout(() => shown.set(open ? 1 : 0), delay)
    return () => clearTimeout(timer)
  }, [shown, open, delay, reduce])
  return (
    <motion.li className="relative" style={{ opacity, y }}>
      {children}
    </motion.li>
  )
}
