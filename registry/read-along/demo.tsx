"use client"

import { ReadAlong, type ReadAlongProps } from "./read-along"

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = { pillColor: "#fafafa", pillTextColor: "#0b0b0c", readColor: "#fafafa", upcomingColor: "#838383" }

/** Reads itself in a loop. Press a word to read from there. */
export default function Demo(props: Pick<ReadAlongProps, keyof typeof DEFAULTS | "speed" | "speak">) {
  const { speed, speak } = props
  const colours: Pick<ReadAlongProps, keyof typeof DEFAULTS> = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-8">
      <ReadAlong
        {...colours}
        speed={speed}
        speak={speak}
        text="Slow down, the good part hides between two small words."
        className="max-w-[430px] text-[min(42px,9.5vw)]"
      />
    </div>
  )
}
