"use client"

import { useEffect, useRef, useState } from "react"
import { RouteDraw, type RouteDrawProps, type RouteTrip } from "./route-draw"

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
type Plan = { id: string; label: string; seed: number; turn: number; step: number; bend: number; walk: number[][]; water: string; distance: number; rest: number }

/** Draws a small city: a grid of streets, turned and bent a little, with the route along its corners. */
function city({ id, label, seed, turn, step, bend, walk, water, distance, rest }: Plan): RouteTrip {
  const next = random(seed)
  const at = (i: number, j: number) => {
    const [x, y] = [i * step, j * step * 0.86]
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const wave = Math.sin(y / 70 + seed) * bend
    return [180 + (x + wave) * c - y * s, 165 + (x + wave) * s + (y + Math.sin(x / 80) * bend * 0.6) * c]
  }
  const go = (points: number[][]) => points.map(([i, j], n) => `${n ? "L" : "M"}${at(i, j).map((v) => v.toFixed(1)).join(" ")}`).join("")
  let [streets, roads, parks] = ["", "", ""]
  const span = Math.ceil(300 / step)
  for (let i = -span; i <= span; i++) {
    for (const flip of [false, true]) {
      const row = Array.from({ length: span * 4 + 1 }, (_, n) => (flip ? [n / 2 - span, i] : [i, n / 2 - span]))
      if (i % 4 === 0) roads += go(row)
      // Some streets stop in the middle, as they do.
      else {
        const cut = next() < 0.45 ? Math.floor(next() * row.length * 0.5) : 0
        streets += go(row.slice(cut, row.length - (next() < 0.35 ? Math.floor(next() * row.length * 0.4) : 0)))
      }
    }
  }
  for (let n = 0; n < 5; n++) {
    const [i, j] = [Math.floor(next() * 10) - 5, Math.floor(next() * 8) - 4]
    parks += `${go([[i, j], [i + 2, j], [i + 2, j + 1], [i, j + 1]])}Z`
  }
  // Corners in between, so the way follows the bend of the streets.
  const way = walk.flatMap(([i, j], n) => (n ? [0.25, 0.5, 0.75, 1].map((t) => [walk[n - 1][0] + (i - walk[n - 1][0]) * t, walk[n - 1][1] + (j - walk[n - 1][1]) * t]) : [[i, j]]))
  // Days with a run and days without one.
  const raw = [0]
  for (let n = 0; n < 26; n++) raw.push(raw[n] + (next() < rest ? 0 : 0.3 + next() * (n > 18 ? 2.2 : 1)))
  return { id, label, distance, route: go(way), map: { streets, roads, parks, water }, progress: raw.map((r) => (r / raw[26]) * distance) }
}

const trips = [
  city({ id: "lisbon", label: "Lisbon", seed: 7, turn: -0.22, step: 24, bend: 9, distance: 42.6, rest: 0.45, water: "M-10 268 C60 240 130 262 200 246 S320 214 372 226 L372 312 L-10 312Z", walk: [[-5, -1], [-3, -1], [-3, 1], [-1, 1], [-1, -2], [2, -2], [2, 0], [4, 0], [4, 2], [1, 2], [1, 3]] }),
  city({ id: "porto", label: "Porto", seed: 23, turn: 0.42, step: 30, bend: 16, distance: 28.4, rest: 0.55, water: "M-10 92 C70 120 92 172 172 176 S300 158 372 196 L372 226 C300 190 250 206 168 208 S60 150 -10 126Z", walk: [[-4, 2], [-2, 2], [-2, 3], [1, 3], [1, 1], [3, 1], [3, 0], [1, 0]] }),
  city({ id: "berlin", label: "Berlin", seed: 91, turn: 0.08, step: 20, bend: 5, distance: 61.2, rest: 0.35, water: "M250 -10 C236 60 300 96 286 164 S318 260 300 312 L324 312 C340 256 306 220 310 164 S262 60 276 -10Z", walk: [[-6, 3], [-6, 0], [-3, 0], [-3, -3], [1, -3], [1, -1], [4, -1], [4, 3], [0, 3], [0, 1], [-2, 1], [-2, 3], [-4, 3]] }),
]

export default function RouteDrawDemo(props: Partial<RouteDrawProps>) {
  const [id, setId] = useState("lisbon")
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let n = 0
    const timer = setInterval(() => !hands.current && setId(trips[++n % trips.length].id), 2500)
    return () => clearInterval(timer)
  }, [])
  const stop = () => void (hands.current = true)
  return (
    <div onPointerDownCapture={stop} onKeyDownCapture={stop} className="grid flex-1 place-items-center p-5 [@media(max-height:560px)]:p-2 [@media(max-height:560px)]:[zoom:0.58]">
      <RouteDraw trips={trips} {...props} value={id} onValueChange={setId} className="max-w-[380px]" />
    </div>
  )
}
