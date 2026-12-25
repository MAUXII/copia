"use client"

import { useEffect, useRef } from "react"
import { CardCopier, type CardCopierProps } from "./card-copier"

/** Runs by itself until you take over. It never touches your clipboard on its own. */
export default function Demo(props: Pick<CardCopierProps, "width" | "bodyColor" | "buttonColor" | "displayColor" | "lightColor" | "paperColor" | "inkColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // One round up to the finished copy. Taking it is left to you.
    const timer = setTimeout(() => root.current?.querySelector("button")?.click(), 2350)
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => addEventListener(name, stop, true))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden px-6 pt-[52px]">
      <CardCopier value="hello@copiaui.dev" {...props} width={props.width ?? 250} />
    </div>
  )
}
