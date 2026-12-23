"use client"

import { CalendarDays, Folder, House, Inbox, PenLine, Search, Settings, User } from "lucide-react"
import { useEffect, useRef } from "react"
import { MarkingMenu, type MarkingMenuItem, type MarkingMenuProps } from "./marking-menu"

/** The pickers need a colour to start from; left alone, the menu keeps its light and dark pairs. */
const DEFAULTS = { highlightColor: "#f4f4f5", selectedColor: "#18181b", trailColor: "#9f9fa9" }

const ITEMS: MarkingMenuItem[] = [
  { id: "home", label: "Home", icon: House },
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "files", label: "Files", icon: Folder },
  { id: "search", label: "Search", icon: Search, disabled: true },
  { id: "compose", label: "Compose", icon: PenLine },
  { id: "profile", label: "Profile", icon: User },
  { id: "settings", label: "Settings", icon: Settings },
]

/** The scripted finger. The menu follows one pointer at a time, so yours won't disturb it. */
const FINGER = 99

/** Holds and picks from the menu, then flicks without it, until you press, scroll or type. */
export default function Demo(props: Pick<MarkingMenuProps, "highlightColor" | "selectedColor" | "trailColor">) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = root.current
    const box = stage.current
    const surface = box?.firstElementChild
    if (!el || !box || !surface || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer: ReturnType<typeof setTimeout>
    let wake = () => {}
    let stopped = false
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        wake = resolve
        timer = setTimeout(resolve, ms)
      })

    // x and y count from the centre of the surface, in its own px.
    const send = (type: string, x: number, y: number) => {
      const rect = box.getBoundingClientRect()
      const scale = rect.width / box.offsetWidth
      surface.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: FINGER,
          pointerType: "touch",
          clientX: rect.left + rect.width / 2 + x * scale,
          clientY: rect.top + rect.height / 2 + y * scale,
        }),
      )
      if (dot.current) {
        dot.current.style.transform = `translate(${x}px, ${y}px) scale(${type === "pointerup" || type === "pointercancel" ? 0.6 : 1})`
        dot.current.style.opacity = type === "pointerup" || type === "pointercancel" ? "0" : "1"
      }
    }

    const glide = async (ms: number, at: (t: number) => [number, number]) => {
      const start = performance.now()
      for (let t = 0; t < 1 && !stopped; ) {
        await wait(12)
        if (stopped) return
        t = Math.min(1, (performance.now() - start) / ms)
        send("pointermove", ...at(t))
      }
    }

    const flick = async (degrees: number) => {
      const a = (degrees * Math.PI) / 180
      send("pointerdown", 0, 0)
      await glide(120, (t) => [Math.sin(a) * 92 * t, -Math.cos(a) * 92 * t])
      if (!stopped) send("pointerup", Math.sin(a) * 92, -Math.cos(a) * 92)
    }

    const play = async () => {
      await wait(400)
      while (!stopped) {
        // Hold, wait for the menu, then sweep from Inbox round to Files.
        send("pointerdown", 0, 0)
        await wait(480)
        await glide(260, (t) => [54 * t, -54 * t])
        await wait(180)
        await glide(800, (t) => {
          const a = ((45 + 90 * t * t * (3 - 2 * t)) * Math.PI) / 180
          return [Math.sin(a) * 76, -Math.cos(a) * 76]
        })
        await wait(220)
        if (stopped) return
        send("pointerup", 54, 54)
        await wait(800)
        if (stopped) return
        await flick(-90)
        await wait(1000)
        if (stopped) return
        await flick(0)
        await wait(1000)
      }
    }
    void play()

    const stop = (event?: Event) => {
      if ((event && !event.isTrusted) || stopped) return
      stopped = true
      clearTimeout(timer)
      wake()
      // Let go before the real press arrives.
      send("pointercancel", 0, 0)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  const own = (name: keyof typeof DEFAULTS) => (props[name] === DEFAULTS[name] ? undefined : props[name])

  return (
    <div ref={root} className="@container grid flex-1 place-items-center p-6">
      <div ref={stage} className="relative w-full max-w-[560px]">
        <MarkingMenu items={ITEMS} highlightColor={own("highlightColor")} selectedColor={own("selectedColor")} trailColor={own("trailColor")} className="h-[272px] @xl:h-[440px]" />
        <span ref={dot} aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6 rounded-full border border-foreground/30 bg-foreground/15 opacity-0 transition-opacity duration-200" />
      </div>
    </div>
  )
}
