"use client"

import { animate, useReducedMotion } from "motion/react"
import { useEffect, useRef } from "react"

// Copia's own display capitals, drawn for this page: 100 units tall, 18.5 unit stems, tight and slightly narrow.
const GLYPHS: Record<string, { w: number; d: string }> = {
  C: { w: 82, d: "M43.5-1.5C17-1.5 0 18 0 50S17 101.5 43.5 101.5C66 101.5 80 89 82 69H62.5C61 78 54 83 43.5 83C29 83 19.5 71 19.5 50S29 17 43.5 17C54 17 61 22 62.5 31H82C80 11 66-1.5 43.5-1.5Z" },
  G: { w: 84, d: "M43.5-1.5C17-1.5 0 18 0 50S17 101.5 43.5 101.5C69 101.5 84 85 84 56V46H43V62.5H64C62 76 55 83 43.5 83C29 83 19.5 71 19.5 50S29 17 43.5 17C54 17 61 21.5 62.5 30H82C79.5 11 66-1.5 43.5-1.5Z" },
  H: { w: 76, d: "M0 0H18.5V37.5Q18.5 41 22 41H54Q57.5 41 57.5 37.5V0H76V100H57.5V62Q57.5 58.5 54 58.5H22Q18.5 58.5 18.5 62V100H0Z" },
  I: { w: 18.5, d: "M0 0H18.5V100H0Z" },
  N: { w: 78, d: "M0 0H23L54.5 50.5Q59.5 57.5 59.5 49V0H78V100H55L23.5 49.5Q18.5 42.5 18.5 51V100H0Z" },
  O: { w: 87, d: "M43.5-1.5C17-1.5 0 18 0 50S17 101.5 43.5 101.5S87 82 87 50S70-1.5 43.5-1.5ZM43.5 17C58 17 67.5 29 67.5 50S58 83 43.5 83S19.5 71 19.5 50S29 17 43.5 17Z" },
  P: { w: 73, d: "M0 0H43C62 0 73 12 73 31S62 62 43 62H22Q18.5 62 18.5 65.5V100H0ZM28 17Q18.5 17 18.5 26V36Q18.5 45 28 45H42.5C50 45 54 40 54 31S50 17 42.5 17Z" },
  R: { w: 76, d: "M0 0H43C62 0 73 11 73 30C73 42.5 67.5 51.5 57.5 55.5L76 100H55.5L39.5 60H22Q18.5 60 18.5 63.5V100H0ZM28 17Q18.5 17 18.5 26V34.5Q18.5 43.5 28 43.5H42.5C50 43.5 54 39 54 30S50 17 42.5 17Z" },
  T: { w: 76, d: "M0 0H76V17H50.5Q47.25 17 47.25 20.5V100H28.75V20.5Q28.75 17 25.5 17H0Z" },
  W: { w: 100, d: "M0 0H18.5V52Q18.5 61 23 53.5L39 27H61L77 53.5Q81.5 61 81.5 52V0H100V100H76L52.5 61.5Q50 57.5 47.5 61.5L24 100H0Z" },
  Y: { w: 84, d: "M0 0H20.5L38.5 36Q42 43 45.5 36L63.5 0H84L51.25 63V100H32.75V63Z" },
}
const GAP = 5
const KERN: Record<string, number> = { WO: -1, OR: 1, RT: -4, OP: 1, PY: -7, YI: -1, IN: 1 }

const PITCH = 118 // from one copy of a letter to the next
const COPIES = 4 // how many go by on arrival
const EASE = [0.16, 1, 0.3, 1] as const

/** One word whose letters roll like a counter, each a copy of the one before it. Every new `turn` rolls it on by one. */
export function Lettering({ word, turn = 0, delay = 0, from = "bottom" }: { word: string; turn?: number; delay?: number; from?: "top" | "bottom" }) {
  const still = useReducedMotion()
  const reels = useRef<(SVGGElement | null)[]>([])
  const letters = [...word].reduce<{ c: string; x: number }[]>((all, c, i) => {
    const prev = all[i - 1]
    return [...all, { c, x: prev ? prev.x + GLYPHS[prev.c].w + GAP + (KERN[prev.c + c] ?? 0) : 0 }]
  }, [])
  const last = letters[letters.length - 1]
  const width = last.x + GLYPHS[last.c].w
  const dir = from === "bottom" ? 1 : -1

  useEffect(() => {
    if (still) {
      reels.current.forEach((el, i) => el?.setAttribute("transform", `translate(${letters[i].x} 0)`))
      return
    }
    const first = turn === 0
    const middle = (letters.length - 1) / 2
    const runs = reels.current.slice(0, letters.length).map((el, i) => {
      if (!el) return null
      const start = dir * PITCH * (first ? COPIES : 1)
      // All copies are the same, so starting one pitch away shows no jump.
      const put = (y: number) => el.setAttribute("transform", `translate(${letters[i].x} ${y})`)
      if (first) put(start)
      return animate(start, 0, { duration: first ? 1.35 : 1.05, delay: first ? delay + Math.abs(i - middle) * 0.055 : delay + i * 0.045, ease: first ? EASE : [0.7, 0, 0.15, 1], onUpdate: put })
    })
    return () => runs.forEach((r) => r?.complete())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, still])

  return (
    <svg viewBox={`-1 -3 ${width + 2} 106`} aria-hidden className="block h-auto fill-current" style={{ width: `${(width + 2) / 100}em` }}>
      {letters.map(({ c, x }, i) => (
        <g key={i} ref={(el) => void (reels.current[i] = el)} transform={`translate(${x} ${dir * COPIES * PITCH})`}>
          {Array.from({ length: COPIES + 1 }, (_, n) => (
            <path key={n} d={GLYPHS[c].d} fillRule="evenodd" transform={`translate(0 ${-dir * n * PITCH})`} />
          ))}
        </g>
      ))}
    </svg>
  )
}
