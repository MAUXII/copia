"use client"

import { useEffect, useState } from "react"
import { DoorwayCards, lift, theatre, townhouse, type DoorwayCardsProps } from "./doorway-cards"

const CARDS = [
  { title: "Homes", href: "#homes", art: townhouse },
  { title: "Hotels", href: "#hotels", art: lift },
  { title: "Theatres", href: "#theatres", art: theatre },
]

/** Lights one door after another until you press something. The page takes the colour of the scene. */
export default function Demo({
  paperColor,
  lineColor,
  litTextColor,
}: Pick<DoorwayCardsProps, "paperColor" | "lineColor" | "litTextColor">) {
  const [active, setActive] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const next = (i: number) => {
      setActive(i)
      timer = setTimeout(() => next((i + 1) % CARDS.length), 1500)
    }
    timer = setTimeout(() => next(0), 1700)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [])

  return (
    <div
      className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-4 transition-colors duration-500"
      style={{ backgroundColor: active === null ? "transparent" : CARDS[active].art.color }}
      onClick={(event) => event.preventDefault()}
    >
      <DoorwayCards
        cards={CARDS}
        active={active}
        onActiveChange={setActive}
        className="w-[472px] max-w-full"
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        paperColor={paperColor?.toLowerCase() === "#262626" ? undefined : paperColor}
        lineColor={lineColor?.toLowerCase() === "#fafafa" ? undefined : lineColor}
        litTextColor={litTextColor}
      />
    </div>
  )
}
