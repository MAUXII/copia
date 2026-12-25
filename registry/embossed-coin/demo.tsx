"use client"

import { useEffect, useRef } from "react"
import { EmbossedCoin, type EmbossedCoinHandle, type EmbossedCoinProps } from "./embossed-coin"

type DemoProps = Partial<Pick<EmbossedCoinProps, "ringText" | "mark" | "metalColor" | "relief" | "roughness" | "sway">>

/** Turns over by itself until someone presses, types or scrolls. */
export default function Demo(props: DemoProps) {
  const coin = useRef<EmbossedCoinHandle>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    const next = (halfTurns: number, wait: number) => {
      timer = window.setTimeout(() => {
        coin.current?.flip(halfTurns)
        next(halfTurns === 2 ? 1 : 2, 3100)
      }, wait)
    }
    next(2, 1900)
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
    <div className="grid flex-1 place-items-center p-3">
      <EmbossedCoin
        ref={coin}
        ringText="Keep the change"
        mark="&"
        backRingText="Good for one copy"
        backLines={["ONE", "COPIA", "No. 000 042"]}
        {...props}
        className="size-[min(calc(100svh-1.5rem),calc(100vw-1.5rem),32rem)]"
      />
    </div>
  )
}
