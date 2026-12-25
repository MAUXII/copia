"use client"

import { useEffect, useRef, useState } from "react"
import { GlowChart, type GlowChartProps, type GlowChartRange } from "./glow-chart"

const NOW = Date.UTC(2027, 0, 28, 13, 45)
const HOUR = 3600e3
/** A made-up coin. Every range is a walk through a few fixed prices with a little noise. */
function walk(label: string, since: string, hours: number, count: number, prices: number[], seed: number): GlowChartRange {
  return {
    label,
    since,
    points: Array.from({ length: count }, (_, i) => {
      const x = (i / (count - 1)) * (prices.length - 1)
      const k = Math.min(prices.length - 2, Math.floor(x))
      const noise = (Math.abs(Math.sin((i + seed) * 12.9898) * 43758.5453) % 1) - 0.5
      const span = Math.max(...prices) - Math.min(...prices)
      return { at: NOW - (1 - i / (count - 1)) * hours * HOUR, value: prices[k] + (prices[k + 1] - prices[k]) * (x - k) + (i && i < count - 1 ? noise * span * 0.07 : 0) }
    }),
  }
}
const RANGES = [
  walk("1D", "past day", 24, 73, [842.1, 846.4, 839.2, 834.8, 843.3, 851.9, 848.2, 857.7], 3),
  walk("1W", "past week", 168, 85, [849.4, 861.2, 842.6, 838.5, 840.1, 843.8, 841.9, 795.2, 791.4, 818.6, 812.3, 829.7, 823.8, 838.4, 857.7], 8),
  walk("1M", "past month", 720, 91, [702.3, 718.4, 696.1, 741.5, 768.2, 752.7, 801.3, 835.6, 846.2, 799.5, 857.7], 21),
  walk("1Y", "past year", 8760, 105, [312.4, 288.6, 355.2, 471.8, 438.3, 520.6, 601.7, 566.4, 688.2, 744.1, 857.7], 40),
]
const FAR: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }
const NEAR: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }

/** Where the finger goes, as a share of the chart, and how long it takes in ms. */
const PATH: [number, number][] = [[0.12, 1], [0.4, 900], [0.52, 420], [0.5, 380], [0.86, 1300], [0.79, 500], [0.3, 900], [0.55, 700], [0.96, 1000]]

/** A finger runs along the line until yours does. */
export default function Demo({ hotColor, ...props }: Pick<GlowChartProps, "glow" | "lag" | "thickness" | "color" | "hotColor" | "upColor" | "downColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [range, setRange] = useState(1)

  useEffect(() => {
    if (own) return
    let frame = 0
    const start = performance.now() + 450
    const total = PATH.reduce((n, p) => n + p[1], 0)
    const send = (type: string, share = 0) => {
      const el = box.current?.querySelector('[role="slider"]')
      const r = el?.getBoundingClientRect()
      if (el && r) el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + r.width * share, clientY: r.top + r.height / 2, pointerId: 77, pointerType: "mouse" }))
    }
    let on = false
    const step = (now: number) => {
      let t = (now - start) % (total + 2600)
      if (t > 0 && t < total) {
        on = true
        let from = PATH[0][0]
        for (const [to, ms] of PATH) {
          if (t <= ms) {
            const k = t / ms
            send("pointermove", from + (to - from) * k * k * (3 - 2 * k))
            break
          }
          t -= ms
          from = to
        }
      } else if (on) {
        on = false
        send("pointerout")
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      send("pointerout")
    }
  }, [own])

  return (
    <div
      ref={box}
      className="relative min-h-80 flex-1"
      onPointerMoveCapture={(e) => e.nativeEvent.isTrusted && (e.target as Element).closest('[role="slider"]') && setOwn(true)}
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <GlowChart
        {...props}
        hotColor={hotColor === "#ffffff" ? undefined : hotColor}
        title="Lumen"
        ranges={RANGES}
        range={range}
        onRangeChange={setRange}
        formatTime={(at, r) => new Date(at).toLocaleString("en-US", r.label === "1Y" ? FAR : NEAR)}
        className="absolute inset-0 py-[1.2em] text-[12px] min-[700px]:text-[17px] min-[700px]:[--side:2.4em] min-[1100px]:text-[19px] [@media(min-height:520px)]:pt-[2.2em] [@media(min-height:520px)]:pb-28 max-[519px]:[@media(min-height:520px)]:text-[15px]"
      />
    </div>
  )
}
