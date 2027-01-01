"use client"

import { useEffect, useRef } from "react"
import { PageFlip, type PageFlipHandle, type PageFlipProps } from "./page-flip"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  grass: "/ulPs1hyDtE22lkDvFk5yUT6EWIW.jpg",
  cave: "/unuHl404IDqMocrE3PPqqgC8XN3.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const PAGES = [
  { file: "cave", place: "The cave at low tide" },
  { file: "grass", place: "After the rain" },
  { file: "boat", place: "The edge of the sea" },
].map(({ file, place }) => (
  <div key={file} className="relative size-full">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={still(file)} alt="" draggable={false} className="size-full object-cover" />
    <span className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-black/45 to-transparent" />
    <p className="absolute bottom-5 left-6 text-[22px] leading-none font-semibold tracking-[-0.02em] text-white">{place}</p>
  </div>
))

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Lifts the corner slowly, as a finger would, and lets go past the middle. */
const PEEL = 1050
const STEPS: ["peel" | 1 | -1, number][] = [
  ["peel", PEEL + 850],
  ["peel", PEEL + 850],
  [-1, 950],
  [-1, 950],
]

type DemoProps = Pick<PageFlipProps, "paperColor" | "backColor" | "showThrough" | "controls">

const own = (color: string | undefined, untouched: string) =>
  color?.toLowerCase() === untouched ? undefined : color

/** Turns its pages by itself until you click, press a key or scroll. */
export default function Demo({ paperColor, backColor, ...props }: DemoProps) {
  const book = useRef<PageFlipHandle>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let frame = 0
    const peel = () => {
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / PEEL))
        const k = ease(t)
        book.current?.hold(1 - 0.66 * k, 1 - 0.18 * Math.sin((k * Math.PI) / 1.7))
        if (t < 1) frame = requestAnimationFrame(step)
        else book.current?.drop()
      }
      frame = requestAnimationFrame(step)
    }
    const play = (i: number) => {
      const [act, wait] = STEPS[i]
      if (act === "peel") peel()
      else book.current?.turn(act)
      timer = setTimeout(() => play((i + 1) % STEPS.length), wait)
    }
    timer = setTimeout(() => play(0), 900)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      book.current?.drop()
    }
    // Capture, so the corner is let go before the book takes the press.
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      events.forEach((name) => removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <PageFlip
        ref={book}
        className="max-w-[384px]"
        layout="single"
        aspect={1.5}
        label="Photo book"
        pages={PAGES}
        // The viewer always passes the pickers' values; the untouched defaults mean "follow the theme".
        paperColor={own(paperColor, "#fbfaf7")}
        backColor={own(backColor, "#f1efe9")}
        {...props}
      />
    </div>
  )
}
