"use client"

import { useEffect, useRef, useState } from "react"
import { RollLinks, type RollLinksProps } from "./roll-links"

const LINKS = [{ label: "Objects" }, { label: "Archive" }, { label: "Essays" }, { label: "Say hello" }]
/** The picker's starting colour. Leaving it untouched follows the theme. */
const TEXT = "#fafafa"

/** Rolls the words in turn until you rest the cursor on the menu, press, type or scroll. */
export default function Demo({ textColor, ...props }: Pick<RollLinksProps, "origin" | "textColor" | "dimColor">) {
  const [active, setActive] = useState<number | null | undefined>(null)
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined)
  const playing = active !== undefined

  useEffect(() => {
    if (!playing) return
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    const roll = () => {
      setActive(i)
      timer = setTimeout(() => {
        setActive(null)
        i = (i + 1) % LINKS.length
        timer = setTimeout(roll, 350)
      }, 1100)
    }
    timer = setTimeout(roll, 1300)
    const stop = (e: Event) => e.isTrusted && setActive(undefined)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(timer)
      clearTimeout(resting.current)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [playing])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div
        onPointerMove={() => {
          clearTimeout(resting.current)
          if (playing) resting.current = setTimeout(() => setActive(undefined), 180)
        }}
        onPointerLeave={() => clearTimeout(resting.current)}
      >
        <RollLinks
          {...props}
          links={LINKS}
          active={active}
          className="text-[clamp(40px,12vw,60px)]"
          textColor={textColor?.toLowerCase() === TEXT ? undefined : textColor}
        />
      </div>
    </div>
  )
}
