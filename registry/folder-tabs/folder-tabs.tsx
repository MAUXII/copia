"use client"

// Rebuilt from Tabs that move with intent by Haz (https://x.com/diegohaz/status/2122014119511703753).
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type FolderTab = {
  value: string
  label: string
  /** What the panel shows for this tab. */
  content: ReactNode
}

export type FolderTabsProps = {
  tabs: FolderTab[]
  /** Controlled tab. Leave out to let the component keep it. */
  value?: string
  /** Starting tab when uncontrolled. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Accessible name of the row of tabs. */
  label?: string
  /** Corner radius in px, the same for the outer and the inverse corners. */
  radius?: number
  /** Space in px between the first tab and the edge. At 0 the tab stands flush on the corner. */
  inset?: number
  /** Fill of the active tab and the panel. Defaults to a step above the theme's background. */
  surfaceColor?: string
  /** Fill of the bar behind the tabs. Defaults to a step below the surface. */
  trackColor?: string
  className?: string
}

const BAR = 48 // height of the row
const BUTTON = 32 // arrow button
const LEAD = { type: "spring", stiffness: 620, damping: 50 } as const // the edge in front
const TRAIL = { type: "spring", stiffness: 400, damping: 40 } as const // the edge that follows
const SLIDE = { type: "spring", stiffness: 380, damping: 36 } as const // what the panel shows
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const n = (v: number) => v.toFixed(2)

/**
 * One outline for the active tab and the panel. Next to the tab the bar's floor turns up
 * into it with an inverse corner; if the edge is closer than two radii, both corners
 * share what is left, so the curve never breaks. A tab scrolled past an edge sinks in.
 */
function outline(width: number, height: number, left: number, right: number, radius: number) {
  const e = 0.5 // half the hairline
  const w = width - e
  const over = 2 * radius
  let rise = BAR - e
  let l = left
  let r = right
  if (l < e) {
    rise *= clamp(r / over)
    l = e
    r = Math.max(r, over)
  }
  if (r > w) {
    rise *= clamp((width - l) / over)
    r = w
    l = Math.min(l, width - over)
  }
  const top = BAR - rise
  const tab = Math.min(radius, (r - l) / 2, rise / 2)
  const gapL = l - e
  const gapR = w - r
  const inL = Math.min(radius, gapL / 2, rise - tab)
  const inR = Math.min(radius, gapR / 2, rise - tab)
  const bottom = height - e
  const d = [`M${n(e)} ${n(bottom - radius)}`]
  if (gapL < 0.01) d.push(`V${n(top + radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(e + radius)} ${n(top)}`)
  else {
    const out = Math.min(radius, Math.max(inL, gapL - inL))
    d.push(`V${n(BAR + out)}A${n(out)} ${n(out)} 0 0 1 ${n(e + out)} ${n(BAR)}`)
    d.push(`H${n(l - inL)}A${n(inL)} ${n(inL)} 0 0 0 ${n(l)} ${n(BAR - inL)}`)
    d.push(`V${n(top + tab)}A${n(tab)} ${n(tab)} 0 0 1 ${n(l + tab)} ${n(top)}`)
  }
  if (gapR < 0.01) d.push(`H${n(w - radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(w)} ${n(top + radius)}`)
  else {
    const out = Math.min(radius, Math.max(inR, gapR - inR))
    d.push(`H${n(r - tab)}A${n(tab)} ${n(tab)} 0 0 1 ${n(r)} ${n(top + tab)}`)
    d.push(`V${n(BAR - inR)}A${n(inR)} ${n(inR)} 0 0 0 ${n(r + inR)} ${n(BAR)}`)
    d.push(`H${n(w - out)}A${n(out)} ${n(out)} 0 0 1 ${n(w)} ${n(BAR + out)}`)
  }
  d.push(`V${n(bottom - radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(w - radius)} ${n(bottom)}`)
  d.push(`H${n(e + radius)}A${n(radius)} ${n(radius)} 0 0 1 ${n(e)} ${n(bottom - radius)}Z`)
  return d.join("")
}

/**
 * Tabs whose active one grows out of the panel below it. The shape slides, the letters
 * light up exactly where it passes, and an arrow shows on a side only while tabs hide
 * there. Drag the active tab and it slides under your hand to the one you leave it on.
 */
