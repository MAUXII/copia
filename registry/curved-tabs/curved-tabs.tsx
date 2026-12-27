"use client"

import { animate, motion, MotionConfig, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CurvedTab = { id: string; title: string; content: ReactNode }

export type CurvedTabsProps = {
  tabs: CurvedTab[]
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Shows a cross on each tab. Runs when it is pressed: take the tab out of `tabs`. */
  onClose?: (id: string) => void
  /** Longest a tab gets, in px along the edge. */
  length?: number
  /** Height of the tabs. */
  thickness?: number
  /** Round corner of the window. */
  radius?: number
  /** Colour of the tabs. Without it, the text colour, very light. */
  color?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 360, damping: 36 } as const
const GAP = 7

type Edge = { flat: number; bend: number; r: number }
/** A place on the way: along the top, round the corner, down the side. */
function place(s: number, edge: Edge, side = 0): [number, number] {
  const { flat, bend, r } = edge
  if (s <= flat) return [s, -side]
  if (s <= flat + bend) {
    const a = (s - flat) / r
    return [flat + Math.sin(a) * (r + side), r - Math.cos(a) * (r + side)]
  }
  return [flat + r + side, r + (s - flat - bend)]
}
/** A tab from a to b, with round corners also where it bends. */
function shape(a: number, b: number, half: number, edge: Edge, corner = 13) {
  const c = Math.min(corner, half, (b - a) / 2)
  const width = (s: number) => {
    const d = Math.min(s - a, b - s)
    return d >= c ? half : half - c + Math.sqrt(Math.max(0, c * c - (c - d) ** 2))
  }
  const stops: number[] = []
  for (let i = 0; i <= 6; i++) stops.push(a + c * (1 - Math.cos((i / 6) * (Math.PI / 2))))
  for (let s = a + c + 4; s < b - c; s += 4) stops.push(s)
  for (let i = 6; i >= 0; i--) stops.push(b - c * (1 - Math.cos((i / 6) * (Math.PI / 2))))
  const outer = stops.map((s) => place(s, edge, width(s)))
  const inner = stops.map((s) => place(s, edge, -width(s))).reverse()
  return `M${[...outer, ...inner].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`
}
function way(a: number, b: number, edge: Edge, side: number) {
  const points: string[] = []
  for (let s = a; s < b; s += 5) points.push(place(s, edge, side).map((v) => v.toFixed(1)).join(" "))
  points.push(place(b, edge, side).map((v) => v.toFixed(1)).join(" "))
  return `M${points.join("L")}`
}

function Tab({ tab, start, end, edge, half, on, first, onPick, onClose, onKey, color }: { tab: CurvedTab; start: number; end: number; edge: Edge; half: number; on: boolean; first: boolean; onPick: () => void; onClose?: () => void; onKey: (e: KeyboardEvent) => void; color?: string }) {
  const id = useId()
  const calm = useReducedMotion()
  const a = useMotionValue(start)
  const b = useMotionValue(end)
  const body = useRef<SVGPathElement>(null)
  const ring = useRef<SVGPathElement>(null)
  const line = useRef<SVGPathElement>(null)
  const cross = useRef<SVGGElement>(null)
  const text = useRef<SVGTextPathElement>(null)
  const room = onClose ? 32 : 14

  const draw = () => {
    const [from, to] = [a.get(), Math.max(a.get() + 1, b.get())]
    const d = shape(from, to, half, edge)
    body.current?.setAttribute("d", d)
    ring.current?.setAttribute("d", shape(from + 2.5, to - 2.5, half - 2.5, edge, 11))
    line.current?.setAttribute("d", way(from + 14, Math.max(from + 15, to - room), edge, -5))
    const [x, y] = place(to - 18, edge)
    cross.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
  }
  useMotionValueEvent(a, "change", draw)
  useMotionValueEvent(b, "change", draw)
  useLayoutEffect(draw)
  useEffect(() => {
    if (calm) {
      a.set(start)
      b.set(end)
      return
    }
    const runs = [animate(a, start, SPRING), animate(b, end, SPRING)]
    return () => runs.forEach((r) => r.stop())
  }, [start, end, calm, a, b])

  // The title is cut where the way ends, letter by letter, with dots.
  const [title, setTitle] = useState(tab.title)
  const free = end - start - 14 - room
  useEffect(() => {
    const pen = document.createElement("canvas").getContext("2d")
    if (!pen || !text.current) return
    pen.font = `500 14px ${getComputedStyle(text.current).fontFamily}`
    let cut = tab.title
    while (cut.length > 1 && pen.measureText(cut === tab.title ? cut : `${cut}…`).width > free) cut = cut.slice(0, -1).trimEnd()
    setTitle(cut === tab.title ? cut : `${cut}…`)
  }, [tab.title, free])

  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="group">
      <g role="tab" id={`tab-${tab.id}`} aria-selected={on} aria-label={tab.title} tabIndex={on || first ? 0 : -1} onClick={onPick} onKeyDown={onKey} className="cursor-pointer outline-none [&:focus-visible_.ring]:opacity-100">
        <path ref={body} fill={color ?? "currentColor"} className={cn("transition-[opacity] duration-200", on ? "opacity-[0.2]" : "opacity-[0.06] group-hover:opacity-[0.12]")} style={color ? { opacity: on ? 1 : undefined } : undefined} />
        <path ref={ring} fill="none" stroke="currentColor" strokeWidth="2" className="ring opacity-0" />
        <path ref={line} id={`${id}-way`} fill="none" />
        <text className={cn("fill-current text-[14px] font-medium transition-opacity duration-200", on ? "opacity-100" : "opacity-55 group-hover:opacity-100")}>
          <textPath ref={text} href={`#${id}-way`}>{title}</textPath>
        </text>
      </g>
      {onClose && (
        <g ref={cross} role="button" aria-label={`Close ${tab.title}`} tabIndex={on ? 0 : -1} onClick={onClose} onKeyDown={(e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); onClose() }} className={cn("cursor-pointer outline-none transition-opacity duration-150 focus-visible:opacity-100 [&:focus-visible_circle]:opacity-20", on ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          <circle r="10" fill="currentColor" className="opacity-0 transition-opacity hover:opacity-10" />
          <path d="M-4 -4 4 4M4 -4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="pointer-events-none" />
        </g>
      )}
    </motion.g>
  )
}

/** Tabs that run along the top of the window, take the corner, and go on down the side. */
export function CurvedTabs({ tabs, value, defaultValue, onValueChange, onClose, length = 168, thickness = 38, radius = 26, color, className }: CurvedTabsProps) {
  const [own, setOwn] = useState(defaultValue ?? tabs[0]?.id)
  const wanted = value ?? own
  const at = Math.max(0, tabs.findIndex((t) => t.id === wanted))
  const now = tabs[at]
  const [box, setBox] = useState({ w: 0, h: 0 })
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const half = thickness / 2
  const out = half + GAP
  const r = radius + out
  const wide = box.w - thickness - GAP
  const tall = box.h - thickness - GAP
  const flat = Math.max(0, wide - radius)
  const edge = { flat, bend: (Math.PI / 2) * r, r }
  const all = edge.flat + edge.bend + Math.max(0, tall - radius)
  const each = Math.min(length, (all - GAP * (tabs.length - 1)) / Math.max(1, tabs.length))

  const pick = (id: string) => {
    setOwn(id)
    if (id !== now?.id) onValueChange?.(id)
  }
  const close = (i: number) => {
    const id = tabs[i].id
    if (i === at) {
      const next = tabs[i + 1] ?? tabs[i - 1]
      if (next) pick(next.id)
    }
    onClose?.(id)
  }
  const key = (e: KeyboardEvent, i: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      pick(tabs[i].id)
      return
    }
    if (e.key === "Delete" && onClose) return close(i)
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    const goal = tabs[(i + by + tabs.length) % tabs.length]
    pick(goal.id)
    document.getElementById(`tab-${goal.id}`)?.focus()
  }

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div ref={root} className={cn("relative size-full text-foreground", className)}>
        {box.w > 0 && (
          <svg role="tablist" width={box.w} height={box.h} className="absolute inset-0 overflow-visible">
            <g transform={`translate(0 ${half})`}>
              {tabs.map((tab, i) => (
                <Tab key={tab.id} tab={tab} start={i * (each + GAP)} end={i * (each + GAP) + each} edge={edge} half={half} on={i === at} first={false} onPick={() => pick(tab.id)} onClose={onClose ? () => close(i) : undefined} onKey={(e) => key(e, i)} color={color} />
              ))}
            </g>
          </svg>
        )}
        <div role="tabpanel" aria-labelledby={now ? `tab-${now.id}` : undefined} className="absolute bottom-0 left-0 overflow-hidden bg-background shadow-[0_10px_40px_rgb(0_0_0/0.14)]" style={{ top: thickness + GAP, right: thickness + GAP, borderRadius: radius }}>
          {now && (
            <motion.div key={now.id} className="size-full overflow-auto" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.22 }}>
              {now.content}
            </motion.div>
          )}
        </div>
      </div>
    </MotionConfig>
  )
}
