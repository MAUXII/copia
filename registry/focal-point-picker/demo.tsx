"use client"

import { useEffect, useRef } from "react"
import { FocalPointPicker, type FocalPointPickerHandle, type FocalPointPickerProps } from "./focal-point-picker"

const COUPLE = { x: 0.26, y: 0.55 }
const LAMP = { x: 0.88, y: 0.2 }

/** Moves the point and shows each crop by itself, until you press, type or scroll. */
export default function Demo({ thirds = true, ...props }: Pick<FocalPointPickerProps, "thirds" | "showLabels" | "showValue" | "pointColor" | "markColor">) {
  const root = useRef<HTMLDivElement>(null)
  const picker = useRef<FocalPointPickerHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    // [wait before, what to do]
    const steps: [number, (p: FocalPointPickerHandle) => void][] = [
      [300, (p) => p.moveTo(COUPLE, 0.9)],
      [1000, (p) => p.showCrop(0)],
      [700, (p) => p.showCrop(1)],
      [700, (p) => p.showCrop(null)],
      [250, (p) => p.moveTo(LAMP, 0.9)],
      [1000, (p) => p.showCrop(2)],
      [700, (p) => p.showCrop(null)],
    ]
    let i = 0
    const next = () => {
      const [ms, run] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        if (picker.current) run(picker.current)
        next()
      }, ms)
    }
    next()
    const stop = (e: Event) => {
      if (!e.isTrusted || !timer) return
      window.clearTimeout(timer)
      timer = 0
      picker.current?.showCrop(null)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:400px)]:p-0">
      {/* A little smaller on very short screens, such as the preview recorder's. */}
      <div className="w-full max-w-[360px] [@media(max-height:400px)]:scale-[0.9]">
        <FocalPointPicker
          {...props}
          ref={picker}
          src="https://image.tmdb.org/t/p/w1280/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg"
          alt="A couple and a street lamp above a city at night"
          defaultValue={LAMP}
          thirds={thirds}
        />
      </div>
    </div>
  )
}
