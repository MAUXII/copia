"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { InkBloom, type InkBloomImage, type InkBloomProps } from "./ink-bloom"

const PICTURES: (InkBloomImage & { title: string })[] = [
  { src: "https://image.tmdb.org/t/p/original/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg?ink-bloom", alt: "A woman in a green dress between dark rocks and the sea", title: "Low tide", focus: [0.5, 0.62] },
  { src: "https://image.tmdb.org/t/p/original/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg?ink-bloom", alt: "A figure on the ridge of an orange dune", title: "Noon shadow", focus: [0.5, 0.33] },
  { src: "https://image.tmdb.org/t/p/original/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg?ink-bloom", alt: "A column of light over a farm at night", title: "The open door", focus: [0.49, 0.5] },
  { src: "https://image.tmdb.org/t/p/original/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg?ink-bloom", alt: "A motorbike in a green tunnel", title: "The long way home", focus: [0.5, 0.5] },
  { src: "https://image.tmdb.org/t/p/original/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg?ink-bloom", alt: "A figure stands at the edge of a dark sea", title: "Moving house", focus: [0.51, 0.55] },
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
