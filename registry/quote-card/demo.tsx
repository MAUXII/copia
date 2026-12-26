"use client"

import { useEffect, useRef, useState } from "react"
import { QuoteCard, type QuoteCardProps, type QuotePassage } from "./quote-card"

const PASSAGE = "A good street is slow on purpose. It bends, so you cannot see the end of it, and every bend gives you a reason to keep walking."
const paragraphs = [
  "People travel far to walk in old towns, and most of them could not tell you why. They speak about the stone, the light, the age of the doors. Those are nice, but they are not the reason.",
  `${PASSAGE} The planners who came later drew straight lines, because straight lines are quick to draw and quick to drive on. You arrive sooner and remember less.`,
  "None of this is secret, and none of it is expensive. A town that wants its people to stay outside has to give them something to find.",
]

export default function QuoteCardDemo(props: Partial<QuoteCardProps>) {
  const root = useRef<HTMLDivElement>(null)
  const [passage, setPassage] = useState<QuotePassage | null>(null)
  const [look, setLook] = useState<number | undefined>(0)
  const [lit, setLit] = useState(0)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const now = setTimeout(() => setLook(undefined))
      return () => clearTimeout(now)
    }
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = []
      const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
      // The demo paints a selection of its own, so it never takes yours.
      for (let i = 0; i <= 20; i++) at(350 + i * 28, () => setLit(i / 20))
      at(1250, () => {
        setLook(0)
        setPassage({ text: PASSAGE, context: paragraphs[1] })
      })
      for (let i = 1; i < 5; i++) at(1250 + i * 1250, () => setLook(i))
      at(7600, () => {
        setPassage(null)
        setLit(0)
      })
      at(8300, play)
    }
    play()
    const stop = () => {
      timers.forEach(clearTimeout)
      setLit(0)
      setLook(undefined)
    }
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      timers.forEach(clearTimeout)
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  const cut = Math.round(PASSAGE.length * lit)
  return (
    <div className="grid flex-1 place-items-center p-5">
      <div ref={root} className="h-[min(500px,calc(100svh-40px))] w-full max-w-[520px] overflow-hidden rounded-3xl border border-border">
        <QuoteCard title="Streets that bend" source="Copia Journal" {...props} passage={passage} onPassageChange={setPassage} look={look}>
          <article className="px-7 py-7">
            <h2 className="mb-4 text-[24px] font-semibold tracking-[-0.03em]">Streets that bend</h2>
            {paragraphs.map((text, i) => (
              <p key={i} className="mb-4 text-[17px] leading-7 selection:bg-sky-300/50" style={{ fontFamily: "Charter, Georgia, serif" }}>
                {i === 1 ? <><span className="box-decoration-clone bg-sky-300/50">{text.slice(0, cut)}</span>{text.slice(cut)}</> : text}
              </p>
            ))}
          </article>
        </QuoteCard>
      </div>
    </div>
  )
}
