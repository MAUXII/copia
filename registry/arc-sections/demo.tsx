"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react"
import { ArcSection, type ArcSectionProps } from "./arc-sections"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/original${STILLS[name]}`

const Title = ({ children }: { children: React.ReactNode }) => <h2 className="relative max-w-[11ch] text-center text-[clamp(30px,8.4cqw,80px)] leading-[0.98] font-medium tracking-[-0.05em]">{children}</h2>
const Photo = ({ name }: { name: string }) => <img src={still(name)} alt="" className="absolute inset-0 size-full object-cover" />
const page = "grid h-[100cqh] place-items-center"

export default function ArcSectionsDemo({ curve = 0.16 }: Partial<ArcSectionProps>) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let frame = 0
    let start = 0
    let from = 0
    let way = 1
    const run = (now: number) => {
      start ||= now
      const end = el.scrollHeight - el.clientHeight
      const t = Math.min(1, (now - start) / 1250)
      const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
      el.scrollTop = Math.max(0, Math.min(end, from + way * el.clientHeight * k))
      if (now - start > 1650) {
        from = Math.round(el.scrollTop)
        if (from >= end - 2) way = -1
        if (from <= 2) way = 1
        start = 0
      }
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
      <div ref={scroller} tabIndex={0} aria-label="Page" className="absolute inset-0 [container-type:size] overflow-x-hidden overflow-y-auto outline-none [scrollbar-width:none]">
        <ArcSection mode="none" className={`${page} text-white`}><Photo name="ridge" /><Title>Leave before the sun</Title></ArcSection>
        <ArcSection curve={curve} className={`${page} bg-background`}><Title>The edge bends on the way in</Title></ArcSection>
        <ArcSection curve={curve} className={`${page} text-white`}><Photo name="dusk" /><Title>And it is flat when it lands</Title></ArcSection>
        <ArcSection curve={-curve} className={`${page} bg-muted`}><Title>It can bend down, too</Title></ArcSection>
      </div>
    </div>
  )
}
