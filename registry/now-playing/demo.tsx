"use client"

import { useEffect, useRef } from "react"
import { NowPlaying, type NowPlayingProps } from "./now-playing"

const TRACKS = [
  { title: "Low Tide", artist: "Pale Harbor", duration: 192, artwork: 0 },
  { title: "Static Bloom", artist: "Juniper Wire", duration: 167, artwork: 1 },
  { title: "Night Signal", artist: "The Quiet Hours", duration: 245, artwork: 2 },
]
const POINTER = 7002
/** How far from the middle the finger holds the record, as a share of its radius. */
const REACH = 0.74
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const easeIn = (t: number) => t ** 1.8

type DemoProps = Pick<NowPlayingProps, "variant" | "accent" | "discColor" | "labelColor" | "inkColor" | "lightColor">

/** A finger winds the record back, then flicks it on, until you press, type or scroll. */
export default function Demo({ variant = "record", discColor, ...props }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const finger = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const home = root.current
    const disc = home?.querySelector<HTMLElement>("[data-now-playing-disc]")
    const dot = finger.current
    const stage = disc?.parentElement
    if (!home || !disc || !dot || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let stopped = false
    let frame = 0
    let held = false
    let angle = 0

    const send = (type: string) => {
      const box = stage.getBoundingClientRect()
      const frameBox = home.getBoundingClientRect()
      const k = frameBox.width / home.offsetWidth
      const rad = (angle * Math.PI) / 180
      const reach = (box.width / 2) * REACH
      const x = box.left + box.width / 2 + Math.cos(rad) * reach
      const y = box.top + box.height / 2 + Math.sin(rad) * reach
      dot.style.translate = `${(x - frameBox.left) / k}px ${(y - frameBox.top) / k}px`
      disc.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: POINTER, clientX: x, clientY: y }))
    }
    const show = (on: boolean) => {
      dot.style.opacity = on ? "1" : "0"
      dot.style.scale = on ? "1" : "1.5"
    }
    const turn = (from: number, by: number, ms: number, ease: (t: number) => number) =>
      new Promise<void>((done) => {
        angle = from
        send("pointerdown")
        held = true
        show(true)
        let start = 0
        const step = (now: number) => {
          start ||= now
          const t = Math.min(1, (now - start) / ms)
          angle = from + by * ease(t)
          send("pointermove")
          if (t < 1) frame = requestAnimationFrame(step)
          else done()
        }
        frame = requestAnimationFrame(step)
      })
    const release = () => {
      if (held) send("pointerup")
      held = false
      show(false)
    }

    const stop = (e: Event) => {
      if (!e.isTrusted || stopped) return
      stopped = true
      cancelAnimationFrame(frame)
      release()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    ;(async () => {
      await wait(900)
      while (!stopped) {
        await turn(290, -210, 900, easeInOut)
        if (stopped) return
        release()
        await wait(900)
        if (stopped) return
        await turn(90, 175, 260, easeIn)
        if (stopped) return
        release()
        await wait(1900)
      }
    })()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      events.forEach((name) => removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div ref={root} className={variant === "card" ? "relative w-[384px]" : "relative w-[464px]"}>
        <NowPlaying
          {...props}
          variant={variant}
          tracks={TRACKS}
          defaultTime={84}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          discColor={discColor?.toLowerCase() === "#18181b" ? undefined : discColor}
          className="rounded-[28px] border-0 bg-muted p-6 shadow-none dark:bg-muted dark:[&_[role=slider]>div>div]:bg-foreground/15"
        />
        <span
          ref={finger}
          aria-hidden
          className="pointer-events-none absolute -top-3.5 -left-3.5 size-7 rounded-full bg-white/70 opacity-0 shadow-[0_2px_8px_rgb(0_0_0/0.3)] ring-1 ring-black/10 transition-[opacity,scale] duration-200"
        />
      </div>
    </div>
  )
}
