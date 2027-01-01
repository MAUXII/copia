"use client"

import { useEffect, useRef, useState } from "react"
import { BurstBook, type BurstBookHandle, type BurstBookProps } from "./burst-book"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  dunes: "/uUVQCwBsWdQDMssXv1TRvYKnXgS.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  beach: "/9XdfaXHL22kE7XjCxEiqqdp8kmF.jpg",
  grass: "/ulPs1hyDtE22lkDvFk5yUT6EWIW.jpg",
  cave: "/unuHl404IDqMocrE3PPqqgC8XN3.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  leaves: "/hTauRLAveZV0q9CtIKOgKVhRS0V.jpg",
  river: "/8xuLnoLM8zJ5BgUjMPQ81Wi4u6k.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?burst-book`

const IMAGES = [
  ["dunes", "Two people on a dune at dusk"],
  ["coast", "A woman in a green dress by the sea"],
  ["leaves", "Tree tops from below"],
  ["beach", "Three figures cross a beach"],
  ["hills", "A couple over the city lights"],
  ["cave", "A blue coat at the mouth of a cave"],
  ["rails", "A man in a red cap on a railway line"],
  ["grass", "Three people in high grass"],
  ["river", "Two bicycles on a bridge at sunset"],
  ["dusk", "A city under an orange horizon"],
].map(([file, alt]) => ({ src: still(file), alt }))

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
