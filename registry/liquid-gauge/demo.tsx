"use client"

import { useEffect, useRef, useState } from "react"
import { LiquidGauge, type LiquidGaugeHandle, type LiquidGaugeProps } from "./liquid-gauge"

/** The picker needs a colour to start from; left alone, the gauge keeps its light and dark pair. */
const LIQUID = "#18181b"

/** Fills, rocks and runs almost full by itself until you press, scroll or type. */
export default function Demo({ liquidColor, ...props }: Pick<LiquidGaugeProps, "liquidColor" | "warnColor" | "warnAt">) {
  const root = useRef<HTMLDivElement>(null)
  const gauge = useRef<LiquidGaugeHandle>(null)
  const [value, setValue] = useState(38)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const at = (ms: number, run: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id)
        run()
      }, ms)
      timers.add(id)
    }
    const play = () => {
      at(500, () => {
        gauge.current?.splash(0.3)
        setValue(72)
      })
      at(1700, () => gauge.current?.slosh(34))
      at(2900, () => {
        gauge.current?.splash(0.7)
        setValue(94)
      })
      at(4100, () => {
        gauge.current?.slosh(-20)
        setValue(38)
      })
      at(4600, play)
    }
    play()
    const stop = (event?: Event) => {
      if (event && !event.isTrusted) return
      timers.forEach(clearTimeout)
      timers.clear()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div ref={root} className="@container grid flex-1 place-items-center p-6">
      {/* 360px tall at full size: shown at 3/4 where the stage is small. */}
      <div className="h-[270px] w-[216px] @xl:h-[360px] @xl:w-[288px]">
        <LiquidGauge
          {...props}
          ref={gauge}
          liquidColor={liquidColor === LIQUID ? undefined : liquidColor}
          value={value}
          onValueChange={setValue}
          className="origin-top-left scale-75 @xl:scale-100"
        />
      </div>
    </div>
  )
}
