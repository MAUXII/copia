"use client"

import { useEffect, useRef, useState } from "react"
import { AngrySliders, type AngrySlider, type AngrySlidersProps } from "./angry-sliders"

const SLIDERS: AngrySlider[] = [
  { id: "exposure", label: "Exposure", min: -3, max: 3, step: 0.1, value: 0.4, format: (n) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(1)} EV` },
  { id: "bloom", label: "Bloom", min: 0, max: 100, value: 35, format: (n) => `${n}%` },
  { id: "fov", label: "Field of view", min: 30, max: 120, value: 72, format: (n) => `${n}°` },
  { id: "samples", label: "Samples", min: 1, max: 256, value: 64 },
]

/** Which knob is pulled, where to (in px at 14px text), and how long the aim is held. */
const SHOTS: [number, number, number, number][] = [
  [2, -58, 62, 350],
  [1, -66, 74, 900],
  [3, -64, 50, 400],
  [0, 70, 60, 500],
  [1, 72, 60, 500],
  [2, 74, 58, 500],
  [3, 70, 70, 500],
  [0, -60, 52, 500],
]

/** Shoots one knob after the other until you take over. */
export default function Demo({ knobColor, color, ...props }: Pick<AngrySlidersProps, "power" | "air" | "walls" | "dots" | "color" | "knobColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const wait = (ms: number) => new Promise<void>((done) => (timer = setTimeout(done, ms)))
    let last: Element | undefined
    const hand = (type: string, x: number, y: number) => last?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 77 }))
    const play = async () => {
      await wait(450)
      for (let n = 0; alive; n = (n + 1) % SHOTS.length) {
        const [row, dx, dy, hold] = SHOTS[n]
        last = box.current?.querySelectorAll("[role=slider]")[row]
        if (!last) return
        const r = last.getBoundingClientRect()
        const [x, y, u] = [r.left + r.width / 2, r.top + r.height / 2, r.width / 36]
        hand("pointerdown", x, y)
        const start = performance.now()
        for (let t = 0; alive && t < 1; await new Promise(requestAnimationFrame)) {
          t = Math.min(1, (performance.now() - start) / 750)
          const k = t * t * (3 - 2 * t)
          // Down first, then to the side, so the arc swings open
          hand("pointermove", x + dx * u * k * k, y + dy * u * (1 - (1 - k) ** 2))
        }
        await wait(hold)
        if (alive) hand("pointerup", x, y)
        await wait(1000)
      }
    }
    void play()
    return () => {
      alive = false
      clearTimeout(timer)
      hand("pointercancel", 0, 0)
    }
  }, [own])
  return (
    <div ref={box} className="grid min-h-80 flex-1 place-items-center overflow-clip px-8 [@media(min-height:520px)]:pb-20" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <AngrySliders
        {...props}
        sliders={SLIDERS}
        color={color === "#7466ff" ? undefined : color}
        knobColor={knobColor === "#000000" ? undefined : knobColor}
        className="max-w-[25em] min-[700px]:text-[22px] min-[1100px]:text-[28px] [@media(min-height:520px)]:gap-[2em]"
      />
    </div>
  )
}
