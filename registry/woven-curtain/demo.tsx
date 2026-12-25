"use client"

import { useEffect, useRef, useState } from "react"
import { WovenCurtain, type WovenCurtainHandle, type WovenCurtainProps } from "./woven-curtain"

type DemoProps = Partial<Pick<WovenCurtainProps, "text" | "side" | "groundColor" | "mossColor" | "oliveColor" | "sageColor" | "sandColor" | "textColor" | "railColor">>

/** Draws the curtain and lifts a corner by itself until someone presses, types or scrolls. */
export default function Demo(props: DemoProps) {
  const curtain = useRef<WovenCurtainHandle>(null)
  const [gathered, setGathered] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timers: number[] = []
    const round = () => {
      timers.length = 0
      timers.push(
        window.setTimeout(() => setGathered(1), 450),
        window.setTimeout(() => setGathered(0), 1950),
        window.setTimeout(() => curtain.current?.tug([0.98, 0.98], [-0.34, -0.6], 0.95, 0.9), 2900),
        window.setTimeout(round, 6100),
      )
    }
    round()
    const stop = (e: Event) => {
      if (e.isTrusted) timers.forEach(window.clearTimeout)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, stop, { passive: true, capture: true })
    return () => {
      timers.forEach(window.clearTimeout)
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-2">
      <WovenCurtain ref={curtain} text={"Slowly,\nall at once"} caption="Woven to be pulled" {...props} gathered={gathered} onGatheredChange={setGathered} className="h-[min(calc(100svh-1rem),38rem)] w-[min(calc(100vw-1rem),56rem)]" />
    </div>
  )
}
