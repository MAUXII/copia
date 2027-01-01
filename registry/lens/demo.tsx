"use client"

import { useEffect, useRef, useState } from "react"
import { Lens, type LensPosition, type LensProps } from "./lens"

/** The lens tours the photo until you point at it, and stops touring for good once you press, type or scroll. */
export default function Demo({
  zoomFactor = 1.4,
  lensSize = 170,
  ...props
}: Pick<LensProps, "zoomFactor" | "lensSize" | "refraction" | "dispersion" | "lightColor">) {
  const root = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [tour, setTour] = useState<LensPosition>()

  useEffect(() => {
    const el = root.current
    if (!el) return
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const begin = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.max(0, now - begin) / 1000
      const { offsetWidth: w, offsetHeight: h } = box.current ?? { offsetWidth: 0, offsetHeight: 0 }
      // From the tents on the left, over the campers and back.
      setTour({ x: w * (0.5 - 0.28 * Math.cos(t * 1.4)), y: h * (0.6 + 0.08 * Math.sin(t * 2.8)) })
      if (!still) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      cancelAnimationFrame(frame)
      setTour(undefined)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div ref={box} className="w-full max-w-[500px] [@media(max-height:400px)]:max-w-[405px]">
        <Lens
          {...props}
          zoomFactor={zoomFactor}
          lensSize={lensSize}
          defaultPosition={tour}
          ariaLabel="Photo of a camp, with a lens"
          className="rounded-[28px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://image.tmdb.org/t/p/original/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg"
            alt="A man walks away from his car into a city of orange dust"
            width={1200}
            height={800}
            draggable={false}
            className="block h-auto w-full select-none"
          />
        </Lens>
      </div>
    </div>
  )
}
