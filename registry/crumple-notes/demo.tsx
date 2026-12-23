"use client"

import { useEffect, useState } from "react"
import { CrumpleNotes, type CrumpleNote, type CrumpleNotesProps } from "./crumple-notes"

const NOTES: CrumpleNote[] = [
  { title: "Rain", words: ["Bring", "a big", "coat"], mark: "bolt", line: "+ dry socks, please", body: "The river path floods by noon. Take the upper road, knock twice, and leave the wet boots by the stove.", tag: "Monday", color: "#f2106b" },
  { title: "Bread", words: ["Flour", "water", "time"], mark: "heart", line: "+ salt, never forget", body: "Feed the starter before breakfast. Fold it every half hour, then leave it alone until the bowl looks alive.", tag: "Tuesday", color: "#b4fb2a" },
  { title: "Moon", words: ["Look", "up at", "nine"], mark: "moon", line: "+ a thermos of tea", body: "Best seen from the roof. Take the red lamp, let your eyes settle for ten minutes, and keep your voice down.", tag: "Wednesday", color: "#2f49f5" },
  { title: "Picnic", words: ["Same", "tree as", "ever"], mark: "smile", line: "+ whoever turns up", body: "You bring the plums and I bring the blanket. If the grass is wet we eat on the steps of the old bandstand.", tag: "Sunday", color: "#ff5a24" },
]

/** Works through the sheets by itself until someone presses, types or scrolls. */
export default function Demo(props: Partial<Pick<CrumpleNotesProps, "inkColor" | "wear">>) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = 0
    const next = () => {
      step += 1
      // There and back again, so it never has to rush through the whole pile.
      const at = step % (2 * NOTES.length - 2)
      setIndex(Math.min(at, 2 * NOTES.length - 2 - at))
      timer = window.setTimeout(next, 2500)
    }
    timer = window.setTimeout(next, 1700)
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, stop, { passive: true, capture: true })
    return () => {
      window.clearTimeout(timer)
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-3">
      <CrumpleNotes {...props} className="h-[min(calc(100svh-1.5rem),34rem)]" notes={NOTES} index={index} onIndexChange={setIndex} />
    </div>
  )
}
