"use client"

import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type RouteTrip = {
  id: string
  label: string
  /** Map in a box of 360 x 300, as SVG paths. */
  map: { streets: string; roads?: string; water?: string; parks?: string }
  /** The way, as an SVG path in the same box. */
  route: string
  distance: number
  /** Total so far at each step of the way, 0 to `distance`. */
  progress: number[]
}

export type RouteDrawProps = {
  trips: RouteTrip[]
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  title?: string
  unit?: string
  /** Colour of the chart and of the point on the map. */
  color?: string
  /** Seconds that the drawing takes. */
  duration?: number
  className?: string
}

const [W, H] = [360, 300]
const [CW, CH] = [360, 120]

/** Choose a city and its route draws itself on the map, in time with the line below it. Run over the line to go along the way. */
export function RouteDraw({ trips, value, defaultValue, onValueChange, title = "This month", unit = "km", color = "#8bd80a", duration = 1.7, className }: RouteDrawProps) {
  const [own, setOwn] = useState(defaultValue ?? trips[0].id)
  const id = value ?? own
  const trip = trips.find((t) => t.id === id) ?? trips[0]
  const calm = useReducedMotion()
  const at = useMotionValue(0)
  // The old map stays while it fades, so each trip keeps its own line.
  const ways = useRef(new Map<string, SVGPathElement>())
  const line = useRef<SVGPathElement>(null)
  const spot = useRef<SVGGElement>(null)
  const dot = useRef<SVGGElement>(null)
  const number = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)

  const chart = useMemo(() => {
    const n = trip.progress.length - 1
    const points = trip.progress.map((p, i) => [12 + (i / n) * (CW - 24), CH - 10 - (p / trip.distance) * (CH - 26)] as const)
    return { points, d: points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") }
  }, [trip])

  const draw = useCallback(
    (t: number) => {
      const n = trip.progress.length - 1
      const i = Math.min(n - 1, Math.floor(t * n))
      const part = t * n - i
      const done = trip.progress[i] + (trip.progress[i + 1] - trip.progress[i]) * part
      const [a, b] = [chart.points[i], chart.points[i + 1]]
      const [x, y] = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
      // The line of the chart is cut at the point, because it is not equally long everywhere.
      line.current?.style.setProperty("clip-path", `inset(-20px ${(CW - x).toFixed(2)}px -20px -20px)`)
      dot.current?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`)
      const path = ways.current.get(trip.id)
      if (path) {
        const share = done / trip.distance
        path.style.strokeDashoffset = String(1 - share)
        const p = path.getPointAtLength(share * path.getTotalLength())
        spot.current?.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`)
      }
      if (number.current) number.current.textContent = done.toFixed(1)
      bar.current?.setAttribute("aria-valuenow", done.toFixed(1))
      bar.current?.setAttribute("aria-valuetext", `${done.toFixed(1)} ${unit}`)
    },
    [trip, chart, unit],
  )
  useEffect(() => at.on("change", draw), [at, draw])
  useEffect(() => {
    // The number and the lines have to start from this trip, not from the last one.
    at.jump(0)
    draw(0)
    if (calm) {
      at.set(1)
      return draw(1)
    }
    const run = animate(at, 1, { duration, ease: [0.45, 0, 0.2, 1], delay: 0.22 })
    return () => run.stop()
  }, [trip, at, draw, duration, calm])

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * CW
    animate(at, Math.max(0, Math.min(1, (x - 12) / (CW - 24))), { type: "spring", stiffness: 500, damping: 45 })
  }
  const back = () => void animate(at, 1, { duration: 0.7, ease: [0.4, 0, 0.1, 1] })
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 0.04, ArrowUp: 0.04, ArrowLeft: -0.04, ArrowDown: -0.04 }[e.key]
    if (!by && e.key !== "Home" && e.key !== "End") return
    e.preventDefault()
    at.stop()
    at.set(by ? Math.max(0, Math.min(1, at.get() + by)) : e.key === "Home" ? 0 : 1)
  }
  const choose = (next: string) => {
    setOwn(next)
    onValueChange?.(next)
  }
  return (
    <div className={cn("w-full overflow-hidden rounded-[28px] border border-border bg-card text-card-foreground", className)}>
      <div className="relative aspect-[360/300] overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.svg key={trip.id} viewBox={`0 0 ${W} ${H}`} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round" initial={{ opacity: 0, scale: calm ? 1 : 1.12 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: calm ? 1 : 0.95 }} transition={{ duration: calm ? 0.15 : 0.45, ease: [0.3, 0, 0.1, 1] }} className="absolute inset-0 size-full">
            {trip.map.parks && <path d={trip.map.parks} className="fill-foreground/[0.055]" />}
            <path d={trip.map.streets} className="stroke-foreground/12" strokeWidth="1.3" />
            {trip.map.water && <path d={trip.map.water} className="fill-card stroke-foreground/10" strokeWidth="1.5" />}
            {trip.map.roads && <path d={trip.map.roads} className="stroke-foreground/20" strokeWidth="3" />}
            <Way id={trip.id} ways={ways} d={trip.route} />
          </motion.svg>
        </AnimatePresence>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className="absolute inset-0 size-full overflow-visible">
          <g ref={spot}><circle r="9" fill={color} opacity="0.3" /><circle r="5" fill={color} className="stroke-card" strokeWidth="2" /></g>
        </svg>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-card via-card/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-card to-transparent" />
        <div className="absolute top-5 left-5">
          <p className="text-[13px] text-muted-foreground">{title}</p>
          <p className="text-[36px] leading-10 font-semibold tracking-[-0.05em] tabular-nums"><span ref={number}>0.0</span><span className="ml-1 text-[17px] font-medium tracking-normal text-muted-foreground">{unit}</span></p>
        </div>
      </div>
      <div role="radiogroup" aria-label="Place" className="mx-4 flex gap-1 rounded-full bg-muted p-1">
        {trips.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={t.id === id} onClick={() => choose(t.id)} className={cn("relative h-9 flex-1 cursor-pointer rounded-full text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", t.id === id ? "text-background" : "text-muted-foreground")}>
            {t.id === id && <motion.span layoutId="route-draw-place" transition={calm ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-full bg-foreground" />}
            <span className="relative transition-colors">{t.label}</span>
          </button>
        ))}
      </div>
      <div ref={bar} role="slider" tabIndex={0} aria-label="Place on the route" aria-valuemin={0} aria-valuemax={trip.distance} aria-valuenow={0} onKeyDown={keys} onPointerMove={point} onPointerDown={point} onPointerLeave={back} className="mt-1 cursor-crosshair touch-none rounded-b-[28px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <svg viewBox={`0 0 ${CW} ${CH}`} aria-hidden fill="none" className="block w-full overflow-visible" strokeLinecap="round" strokeLinejoin="round">
          <path d={chart.d} className="stroke-foreground/12" strokeWidth="2.5" strokeDasharray="0.1 6" />
          <path ref={line} d={chart.d} stroke={color} strokeWidth="3" style={{ clipPath: "inset(0 100% 0 0)" }} />
          <g ref={dot}><line y1="-200" y2="200" stroke={color} strokeOpacity="0.35" strokeWidth="1.5" style={{ clipPath: "none" }} /><circle r="9" fill={color} opacity="0.3" /><circle r="5" fill={color} /></g>
        </svg>
      </div>
    </div>
  )
}

function Way({ id, ways, d }: { id: string; ways: React.RefObject<Map<string, SVGPathElement>>; d: string }) {
  const keep = useCallback(
    (el: SVGPathElement | null) => {
      if (el) ways.current.set(id, el)
      return () => void (ways.current.get(id) === el && ways.current.delete(id))
    },
    [id, ways],
  )
  return (
    <>
      <path d={d} className="stroke-card" strokeWidth="8" opacity="0.7" />
      <path ref={keep} d={d} pathLength="1" className="stroke-foreground" strokeWidth="3.6" style={{ strokeDasharray: 1, strokeDashoffset: 1 }} />
    </>
  )
}
