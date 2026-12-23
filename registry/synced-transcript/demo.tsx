"use client"

import { useEffect, useRef } from "react"
import {
  SyncedTranscript,
  type SyncedTranscriptHandle,
  type SyncedTranscriptProps,
  type TranscriptSegment,
} from "./synced-transcript"

const LINES: [speaker: string, text: string][] = [
  ["Ines", "Good evening. Tonight we are up at the old lighthouse, where the lamp has not gone out in ninety years."],
  ["Tomas", "Ninety one in March. My grandmother lit it first, and she used to say the hard part was never the storm. It was staying awake on the quiet nights."],
  ["Ines", "So what do you do on the quiet nights?"],
  ["Tomas", "I read to the sea. Out loud, one chapter an hour. Some nights a fishing boat drifts in close and turns its engine off to listen."],
  ["Ines", "Do they ever ask for a different book?"],
  ["Tomas", "Once. They wanted the ending again, so I read it twice."],
]

/** Times each line by its word count, with a breath between speakers. */
const SEGMENTS: TranscriptSegment[] = []
let clock = 0.6
for (const [speaker, text] of LINES) {
  const end = clock + text.split(" ").length / 2.7
  SEGMENTS.push({ speaker, start: clock, end, text })
  clock = end + 0.7
}

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = { accentColor: "#0a0a0a", accentTextColor: "#ffffff", highlightColor: "#dcdcdc", spokenColor: "#0a0a0a" }
type Colours = Pick<SyncedTranscriptProps, keyof typeof DEFAULTS>

/** Plays, jumps ahead, scrolls away and comes back by itself, until you press, scroll or type. */
export default function Demo(props: Colours) {
  const root = useRef<HTMLDivElement>(null)
  const player = useRef<SyncedTranscriptHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const box = el.querySelector("section")
    let timer = 0
    // [wait before, what to do]
    const steps: [number, () => void][] = [
      [
        300,
        () => {
          player.current?.seek(1.6)
          player.current?.play()
        },
      ],
      [2300, () => player.current?.seek(SEGMENTS[1].start + 2.2)],
      [
        1300,
        () => {
          box?.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 240 }))
          box?.scrollBy({ top: 260, behavior: "smooth" })
        },
      ],
      [1100, () => [...el.querySelectorAll("button")].find((b) => b.textContent?.includes("Back to now"))?.click()],
      [1500, () => {}],
    ]
    let i = 0
    const next = () => {
      const [ms, run] = steps[i++ % steps.length]
      timer = window.setTimeout(() => {
        run()
        next()
      }, ms)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const colours: Colours = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <SyncedTranscript {...colours} ref={player} segments={SEGMENTS} />
    </div>
  )
}
