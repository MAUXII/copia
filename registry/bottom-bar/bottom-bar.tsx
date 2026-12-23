"use client"

// Rebuilt from Bottom Bar by DesignBookmark (https://designbookmark.com/motion/bottom-bar).
import { useReducedMotion } from "motion/react"
import { type CSSProperties, type KeyboardEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type BottomBarTab = {
  /** What the tab is called in `value` and `onValueChange`. */
  id: string
  /** Name that opens beside the icon while the tab is picked. */
  label: string
  /** An icon, drawn at 22px. */
  icon: ReactNode
  /** The icon, name and pill take this colour while the tab is picked. */
  color?: string
}

export type BottomBarProps = {
  /** The tabs, in order. */
  tabs: BottomBarTab[]
  /** Id of the picked tab, when you control it. */
  value?: string
  /** Id of the tab picked at first. Defaults to the first one. */
  defaultValue?: string
  /** Called with the id when another tab is picked. */
  onValueChange?: (id: string) => void
  /** Accessible name of the bar. */
  label?: string
  /** Colour of the picked icon and name, for tabs without their own. Defaults to the theme's foreground. */
  activeColor?: string
  /** Colour of the other icons. Defaults to the theme's muted foreground. */
  iconColor?: string
  /** The pill behind the picked tab. Defaults to a soft wash of the picked colour. */
  pillColor?: string
  /** The bar itself. Defaults to the theme's muted surface. */
  surfaceColor?: string
  /** Extra classes for the full-width root. */
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const atRest = (s: Spring) => Math.abs(s.x - s.to) < 0.005 && Math.abs(s.v) < 0.05

/** Space between an icon and its name, in px. */
const GAP = 8
/** Room kept free on each side when the bar is wider than its container. */
const MARGIN = 12

type Parts = {
  button: HTMLButtonElement | null
  icon: HTMLSpanElement | null
  name: HTMLSpanElement | null
  text: HTMLSpanElement | null
  /** Width of the open name, gap included. */
  full: number
  width: Spring
  pop: Spring
}

/**
 * A mobile tab bar. The picked tab opens to show its name while the last one closes, and a soft
 * pill chases the tab's live position and width, so the whole bar shuffles over to make room.
 */
export function BottomBar({
  tabs,
  value,
  defaultValue,
  onValueChange,
  label = "Main",
  activeColor,
  iconColor,
  pillColor,
  surfaceColor,
  className,
}: BottomBarProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultValue ?? tabs[0]?.id)
  const picked = value ?? own
  const active = Math.max(0, tabs.findIndex((t) => t.id === picked))
  const count = tabs.length
  /** Open at first paint, before anything is measured. */
  const [first] = useState(active)

  const root = useRef<HTMLElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const parts = useRef<Parts[]>([])
  const part = (i: number) =>
    (parts.current[i] ??= {
      button: null,
      icon: null,
      name: null,
      text: null,
      full: 0,
      width: spring(0, 300, 26),
      pop: spring(1, 520, 14),
    })
  const pillX = useRef(spring(0, 340, 28))
  const pillW = useRef(spring(0, 340, 28))
  const frame = useRef(0)
  const now = useRef({ active, reduce })
  useLayoutEffect(() => {
    now.current = { active, reduce }
  })

  const paint = useCallback(() => {
    for (const p of parts.current) {
      if (!p.name || !p.icon) continue
      const w = Math.max(0, p.width.x)
      const open = p.full ? w / p.full : 0
      p.name.style.width = `${w}px`
      p.name.style.paddingLeft = `${clamp(open, 0, 1) * GAP}px`
      p.name.style.opacity = `${clamp(open * 1.4 - 0.4, 0, 1)}`
      p.icon.style.transform = `scale(${p.pop.x})`
    }
    if (pill.current) {
      pill.current.style.transform = `translateX(${pillX.current.x}px)`
      pill.current.style.width = `${Math.max(0, pillW.current.x)}px`
    }
    // Narrow containers shrink the whole bar instead of cutting it off.
    if (bar.current && root.current) {
      const fit = Math.min(1, (root.current.clientWidth - 2 * MARGIN) / bar.current.offsetWidth)
      bar.current.style.transform = fit < 1 ? `scale(${fit})` : ""
    }
  }, [])

  /** Runs the springs until everything is at rest. */
  const wake = useCallback(
    (jump = false) => {
      const all = () => [...parts.current.slice(0, count).flatMap((p) => [p.width, p.pop]), pillX.current, pillW.current]
      // The pill follows where the picked tab is right now, not where it will end up.
      const aim = () => {
        const button = parts.current[now.current.active]?.button
        if (!button) return
        pillX.current.to = button.offsetLeft
        pillW.current.to = button.offsetWidth
      }
      if (jump || now.current.reduce) {
        for (const s of all()) Object.assign(s, { x: s.to, v: 0 })
        paint()
        aim()
        for (const s of [pillX.current, pillW.current]) Object.assign(s, { x: s.to, v: 0 })
        paint()
        return
      }
      if (frame.current) return
      let last = performance.now()
      const tick = (time: number) => {
        const dt = clamp((time - last) / 1000, 0, 1 / 30) / 4
        last = time
        aim()
        for (let n = 0; n < 4; n++) {
          for (const s of all()) {
            s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
            s.x += s.v * dt
          }
        }
        const done = all().every(atRest)
        if (done) for (const s of all()) Object.assign(s, { x: s.to, v: 0 })
        paint()
        frame.current = done ? 0 : requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [count, paint],
  )

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  // Names are measured once, and again when a font loads or the text changes.
  useLayoutEffect(() => {
    parts.current.length = count
    const measure = () => {
      parts.current.forEach((p, i) => {
        p.full = (p.text?.offsetWidth ?? 0) + GAP
        p.width.to = i === now.current.active ? p.full : 0
      })
      wake(true)
    }
    measure()
    const names = new ResizeObserver(measure)
    for (const p of parts.current) if (p.text) names.observe(p.text)
    const room = new ResizeObserver(paint)
    if (root.current) room.observe(root.current)
    return () => {
      names.disconnect()
      room.disconnect()
    }
  }, [count, wake, paint])

  const pop = useCallback((i: number) => {
    const p = parts.current[i]
    if (p) Object.assign(p.pop, { x: 0.72, v: 6 })
  }, [])

  const before = useRef(active)
  useLayoutEffect(() => {
    if (before.current === active) return
    before.current = active
    parts.current.forEach((p, i) => {
      p.width.to = i === active ? p.full : 0
    })
    pop(active)
    wake()
  }, [active, pop, wake])

  const pick = (i: number) => {
    if (i === active) {
      // Already here: the icon still answers the press.
      pop(i)
      wake()
      return
    }
    if (value === undefined) setOwn(tabs[i].id)
    onValueChange?.(tabs[i].id)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const at = parts.current.findIndex((p) => p.button === document.activeElement)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: count - 1 }[event.key]
    if (at < 0 || to === undefined) return
    event.preventDefault()
    parts.current[(to + count) % count]?.button?.focus()
  }

  const tint = tabs[active]?.color ?? activeColor
  const style = {
    "--tint": tint,
    "--idle": iconColor,
    "--pill": pillColor,
    "--surface": surfaceColor,
  } as CSSProperties

  return (
    <nav ref={root} aria-label={label} style={style} className={cn("flex w-full min-w-0 justify-center", className)}>
      <div
        ref={bar}
        onKeyDown={onKeyDown}
        className="relative flex shrink-0 items-center gap-1 rounded-[26px] bg-[var(--surface,var(--muted))] p-2 select-none"
      >
        <span
          ref={pill}
          aria-hidden
          className="absolute top-2 left-0 h-11 rounded-full bg-[var(--pill,color-mix(in_srgb,var(--tint,var(--foreground))_12%,transparent))] transition-[background-color] duration-250 dark:bg-[var(--pill,color-mix(in_srgb,var(--tint,var(--foreground))_16%,transparent))]"
        />
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              part(i).button = el
            }}
            type="button"
            aria-label={tab.label}
            aria-current={i === active ? "page" : undefined}
            onClick={() => pick(i)}
            className={cn(
              "relative z-10 flex h-11 cursor-pointer touch-manipulation items-center rounded-full px-[13px] outline-offset-2 outline-ring transition-colors duration-250 focus-visible:outline-2",
              i === active
                ? "text-[var(--tint,var(--foreground))]"
                : "text-[var(--idle,var(--muted-foreground))]",
            )}
          >
            <span
              ref={(el) => {
                part(i).icon = el
              }}
              aria-hidden
              className="flex-none will-change-transform [&_svg]:block [&_svg]:size-[22px]"
            >
              {tab.icon}
            </span>
            <span
              ref={(el) => {
                part(i).name = el
              }}
              aria-hidden
              className="block overflow-hidden text-left whitespace-nowrap"
              style={i === first ? { paddingLeft: GAP } : { width: 0, opacity: 0 }}
            >
              <span
                ref={(el) => {
                  part(i).text = el
                }}
                className="inline-block text-sm font-medium"
              >
                {tab.label}
              </span>
            </span>
          </button>
        ))}
      </div>
    </nav>
  )
}
