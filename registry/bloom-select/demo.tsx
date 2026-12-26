"use client"

import { useEffect, useRef } from "react"
import { BloomSelect, type BloomSelectProps } from "./bloom-select"

/** Selects a few lines by itself, until you select something. */
export default function BloomSelectDemo(props: Partial<BloomSelectProps>) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let live = true
    let frame = 0
    const lines = [...el.querySelectorAll<HTMLElement>("[data-line]")]
    const SPANS: [number, number, number, number][] = [[0, 0.05, 0, 0.98], [2, 0.3, 3, 0.45], [1, 0, 1, 0.9]]
    let turn = 0
    let start = performance.now()
    const step = (now: number) => {
      if (!live) return
      frame = requestAnimationFrame(step)
      const t = (now - start) / 1000
      const [from, a, to, b] = SPANS[turn % SPANS.length]
      const first = lines[from]?.firstChild
      const selection = document.getSelection()
      if (!first || !selection || document.hidden) return
      if (t > 3.3) {
        selection.removeAllRanges()
        turn += 1
        start = now + 500
        return
      }
      if (t < 0 || t > 1.7) return
      const k = t < 0.85 ? 2 * (t / 1.7) ** 2 : 1 - (2 - (2 * t) / 1.7) ** 2 / 2
      // The place that the hand has reached, counted over all letters.
      const spans = lines.slice(from, to + 1).map((l) => l.firstChild?.textContent?.length ?? 0)
      const begin = Math.round(spans[0] * a)
      const all = spans.reduce((s, n) => s + n, 0) - begin - Math.round(spans[spans.length - 1] * (1 - b))
      let left = begin + Math.max(1, Math.round(all * k))
      let row = 0
      while (row < spans.length - 1 && left > spans[row]) left -= spans[row++]
      const last = lines[from + row]?.firstChild
      if (last) selection.setBaseAndExtent(first, begin, last, Math.min(left, spans[row]))
    }
    frame = requestAnimationFrame(step)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      live = false
      cancelAnimationFrame(frame)
    }
    window.addEventListener("pointerdown", stop, true)
    window.addEventListener("keydown", stop, true)
    return () => {
      live = false
      cancelAnimationFrame(frame)
      window.removeEventListener("pointerdown", stop, true)
      window.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden px-6 py-8">
      <div ref={root} className="w-full max-w-[430px]">
        <BloomSelect {...props} className="font-serif text-[19px] leading-[31px]">
          <h2 className="mb-4 text-[34px] leading-[38px] tracking-tight" data-line="">A garden in the margin</h2>
          <p>
            <span data-line="">Nobody planted it. One morning in April the words </span>
            <span data-line="">were warm, a hand went over them, and something </span>
            <span data-line="">green came up between the lines. By noon there were petals.</span>
          </p>
        </BloomSelect>
      </div>
    </div>
  )
}
