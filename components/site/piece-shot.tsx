"use client"

import { PREVIEW_THEMES } from "@/lib/previews"
import { cn } from "@/lib/utils"

/** The picture of a piece in the theme of the page. With `play`, its recording runs on top. */
export function PieceShot({ slug, play = false, className }: { slug: string; play?: boolean; className?: string }) {
  return (
    <span className={cn("relative block aspect-[16/10] overflow-hidden", className)}>
      {PREVIEW_THEMES.map(({ theme, suffix }) => {
        const shown = theme === "dark" ? "hidden dark:block" : "dark:hidden"
        return (
          <span key={theme} className={shown}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/previews/${slug}${suffix}.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
            {play && <video src={`/previews/${slug}${suffix}.mp4`} autoPlay muted loop playsInline aria-hidden className="absolute inset-0 size-full object-cover motion-reduce:hidden" />}
          </span>
        )
      })}
    </span>
  )
}
