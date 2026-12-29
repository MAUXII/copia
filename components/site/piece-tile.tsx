"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"
import { PREVIEW_THEMES } from "@/lib/previews"
import { cn } from "@/lib/utils"

/** A piece without a frame: its recording has the colour of the page. It plays only while it is on screen. */
export function PieceTile({ slug, name, source }: { slug: string; name: string; source: string }) {
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!box.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // The video of the other theme is hidden, so it never counts as on screen.
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target as HTMLVideoElement
        if (isIntersecting) video.play().catch(() => {})
        else video.pause()
      }
    })
    box.current.querySelectorAll("video").forEach((video) => observer.observe(video))
    return () => observer.disconnect()
  }, [])

  return (
    <Link href={`/c/${slug}`} className="block rounded-xl outline-none transition-opacity duration-300 group-hover/tiles:opacity-40 hover:opacity-100! focus-visible:opacity-100! focus-visible:ring-2 focus-visible:ring-ring">
      <span ref={box} className="relative block aspect-[16/11] overflow-hidden">
        {PREVIEW_THEMES.map(({ theme, suffix }) => (
          <video key={theme} src={`/previews/${slug}${suffix}.mp4`} poster={`/previews/${slug}${suffix}.webp`} muted loop playsInline preload="none" aria-hidden className={cn("absolute inset-0 size-full object-contain", theme === "dark" ? "hidden dark:block" : "dark:hidden")} />
        ))}
      </span>
      <span className="block px-4 pt-3 pb-8 text-[15px] leading-snug font-medium tracking-[-0.02em] md:px-5">
        {name}
        <span className="block truncate font-normal text-muted-foreground">from {source}</span>
      </span>
    </Link>
  )
}