export function FolderTabs({
  tabs,
  value,
  defaultValue,
  onValueChange,
  label = "Sections",
  radius = 16,
  inset = 0,
  surfaceColor,
  trackColor,
  className,
}: FolderTabsProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const [own, setOwn] = useState(defaultValue ?? tabs[0]?.value)
  const current = value ?? own
  const index = Math.max(0, tabs.findIndex((t) => t.value === current))
  // Which way the panel's content travels.
  const [from, setFrom] = useState({ index, way: 1 })
  if (from.index !== index) setFrom({ index, way: index > from.index ? 1 : -1 })

  const root = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const shape = useRef<SVGPathElement>(null)
  const lit = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const arrows = useRef<(HTMLButtonElement | null)[]>([null, null])
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const drag = useRef({ id: -1, x: 0, middle: 0, moved: false, to: 0 })
  const placed = useRef(-1)

  const left = useMotionValue(0)
  const right = useMotionValue(0)
  const panel = useMotionValue<number | "auto">("auto")
  const reach = Math.max(0, Math.min(radius, BAR / 2))

  const draw = useCallback(() => {
    const el = root.current
    const row = scroller.current
    if (!el || !row) return
    const l = left.get()
    const r = right.get()
    const at = row.scrollLeft
    shape.current?.setAttribute("d", outline(el.offsetWidth, el.offsetHeight, l - at, r - at, reach))
    if (lit.current) lit.current.style.clipPath = `inset(0 calc(100% - ${n(r - 1)}px) 0 ${n(l + 1)}px)`
    // The line between two tabs hides while the shape is next to it.
    buttons.current.forEach((b) => {
      if (!b) return
      const x = b.offsetLeft
      b.style.setProperty("--line", clamp(Math.max(l - x, x - r) / 14).toFixed(3))
    })
    // How much hides on each side, as far as it matters: this drives arrow and fade.
    const ends = [at, row.scrollWidth - row.clientWidth - at]
    ends.forEach((hidden, i) => {
      const a = clamp((hidden - 1) / 28)
      const b = arrows.current[i]
      row.style.setProperty(i ? "--end" : "--start", a.toFixed(3))
      if (!b) return
      b.style.opacity = a.toFixed(3)
      b.style.transform = `translateX(${n((1 - a) * (i ? 10 : -10))}px) scale(${(0.7 + a * 0.3).toFixed(3)})`
      b.style.visibility = a < 0.02 ? "hidden" : "visible"
      b.style.pointerEvents = a < 0.5 ? "none" : "auto"
    })
  }, [left, right, reach])

  /** Slides the shape to a tab; the edge in front is quicker, so it stretches on the way. */
  const settle = useCallback(
    (to: number, jump = false) => {
      const b = buttons.current[to]
      if (!b) return
      const l = b.offsetLeft
      const r = l + b.offsetWidth
      if (jump || reduce) {
        left.jump(l)
        right.jump(r)
        draw()
        return
      }
      const forward = l > left.get()
      animate(left, l, forward ? TRAIL : LEAD)
      animate(right, r, forward ? LEAD : TRAIL)
    },
    [left, right, draw, reduce],
  )

  /** Scrolls only as far as needed to have the tab clear of the arrows. */
  const reveal = useCallback(
    (to: number, jump = false) => {
      const row = scroller.current
      const b = buttons.current[to]
      if (!row || !b) return
      const room = BUTTON + 24
      const l = b.offsetLeft - (to ? room : inset)
      const r = b.offsetLeft + b.offsetWidth + (to < buttons.current.length - 1 ? room : inset)
      const at = row.scrollLeft
      const x = l < at ? l : r > at + row.clientWidth ? r - row.clientWidth : at
      if (x !== at) row.scrollTo({ left: x, behavior: jump || reduce ? "auto" : "smooth" })
    },
    [inset, reduce],
  )

  useLayoutEffect(() => {
    const first = placed.current < 0
    if (placed.current !== index) reveal(index, first)
    settle(index, first)
    placed.current = index
  }, [index, settle, reveal])

  // New sizes: fonts, labels, width. Nothing should slide because of them.
  useLayoutEffect(() => {
    const el = root.current
    const row = scroller.current
    if (!el || !row) return
    const offs = [left.on("change", draw), right.on("change", draw)]
    const fit = () => {
      if (inner.current && panel.get() !== "auto") {
        const h = inner.current.offsetHeight
        if (reduce) panel.jump(h)
        else animate(panel, h, SLIDE)
      } else if (inner.current) panel.jump(inner.current.offsetHeight)
      draw()
    }
    let width = 0
    const seen = new ResizeObserver(() => {
      draw()
      const now = row.scrollWidth + el.offsetWidth
      if (now !== width) settle(placed.current, true)
      width = now
    })
    seen.observe(el)
    if (lit.current) seen.observe(lit.current)
    const content = new ResizeObserver(fit)
    if (inner.current) content.observe(inner.current)
    row.addEventListener("scroll", draw, { passive: true })
    draw()
    return () => {
      offs.forEach((off) => off())
      seen.disconnect()
      content.disconnect()
      row.removeEventListener("scroll", draw)
    }
  }, [draw, settle, left, right, panel, reduce])

  useEffect(() => draw(), [draw, tabs, inset])

  const select = (to: number, focus = false) => {
    const tab = tabs[to]
    if (!tab) return
    if (focus) buttons.current[to]?.focus({ preventScroll: true })
    if (to === index) return settle(to)
    if (value === undefined) setOwn(tab.value)
    onValueChange?.(tab.value)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1
    const last = tabs.length - 1
    const to = {
      ArrowRight: (index + rtl + tabs.length) % tabs.length,
      ArrowLeft: (index - rtl + tabs.length) % tabs.length,
      Home: 0,
      End: last,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    select(to, true)
  }

  // The active tab can be carried along the row with the mouse. A finger scrolls instead.
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, i: number) => {
    if (i !== index || e.pointerType === "touch" || e.button) return
    const b = e.currentTarget
    drag.current = { id: e.pointerId, x: e.clientX, middle: b.offsetLeft + b.offsetWidth / 2, moved: false, to: i }
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    const el = root.current
    if (d.id !== e.pointerId || !el) return
    const dx = (e.clientX - d.x) / (el.getBoundingClientRect().width / el.offsetWidth || 1)
    if (!d.moved && Math.abs(dx) < 4) return
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
    d.moved = true
    const boxes = buttons.current.slice(0, tabs.length).map((b) => ({ l: b?.offsetLeft ?? 0, w: b?.offsetWidth ?? 0 }))
    const mid = boxes.map((b) => b.l + b.w / 2)
    const m = clamp(d.middle + dx, mid[0], mid[mid.length - 1])
    const i = Math.min(mid.length - 2, Math.max(0, mid.findLastIndex((x) => x <= m)))
    const t = mid.length > 1 ? (m - mid[i]) / (mid[i + 1] - mid[i]) : 0
    const w = mid.length > 1 ? boxes[i].w + (boxes[i + 1].w - boxes[i].w) * t : boxes[0].w
    d.to = mid.length > 1 && t > 0.5 ? i + 1 : i
    left.jump(m - w / 2)
    right.jump(m + w / 2)
    draw()
    reveal(d.to)
  }
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    if (d.moved) select(d.to, true)
  }

  const page = (way: number) => {
    const row = scroller.current
    row?.scrollBy({ left: way * row.clientWidth * 0.6, behavior: reduce ? "auto" : "smooth" })
  }

  const text = "col-start-1 row-start-1 text-[15px] leading-none whitespace-nowrap tracking-[-0.01em]"
  const active = tabs[index]

  return (
    <div
      ref={root}
      className={cn(
        "relative isolate w-full text-foreground",
        "[--surface:var(--background)] [--track:color-mix(in_oklab,var(--foreground)_7%,var(--background))]",
        "dark:[--surface:color-mix(in_oklab,var(--foreground)_13%,var(--background))] dark:[--track:color-mix(in_oklab,var(--foreground)_5%,var(--background))]",
        className,
      )}
      style={{ ...(surfaceColor && { "--surface": surfaceColor }), ...(trackColor && { "--track": trackColor }) } as CSSProperties}
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 border border-foreground/[.09] bg-[var(--track)]"
        style={{ borderRadius: reach }}
      />
      <svg aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full overflow-visible">
        <path ref={shape} className="fill-[var(--surface)] stroke-foreground/[.12]" strokeWidth={1} />
      </svg>

      <div
        ref={scroller}
        className="relative overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={
          {
            height: BAR,
            "--start": 0,
            "--end": 0,
            maskImage:
              "linear-gradient(90deg, transparent calc(var(--start) * 38px), #000 calc(var(--start) * 66px), #000 calc(100% - var(--end) * 66px), transparent calc(100% - var(--end) * 38px))",
          } as CSSProperties
        }
      >
        <div className="relative w-max min-w-full" style={{ paddingInline: inset }}>
          <div role="tablist" aria-label={label} className="flex" onKeyDown={onKeyDown}>
            {tabs.map((tab, i) => (
              <button
                key={tab.value}
                ref={(el) => {
                  buttons.current[i] = el
                }}
                id={`${id}t${i}`}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-controls={i === index ? `${id}p` : undefined}
                tabIndex={i === index ? 0 : -1}
                onClick={() => {
                  if (drag.current.moved) drag.current.moved = false
                  else select(i)
                }}
                onPointerDown={(e) => {
                  drag.current.moved = false
                  onPointerDown(e, i)
                }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                className={cn(
                  "group relative grid shrink-0 cursor-pointer place-items-center px-5 text-muted-foreground outline-hidden transition-colors duration-200 hover:text-foreground",
                  // The hover plate, inside the bar.
                  "before:absolute before:inset-x-1.5 before:inset-y-1.5 before:rounded-[11px] before:transition-colors before:duration-200",
                  i === index ? "text-foreground" : "hover:before:bg-foreground/[.06]",
                  "focus-visible:before:ring-2 focus-visible:before:ring-foreground/70",
                  i > 0 && "after:absolute after:left-0 after:h-4 after:w-px after:bg-foreground/15 after:opacity-[var(--line,0)]",
                )}
                style={{ height: BAR }}
              >
                <span className={cn(text, "relative transition-[scale] duration-200 group-active:scale-[.97] motion-reduce:transition-none")}>{tab.label}</span>
                <span aria-hidden className={cn(text, "invisible font-semibold")}>
                  {tab.label}
                </span>
              </button>
            ))}
          </div>
          {/* The same labels, lit, cut to the shape: a letter changes exactly where the edge crosses it. */}
          <div ref={lit} aria-hidden className="pointer-events-none absolute inset-y-0 left-0 flex min-w-full" style={{ paddingInline: inset, clipPath: "inset(0 100% 0 0)" }}>
            {tabs.map((tab) => (
              <span key={tab.value} className="grid h-full shrink-0 place-items-center px-5">
                <span className={cn(text, "invisible")}>{tab.label}</span>
                {/* Its own backdrop hides the plain label under it. */}
                <span className={cn(text, "bg-[var(--surface)] py-0.5 font-semibold")}>{tab.label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {[ChevronLeft, ChevronRight].map((Icon, i) => (
        <button
          key={i}
          ref={(el) => {
            arrows.current[i] = el
          }}
          type="button"
          // The arrow keys already reach every tab, so these are for the pointer only.
          aria-hidden
          tabIndex={-1}
          onClick={() => page(i ? 1 : -1)}
          className={cn(
            "group absolute grid cursor-pointer place-items-center rounded-[10px] bg-[var(--surface)] text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_12%,transparent)]",
            "after:absolute after:-inset-2 hover:bg-[color-mix(in_oklab,var(--foreground)_7%,var(--surface))]",
            i ? "right-2" : "left-2",
          )}
          style={{ top: (BAR - BUTTON) / 2, width: BUTTON, height: BUTTON, visibility: "hidden" }}
        >
          <Icon className="size-4 transition-[scale] duration-150 group-active:scale-[.8]" strokeWidth={2.25} />
        </button>
      ))}

      <motion.div className="relative overflow-hidden" style={{ height: panel, borderRadius: reach }}>
        <div
          ref={inner}
          id={`${id}p`}
          role="tabpanel"
          aria-labelledby={`${id}t${index}`}
          tabIndex={0}
          className="relative rounded-[inherit] -outline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground/70"
        >
          <AnimatePresence initial={false} mode="popLayout" custom={from.way}>
            <motion.div
              key={active?.value}
              custom={from.way}
              variants={{
                in: (way: number) => ({ x: way * 44, opacity: 0, filter: "blur(4px)" }),
                here: { x: 0, opacity: 1, filter: "blur(0px)" },
                out: (way: number) => ({ x: way * -28, opacity: 0, filter: "blur(4px)", transition: { duration: 0.13, ease: "easeIn" } }),
              }}
              initial={reduce ? false : "in"}
              animate="here"
              exit={reduce ? undefined : "out"}
              transition={SLIDE}
            >
              {active?.content}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  )
}
