"use client"

// Rebuilt from a model router by Maxim Kuznetsov (https://x.com/disarto_max/status/2106420376548815238). Only the video was used.
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ModelRoute = {
  id: string
  name: string
  /** Price of a thousand tokens. */
  price: number
  /** Seconds until most answers are there. */
  latency: number
  /** Its colour. One of the four below when left out. */
  color?: string
}

export type RouterMode = {
  name: string
  /** Share of the traffic for every route, in the same order. They add up to 1. */
  shares: number[]
}

export type ModelRouterProps = {
  routes: ModelRoute[]
  modes: RouterMode[]
  /** The mode that is picked, by name. Leave it out and the component keeps it. */
  mode?: string
  /** The mode that runs now. Prices are compared with it. */
  liveMode?: string
  onModeChange?: (mode: string) => void
  /** Called when the picked mode is made live. */
  onDeploy?: (mode: string) => void
  /** Ids of the routes that are down, when you control them. */
  down?: string[]
  onDownChange?: (down: string[]) => void
  /** Requests per second, for the numbers on the right. */
  requests?: number
  /** How fast the packets travel. */
  speed?: number
  /** Packets that leave the gateway every second. */
  density?: number
  firstColor?: string
  secondColor?: string
  thirdColor?: string
  fourthColor?: string
  /** A route that is down. */
  downColor?: string
  /** The gateway's name. */
  label?: string
  className?: string
}

type Packet = { x: number; to: number; back: boolean; pace: number }

const SPRING = { type: "spring", stiffness: 480, damping: 36 } as const
const DIGITS = "0123456789"

