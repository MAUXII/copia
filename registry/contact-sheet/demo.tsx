"use client"

import { useEffect, useState } from "react"
import { ContactSheet, type ContactFrame, type ContactMarks, type ContactSheetProps } from "./contact-sheet"

const at = (file: string) => `/demo/contact-sheet/${file}.webp`

const FRAMES: ContactFrame[] = [
  { src: at("lake-braies"), alt: "Lake under mountains, a boat crossing", zoom: 1.25, x: 0.2, y: 0.8 },
  { src: at("sea-of-clouds"), alt: "Peaks over a sea of clouds" },
  { src: at("fog"), alt: "Hills in fog" },
  { src: at("valley"), alt: "Rocks over a green valley" },
  { src: at("lake-braies"), alt: "Lake under mountains, the cliffs", zoom: 1.5, x: 0.9, y: 0.35 },
  { src: at("portrait"), alt: "Portrait in blue light", zoom: 1.1, x: 0.6, y: 0.4 },
]

// Circle two, strike one, keep the picks, lay the sheet out again: [ms after the last step, marks, only picks].
const STEPS: [number, ContactMarks, boolean][] = [
  [300, { 0: "pick" }, false],
  [300, { 0: "pick", 5: "pick" }, false],
  [350, { 0: "pick", 2: "reject", 5: "pick" }, false],
  [800, { 0: "pick", 2: "reject", 5: "pick" }, true],
  [1150, { 0: "pick", 2: "reject", 5: "pick" }, false],
  [500, {}, false],
]

type DemoProps = Pick<
  ContactSheetProps,
  "markColor" | "loupe" | "picksOnly" | "actions" | "film" | "loupeColor" | "filmColor" | "filmTextColor"
>

/** Edits the shoot by itself until you click, press a key or scroll. Then it is yours. */
export default function Demo({ markColor, picksOnly = false, ...props }: DemoProps) {
  const [marks, setMarks] = useState<ContactMarks>({})
  const [together, setTogether] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const play = (i: number) => {
      const [wait, nextMarks, nextTogether] = STEPS[i % STEPS.length]
      timer = setTimeout(() => {
        setMarks(nextMarks)
        setTogether(nextTogether)
        play(i + 1)
      }, wait)
    }
    play(0)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
      setTogether(false)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [touched])

  return (
    <div className="grid flex-1 place-items-center p-4">
      <ContactSheet
        {...props}
        frames={FRAMES}
        marks={marks}
        onMarksChange={setMarks}
        picksOnly={picksOnly || together}
        onPicksOnlyChange={setTogether}
        // The viewer always passes the picker's value; its untouched default means "red for this theme".
        markColor={markColor?.toLowerCase() === "#fb2c36" ? undefined : markColor}
      />
    </div>
  )
}
