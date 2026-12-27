"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"
import type { Piece } from "@/lib/library"
import { PREVIEW_THEMES } from "@/lib/previews"
import { cn } from "@/lib/utils"
import { LiveDemo } from "./live-demo"
import { NewBadge } from "./new-badge"
import { OriginalBadge } from "./original/original-badge"

type CardProps = { meta: Piece; isNew?: boolean }

/** "Apple (iPhone Dynamic Island), studied via …" -> "after Apple". */
function shortCredit(meta: Piece) {
  if (meta.original) return "made by Copia"
  if (!meta.inspiration.url) return "original"
  return `after ${meta.inspiration.author.split(/,| \(/)[0]}`
}

/** Craft and agent pieces are small and light, so their card runs the demo live; you can use it right there. */
function LiveCard({ meta, isNew }: CardProps) {
  return (
    <div className="group relative rounded-2xl border bg-card p-2 transition-colors hover:border-foreground/20">
      <LiveDemo slug={meta.slug} />
      <Link href={`/c/${meta.slug}`} className="flex items-end justify-between gap-2 rounded-lg px-2 pt-3 pb-1 outline-none focus-visible:outline-2 focus-visible:outline-highlight">
        <span className="flex flex-col gap-0.5">
          <span className="flex items-center gap-2 text-sm font-medium">
            {meta.name}
            {isNew && <NewBadge />}
          </span>
          <span className="truncate text-xs text-muted-foreground">{shortCredit(meta)}</span>
        </span>
        <span className="text-xs text-muted-foreground transition-colors group-hover:text-foreground">Open →</span>
      </Link>
    </div>
  )
}

export function ComponentCard({ meta, isNew }: CardProps) {
  // Copia Original demos run on their own site, one frame each: too heavy for a grid, so their card plays the video.
  if (meta.collection !== "copies" && !meta.original) return <LiveCard meta={meta} isNew={isNew} />
  return <VideoCard meta={meta} isNew={isNew} />
}

function VideoCard({ meta, isNew }: CardProps) {
  // One take per theme; CSS shows the one that matches the page and only that one plays.
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  const frame = useRef<HTMLDivElement>(null)
  const shown = () => videos.current.find((v) => v && v.offsetParent !== null) ?? null

  // Touch screens have no hover: play while the card is on screen instead.
  useEffect(() => {
    const el = frame.current
    if (!el || !window.matchMedia?.("(hover: none)").matches || !("IntersectionObserver" in window)) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = shown()
        if (entry.isIntersecting) video?.play().catch(() => {})
        else videos.current.forEach((v) => v?.pause())
      },
      { threshold: 0.6 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <Link
      href={`/c/${meta.slug}`}
      className="group block rounded-2xl border bg-card p-2 transition-colors hover:border-foreground/20 focus-visible:outline-2 focus-visible:outline-highlight"
      onMouseEnter={() => shown()?.play().catch(() => {})}
      onMouseLeave={() => {
        videos.current.forEach((v) => {
          if (!v) return
          v.pause()
          v.currentTime = 0
        })
      }}
    >
      <div ref={frame} className="aspect-[16/10] overflow-hidden rounded-xl bg-background">
        {PREVIEW_THEMES.map(({ suffix }, i) => (
          <div key={suffix} className={cn("relative size-full", suffix ? "dark:hidden" : "hidden dark:block")}>
            {/* An image and not `poster`: a poster loads at once, also far down the page and in the other theme. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${meta.original ?? ""}/previews/${meta.slug}${suffix}.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
            <video
              ref={(el) => {
                videos.current[i] = el
              }}
              src={`${meta.original ?? ""}/previews/${meta.slug}${suffix}.mp4`}
              muted
              playsInline
              loop
              preload="none"
              className="absolute inset-0 size-full object-cover"
              aria-hidden
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-0.5 px-2 pt-3 pb-1">
        <span className="flex items-center gap-2 text-sm font-medium">
          {meta.name}
          {meta.original ? <OriginalBadge /> : isNew && <NewBadge />}
        </span>
        <span className="truncate text-xs text-muted-foreground">{shortCredit(meta)}</span>
      </div>
    </Link>
  )
}
