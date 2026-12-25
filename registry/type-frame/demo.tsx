"use client"

import { useEffect, useState } from "react"
import { TypeFrame, type TypeFrameProps, type TypeFrameSize } from "./type-frame"

type DemoProps = Partial<Pick<TypeFrameProps, "text" | "letterSize" | "depth" | "speed" | "skyColor" | "mintColor" | "goldColor" | "roseColor" | "violetColor">>

const SIZES: TypeFrameSize[] = [
  [0.56, 1],
  [1, 1],
  [0.92, 0.66],
  [0.44, 0.86],
  [1, 1],
]

/** Tries one size after another until someone presses, types or scrolls. */
export default function Demo(props: DemoProps) {
  const [size, setSize] = useState<TypeFrameSize>([1, 0.94])

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = 0
    const next = () => {
      setSize(SIZES[step % SIZES.length])
      step += 1
      timer = window.setTimeout(next, 1750)
    }
    timer = window.setTimeout(next, 900)
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, stop, { passive: true, capture: true })
    return () => {
      window.clearTimeout(timer)
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-5">
      <TypeFrame text="MAKE ROOM" {...props} size={size} onSizeChange={setSize} className="h-[min(calc(100svh-2.5rem),30rem)] w-[min(calc(100vw-2.5rem),44rem)]" />
    </div>
  )
}
