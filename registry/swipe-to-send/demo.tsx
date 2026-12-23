"use client"

import { useEffect, useRef } from "react"
import { SwipeToSend, type SwipeToSendProps } from "./swipe-to-send"

/** Sends by itself once unless you press something first. */
export default function Demo(props: Pick<SwipeToSendProps, "distance" | "color" | "secondColor">) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = setTimeout(() => root.current?.querySelector("button")?.click(), 2100)
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => addEventListener(name, stop, true))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])
  return (
    <div ref={root} className="flex min-h-80 flex-1">
      <SwipeToSend {...props} amount={240} to="Lena Ortiz" note="Dinner on Friday" avatar="LO" onSend={() => new Promise((done) => setTimeout(done, 1200))} className="h-auto" />
    </div>
  )
}
