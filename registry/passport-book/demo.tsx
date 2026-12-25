"use client"

import { useEffect, useRef, useState } from "react"
import { PassportBook, type PassportBookHandle, type PassportBookProps } from "./passport-book"

const STAMPS = [
  { place: "Tidewater", date: "04 Feb 2027" },
  { place: "North Harbour", date: "19 Mar 2027" },
  { place: "Saltmarsh", date: "02 May 2027" },
  { place: "Little Cape", date: "27 Jul 2027" },
]
/** Wait in ms, then what happens. Two numbers are a stamp. */
const PLAY: [number, "open" | "close" | [number, number]][] = [[550, "open"], [1350, [0.74, 0.32]], [520, [0.34, 0.68]], [560, [0.8, 0.74]], [2600, "close"], [900, "open"]]

/** Opens, gets its stamps and closes again until you pick it up. */
export default function Demo(props: Pick<PassportBookProps, "tilt" | "coverColor" | "foilColor" | "firstColor" | "secondColor" | "thirdColor" | "inkColor" | "stampColor">) {
  const book = useRef<PassportBookHandle>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let timer: ReturnType<typeof setTimeout>
    const step = (i: number) => {
      const [wait, what] = PLAY[i % PLAY.length]
      timer = setTimeout(() => {
        if (what === "open" || what === "close") book.current?.setOpen(what === "open")
        else book.current?.stamp(...what)
        step(i + 1)
      }, wait)
    }
    step(0)
    return () => clearTimeout(timer)
  }, [own])
  return (
    <div className="relative min-h-80 flex-1" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <PassportBook
        ref={book}
        {...props}
        issuer="Coastal League"
        surname="Halloran"
        name="Isla"
        number="CL0997906"
        portrait="/demo/passport-book/portrait.webp"
        fields={[
          { label: "Joined", value: "04 Jul 2023" },
          { label: "Class", value: "Skipper" },
          { label: "Home port", value: "Tidewater" },
          { label: "Miles", value: "2,028" },
        ]}
        stamps={STAMPS}
        signature={
          <svg viewBox="0 0 120 46" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" className="size-full">
            <path d="M8 34C14 22 21 9 24 8c3 0-6 20-7 27M10 21c8 3 17 1 24-3M31 33c2-7 9-9 10-5s-6 8-8 5 7-6 9-3 2 5 6 0c5-8 9-22 7-23s-6 16-5 22 6 0 8-5 7-17 5-17-6 16-4 21 6-1 9-4 6-3 6 0-5 5-6 2 7-7 10-3 3 4 7 0 6-4 7-1 7 2 19-9" />
          </svg>
        }
        className="absolute inset-0 [@media(min-height:520px)]:bottom-20"
      />
    </div>
  )
}
