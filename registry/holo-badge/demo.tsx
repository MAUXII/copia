"use client"

import { useEffect, useState } from "react"
import { HoloBadge, type HoloBadgePerson, type HoloBadgeProps } from "./holo-badge"

const person = (name: string, photo: string, number: string, role: string, home: string, since: string): HoloBadgePerson => ({
  name,
  number,
  photo: `/demo/holo-badge/portrait-${photo}.webp`,
  fields: [["Role", role], ["Hut", home], ["Season", "Winter 26/27"], ["Since", since]],
})
const PEOPLE = [
  person("Ines Morrow", "ines", "07", "Route setter", "Upper Tarn", "Nov 2019"),
  person("Ravi Sandhu", "ravi", "12", "Snow safety", "Fold Ridge", "Jan 2022"),
  person("Mei Arakawa", "mei", "31", "Ski patrol", "Glass Col", "Oct 2024"),
]

/** Three members of a mountain club take turns until you touch it. */
export default function Demo(props: Pick<HoloBadgeProps, "sheen" | "tilt" | "sway" | "leftColor" | "middleColor" | "rightColor" | "inkColor" | "labelColor" | "accentColor" | "goldColor" | "sleeveColor">) {
  const [at, setAt] = useState(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => setAt((at + 1) % PEOPLE.length), at === 0 ? 1100 : 4200)
    return () => clearTimeout(timer)
  }, [at, touched])
  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-clip text-[min(2.72vw,3.15vh,24px)] [@media(min-height:520px)]:pb-28 [@media(min-height:520px)]:text-[min(2.72vw,2.75vh,24px)]">
      <HoloBadge people={PEOPLE} issuer={["Ridgeline", "Mountain Club", "Member card"]} code="RIDGE" backdrop="https://image.tmdb.org/t/p/w1280/2ssWTSVklAEc98frZUQhgtGHx7s.jpg" value={at} onChange={setAt} {...props} className="text-[1em]" />
    </div>
  )
}
