"use client"

import { useEffect, useRef, useState } from "react"
import { BendingToc, type BendingTocProps } from "./bending-toc"

const ITEMS = [
  { id: "soil", label: "Soil" },
  { id: "seeds", label: "Seeds" },
  { id: "watering", label: "Watering" },
  { id: "sunlight", label: "Sunlight" },
  { id: "harvest", label: "Harvest" },
]
/** The order it walks through by itself. */
const TOUR = ["sunlight", "seeds", "harvest", "watering", "soil"]

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = { accentColor: "#3f86ff", lineColor: "#373738", activeColor: "#fafafa", linkColor: "#a1a1a1" }

/** Walks through the sections by itself, until you press, scroll or type. */
export default function Demo({ bend, ...props }: Pick<BendingTocProps, "bend" | keyof typeof DEFAULTS>) {
  const root = useRef<HTMLDivElement>(null)
  const [section, setSection] = useState(ITEMS[0].id)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let i = 0
    const timer = setInterval(() => setSection(TOUR[i++ % TOUR.length]), 1150)
    const stop = (e: Event) => {
      if (e.isTrusted) clearInterval(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      clearInterval(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const colours: Pick<BendingTocProps, keyof typeof DEFAULTS> = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <BendingToc
        {...colours}
        bend={bend}
        items={ITEMS}
        title="On this page"
        value={section}
        onValueChange={setSection}
        className="text-[21px] tracking-[-0.01em]"
      />
    </div>
  )
}
