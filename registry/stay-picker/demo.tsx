"use client"

import { useEffect, useRef } from "react"
import { StayPicker, type Night, type StayPickerProps } from "./stay-picker"

/** The pickers need a colour to start from; left alone, the calendar keeps its light and dark pairs. */
const DEFAULTS = { selectedColor: "#18181b", selectedTextColor: "#ffffff", bookedColor: "#009966", bookedTextColor: "#ffffff", noteColor: "#f54900" }

/** Weekends cost more, and a few weekdays are cheap. */
function getNight(iso: string): Night {
  const date = new Date(iso)
  const day = date.getTime() / 86_400_000
  const weekend = date.getUTCDay() === 5 || date.getUTCDay() === 6
  return { price: 148 + (weekend ? 48 : 0) + ((day * day) % 11) * 4, blocked: day % 13 === 9 }
}

/** The stays it draws, as [check-in, check-out] days of the first month. */
const STAYS = [
  [13, 22],
  [4, 11],
]

/** The scripted finger. The calendar follows one pointer at a time, so yours won't disturb it. */
const FINGER = 99

/** Drags a stay across the weeks and books it by itself, until you press, scroll or type. */
export default function Demo({ minNights, maxNights, ...props }: Pick<StayPickerProps, keyof typeof DEFAULTS | "minNights" | "maxNights">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    let down = false
    let last = { clientX: 0, clientY: 0 }
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms)
      })

    const send = (type: string) => {
      down = type === "pointerdown" || type === "pointermove"
      document
        .elementFromPoint(last.clientX, last.clientY)
        ?.closest("[data-day]")
        ?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: FINGER, pointerType: "touch", ...last }))
    }
    const aim = (date: number) => {
      const rect = el.querySelectorAll("[data-day]")[date - 1]?.getBoundingClientRect()
      if (rect) last = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
    }
    // Reserve, then Change dates: the one button after the calendar.
    const press = () => [...el.querySelectorAll("button")].at(-1)?.click()

    const play = async () => {
      await wait(1400)
      for (let round = 0; !stopped; round++) {
        const [from, to] = STAYS[round % STAYS.length]
        aim(from)
        send("pointerdown")
        for (let day = from + 1; day <= to; day++) {
          await wait(round % STAYS.length ? 170 : 140)
          aim(day)
          send("pointermove")
        }
        await wait(250)
        send("pointerup")
        await wait(600)
        press()
        await wait(3000)
        press()
        await wait(900)
      }
    }
    void play()

    const stop = (event?: Event) => {
      if ((event && !event.isTrusted) || stopped) return
      stopped = true
      // The pending wait never resolves, so the script ends where it is.
      clearTimeout(timer)
      // Let go before the real press arrives.
      if (down) send("pointerup")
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
      {/* February 2027 is exactly four weeks. The frame keeps the scaled card's own size. */}
      <div className="flex h-[272px] w-[290px] items-center justify-center @xl:h-[420px] @xl:w-[384px]">
        <div className="w-[384px] shrink-0 scale-[0.755] @xl:scale-100">
          <StayPicker
            month="2027-02"
            getNight={getNight}
            minNights={minNights}
            maxNights={maxNights}
            selectedColor={own("selectedColor")}
            selectedTextColor={own("selectedTextColor")}
            bookedColor={own("bookedColor")}
            bookedTextColor={own("bookedTextColor")}
            noteColor={own("noteColor")}
          />
        </div>
      </div>
    </div>
  )
}
