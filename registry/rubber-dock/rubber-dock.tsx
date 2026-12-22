"use client"

// Rebuilt from Rubber Dock by DesignBookmark (https://designbookmark.com/motion/rubber-dock).
import {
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
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type RubberDockTab = {
  /** Name of the tab, read by screen readers. */
  label: string
  /** Icon, drawn at 22px. */
  icon: ReactNode
  /** What the card shows for this tab. Build it from `RubberDockBlock`s so its parts land one after another. */
  panel: ReactNode
  /** Count on the icon. It changes colour with the icon as the pill passes. Hidden at 0. */
  badge?: number
}

export type RubberDockProps = {
  tabs: RubberDockTab[]
  /** Controlled tab, by index. Leave out to let the dock keep it. */
  value?: number
  /** Starting tab when uncontrolled. */
  defaultValue?: number
  onValueChange?: (index: number) => void
  /** Controlled card. Leave out to let the dock keep it. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Width of the open card, in px. It never gets wider than the window. */
  expandedWidth?: number
  /** Accessible name of the tab list. */
  label?: string
  /** The rubber pill. Defaults to the theme's foreground. */
  color?: string
  /** Icons under the pill. Defaults to the theme's background. */
  activeIconColor?: string
  /** Other icons. Defaults to the theme's muted foreground. */
  iconColor?: string
  /** Dock and card. Defaults to the theme's muted surface. */
  surfaceColor?: string
  className?: string
}

export type RubberDockBlockProps = {
  /** Place in line: each block lands 45 ms after the one before it. */
  index?: number
  className?: string
  children?: ReactNode
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: readonly [number, number]) => {
  s.k = k
  s.c = c
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Springs from the reference: "stiffness damping".
const LEAD = [640, 38] as const // edge of the pill facing the move
const TRAIL = [150, 16] as const // edge that lags: this makes the stretch
const DRAG_LEAD = [1100, 56] as const
const DRAG_TRAIL = [320, 26] as const
const STILL = [600, 44] as const
const OPEN_W = [340, 21] as const // width lands first, height overshoots after
const OPEN_H = [230, 21] as const
const CLOSE_W = [420 * 0.72, 30 * 0.66] as const
const CLOSE_H = [420, 30] as const
const SWAP_H = [260, 20] as const
const INTRO_W = [220, 15] as const
const TAB = 56
const GAP = 4
const PAD = 6
const BAR = TAB + 2 * PAD // height of the closed dock
const PANEL = 300 // tallest panel; more than this scrolls
const centre = (i: number) => TAB / 2 + i * (TAB + GAP)

/** Give past either end: the further you pull, the less it moves. */
const rubber = (x: number, min: number, max: number, d = 46) => {
  const over = (o: number) => (1 - 1 / ((o * 0.55) / d + 1)) * d
  return x < min ? min - over(min - x) : x > max ? max + over(x - max) : x
}

/** Send the pill to a centre: the edge facing the move leads, the other one trails. */
function stretchTo({ l, r }: { l: Spring; r: Spring }, c: number, dir: number, held = false) {
  const lead = held ? DRAG_LEAD : LEAD
  const trail = held ? DRAG_TRAIL : TRAIL
  tune(l, dir === 0 ? STILL : dir > 0 ? trail : lead)
  tune(r, dir === 0 ? STILL : dir > 0 ? lead : trail)
  l.to = c - TAB / 2
  r.to = c + TAB / 2
}

/** The size of an icon, made when first needed. */
const pop = (list: Spring[], i: number) => (list[i] ??= spring(1, 520, 16))

/** One part of a panel: it slides and sharpens into place when its tab opens. */
export function RubberDockBlock({ index = 0, className, children }: RubberDockBlockProps) {
  return (
    <div
      className={cn(
        "translate-x-(--x,0px) translate-y-(--y,10px) scale-[.98] opacity-0 blur-[5px] transition-[opacity,translate,scale,filter] duration-[160ms,280ms,280ms,160ms] ease-[ease]",
        "group-data-on/panel:translate-none group-data-on/panel:scale-100 group-data-on/panel:opacity-100 group-data-on/panel:blur-none",
        "group-data-on/panel:delay-(--delay) group-data-on/panel:duration-[400ms,700ms,700ms,400ms] group-data-on/panel:ease-[ease,cubic-bezier(.16,1,.3,1),cubic-bezier(.16,1,.3,1),ease]",
        "group-data-prep/panel:transition-none! motion-reduce:transition-none!",
        className,
      )}
      style={{ "--delay": `${index * 45 + 70}ms` } as CSSProperties}
    >
      {children}
    </div>
  )
}

/**
 * A tab bar whose pill is rubber: the edge facing the move is stiff and the other one is lazy.
 * Press the active tab and the whole dock grows into a card.
 */
export function RubberDock({
  tabs,
  value: valueProp,
  defaultValue = 0,
  onValueChange,
  open: openProp,
  onOpenChange,
  expandedWidth = 340,
  label = "Sections",
  color,
  activeIconColor,
  iconColor,
  surfaceColor,
  className,
}: RubberDockProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const count = tabs.length
  const track = count * TAB + (count - 1) * GAP
  const closed = track + 2 * PAD

  const [own, setOwn] = useState(defaultValue)
  const active = clamp(valueProp ?? own, 0, count - 1)
  const [ownOpen, setOwnOpen] = useState(false)
  const open = openProp ?? ownOpen
  const [drops, setDrops] = useState(0) // counts drags, so the pill always settles, even on the same tab
  const [cardWidth, setCardWidth] = useState(expandedWidth)

  const dock = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const covers = useRef<(HTMLDivElement | null)[]>([])
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const drag = useRef<{ id: number; x: number; last: number; dir: number; live: boolean } | null>(null)
  const hint = useRef<number | null>(null) // direction of the drag that just ended
  const dragged = useRef(false) // swallows the click after a drag
  const ready = useRef(false)
  const springs = useRef({
    l: spring(centre(active) - TAB / 2, ...LEAD),
    r: spring(centre(active) + TAB / 2, ...LEAD),
    w: spring(BAR, ...INTRO_W),
    h: spring(BAR, ...CLOSE_H),
    nudge: spring(0, 300, 18),
  })
  const pops = useRef<Spring[]>([])

  // The pill travels to the active tab.
  useLayoutEffect(() => {
    const { l, r } = springs.current
    const c = centre(active)
    const moved = c - (l.x + r.x) / 2
    stretchTo(springs.current, c, hint.current ?? (Math.abs(moved) < 0.5 ? 0 : Math.sign(moved)))
    hint.current = null
    if (ready.current) pop(pops.current, active).v -= 3.2
    ready.current = true
  }, [active, drops])

  // The dock grows into a card and back.
  const wasOpen = useRef(false)
  const wasActive = useRef(active)
  useLayoutEffect(() => {
    const { w, h } = springs.current
    const from = wasActive.current
    const before = wasOpen.current
    wasActive.current = active
    wasOpen.current = open
    const hide = (i: number, dir: number) => {
      const p = panels.current[i]
      if (!p) return
      p.style.setProperty("--x", `${-dir * 28}px`)
      p.style.setProperty("--y", dir ? "0px" : "6px")
      delete p.dataset.on
    }
    const show = (i: number, dir: number, y: number) => {
      const p = panels.current[i]
      if (!p) return
      // Jump to the starting side without a transition, then let it land.
      p.dataset.prep = ""
      p.style.setProperty("--x", `${dir * 28}px`)
      p.style.setProperty("--y", `${y}px`)
      void p.offsetWidth
      delete p.dataset.prep
      void p.offsetWidth
      p.dataset.on = ""
    }
    if (open && !before) {
      tune(w, OPEN_W)
      tune(h, OPEN_H)
      show(active, 0, 14)
      pop(pops.current, active).v -= 2.4
    } else if (!open && before) {
      tune(w, CLOSE_W)
      tune(h, CLOSE_H)
      w.to = closed
      h.to = BAR
      hide(from, 0)
      pop(pops.current, active).v -= 2.4
    } else if (open && from !== active) {
      const dir = Math.sign(active - from)
      hide(from, dir)
      show(active, dir, 0)
      tune(h, SWAP_H)
    }
    if (!open) return
    // The card fits its panel, also when the panel or the window changes size.
    const fit = () => {
      const p = panels.current[active]
      const next = Math.max(Math.min(expandedWidth, document.documentElement.clientWidth - 24), closed)
      setCardWidth(next)
      w.to = next
      if (p) h.to = BAR + p.offsetHeight
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (panels.current[active]) ro.observe(panels.current[active])
    addEventListener("resize", fit)
    return () => {
      ro.disconnect()
      removeEventListener("resize", fit)
    }
  }, [open, active, closed, expandedWidth])

  // First the dock is a single button; then it grows to hold every tab.
  useEffect(() => {
    const grow = setTimeout(() => {
      if (wasOpen.current) return
      const { w } = springs.current
      tune(w, INTRO_W)
      w.to = closed
    }, 350)
    return () => clearTimeout(grow)
  }, [closed])

  const select = (i: number) => {
    setOwn(i)
    if (i !== active) onValueChange?.(i)
  }
  const setOpen = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  const close = useRef(() => {})
  const focusTo = useRef(active)
  useEffect(() => {
    focusTo.current = active
    close.current = () => setOpen(false)
  })
  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => {
      if (!dock.current?.contains(e.target as Node)) close.current()
    }
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (dock.current?.contains(document.activeElement)) buttons.current[focusTo.current]?.focus()
      close.current()
    }
    addEventListener("click", outside)
    addEventListener("keydown", escape)
    return () => {
      removeEventListener("click", outside)
      removeEventListener("keydown", escape)
    }
  }, [open])

  useAnimationFrame((_, delta) => {
    if (!dock.current || !pill.current || !top.current) return
    const s = springs.current
    const dt = Math.min(delta / 1000, 1 / 30) / 4
    for (const o of [...Object.values(s), ...pops.current]) {
      if (!o) continue
      if (reduce) {
        o.x = o.to
        o.v = 0
        continue
      }
      for (let i = 0; i < 4; i++) {
        o.v += (o.k * (o.to - o.x) - o.c * o.v) * dt
        o.x += o.v * dt
      }
    }
    const h = Math.max(s.h.x, 40)
    const opened = clamp((h - BAR) / PANEL, 0, 1)
    const give = clamp(-s.h.v / 9000, -0.04, 0.04) // a racing height thins the width a little
    const el = dock.current.style
    el.width = `${s.w.x * (1 + give)}px`
    el.height = `${h}px`
    el.borderRadius = `${Math.min(h / 2, 34 - 8 * opened)}px`
    el.transform = `translateX(${s.nudge.x}px)`

    const l = Math.min(s.l.x, s.r.x)
    const w = Math.max(Math.abs(s.r.x - s.l.x), 24)
    const tall = TAB * clamp(1 / Math.sqrt(w / TAB), 0.66, 1.1) // longer means thinner
    const y = (TAB - tall) / 2
    const p = pill.current.style
    p.width = `${w}px`
    p.height = `${tall}px`
    p.borderRadius = `${tall / 2}px`
    p.transform = `translate(${l}px, ${y}px)`
    // The second set of icons is cut to the pill, so they change colour exactly at its edge.
    top.current.style.clipPath = `inset(${y}px ${track - l - w}px ${y}px ${l}px round ${tall / 2}px)`
    for (let i = 0; i < count; i++) {
      const scale = `scale(${pop(pops.current, i).x})`
      const under = buttons.current[i]?.firstElementChild as HTMLElement | null | undefined
      const over = covers.current[i]?.firstElementChild as HTMLElement | null | undefined
      if (under) under.style.transform = scale
      if (over) over.style.transform = scale
    }
  })

  /** Pointer position along the tabs, right under a CSS scale too. */
  const along = (e: PointerEvent) => {
    const el = dock.current!
    const r = el.getBoundingClientRect()
    const scale = r.width / el.offsetWidth || 1
    return (e.clientX - r.left - r.width / 2) / scale + springs.current.nudge.x + track / 2
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.live && Math.abs(e.clientX - d.x) > 4) {
      d.live = true
      e.currentTarget.dataset.dragging = ""
      if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!d.live) return
    const x = along(e)
    if (Math.abs(x - d.last) > 0.5) d.dir = Math.sign(x - d.last)
    d.last = x
    const first = centre(0)
    const last = centre(count - 1)
    const c = rubber(x, first, last)
    stretchTo(springs.current, c, d.dir, true)
    springs.current.nudge.to = (c - clamp(c, first, last)) * 0.35
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.live) return
    delete e.currentTarget.dataset.dragging
    const { l, r, nudge } = springs.current
    nudge.to = 0
    hint.current = d.dir
    dragged.current = true
    setTimeout(() => (dragged.current = false), 0)
    setDrops((n) => n + 1)
    // A little of the drag's direction counts too, so a flick reaches the next tab.
    select(clamp(Math.round(((l.to + r.to) / 2 - centre(0)) / (TAB + GAP) + d.dir * 0.18), 0, count - 1))
  }

  const arrows = (e: KeyboardEvent) => {
    const next = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: count - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const to = clamp(next, 0, count - 1)
    if (to !== active) select(to)
    buttons.current[to]?.focus()
  }

  const badge = (tab: RubberDockTab, colors: CSSProperties, className: string) =>
    tab.badge ? (
      <span
        className={cn("absolute -top-1.5 left-3 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] leading-none font-semibold tabular-nums", className)}
        style={colors}
      >
        {tab.badge > 99 ? "99+" : tab.badge}
      </span>
    ) : null

  return (
    <div
      ref={dock}
      className={cn("relative shrink-0 overflow-hidden bg-muted text-foreground select-none", className)}
      style={{ width: BAR, height: BAR, borderRadius: BAR / 2, backgroundColor: surfaceColor }}
    >
      <div
        className="group/bar absolute z-10 bottom-1.5 left-1/2 h-14 -translate-x-1/2 cursor-grab touch-none data-dragging:cursor-grabbing [-webkit-tap-highlight-color:transparent]"
        style={{ width: track }}
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return
          drag.current = { id: e.pointerId, x: e.clientX, last: along(e), dir: 0, live: false }
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div role="tablist" aria-label={label} onKeyDown={arrows} className="absolute inset-0 flex gap-1">
          {tabs.map((tab, i) => (
            <button
              key={i}
              ref={(el) => {
                buttons.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${i}`}
              aria-label={tab.badge ? `${tab.label}, ${tab.badge}` : tab.label}
              aria-selected={i === active}
              aria-controls={`${id}-panel-${i}`}
              aria-expanded={i === active ? open : undefined}
              tabIndex={i === active ? 0 : -1}
              onClick={() => {
                if (dragged.current) return
                if (i === active) setOpen(!open)
                else select(i)
              }}
              className="grid size-14 shrink-0 cursor-[inherit] place-items-center rounded-full text-muted-foreground outline-none"
              style={{ color: iconColor }}
            >
              <span className="relative block [&>svg]:block [&>svg]:size-[22px]">
                {tab.icon}
                {badge(tab, { backgroundColor: color, color: activeIconColor }, "bg-foreground text-background")}
              </span>
            </button>
          ))}
        </div>
        <div ref={pill} aria-hidden className="pointer-events-none absolute top-0 left-0 bg-foreground outline-offset-2 outline-ring group-has-focus-visible/bar:outline-2" style={{ backgroundColor: color }} />
        <div
          ref={top}
          aria-hidden
          className="pointer-events-none absolute inset-0 flex gap-1 text-background"
          style={{ color: activeIconColor, clipPath: "inset(0 100% 0 0)" }}
        >
          {tabs.map((tab, i) => (
            <div
              key={i}
              ref={(el) => {
                covers.current[i] = el
              }}
              className="grid size-14 shrink-0 place-items-center"
            >
              <span className="relative block [&>svg]:block [&>svg]:size-[22px]">
                {tab.icon}
                {badge(tab, { backgroundColor: activeIconColor, color }, "bg-background text-foreground")}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute top-0 left-1/2 -translate-x-1/2" style={{ width: cardWidth }}>
        {tabs.map((tab, i) => (
          <div
            key={i}
            ref={(el) => {
              panels.current[i] = el
            }}
            id={`${id}-panel-${i}`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${i}`}
            inert={!open || i !== active}
            className="group/panel invisible absolute inset-x-0 top-0 overflow-y-auto px-5 pt-5 pb-2 transition-[visibility] duration-[280ms] data-on:visible"
            style={{ maxHeight: PANEL }}
          >
            {tab.panel}
          </div>
        ))}
      </div>
    </div>
  )
}
