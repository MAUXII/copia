"use client"

import { useEffect, useRef, useState } from "react"
import { FoldingMap, type FoldingMapProps, type MapDrawing, type MapPlace } from "./folding-map"

const MAP: MapDrawing = {
  land: [
    "M-4-4V60C30 68 60 50 96 58S140 78 170 64 194 34 218 28 250 16 254-4Z",
    "M-4 94C40 100 70 84 104 92S150 110 186 97 222 72 246 82C258 88 250 100 258 104 268 110 246 114 254 122 262 130 280 116 292 130 304 142 286 152 296 164 308 176 322 186 314 204 308 220 298 228 302 244H-4Z",
    "M296 62C294 50 306 44 318 46 332 48 340 58 334 68 326 78 298 76 296 62Z",
  ],
  hills: [
    [46, 16, 52, 0.9],
    [150, 26, 44, 0.75],
    [92, 142, 50, 0.95],
    [168, 206, 46, 0.7],
    [244, 176, 40, 0.8],
    [24, 176, 30, 0.45],
    [315, 60, 14, 0.4],
  ],
  bridges: ["M104 92 99 58", "M186 97 172 63", "M250 86 298 66", "M335 62 364 48"],
}
const PLACES: MapPlace[] = [
  { id: "harbour", name: "Old Harbour", x: 246, y: 92, detail: "Start of the walk", note: "Boats leave for the island every hour." },
  { id: "market", name: "Market Hall", x: 214, y: 134, detail: "Food · 0.6 km", note: "Go before noon, the good bread is gone by one." },
  { id: "stairs", name: "Linden Stairs", x: 156, y: 156, detail: "View · 1.4 km", note: "212 steps, and a bench halfway up." },
  { id: "observatory", name: "Observatory", x: 84, y: 138, side: "left", detail: "Museum · 2.5 km", note: "Open late on clear nights." },
  { id: "mill", name: "Mill Bridge", x: 102, y: 75, side: "left", detail: "Bridge · 3.5 km", note: "The oldest of the four, built in 1784." },
  { id: "fern", name: "Fern Hill", x: 158, y: 34, detail: "Park · 4.6 km", note: "The whole bay in one look." },
  { id: "gull", name: "Gull Isle", x: 315, y: 60, side: "left" },
  { id: "pond", name: "Heron Pond", x: 122, y: 216 },
]
const ROUTE = ["harbour", "market", "stairs", "observatory", "mill", "fern"]
const BACK: FoldingMapProps["back"] = [
  [
    ["Good to know", "Fog most mornings.", "Bring a coat, even in July.", "Trams stop at every bridge."],
    ["Boats", "Harbour   9:00  to  18:00", "Gull Isle   9:30  to  18:30", "Every hour, wind permitting"],
  ],
  [
    ["Key", "- - -   The walk", "●     A stop", "○     A place nearby", ":::     Higher ground"],
    ["The walk", "From the harbour to the hill,", "4.6 km: a slow morning.", "The stairs are the steep part."],
  ],
]

/** Unfolds, has a corner turned over and folds up again, by itself until you take over. */
export default function Demo({ paperColor, inkColor, routeColor, ripple }: Pick<FoldingMapProps, "paperColor" | "inkColor" | "routeColor" | "ripple">) {
  const [open, setOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (touched) return
    const root = box.current
    const timers: ReturnType<typeof setTimeout>[] = []
    let frame = 0
    const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
    // Turns the corner over with scripted pointer events, so it goes the same way as by hand.
    const turnCorner = () => {
      const sheet = root?.querySelector<HTMLElement>(".cursor-grab")
      if (!sheet) return
      const send = (type: string, x: number, y: number) => {
        const r = sheet.getBoundingClientRect()
        sheet.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, button: 0, clientX: r.left + r.width * x, clientY: r.top + r.height * y }))
      }
      const start = performance.now()
      send("pointerdown", 0.965, 0.95)
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / 1700)
        const k = t < 0.55 ? 1 - (1 - t / 0.55) ** 3 : 1
        send(t < 1 ? "pointermove" : "pointerup", 0.965 - k * 0.33, 0.95 - k * 0.36 - Math.sin(k * Math.PI) * 0.05)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    const loop = () => {
      setOpen(true)
      at(1950, turnCorner)
      at(4400, () => setOpen(false))
      at(6000, loop)
    }
    at(800, loop)
    return () => {
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      root?.querySelector(".cursor-grab")?.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 77 }))
    }
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, { capture: true }))
  }, [])

  // The viewer always passes the picker's value; its untouched default means "follow the theme".
  const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)
  return (
    <div ref={box} className="grid flex-1 place-items-center overflow-hidden px-4 pt-9 pb-2">
      <div className="max-[400px]:scale-[0.82] [@media(min-width:640px)_and_(min-height:440px)]:scale-150">
        <FoldingMap
          title="Port Alder"
          subtitle="Walking map · 1 : 20 000"
          map={MAP}
          places={PLACES}
          route={ROUTE}
          back={BACK}
          open={open}
          onOpenChange={setOpen}
          ripple={ripple}
          paperColor={themed(paperColor, "#262626")}
          inkColor={themed(inkColor, "#ffffff")}
          routeColor={themed(routeColor, "#fefefe")}
        />
      </div>
    </div>
  )
}
