"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { InkBloom, type InkBloomImage, type InkBloomProps } from "./ink-bloom"

const PICTURES: (InkBloomImage & { title: string })[] = [
  { src: "/demo/ink-bloom/green-cow.webp", alt: "A black cow with a green sheen on a dry plain, a pale mountain behind it", title: "Low pasture", focus: [0.28, 0.5] },
  { src: "/demo/ink-bloom/orange-dune.webp", alt: "A woman in a white dress on an orange dune", title: "Noon shadow", focus: [0.56, 0.3] },
  { src: "/demo/ink-bloom/bright-door.webp", alt: "Sheep on a hill at dusk beside a tall door of light", title: "The open door", focus: [0.5, 0.5] },
  { src: "/demo/ink-bloom/red-umbrella.webp", alt: "A red umbrella on an empty beach", title: "Last day of summer", focus: [0.74, 0.5] },
  { src: "/demo/ink-bloom/floating-cloud.webp", alt: "A cloud with a lawn under it floats over a house", title: "Moving house", focus: [0.5, 0.5] },
]
/** Where the self-played presses land, and when, in ms. */
const PRESS: [number, number, number][] = [
  [900, 0.62, 0.46],
  [1500, 0.36, 0.58],
  [1050, 0.7, 0.4],
  [1900, 0.4, 0.4],
  [1900, 0.6, 0.62],
]

/** Presses itself until you do. */
export default function Demo(props: Pick<InkBloomProps, "duration" | "roughness" | "bend" | "peek" | "edgeColor" | "buttonColor" | "arrowColor">) {
  const [at, setAt] = useState<{ index: number; origin: [number, number] }>({ index: 0, origin: [0.5, 0.5] })
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const [wait, x, y] = PRESS[at.index]
    const timer = setTimeout(() => setAt({ index: (at.index + 1) % PICTURES.length, origin: [x, y] }), wait)
    return () => clearTimeout(timer)
  }, [at, own])
  return (
    <div className="relative flex min-h-80 flex-1" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <InkBloom {...props} images={PICTURES} index={at.index} origin={at.origin} onIndexChange={(index, origin) => setAt({ index, origin })} className="flex-1 min-[700px]:text-[17px] min-[1100px]:text-[23px]" />
      <div className="pointer-events-none absolute bottom-4 left-5 flex items-baseline gap-3 text-lg font-medium tracking-tight text-white [text-shadow:0_1px_14px_rgb(0_0_0/.45)] min-[700px]:text-2xl min-[1100px]:text-4xl [@media(min-height:520px)]:bottom-28 [@media(min-height:520px)]:left-[4%]">
        <span className="font-mono text-[.62em] tabular-nums opacity-80">
          {at.index + 1}/{PICTURES.length}
        </span>
        <span className="relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={at.index} initial={{ opacity: 0, y: 14, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(6px)" }} transition={{ duration: 0.4 }} className="block whitespace-nowrap">
              {PICTURES[at.index].title}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  )
}
