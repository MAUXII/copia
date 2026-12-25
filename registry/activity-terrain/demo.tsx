"use client"

import { useEffect, useRef } from "react"
import { ActivityTerrain, type ActivityTerrainProps } from "./activity-terrain"

/** The pickers need a colour to start from; left alone, the board keeps its light and dark pairs. */
const DEFAULTS = { color: "#18181b", emptyColor: "#e6e6e9", accentColor: "#10b981" }

/** Busy weekdays, quiet weekends, a few streaks. Seeded, so every visit draws the same four months. */
function demoData(weeks: number) {
  let seed = 7
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const weekend = i % 7 >= 5
    const season = 0.55 + 0.45 * Math.sin(i / 23)
    const streak = random() > 0.82 ? 2.2 : 1
    const quiet = random() < (weekend ? 0.55 : 0.12)
    return quiet ? 0 : Math.round((weekend ? 3 : 9) * season * streak * random())
  })
}
const DATA = demoData(17)

/** The scripted finger. The board follows one pointer at a time, so yours won't disturb it. */
const FINGER = 99

/** Folds flat, rises and turns by itself, until you press, scroll or type. */
export default function Demo(props: Pick<ActivityTerrainProps, "color" | "emptyColor" | "accentColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    const canvas = el?.querySelector("canvas")
    if (!el || !canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const [flat, terrain] = el.querySelectorAll("button")
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    let down = false
    let last = { x: 0, y: 0 }
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms)
      })

    // x and y count from the centre of the board.
    const send = (type: string, x: number, y: number) => {
      const rect = canvas.getBoundingClientRect()
      last = { x, y }
      down = type === "pointerdown" || type === "pointermove"
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: FINGER,
          pointerType: "touch",
          clientX: rect.left + rect.width / 2 + x,
          clientY: rect.top + rect.height / 2 + y,
        }),
      )
    }

    const play = async () => {
      await wait(1000)
      while (!stopped) {
        flat.click()
        await wait(1100)
        terrain.click()
        await wait(1400)
        send("pointerdown", 40, 20)
        const start = performance.now()
        for (let t = 0; t < 1; ) {
          await wait(12)
          t = Math.min(1, (performance.now() - start) / 1700)
          // Turn one way, then throw it back the other.
          send("pointermove", 40 - 170 * Math.sin(t * t * Math.PI * 1.15), 20 + 14 * Math.sin(t * Math.PI))
        }
        send("pointerup", last.x, last.y)
        await wait(1300)
      }
    }
    void play()

    const stop = (event?: Event) => {
      if ((event && !event.isTrusted) || stopped) return
      stopped = true
      // The pending wait never resolves, so the script ends where it is.
      clearTimeout(timer)
      // Let go before the real press arrives.
      if (down) send("pointercancel", last.x, last.y)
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
      <ActivityTerrain
        data={DATA}
        endDate="2026-10-11"
        color={own("color")}
        emptyColor={own("emptyColor")}
        accentColor={own("accentColor")}
        legend={false}
        className="max-w-[440px] [&_canvas]:h-[200px] @xl:max-w-[560px] @xl:[&_canvas]:h-72"
      />
    </div>
  )
}
