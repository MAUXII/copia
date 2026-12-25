"use client"

import { useEffect, useState } from "react"
import { TextHelix, type TextHelixProps } from "./text-helix"

type DemoProps = Partial<Pick<TextHelixProps, "radius" | "pitch" | "speed" | "fade" | "textColor">>

/** Winds and unwinds by itself until someone presses, types or scrolls. */
export default function Demo({ textColor, ...props }: DemoProps) {
  const [wound, setWound] = useState(false)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    const next = (to: boolean, wait: number) => {
      timer = window.setTimeout(() => {
        setWound(to)
        next(!to, to ? 3900 : 2100)
      }, wait)
    }
    next(true, 650)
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
    <div className="grid flex-1 place-items-center p-4">
      <TextHelix
        {...props}
        // The picker's untouched default means "follow the theme".
        textColor={textColor === "#fafafa" ? undefined : textColor}
        text="Take the long way round and you will still arrive at the point"
        wound={wound}
        onWoundChange={setWound}
        className="flex h-[min(calc(100svh-2rem),36rem)] max-w-[38rem] items-center justify-center text-[clamp(1.35rem,min(6.6vw,10.4vh),3.6rem)] leading-[1.24]"
      />
    </div>
  )
}
