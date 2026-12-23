"use client"

// Rebuilt from a contents line that bends by Kevin (https://x.com/keviduk/status/2125963533821067730).
import { useReducedMotion } from "motion/react"
import { type CSSProperties, type MouseEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TocItem = {
  /** Id of the section on the page, without the #. */
  id: string
  /** Text of the link. */
  label: string
}

export type BendingTocProps = {
  /** The sections, in page order. */
  items: TocItem[]
  /** Heading above the list. */
  title?: string
  /** Id of the section the line bends to, when you control it. */
  value?: string
  /** Id of the section picked at first. Defaults to the first one. */
  defaultValue?: string
  /** Called with the id when the active section changes, by press or by scroll. */
  onValueChange?: (id: string) => void
  /** Follows the page: the section being read becomes the active one. */
  spy?: boolean
  /** How far the line bends out for the active section, in px at the default text size. */
  bend?: number
  /** The bent part of the line. Defaults to blue, one shade per theme. */
  accentColor?: string
  /** The rest of the line. Defaults to a soft grey of the theme. */
  lineColor?: string
  /** The active link and the title. Defaults to the theme's foreground. */
  activeColor?: string
  /** The other links. Defaults to the theme's muted foreground. */
  linkColor?: string
  /** Extra classes for the nav. Set a text size here and everything scales with it. */
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
const atRest = (s: Spring) => Math.abs(s.x - s.to) < 0.01 && Math.abs(s.v) < 0.1

/** Text size all the measures below belong to, in px. */
const EM = 15
/** Length of the coloured part, as a share of a row. */
const PIECE = 0.94
/** The bend under the pointer is half as deep as the active one, and a little longer. */
const HOVER = 0.5
const HOVER_LENGTH = 1.25

/** One smooth hump, 1 in the middle and 0 from half its length on. */
const hump = (distance: number, length: number) =>
  Math.abs(distance) >= length / 2 ? 0 : (1 + Math.cos((2 * Math.PI * distance) / length)) / 2

/**
 * A contents list whose side line bends out for the section you are on. On a change the coloured
 * piece straightens, slides down the line and bends again at the next section, and a shallower
 * bend follows the pointer, pushing each link aside as it passes.
 */
export function BendingToc({
  items,
  title,
  value,
  defaultValue,
  onValueChange,
  spy = false,
  bend = 6,
  accentColor,
  lineColor,
  activeColor,
  linkColor,
  className,
}: BendingTocProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultValue ?? items[0]?.id)
  const picked = value ?? own
  const active = Math.max(0, items.findIndex((i) => i.id === picked))
  const count = items.length

  const list = useRef<HTMLUListElement>(null)
  const line = useRef<SVGPathElement>(null)
  const piece = useRef<SVGPathElement>(null)
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const texts = useRef<(HTMLSpanElement | null)[]>([])
  const box = useRef({ centres: [] as number[], row: 32, scale: 1 })
  const frame = useRef(0)
  const springs = useRef({
    /** Where the coloured piece is. */
    y: spring(0, 220, 30),
    /** Where the pointer's bend is, and how much of it there is. */
    hoverY: spring(0, 420, 38),
    hover: spring(0, 320, 32),
    /** How far each row is bent out, from 0 to 1. */
    rows: [] as Spring[],
  })
  const now = useRef({ active, bend, reduce })
  useLayoutEffect(() => {
    now.current = { active, bend, reduce }
  })

  const paint = useCallback(() => {
    const { centres, row, scale } = box.current
    if (!centres.length) return
    const s = springs.current
    const depth = now.current.bend * scale
    const length = row * PIECE
    /** How far the line is from straight at a height. */
    const out = (y: number) => {
      let sum = s.hover.x * HOVER * hump(y - s.hoverY.x, row * HOVER_LENGTH)
      centres.forEach((centre, i) => {
        sum = Math.max(sum, (s.rows[i]?.x ?? 0) * hump(y - centre, length))
      })
      return sum * depth
    }
    const draw = (from: number, to: number) => {
      const steps = Math.max(2, Math.ceil((to - from) / 2))
      let d = ""
      for (let n = 0; n <= steps; n++) {
        const y = from + ((to - from) * n) / steps
        d += `${n ? "L" : "M"}${out(y).toFixed(2)} ${y.toFixed(2)}`
      }
      return d
    }
    line.current?.setAttribute("d", draw(centres[0] - length / 2, centres[centres.length - 1] + length / 2))
    piece.current?.setAttribute("d", draw(s.y.x - length / 2, s.y.x + length / 2))
    texts.current.forEach((text, i) => {
      if (text && i < centres.length) text.style.transform = `translateX(${out(centres[i]).toFixed(2)}px)`
    })
  }, [])

  const wake = useCallback(
    (jump = false) => {
      const s = springs.current
      const all = () => [s.y, s.hoverY, s.hover, ...s.rows]
      // A row only bends once the coloured piece gets near, so the piece travels straight.
      const aim = () => {
        const { centres, row } = box.current
        s.rows.forEach((r, i) => {
          r.to = i === now.current.active ? Math.max(0, 1 - Math.abs(s.y.x - centres[i]) / row) : 0
        })
      }
      if (jump || now.current.reduce) {
        s.y.x = s.y.to
        aim()
        for (const o of all()) Object.assign(o, { x: o.to, v: 0 })
        paint()
        return
      }
      if (frame.current) return
      let last = performance.now()
      const tick = (time: number) => {
        const dt = Math.max(0, Math.min((time - last) / 1000, 1 / 30)) / 4
        last = time
        for (let n = 0; n < 4; n++) {
          aim()
          for (const o of all()) {
            o.v += (o.k * (o.to - o.x) - o.c * o.v) * dt
            o.x += o.v * dt
          }
        }
        // Bends are fractions, so they need a finer stop than lengths in px.
        const done = all().every(atRest) && s.rows.every((r) => Math.abs(r.x - r.to) < 0.002)
        if (done) for (const o of all()) Object.assign(o, { x: o.to, v: 0 })
        paint()
        frame.current = done ? 0 : requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [paint],
  )
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  // Rows are measured, so labels may wrap and the text may be any size.
  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    const s = springs.current
    s.rows = Array.from({ length: count }, (_, i) => s.rows[i] ?? spring(0, 420, 38))
    const measure = () => {
      const size = parseFloat(getComputedStyle(el).fontSize)
      box.current = {
        centres: rows.current.slice(0, count).map((r) => (r ? r.offsetTop + r.offsetHeight / 2 : 0)),
        row: size * (32 / EM),
        scale: size / EM,
      }
      s.y.to = box.current.centres[now.current.active] ?? 0
      wake(true)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [count, wake])

  useLayoutEffect(() => {
    springs.current.y.to = box.current.centres[active] ?? 0
    wake()
  }, [active, bend, wake])

  const pick = useCallback(
    (id: string) => {
      setOwn(id)
      onValueChange?.(id)
    },
    [onValueChange],
  )

  // The page leads: the last section whose top passed the upper third is the one being read.
  const latest = useRef({ pick, picked })
  useEffect(() => {
    latest.current = { pick, picked }
  })
  const quiet = useRef(0)
  const ids = items.map((i) => i.id).join("\n")
  useEffect(() => {
    if (!spy) return
    let pending = 0
    const look = () => {
      pending = 0
      if (performance.now() < quiet.current) return
      const all = ids.split("\n")
      let reading: string | undefined
      for (const id of all) {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        if (top !== undefined && (reading === undefined || top <= innerHeight / 3)) reading = id
      }
      const page = document.documentElement
      const atEnd = page.scrollHeight > innerHeight && page.scrollTop + innerHeight >= page.scrollHeight - 2
      if (atEnd && document.getElementById(all[all.length - 1])) reading = all[all.length - 1]
      if (reading !== undefined && reading !== latest.current.picked) latest.current.pick(reading)
    }
    const onScroll = () => {
      pending ||= requestAnimationFrame(look)
    }
    // A scroll started by a press ends here, and the page leads again.
    const onEnd = () => {
      quiet.current = 0
    }
    look()
    // Captured, so sections in their own scrolling box are followed too.
    addEventListener("scroll", onScroll, { passive: true, capture: true })
    addEventListener("scrollend", onEnd, { capture: true })
    return () => {
      cancelAnimationFrame(pending)
      removeEventListener("scroll", onScroll, { capture: true })
      removeEventListener("scrollend", onEnd, { capture: true })
    }
  }, [spy, ids])

  const onPress = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const section = document.getElementById(id)
    if (section) {
      // The sections passed on the way do not count.
      quiet.current = performance.now() + 1000
      section.scrollIntoView({ behavior: reduce ? "auto" : "smooth" })
      history.replaceState(history.state, "", `#${encodeURIComponent(id)}`)
    }
    if (id !== picked) pick(id)
  }

  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== "mouse") return
    const el = event.currentTarget
    const rect = el.getBoundingClientRect()
    const s = springs.current
    s.hoverY.to = ((event.clientY - rect.top) * el.offsetHeight) / rect.height
    // Coming in, the bend rises under the pointer instead of sliding there.
    if (s.hover.x < 0.02) Object.assign(s.hoverY, { x: s.hoverY.to, v: 0 })
    s.hover.to = 1
    wake()
  }

  const style = {
    "--accent-own": accentColor,
    "--line": lineColor,
    "--active": activeColor,
    "--link": linkColor,
  } as CSSProperties

  return (
    <nav aria-label={title ?? "On this page"} style={style} className={cn("w-max max-w-full text-[15px] leading-[1.4]", className)}>
      {title && <p className="mb-[.7em] font-medium text-[var(--active,var(--foreground))]">{title}</p>}
      <ul
        ref={list}
        onPointerMove={onPointerMove}
        onPointerLeave={() => {
          springs.current.hover.to = 0
          wake()
        }}
        className="relative"
      >
        <svg aria-hidden className="pointer-events-none absolute top-0 left-0 size-px overflow-visible" fill="none" strokeLinecap="round">
          <path
            ref={line}
            strokeWidth=".095em"
            className="stroke-[var(--line,color-mix(in_srgb,var(--foreground)_18%,transparent))]"
          />
          <path ref={piece} strokeWidth=".125em" className="stroke-[var(--accent-line)] [--accent-line:var(--accent-own,#1664e0)] dark:[--accent-line:var(--accent-own,#3f86ff)]" />
        </svg>
        {items.map((item, i) => (
          <li
            key={item.id}
            ref={(el) => {
              rows.current[i] = el
            }}
          >
            <a
              href={`#${encodeURIComponent(item.id)}`}
              aria-current={i === active ? "location" : undefined}
              onClick={(event) => onPress(event, item.id)}
              className={cn(
                "block rounded-md py-[.367em] pr-[1em] pl-[1.2em] -outline-offset-2 outline-ring transition-colors duration-200 focus-visible:outline-2",
                i === active
                  ? "text-[var(--active,var(--foreground))]"
                  : "text-[var(--link,var(--muted-foreground))] hover:text-[color-mix(in_srgb,var(--active,var(--foreground))_80%,var(--link,var(--muted-foreground)))]",
              )}
            >
              <span
                ref={(el) => {
                  texts.current[i] = el
                }}
                className="inline-block will-change-transform"
              >
                {item.label}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
