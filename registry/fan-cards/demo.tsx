"use client"

import { useEffect, useRef, useState, type PointerEvent } from "react"
import { FanCards, type FanCardsProps } from "./fan-cards"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  brutal: "/moznI7GGqXWZz1AKfRiObxb171V.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const photo = (file: string) => `url(${still(file)}) center/cover`
const CARDS = [
  { title: "Dune House", note: "12 photos", art: photo("ridge") },
  { title: "May Queen", note: "8 photos", art: photo("flowers") },
  { title: "North Corner", note: "21 photos", art: photo("brutal") },
]
// Each round browses these cards and picks the last: it is the one on top when the fan closes.
const ROUNDS = [[1], [0, 1, 2], [2, 1, 0]]

/** Opens, browses, picks and closes by itself until your pointer rests on it, or you press or scroll. */
export default function Demo({ cardColor, gapColor }: Pick<FanCardsProps, "cardColor" | "gapColor">) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [front, setFront] = useState(1)
  const [touched, setTouched] = useState(false)
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (touched) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = (round: number) => {
      const visits = ROUNDS[round % ROUNDS.length]
      timers = []
      const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
      let t = 300
      at(t, () => setOpen(true))
      visits.forEach((card) => at((t += 450), () => setActive(card)))
      at((t += 450), () => setFront(visits[visits.length - 1]))
      at((t += 500), () => {
        setActive(null)
        setOpen(false)
      })
      at((t += 400), () => play(round + 1))
    }
    play(0)
    return () => timers.forEach(clearTimeout)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      events.forEach((name) => removeEventListener(name, stop))
      clearTimeout(rest.current)
    }
  }, [])

  // A pointer that rests on the fan wants to use it; one passing by does not.
  const onPointerMove = (e: PointerEvent) => {
    clearTimeout(rest.current)
    if (e.nativeEvent.isTrusted) rest.current = setTimeout(() => setTouched(true), 150)
  }

  return (
    <div className="grid flex-1 place-items-center p-4">
      <div className="w-full max-w-[380px] min-[480px]:scale-[1.18]" onPointerMove={onPointerMove} onPointerLeave={() => clearTimeout(rest.current)}>
        <FanCards
          cards={CARDS}
          open={touched ? undefined : open}
          active={touched ? undefined : active}
          front={front}
          onPick={setFront}
          // The viewer always passes the pickers' values; their untouched defaults mean "follow the theme".
          cardColor={cardColor?.toLowerCase() === "#262626" ? undefined : cardColor}
          gapColor={gapColor?.toLowerCase() === "#0b0b0c" ? undefined : gapColor}
        />
      </div>
    </div>
  )
}
