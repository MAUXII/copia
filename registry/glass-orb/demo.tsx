"use client"

import { useEffect, useRef } from "react"
import { GlassOrb, type GlassOrbProps } from "./glass-orb"

const DEFAULT_GLASS = "#fbfdf2"

/** Gives the orb a soft flick now and then, until someone takes it. */
export default function Demo({
  glassColor,
  ...props
}: Pick<GlassOrbProps, "size" | "speed" | "refraction" | "color1" | "color2" | "color3" | "color4" | "glassColor">) {
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timers: number[] = []
    const flick = (way: number) => {
      const orb = stage.current?.firstElementChild
      if (!orb) return
      const box = orb.getBoundingClientRect()
      const send = (type: string, t: number) =>
        orb.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 99,
            button: 0,
            clientX: box.left + box.width * (0.5 + way * (t - 0.5) * 0.42),
            clientY: box.top + box.height * (0.56 - t * 0.12),
          }),
        )
      send("pointerdown", 0)
      for (let i = 1; i <= 14; i++) timers.push(window.setTimeout(() => send("pointermove", i / 14), i * 16))
      timers.push(window.setTimeout(() => send("pointerup", 1), 240))
    }
    timers.push(window.setTimeout(() => flick(1), 1100), window.setTimeout(() => flick(-1), 3600))
    const loop = window.setInterval(() => flick(Math.random() < 0.5 ? 1 : -1), 6400)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const clear = () => {
      timers.forEach(clearTimeout)
      clearInterval(loop)
    }
    const stop = (e: Event) => e.isTrusted && clear()
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => {
      clear()
      events.forEach((name) => removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div ref={stage} className="grid flex-1 place-items-center p-6">
      {/* The untouched control keeps the light and dark pair. */}
      <GlassOrb {...props} glassColor={glassColor?.toLowerCase() === DEFAULT_GLASS ? undefined : glassColor} />
    </div>
  )
}
