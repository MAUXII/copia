"use client"

import { useEffect, useRef } from "react"
import { FilmButton, type FilmButtonHandle, type FilmButtonProps } from "./film-button"

/** One loop, in ms: a pull that gives up, then one that goes through, a press, and a new film. */
const TRY = { from: 1700, to: 2450, depth: 0.3 }
const PULL = { from: 3400, to: 4900, depth: 1 }
const PRESS = 5500
const LOOP = 8800

/** Peels and presses itself until someone takes over. */
export default function Demo(props: Pick<FilmButtonProps, "color" | "textColor" | "filmColor" | "resealAfter">) {
  const root = useRef<HTMLDivElement>(null)
  const film = useRef<FilmButtonHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let before = 0
    const run = (now: number) => {
      start ||= now
      const t = (now - start) % LOOP
      const move = [TRY, PULL].find(({ from, to }) => t >= from && t < to)
      if (move) {
        const at = (t - move.from) / (move.to - move.from)
        film.current?.peel((at < 0.5 ? 2 * at * at : 1 - (2 - 2 * at) ** 2 / 2) * move.depth)
      } else if ([TRY, PULL].some(({ to }) => before < to && t >= to)) {
        if (t >= PULL.to) film.current?.peel(1)
        else film.current?.release()
      }
      if (before < PRESS && t >= PRESS) el.querySelector("button")?.click()
      before = t
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      cancelAnimationFrame(frame)
      film.current?.release()
    }
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    // Clipped, so the film that falls off never makes the page scroll.
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden p-6">
      <FilmButton {...props} ref={film} label="Save" doneLabel="Saved" />
    </div>
  )
}
