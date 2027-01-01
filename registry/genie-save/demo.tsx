"use client"

import { useEffect, useRef, useState } from "react"
import { GenieSave, type GenieSaveProps } from "./genie-save"

type Controls = Pick<GenieSaveProps, "buttonOffset" | "radius" | "buttonColor" | "iconColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

/** Saves the photo and takes it back, by itself until you take over. */
export default function Demo({ buttonOffset = 0, radius = 18, buttonColor, iconColor }: Controls) {
  const [saved, setSaved] = useState(false)
  const [touched, setTouched] = useState(false)
  const next = useRef(true)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const step = () => {
      const into = next.current
      next.current = !into
      setSaved(into)
      timer = setTimeout(step, into ? 1750 : 1450)
    }
    timer = setTimeout(step, 900)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 grid-cols-1 place-items-center overflow-hidden p-5">
      <GenieSave
        src="https://image.tmdb.org/t/p/w1280/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg"
        alt="A figure on the ridge of an orange dune"
        saved={saved}
        onSavedChange={setSaved}
        radius={radius}
        buttonOffset={buttonOffset}
        buttonColor={themed(buttonColor, "#262626")}
        iconColor={themed(iconColor, "#fafafa")}
        className="[@media(min-width:640px)_and_(min-height:440px)]:scale-125"
      />
    </div>
  )
}
