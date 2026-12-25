"use client"

import { useEffect, useRef, useState } from "react"
import { BurstBook, type BurstBookHandle, type BurstBookProps } from "./burst-book"

const IMAGES = [
  ["orange-dune", "A woman in white on an orange dune"],
  ["green-cow", "A cow in front of a pale mountain"],
  ["red-silhouette", "A man with glasses in red light"],
  ["red-umbrella", "A red umbrella on an empty beach"],
  ["monochromatic-staircase", "White stairs under a beam of light"],
  ["two-palms", "Two palms on a green sky"],
  ["floating-cloud", "A cloud that carries a piece of land"],
  ["minimalist-geometric-composition", "A yellow bench on a red wall"],
  ["bright-door", "Sheep near a door of light"],
  ["coastal-ruins", "Ruins on a rocky coast"],
].map(([file, alt]) => ({ src: `/demo/burst-book/${file}.webp`, alt }))

export default function Demo({ hazeColor, ...props }: Pick<BurstBookProps, "pages" | "spin" | "curl" | "haze" | "ratio" | "hazeColor">) {
  const book = useRef<BurstBookHandle>(null)
  const [own, setOwn] = useState(false)
  const [out, setOut] = useState<number | null>(null)
  // One picture comes out by itself, so you know that they can.
  useEffect(() => {
    if (own) return
    const timers = [setTimeout(() => book.current?.select(13), 6500), setTimeout(() => book.current?.select(null), 9200)]
    return () => timers.forEach(clearTimeout)
  }, [own])
  return (
    <div className="relative min-h-80 flex-1 overflow-clip text-[13px] min-[700px]:text-[17px]" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <BurstBook ref={book} {...props} hazeColor={hazeColor === "#ffffff" ? undefined : hazeColor} images={IMAGES} onSelect={setOut} className="absolute inset-x-0 top-0 bottom-[4.6em] [@media(min-height:520px)]:bottom-[10.5em]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-[1em] flex items-end justify-between gap-4 px-[1.4em] [@media(min-height:520px)]:bottom-24 [@media(min-height:520px)]:justify-center [@media(min-height:520px)]:gap-[4em]">
        <div>
          <p className="text-[1.25em] leading-tight text-balance font-semibold tracking-[-.02em]">Two weeks in the south</p>
          <p className="mt-[.2em] text-muted-foreground">{out === null ? "Ten pictures. Press one to take it out." : IMAGES[out].alt}</p>
        </div>
        <button
          type="button"
          onClick={() => book.current?.burst()}
          className="pointer-events-auto h-[2.7em] shrink-0 cursor-pointer rounded-full bg-foreground px-[1.3em] font-medium text-background outline-offset-2 outline-ring transition-transform focus-visible:outline-2 active:scale-96"
        >
          Open again
        </button>
      </div>
    </div>
  )
}
