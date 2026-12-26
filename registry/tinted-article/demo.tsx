"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { TintedArticle, type TintedArticleProps } from "./tinted-article"

const parts = [
  { photo: "orange-dune", alt: "A dune in orange light", title: "Before the heat", text: "You start walking in the dark, because sand forgets the sun quickly. By six the ridge is a clean line, and one side of it is already warm. Nobody talks. There is a lot to hear." },
  { photo: "lake-braies", alt: "A green lake between mountains", title: "Water keeps the cold", text: "The lake is green for a simple reason: fine dust from the rock stays in it and sends the light back. Put a hand in and you believe the mountain. The boats go out at nine." },
  { photo: "red-umbrella", alt: "A red umbrella on a beach", title: "One red thing", text: "A beach out of season has few colours, so the eye goes to any that is left. Somebody opened an umbrella and sat down behind it. From the road it was the whole view." },
  { photo: "northern-lights", alt: "Northern lights over snow", title: "The late show", text: "They said to wait until eleven. At ten past one the sky moved, first like smoke, then like a curtain that somebody pulls. The snow took the colour too, and so did our faces." },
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
                <img src={`/demo/tinted-article/${part.photo}.webp`} alt={part.alt} className="mt-6 aspect-[3/2] w-full rounded-xl object-cover" />
              </section>
            ))}
          </article>
        </TintedArticle>
      </div>
    </div>
  )
}
