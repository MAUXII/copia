"use client"

import { useEffect, useState } from "react"
import { ExpandCard, type ExpandCardItem, type ExpandCardProps } from "./expand-card"

const mesh = (light: string, main: string, deep: string) =>
  `radial-gradient(70% 70% at 12% 10%, ${light} 0, transparent 70%), radial-gradient(75% 75% at 88% 96%, ${deep} 0, transparent 72%), ${main}`

const STAYS: ExpandCardItem[] = [
  {
    id: "atlas",
    title: "Atlas House",
    subtitle: "Lisbon · 4 nights",
    value: "$820",
    art: mesh("#7fe3ff", "#2b8cff", "#5a35ff"),
    description: "A quiet stone house above the old town, with a roof terrace.",
    chips: ["2 beds", "Terrace"],
    action: { label: "Book stay" },
  },
  {
    id: "pine",
    title: "Pine Cabin",
    subtitle: "Oslo · 3 nights",
    value: "$540",
    art: mesh("#bfa0ff", "#5a3cff", "#1a1ab0"),
    description: "A timber cabin at the edge of the forest, with a lake sauna.",
    chips: ["1 bed", "Sauna"],
    action: { label: "Book stay" },
  },
  {
    id: "salt",
    title: "Salt Loft",
    subtitle: "Tunis · 5 nights",
    value: "$610",
    art: mesh("#ffe3b5", "#ff8a6a", "#ff3f86"),
    description: "A white loft two streets from the sea, with tall windows.",
    chips: ["2 beds", "Sea view"],
    action: { label: "Book stay" },
  },
]

/** Opens each stay in turn by itself until you click one. */
export default function Demo({ placeholderColor }: Pick<ExpandCardProps, "placeholderColor">) {
  const [open, setOpen] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let k = 0
    let timer: ReturnType<typeof setTimeout>
    const step = (isOpen: boolean) => {
      if (isOpen) {
        setOpen(null)
        timer = setTimeout(() => step(false), 1100)
      } else {
        setOpen(STAYS[k++ % STAYS.length].id)
        timer = setTimeout(() => step(true), 2400)
      }
    }
    timer = setTimeout(() => step(false), 600)
    return () => clearTimeout(timer)
  }, [touched])

  return (
    <div className="grid flex-1 place-items-center p-6" onPointerDown={() => setTouched(true)} onKeyDown={() => setTouched(true)}>
      <ExpandCard items={STAYS} open={open} onOpenChange={setOpen} placeholderColor={placeholderColor} />
    </div>
  )
}
