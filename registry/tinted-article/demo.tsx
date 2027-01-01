"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { TintedArticle, type TintedArticleProps } from "./tinted-article"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  launch: "/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?tinted-article`

const parts = [
  { photo: "ridge", alt: "A figure on the ridge of an orange dune", title: "Before the heat", text: "You start walking in the dark, because sand forgets the sun quickly. By six the ridge is a clean line, and one side of it is already warm. Nobody talks. There is a lot to hear." },
  { photo: "coast", alt: "A woman in a green dress by the sea", title: "Water keeps the cold", text: "The sea is green for a simple reason: the sand under it is pale and sends the light back. Put a hand in and you believe the north. The tide turns at nine." },
  { photo: "rails", alt: "A man in a red cap on a railway line", title: "One red thing", text: "The desert has few colours, so the eye goes to any that is left. Somebody walked down the old line in a red cap. From the road he was the whole view." },
  { photo: "launch", alt: "A column of light over a farm at night", title: "The late show", text: "They said to wait until eleven. At ten past one the field lit up, first like smoke, then like a curtain that somebody pulls. The road took the colour too, and so did our faces." },
]

export default function TintedArticleDemo(props: Partial<TintedArticleProps>) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let last = 0
    let at = 0
    let way = 1
    const run = (time: number) => {
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0
      last = time
      const end = el.scrollHeight - el.clientHeight
      at = Math.max(0, Math.min(end, at + way * dt * Math.max(170, el.clientHeight * 0.42)))
      if (at >= end) way = -1
      if (at <= 0) way = 1
      el.scrollTop = at
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    const stop = () => cancelAnimationFrame(frame)
    const events = ["wheel", "pointerdown", "keydown", "touchstart"]
    events.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop))
    }
  }, [])
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} tabIndex={0} aria-label="Article" className="absolute inset-0 overflow-y-auto outline-none [scrollbar-width:none]">
        <TintedArticle {...props}>
          <article className="mx-auto max-w-[520px] px-6 py-14">
            <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.035em]">Four mornings away from home</h1>
            {parts.map((part) => (
              <section key={part.photo} className="mt-10">
                <h2 className="mb-2 text-[15px] font-semibold" style={{ color: "var(--tint)" }}>{part.title}</h2>
                <p className="text-[16px] leading-7">{part.text}</p>
                <img crossOrigin="anonymous" src={still(part.photo)} alt={part.alt} className="mt-6 aspect-[3/2] w-full rounded-xl object-cover" />
              </section>
            ))}
          </article>
        </TintedArticle>
      </div>
    </div>
  )
}
