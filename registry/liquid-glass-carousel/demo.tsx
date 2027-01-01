"use client"

import { useEffect, useRef, useState } from "react"
import { LiquidGlassCarousel, type LiquidGlassCarouselItem } from "./liquid-glass-carousel"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  ember: "/xhuGwXvm5o2G9ms9YxP23NXjbl7.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  grid: "/bVjDuKsJsz7wy81I9HwTyEBOyln.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?liquid-glass-carousel`

const photo = (file: string, title: string): LiquidGlassCarouselItem => ({ src: still(file), title, aspect: 3 / 4 })

const ITEMS = [
  photo("joi", "Blue Hour"),
  photo("corridor", "Red Suit"),
  photo("pink", "Pink Room"),
  photo("ridge", "Dry Sea"),
  photo("eclipse", "Three Moons"),
  photo("keys", "Key Keeper"),
  photo("ember", "Fire Hem"),
  photo("flowers", "May Queen"),
  photo("grid", "White Road"),
]

type DemoProps = { dispersion?: number; ring?: number; rotation?: number; gap?: number; autoplay?: number; lensColor?: string; entry?: boolean }

/** Any CSS colour (rgb, oklch…) to #rrggbb, by painting one pixel. */
const toHex = (color: string) => {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!ctx) return "#ffffff"
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`
}

/** The page's theme colours as hex (the carousel's WebGL clear colour needs one), updated when the theme flips. */
function useThemeColors(ref: React.RefObject<HTMLElement | null>) {
  const [colors, setColors] = useState({ background: "#ffffff", foreground: "#111111" })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const style = getComputedStyle(el)
      const next = { background: toHex(style.backgroundColor), foreground: toHex(style.color) }
      setColors((c) => (c.background === next.background && c.foreground === next.foreground ? c : next))
    }
    read()
    // Theme classes can change on any ancestor (the page or the viewer's preview).
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"], subtree: true })
    return () => observer.disconnect()
  }, [ref])
  return colors
}

/** Customizer values flow into the lens (dispersion, ring, rotation), the row (gap), autoplay and the intro (off by default, so the preview shows the lens at work). */
export default function Demo({ dispersion = 11, ring = 6, rotation = 65, gap = 12, autoplay = 1.8, lensColor = "#009dff", entry = false }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)
  const theme = useThemeColors(root)
  return (
    <div ref={root} className="relative min-h-[560px] flex-1 bg-background text-foreground">
      <LiquidGlassCarousel items={ITEMS} entry={entry} background={theme.background} foreground={theme.foreground} gap={gap} autoplay={autoplay} lens={{ dispersion, blueRing: ring, rotation }} lensColor={lensColor} className="absolute inset-0" />
    </div>
  )
}
