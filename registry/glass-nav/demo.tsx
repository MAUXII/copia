"use client"

import { useEffect, useState } from "react"
import { GlassNav, type GlassNavProps } from "./glass-nav"

const LINKS = ["Overview", "Field recordings", "Instruments", "Scores", "Residencies", "Listening room", "Letters"].map((label) => ({
  label,
  href: `#${label.toLowerCase().replaceAll(" ", "-")}`,
}))

/** Where the glass goes by itself: index of the link, and ms it stays before the next. */
const TOUR = [
  [2, 620],
  [4, 560],
  [1, 640],
  [5, 620],
  [3, 560],
  [6, 700],
  [0, 760],
]

type Controls = Pick<GlassNavProps, "size" | "zoom" | "refraction" | "dispersion" | "flatten" | "lightColor" | "restColor">

/** The glass tours the list by itself until you press something. Pointing at a link always wins. */
export default function Demo({ restColor, ...props }: Controls) {
  const [current, setCurrent] = useState(LINKS[0].href)
  const [stop, setStop] = useState(-1)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => setStop((stop + 1) % TOUR.length), stop < 0 ? 700 : TOUR[stop][1])
    return () => clearTimeout(timer)
  }, [stop, touched])

  useEffect(() => {
    const end = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, end, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, end))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-5">
      <GlassNav
        {...props}
        links={LINKS}
        current={current}
        pointed={touched || stop < 0 ? undefined : LINKS[TOUR[stop][0]].href}
        onNavigate={(link, e) => {
          e.preventDefault()
          setCurrent(link.href)
        }}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        restColor={restColor?.toLowerCase() === "#232323" ? undefined : restColor}
      />
    </div>
  )
}