/** A number whose digits roll to their new place. */
function Roll({ value }: { value: string }) {
  return (
    <span className="inline-flex tabular-nums">
      <span className="sr-only">{value}</span>
      {value.split("").map((char, i) =>
        DIGITS.includes(char) ? (
          <span key={value.length - i} aria-hidden className="relative inline-block h-[1.15em] overflow-hidden leading-[1.15]">
            <span className="invisible">0</span>
            <span className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" style={{ transform: `translateY(-${Number(char) * 10}%)` }}>
              {DIGITS.split("").map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={value.length - i} aria-hidden className="leading-[1.15]">
            {char}
          </span>
        ),
      )}
    </span>
  )
}

const ease = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/**
 * Where an agent's requests go. Pick a mode and the packets take other lines, while price and wait follow.
 * Press a route to take it down: its packets turn round and take the next line that still works.
 */
export function ModelRouter({
  routes,
  modes,
  mode: modeProp,
  liveMode,
  onModeChange,
  onDeploy,
  down: downProp,
  onDownChange,
  requests = 332,
  speed = 1,
  density = 18,
  firstColor = "#4a5ff0",
  secondColor = "#1fa37a",
  thirdColor = "#8b45dd",
  fourthColor = "#c92a63",
  downColor = "#e5484d",
  label = "Gateway",
  className,
}: ModelRouterProps) {
  const id = useId()
  const reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ownMode, setOwnMode] = useState(liveMode ?? modes[0].name)
  const [ownLive, setOwnLive] = useState(liveMode ?? modes[0].name)
  const [ownDown, setOwnDown] = useState<string[]>([])
  const [hover, setHover] = useState<number | null>(null)
  const down = downProp ?? ownDown
  const live = modes.find((m) => m.name === ownLive) ?? modes[0]
  const picked = modes.find((m) => m.name === (modeProp ?? ownMode)) ?? modes[0]
  const palette = [firstColor, secondColor, thirdColor, fourthColor]
  const colors = routes.map((r, i) => r.color ?? palette[i % 4])

  // What a route that is down would carry goes to the next one that works.
  const share = (shares: number[]) => {
    const out = routes.map(() => 0)
    routes.forEach((r, i) => {
      let to = i
      for (let n = 0; n < routes.length && down.includes(routes[to].id); n++) to = (to + 1) % routes.length
      out[to] += shares[i] ?? 0
    })
    return out
  }
  const shares = share(picked.shares)
  const blend = (s: number[], of: "price" | "latency") => routes.reduce((sum, r, i) => sum + r[of] * s[i], 0)
  const price = blend(shares, "price")
  const change = Math.round((price / blend(live.shares, "price") - 1) * 100)

  const now = useRef({ shares, colors, down: routes.map((r) => down.includes(r.id)), hover, speed, density, downColor })
  useEffect(() => {
    now.current = { shares, colors, down: routes.map((r) => down.includes(r.id)), hover, speed, density, downColor }
  })
  const count = routes.length

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!el || !ctx) return
    const packets: Packet[] = []
    const eased = now.current.shares.slice()
    const light = eased.map(() => 1)
    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let owed = 0

    const pick = () => {
      let r = Math.random() * now.current.shares.reduce((a, b) => a + b, 0)
      for (let i = 0; i < count; i++) if ((r -= now.current.shares[i]) <= 0 && now.current.shares[i] > 0) return i
      return now.current.shares.findIndex((s) => s > 0)
    }
    const lane = (i: number) => ((i + 0.5) / count) * height
    const split = () => width * 0.2
    const join = () => width * 0.5
    const y = (i: number, x: number) => height / 2 + (lane(i) - height / 2) * ease((x - split()) / (join() - split()))

    const draw = (time: number) => {
      const dt = Math.min(0.05, (time - (last || time)) / 1000)
      last = time
      const s = now.current
      const start = 8
      const end = width - 8
      const pace = (width / 3.6) * s.speed

      if (!reduce) owed += dt * s.density * s.speed
      while (owed > 1) {
        owed--
        if (packets.length < 400) packets.push({ x: start - Math.random() * 6, to: pick(), back: false, pace: 0.88 + Math.random() * 0.24 })
      }

      ctx.clearRect(0, 0, width, height)
      const style = getComputedStyle(el)
      // Lines and packets grow with the text
      const unit = parseFloat(style.fontSize) / 14
      ctx.lineCap = "round"
      for (let i = 0; i < count; i++) {
        eased[i] += (s.shares[i] - eased[i]) * Math.min(1, dt * 7)
        light[i] += ((s.hover === null || s.hover === i ? 1 : 0.22) - light[i]) * Math.min(1, dt * 12)
        ctx.beginPath()
        ctx.moveTo(s.down[i] ? join() : split() * 0.8, y(i, s.down[i] ? join() : 0))
        for (let x = split(); x <= join() + 1; x += (join() - split()) / 26) if (!s.down[i]) ctx.lineTo(x, y(i, x))
        ctx.lineTo(end, lane(i))
        ctx.strokeStyle = s.down[i] ? style.color : s.colors[i]
        if (s.down[i]) {
          ctx.setLineDash([2, 7])
          ctx.globalAlpha = 0.35
          ctx.lineWidth = 1.5
          ctx.stroke()
          ctx.setLineDash([])
        } else {
          ctx.globalAlpha = 0.2 * light[i]
          ctx.lineWidth = 1.5 + eased[i] * Math.min(30 * unit, height / count / 1.8)
          ctx.stroke()
          ctx.globalAlpha = 0.45 * light[i]
          ctx.lineWidth = 1.5
          ctx.stroke()
        }
        ctx.globalAlpha = light[i]
        ctx.fillStyle = s.down[i] ? s.downColor : s.colors[i]
        ctx.beginPath()
        ctx.arc(end, lane(i), 4.5 * unit, 0, 7)
        ctx.fill()
      }
      ctx.globalAlpha = 0.3
      ctx.strokeStyle = style.color
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(start + 6, height / 2)
      ctx.lineTo(split(), height / 2)
      ctx.stroke()

      for (let n = packets.length - 1; n >= 0; n--) {
        const p = packets[n]
        if (s.down[p.to]) {
          // Before the fork it only changes its mind. Past it, it has to come back first.
          if (p.x <= split()) {
            p.to = pick()
            p.back = false
          } else p.back = true
        }
        const slope = (y(p.to, p.x + 1) - y(p.to, p.x - 1)) / 2
        p.x += ((p.back ? -2.1 : 1) * pace * p.pace * dt) / Math.hypot(1, slope)
        if (p.x > end) {
          packets.splice(n, 1)
          continue
        }
        ctx.globalAlpha = light[p.to]
        ctx.fillStyle = p.back ? s.downColor : s.colors[p.to]
        ctx.beginPath()
        ctx.arc(p.x, y(p.to, p.x), 2.6 * unit, 0, 7)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = style.getPropertyValue("--background") || "Canvas"
      ctx.strokeStyle = style.color
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.arc(start, height / 2, 4.5 * unit, 0, 7)
      ctx.fill()
      ctx.stroke()
      frame = requestAnimationFrame(draw)
    }

    const size = () => {
      const scale = Math.min(2, devicePixelRatio || 1)
      width = el.offsetWidth
      height = el.offsetHeight
      el.width = width * scale
      el.height = height * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
    }
    size()
    // Start with traffic already on the lines
    for (let i = 0; i < density * 3.4; i++) packets.push({ x: Math.random() * width, to: pick(), back: false, pace: 0.88 + Math.random() * 0.24 })
    const watch = new ResizeObserver(size)
    watch.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(draw)
    })
    seen.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      seen.disconnect()
    }
    // The first density only fills the lines once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, reduce])

  const choose = (name: string) => {
    setOwnMode(name)
    onModeChange?.(name)
  }
  const toggle = (route: ModelRoute) => {
    const next = down.includes(route.id) ? down.filter((d) => d !== route.id) : [...down, route.id]
    if (next.length >= routes.length) return
    setOwnDown(next)
    onDownChange?.(next)
  }
  const money = useMemo(() => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 4 }), [])

  return (
    <div className={cn("flex size-full min-h-[17em] flex-col text-[14px] text-foreground", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-[2em] gap-y-[.9em]">
        <div>
          <p className="text-[2.6em] leading-none font-medium tracking-tight">
            <Roll value={money.format(price)} />
          </p>
          <p className="mt-[.5em] flex flex-wrap gap-x-[.9em] text-[.88em] text-muted-foreground tabular-nums">
            <span>per 1K tokens</span>
            <span>{blend(shares, "latency").toFixed(1)} s wait</span>
            <span className={cn("transition-opacity duration-300", change === 0 && "opacity-0")} style={{ color: change > 0 ? downColor : secondColor }}>
              {change > 0 ? "+" : "−"}
              {Math.abs(change)}% vs live
            </span>
          </p>
        </div>
        <div className="flex items-center gap-[.6em]">
          <motion.div initial={false} animate={{ width: picked === live ? 0 : "auto", opacity: picked === live ? 0 : 1, marginRight: picked === live ? "-.6em" : "0em" }} transition={reduce ? { duration: 0 } : SPRING} inert={picked === live} className="-my-1 overflow-hidden py-1">
            <button
              type="button"
              onClick={() => {
                setOwnLive(picked.name)
                onDeploy?.(picked.name)
              }}
              className="cursor-pointer rounded-full bg-foreground px-[1.1em] py-[.55em] text-[.92em] font-medium whitespace-nowrap text-background transition-[scale] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-95"
            >
              Make live
            </button>
          </motion.div>
          <div role="radiogroup" aria-label="Routing mode" className="flex rounded-full bg-muted p-[.25em]">
            {modes.map((m, i) => (
              <button
                key={m.name}
                type="button"
                role="radio"
                aria-checked={m === picked}
                tabIndex={m === picked ? 0 : -1}
                onClick={() => choose(m.name)}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
                  if (!step) return
                  e.preventDefault()
                  const next = (i + step + modes.length) % modes.length
                  choose(modes[next].name)
                  ;(e.currentTarget.parentElement?.children[next] as HTMLElement).focus()
                }}
                className={cn("relative cursor-pointer rounded-full px-[1em] py-[.45em] text-[.92em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", m === picked ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {m === picked && <motion.span layoutId={`${id}-mode`} transition={reduce ? { duration: 0 } : SPRING} className="absolute inset-0 rounded-full bg-background shadow-[0_1px_3px_rgb(0_0_0/.16)] dark:bg-foreground/15" />}
                <span className="relative">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative mt-[1em] flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
          <span className="absolute left-0 top-1/2 -translate-y-[2.1em] text-[.82em] text-muted-foreground">{label}</span>
        </div>
        <div className="flex w-[12.5em] flex-col" onPointerLeave={() => setHover(null)}>
          {routes.map((r, i) => {
            const off = down.includes(r.id)
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={off}
                aria-label={`${r.name}, ${Math.round(shares[i] * 100)}% of requests. ${off ? "Bring it back" : "Take it down"}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => toggle(r)}
                className={cn("group flex flex-1 cursor-pointer items-center gap-[.7em] rounded-[.7em] pl-[.6em] text-left transition-opacity duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring", hover !== null && hover !== i && "opacity-35")}
              >
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate font-medium transition-opacity", off && "opacity-45")}>{r.name}</span>
                  <span className="relative block text-[.82em] text-muted-foreground tabular-nums">
                    <span className={cn("block truncate transition-opacity", hover === i && "opacity-0")} style={off ? { color: downColor } : undefined}>
                      {off ? "Down" : `${Math.round(shares[i] * requests)}/s · ${money.format(r.price)}`}
                    </span>
                    <span aria-hidden className={cn("absolute inset-0 truncate text-foreground transition-opacity", hover !== i && "opacity-0")}>
                      {off ? "Bring it back" : "Take it down"}
                    </span>
                  </span>
                </span>
                <span className="text-[1.15em]">
                  <Roll value={`${Math.round(shares[i] * 100)}%`} />
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
