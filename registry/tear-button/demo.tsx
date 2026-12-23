"use client"

import { useEffect, useRef } from "react"
import { TearButton, type TearButtonHandle, type TearButtonProps } from "./tear-button"

/** The pickers' starting colours. Leaving them untouched lets the tone decide. */
const DEFAULT_PAPER = "#18181b"
const DEFAULT_INK = "#ffffff"

/** One loop, in ms: a pull that gives up half way, then one that goes through. */
const TRY = { from: 700, to: 1500, depth: 0.62 }
const TEAR = { from: 2300, to: 4900, depth: 1 }
const LOOP = 8200

const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** Tears itself off, until you press, type or scroll. */
export default function Demo({
  paperColor,
  inkColor,
  ...props
}: Pick<TearButtonProps, "tone" | "resetAfter" | "undo" | "paperColor" | "inkColor">) {
  const root = useRef<HTMLDivElement>(null)
  const ticket = useRef<TearButtonHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let raf = 0
    let start = 0
    const frame = (now: number) => {
      start ||= now
      const t = (now - start) % LOOP
      const move = [TRY, TEAR].find(({ from, to }) => t >= from && t < to + 150)
      if (move) ticket.current?.pull(Math.min((t - move.from) / (move.to - move.from), 1) * move.depth)
      else ticket.current?.release()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      cancelAnimationFrame(raf)
      ticket.current?.release()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(raf)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    // Clipped, so the falling stub never makes the page scroll.
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden p-6">
      <TearButton
        {...props}
        ref={ticket}
        label="Delete workspace"
        confirmedLabel="Workspace deleted"
        confirmedDescription="Kept in trash for 30 days"
        paperColor={untouched(paperColor, DEFAULT_PAPER)}
        inkColor={untouched(inkColor, DEFAULT_INK)}
      />
    </div>
  )
}
