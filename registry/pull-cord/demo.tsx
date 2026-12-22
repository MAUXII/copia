"use client"

import { useEffect, useRef } from "react"
import { PullCord, type PullCordHandle, type PullCordProps } from "./pull-cord"

/** The pickers need a colour to start from; left alone, each part keeps its lit and unlit pair. */
const SHADE = "#18181b"
const CORD = "#9f9fa9"
const BEAD = "#27272a"

const unlessDefault = (color: string | undefined, start: string) => (color?.toLowerCase() === start ? undefined : color)

/** Pulls its own cord, until you press, scroll or type. */
export default function Demo({
  shadeColor,
  cordColor,
  beadColor,
  ...props
}: Pick<PullCordProps, "bulbColor" | "litColor" | "unlitColor" | "shadeColor" | "cordColor" | "beadColor">) {
  const root = useRef<HTMLDivElement>(null)
  const lamp = useRef<PullCordHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    // Wait before each pull, in ms.
    const waits = [600, 1600, 2400, 1600, 2400]
    let i = 0
    const next = () => {
      timer = window.setTimeout(() => {
        lamp.current?.pull()
        i = i === waits.length - 1 ? 1 : i + 1
        next()
      }, waits[i])
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      {/* 360px tall at full size: shown at 3/4 on very short screens, such as the preview recorder's. */}
      <div className="h-[360px] w-[288px] [@media(max-height:400px)]:h-[270px] [@media(max-height:400px)]:w-[216px]">
        <PullCord
          {...props}
          ref={lamp}
          shadeColor={unlessDefault(shadeColor, SHADE)}
          cordColor={unlessDefault(cordColor, CORD)}
          beadColor={unlessDefault(beadColor, BEAD)}
          className="origin-top-left [@media(max-height:400px)]:scale-75"
        />
      </div>
    </div>
  )
}
