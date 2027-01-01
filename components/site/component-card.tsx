"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"
import type { Piece } from "@/lib/library"
import { PREVIEW_THEMES } from "@/lib/previews"
import { cn } from "@/lib/utils"
import { OriginalBadge } from "./original/original-badge"
import { PreviewName } from "./preview-name"

/** Only the video, with no frame or credit; those are on the page it opens. The name shows on hover. A paid piece says so in the corner. */
export function ComponentCard({ meta }: { meta: Piece }) {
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
      aria-label={meta.original ? `${meta.name}, Copia Original` : meta.name}
      className="group block rounded-[24px] focus-visible:outline-2 focus-visible:outline-highlight"
      onMouseEnter={() => shown()?.play().catch(() => {})}
      onMouseLeave={() => {
        videos.current.forEach((v) => {
          if (!v) return
          v.pause()
          v.currentTime = 0
        })
      }}
    >
      <div ref={frame} className="relative aspect-[16/10] overflow-hidden rounded-[24px] bg-card ring-1 ring-foreground/10 transition-shadow group-hover:ring-foreground/25">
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
        <PreviewName name={meta.name} />
        {meta.original && (
          <span className="absolute top-4 left-4 flex">
            <OriginalBadge />
          </span>
        )}
      </div>
    </Link>
  )
}
