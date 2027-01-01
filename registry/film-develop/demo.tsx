"use client"

import { useEffect, useState } from "react"
import { FilmDevelop, type FilmDevelopProps } from "./film-develop"

const rolls = [
  { src: "https://image.tmdb.org/t/p/w1280/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg?film-develop", name: "green-dress.jpg", size: "2.6 MB" },
  { src: "https://image.tmdb.org/t/p/w1280/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg?film-develop", name: "city-lights.jpg", size: "3.1 MB" },
  { src: "https://image.tmdb.org/t/p/w1280/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg?film-develop", name: "red-cap.jpg", size: "1.9 MB" },
]

export default function FilmDevelopDemo(props: Partial<FilmDevelopProps>) {
  // Null: the demo is over and the drop area is yours.
  const [roll, setRoll] = useState<number | null>(0)
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    if (roll === null) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0
    let start = 0
    const run = (now: number) => {
      start ||= now
      const t = (now - start - 350) / 3000
      // An upload never goes evenly.
      const p = Math.max(0, Math.min(1, t + Math.sin(Math.max(0, t) * Math.PI * 4) * 0.035))
      setProgress(calm || t >= 1 ? 1 : p)
      if (calm) return
      if (now - start < 4700) frame = requestAnimationFrame(run)
      else {
        setProgress(0)
        setRoll((roll + 1) % rolls.length)
      }
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [roll])
  const shown = roll === null ? {} : { ...rolls[roll], progress }
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="w-full max-w-[min(460px,calc((100svh-110px)*1.5))]">
        <FilmDevelop {...props} {...shown} onRemove={() => setRoll(null)} />
      </div>
    </div>
  )
}
