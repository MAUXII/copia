"use client"

// Rebuilt from Like Burst by DesignBookmark (https://designbookmark.com/motion/like-burst).
import { useLayoutEffect, useRef, useState } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LikeBurstProps = {
  /** Controlled state. Leave out to let the button keep it. */
  liked?: boolean
  /** Starting state when uncontrolled. */
  defaultLiked?: boolean
  /** Called with the new state on every press. */
  onLikedChange?: (liked: boolean) => void
  /** Likes from everyone else; yours is added on top. When it changes, the number rolls to it. */
  count?: number
  /** Text for the number. */
  formatCount?: (count: number) => string
  /** Accessible name; the number is read after it. */
  label?: string
  /** The filled heart, and the dots that match it. */
  color?: string
  /** The other dots in the ring, clockwise. */
  dotColors?: string[]
  /** Outline of the empty heart. Defaults to the theme's foreground at 78%. */
  outlineColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })

const DOTS = ["#ff9f0a", "#ffd23f", "#34d17a", "#3ec9ff", "#c69bff", "#ff6ad5"]
const FLIGHT = 0.55 // seconds a dot lives
const LINE = 22 // height of one line of the number

/**
 * A like button: the heart squashes, fills and throws out a ring of dots, and the number rolls by one.
 * The number also rolls when the count changes on its own.
 */
export function LikeBurst({
  liked: likedProp,
  defaultLiked = false,
  onLikedChange,
  count = 1284,
  formatCount = (n) => n.toLocaleString("en-US"),
  label = "Like",
  color = "#ff4d6d",
  dotColors = DOTS,
  outlineColor,
  className,
}: LikeBurstProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultLiked)
  const liked = likedProp ?? own
  const total = count + (liked ? 1 : 0)
  // The number has two lines, the smaller one on top, so going up always rolls up.
  const [shown, setShown] = useState(total)
  const [lines, setLines] = useState([total, total])
  if (shown !== total) {
    setShown(total)
    if (!lines.includes(total)) setLines(shown < total ? [shown, total] : [total, shown])
  }

  const heart = useRef<SVGSVGElement>(null)
  const path = useRef<SVGPathElement>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const column = useRef<HTMLSpanElement>(null)
  const burst = useRef(9)
  const springs = useRef({
    heart: spring(1, 520, 13),
    fill: spring(liked ? 1 : 0, 300, 26),
    roll: spring(0, 260, 20),
  })

  const placed = useRef(lines)
  const wasLiked = useRef(liked)
  useLayoutEffect(() => {
    if (wasLiked.current === liked) return
    wasLiked.current = liked
    const { heart, fill } = springs.current
    fill.to = liked ? 1 : 0
    heart.x = liked ? 0.6 : 0.85
    heart.v = liked ? 9 : 3
    if (liked) burst.current = 0
  }, [liked])

  useLayoutEffect(() => {
    const { roll } = springs.current
    const up = lines[0] !== lines[1] && total === lines[1]
    if (placed.current !== lines) {
      placed.current = lines
      roll.x = up || lines[0] === lines[1] ? 0 : 1 // start from the old number
      roll.v = 0
    }
    roll.to = up ? 1 : 0
  }, [lines, total])

  useAnimationFrame((_, delta) => {
    if (!heart.current || !path.current || !ring.current || !column.current) return
    const s = springs.current
    const dt = Math.min(delta / 1000, 1 / 30)
    burst.current += dt
    for (const o of Object.values(s)) {
      if (reduce) {
        o.x = o.to
        o.v = 0
        continue
      }
      for (let i = 0; i < 4; i++) {
        o.v += ((o.k * (o.to - o.x) - o.c * o.v) * dt) / 4
        o.x += (o.v * dt) / 4
      }
    }
    if (reduce) s.heart.x = 1
    const q = s.heart.x
    heart.current.style.transform = `scale(${q * (2 - Math.min(q, 1.15))}, ${q})`
    const f = Math.max(0, Math.min(1, s.fill.x))
    path.current.style.fillOpacity = String(f)
    path.current.style.stroke = f > 0.5 ? color : (outlineColor ?? "")
    // Dots fly out fast, slow down, shrink and fade.
    const k = reduce ? 1 : Math.min(1, burst.current / FLIGHT)
    const eased = 1 - (1 - k) ** 3
    const n = ring.current.children.length
    for (let i = 0; i < n; i++) {
      const dot = ring.current.children[i] as HTMLElement
      const angle = (i / n) * Math.PI * 2 + 0.2
      const r = 10 + eased * (22 + (i % 2) * 6)
      dot.style.opacity = String(k >= 1 ? 0 : 1 - k * k)
      dot.style.transform = `translate(${Math.cos(angle) * r}px, ${Math.sin(angle) * r}px) scale(${1 - 0.7 * k})`
    }
    column.current.style.transform = `translateY(${-LINE * s.roll.x}px)`
  })

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`${label}, ${formatCount(total)}`}
      onClick={() => {
        setOwn(!liked)
        onLikedChange?.(!liked)
      }}
      className={cn(
        "relative flex h-14 cursor-pointer items-center gap-2.5 rounded-full bg-muted pr-5 pl-4 text-[17px] font-semibold text-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="relative size-[26px]">
        <span ref={ring} aria-hidden className="absolute top-1/2 left-1/2">
          {[color, ...dotColors, color].map((dot, i) => (
            <i key={i} className="absolute -top-[3px] -left-[3px] size-1.5 rounded-full opacity-0 will-change-transform" style={{ backgroundColor: dot }} />
          ))}
        </span>
        <svg ref={heart} viewBox="0 0 24 24" aria-hidden className="absolute inset-0 size-[26px] overflow-visible will-change-transform">
          <path
            ref={path}
            d="M12 20.3s-7.6-4.6-9.2-9.4C1.7 7.6 3.9 4.5 7.1 4.5c2 0 3.6 1.1 4.9 3 1.3-1.9 2.9-3 4.9-3 3.2 0 5.4 3.1 4.3 6.4-1.6 4.8-9.2 9.4-9.2 9.4z"
            fill={color}
            fillOpacity={liked ? 1 : 0}
            strokeWidth={1.9}
            strokeLinejoin="round"
            className="stroke-foreground/[.78]"
          />
        </svg>
      </span>
      <span aria-hidden className="relative h-[22px] overflow-hidden tabular-nums">
        <span ref={column} className="flex flex-col will-change-transform">
          {lines.map((n, i) => (
            <span key={i} className="h-[22px] leading-[22px]">
              {formatCount(n)}
            </span>
          ))}
        </span>
      </span>
    </button>
  )
}
