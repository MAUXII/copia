"use client"

// Rebuilt from Liquid glass list magnifier by Edo (https://x.com/edo_lunardi/status/2127379233714339896).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type GlassNavLink = {
  label: string
  href: string
}

export type GlassNavProps = {
  links: GlassNavLink[]
  /** `href` of the page you are on. The glass rests there while nothing is pointed at. */
  current?: string
  /** Called on a press, before the browser follows the link. Call `preventDefault` to route it yourself. */
  onNavigate?: (link: GlassNavLink, event: MouseEvent<HTMLAnchorElement>) => void
  /** `href` the glass goes to, as if it were pointed at. For tours and demos. */
  pointed?: string
  /** Accessible name of the navigation. */
  label?: string
  /** Text size in px. Rows and glass follow it. */
  size?: number
  /** How much the travelling glass enlarges what is under it. */
  zoom?: number
  /** How far the rim bends the text, from 0 to 1. */
  refraction?: number
  /** How far the rim splits light into colours, from 0 to 1. */
  dispersion?: number
  /** On arrival the glass flattens into a plain highlight. Turn off to have it stay a lens. */
  flatten?: boolean
  /** Colour of the light on the rim. */
  lightColor?: string
  /** Fill of the highlight at rest. Defaults to a tint of the text colour. */
  restColor?: string
  className?: string
}

type Spring = { x: number; v: number }
const spring = (x = 0): Spring => ({ x, v: 0 })
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const px = (v: number) => `${v.toFixed(2)}px`

/** Index of refraction of the glass. */
const GLASS = 1.5
/** How much of the radius the curved rim takes. */
const BEZEL = 0.62

/** Sideways shift of a ray that enters a rounded rim at `t` (0 at the edge, 1 where it turns flat). */
function bend(t: number) {
  const height = (at: number) => (1 - (1 - at) ** 4) ** 0.25
  const slope = (height(Math.min(1, t + 0.001)) - height(Math.max(0, t - 0.001))) / 0.002
  const angle = Math.atan(slope)
  return Math.tan(angle - Math.asin(Math.sin(angle) / GLASS)) * height(t)
}

/**
 * The displacement map of a capsule in three pieces: two round ends and a strip between
 * them. The pieces are drawn once; a glass of any width only moves and stretches them,
 * so nothing has to be decoded while it travels.
 */
function drawMaps() {
  const n = 96
  const steps = Array.from({ length: 129 }, (_, i) => bend(Math.max(0.01, i / 128)))
  const peak = Math.max(...steps)
  const shift = (d: number) => {
    const t = clamp((1 - d) / BEZEL)
    return t < 1 ? steps[Math.round(t * 128)] / peak : 0
  }
  const paint = (w: number, h: number, at: (x: number, y: number) => [number, number]) => {
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    const context = canvas.getContext("2d")
    if (!context) return ""
    const image = context.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [dx, dy] = at(x + 0.5, y + 0.5)
        const d = Math.hypot(dx, dy) || 1
        const s = shift(d)
        // The rim shows what lies nearer the middle, as a thick edge of glass does.
        image.data.set([127.5 - (dx / d) * s * 127.5, 127.5 - (dy / d) * s * 127.5, 128, 255], (y * w + x) * 4)
      }
    context.putImageData(image, 0, 0)
    return canvas.toDataURL()
  }
  return [
    paint(n, n * 2, (x, y) => [(x - n) / n, (y - n) / n]),
    paint(2, n * 2, (_, y) => [0, (y - n) / n]),
    paint(n, n * 2, (x, y) => [x / n, (y - n) / n]),
  ]
}

const CHANNELS = [
  { name: "red", matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", spread: 1 },
  { name: "green", matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", spread: 0 },
  { name: "blue", matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", spread: -1 },
]

/** A capsule or rounded box as path data, clockwise. */
function box(x: number, y: number, w: number, h: number, r: number) {
  const f = (v: number) => v.toFixed(2)
  const arc = (ax: number, ay: number) => `A${f(r)} ${f(r)} 0 0 1 ${f(ax)} ${f(ay)}`
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}${arc(x + w, y + r)}V${f(y + h - r)}${arc(x + w - r, y + h)}H${f(x + r)}${arc(x, y + h - r)}V${f(y + r)}${arc(x + r, y)}Z`
}

/**
 * A list of links with a piece of glass over it. The glass runs to the link you point at,
 * enlarging and bending every label it crosses, and settles into a flat highlight there.
 */
export function GlassNav({
  links,
  current,
  onNavigate,
  pointed,
  label = "Main",
  size = 21,
  zoom = 1.12,
  refraction = 0.36,
  dispersion = 0.45,
  flatten = true,
  lightColor = "#ffffff",
  restColor,
  className,
}: GlassNavProps) {
  const reduce = useReducedMotion()
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [hover, setHover] = useState<string>()
  const [focused, setFocused] = useState<string>()
  const [maps, setMaps] = useState<string[]>()

  const root = useRef<HTMLElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const glass = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const plate = useRef<HTMLSpanElement>(null)
  const light = useRef<HTMLSpanElement>(null)
  const filter = useRef<SVGFilterElement>(null)
  const anchors = useRef<(HTMLAnchorElement | null)[]>([])
  const words = useRef<(HTMLSpanElement | null)[]>([])
  const s = useRef({ y: spring(), w: spring(), glass: spring(), seen: spring(), press: spring(1), down: false, frame: 0, last: 0, at: -1 })

  const goal = hover ?? focused ?? pointed ?? current
  const target = links.findIndex((l) => l.href === goal)
  const pitch = Math.round(size * 1.95)
  const set = useRef({ target, pitch, zoom, refraction, dispersion, flatten, still: !!reduce, mapped: false })

  /** Moves the glass by `dt` seconds and writes it to the page. True while it still moves. */
  const step = useCallback(
    (dt: number) => {
      const el = lens.current
      const b = s.current
      const o = set.current
      if (!el) return false
      const word = words.current[o.target]
      if (word) b.at = o.target
      const to = words.current[b.at]
      const row = to?.parentElement
      if (!to || !row) {
        el.style.opacity = "0"
        return false
      }
      let moving = false
      const go = (v: Spring, end: number, k: number, c: number, eps: number) => {
        if (o.still) {
          v.x = end
          v.v = 0
          return
        }
        const n = Math.max(1, Math.ceil(dt / 0.005))
        for (let i = 0; i < n; i++) {
          v.v += (-k * (v.x - end) - c * v.v) * (dt / n)
          v.x += (v.v * dt) / n
        }
        if (Math.abs(v.x - end) < eps && Math.abs(v.v) < eps * 12) {
          v.x = end
          v.v = 0
        } else moving = true
      }
      const p = o.pitch
      const end = row.offsetTop + row.offsetHeight / 2
      // Hidden glass starts where it is wanted, instead of flying in.
      if (b.seen.x < 0.02 && word) {
        b.y = spring(end)
        b.w = spring(to.offsetWidth)
      }
      go(b.seen, word ? 1 : 0, 300, 30, 0.002)
      go(b.y, end, 250, 25, 0.02)
      go(b.w, to.offsetWidth, 260, 27, 0.05)
      // It swells at once when it has to travel and takes its time to flatten.
      const far = clamp(Math.abs(b.y.x - end) / (p * 0.3))
      const wet = o.flatten ? Math.max(far, clamp(Math.abs(b.y.v) / 260)) : 1
      if (wet > b.glass.x) go(b.glass, wet, 420, 38, 0.002)
      else go(b.glass, wet, 115, 21, 0.002)
      go(b.press, b.down ? 0.93 : 1, 520, 26, 0.001)

      const g = o.still && o.flatten ? 0 : clamp(b.glass.x)
      const speed = clamp(Math.abs(b.y.v) / 2600)
      const pad = mix(p * 0.4, p * 0.62, g)
      const w = (b.w.x + pad * 2) * b.press.x * (1 - speed * 0.12)
      const h = p * mix(0.94, 1.36, g) * b.press.x * (1 + speed * 0.28)
      const r = mix(p * 0.28, h / 2, clamp(g * 1.35))
      const cx = to.offsetLeft + b.w.x / 2
      const cy = b.y.x
      const x = cx - w / 2
      const y = cy - h / 2
      const show = clamp(b.seen.x)
      const z = mix(1, o.zoom, g) * mix(1, b.press.x, 0.6)

      el.style.opacity = show.toFixed(3)
      el.style.width = px(w)
      el.style.height = px(h)
      el.style.borderRadius = px(r)
      el.style.transform = `translate(${px(x)}, ${px(y)})`
      el.style.setProperty("--g", g.toFixed(3))
      if (copy.current) copy.current.style.transform = `translate(${px(cx - x - cx * z)}, ${px(cy - y - cy * z)}) scale(${z.toFixed(4)})`
      if (plate.current) plate.current.style.opacity = (1 - g).toFixed(3)
      if (light.current) light.current.style.opacity = mix(0.3, 1, g).toFixed(3)

      // The labels under the glass are cut out, so only the bent copy shows.
      words.current.forEach((el) => {
        if (!el) return
        const top = el.offsetTop
        const hit = show > 0.5 && top < y + h && top + el.offsetHeight > y
        el.style.clipPath = hit
          ? `path(evenodd, "M-99 -99H999V999H-99Z${box(x - el.offsetLeft, y - top, w, h, r)}")`
          : "none"
      })

      const bends = o.mapped && g > 0.03 && o.refraction > 0
      if (glass.current) glass.current.style.filter = bends ? `url(#${id}) var(--flip)` : "var(--flip)"
      if (filter.current && bends) {
        const [a, m, c] = filter.current.querySelectorAll("feImage")
        const cap = h / 2
        a.setAttribute("width", cap.toFixed(2))
        m.setAttribute("x", (cap - 0.5).toFixed(2))
        m.setAttribute("width", Math.max(0, w - h + 1).toFixed(2))
        c.setAttribute("x", (w - cap).toFixed(2))
        c.setAttribute("width", cap.toFixed(2))
        for (const part of [a, m, c]) part.setAttribute("height", h.toFixed(2))
        const strength = o.refraction * h * 0.95 * g
        filter.current.querySelectorAll("feDisplacementMap").forEach((d, i) => {
          d.setAttribute("scale", (strength * (1 + CHANNELS[i].spread * o.dispersion * 0.3)).toFixed(2))
        })
      }
      return moving
    },
    [id],
  )

  const wake = useCallback(() => {
    const b = s.current
    if (b.frame) return
    b.last = performance.now()
    const tick = (now: number) => {
      const dt = clamp((now - b.last) / 1000, 0, 0.034)
      b.last = now
      b.frame = step(dt) ? requestAnimationFrame(tick) : 0
    }
    b.frame = requestAnimationFrame(tick)
  }, [step])

  useEffect(() => setMaps(drawMaps()), [])

  useLayoutEffect(() => {
    set.current = { target, pitch, zoom, refraction, dispersion, flatten, still: !!reduce, mapped: !!maps }
    step(0)
    wake()
  }, [target, pitch, zoom, refraction, dispersion, flatten, reduce, maps, links, step, wake])

  useEffect(() => {
    const b = s.current
    const watch = new ResizeObserver(wake)
    if (root.current) watch.observe(root.current)
    // Labels change width when the font arrives.
    document.fonts?.ready.then(wake)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(b.frame)
      b.frame = 0
    }
  }, [wake])

  const press = (down: boolean) => {
    s.current.down = down
    wake()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const at = anchors.current.indexOf(document.activeElement as HTMLAnchorElement)
    const last = links.length - 1
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: last }[e.key]
    if (at < 0 || to === undefined) return
    e.preventDefault()
    setHover(undefined)
    anchors.current[clamp(to, 0, last)]?.focus()
  }

  const line = "flex w-full items-center px-[1.1em] font-medium tracking-[-0.015em] whitespace-nowrap"

  return (
    <nav
      ref={root}
      aria-label={label}
      className={cn("relative w-max select-none", className)}
      style={{ fontSize: size }}
      onKeyDown={onKeyDown}
      onPointerLeave={() => {
        setHover(undefined)
        press(false)
      }}
      onPointerDown={() => press(true)}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
    >
      <ul>
        {links.map((link, i) => (
          <li key={link.href}>
            <a
              ref={(el) => {
                anchors.current[i] = el
              }}
              href={link.href}
              draggable={false}
              aria-current={link.href === current ? "page" : undefined}
              onPointerEnter={() => setHover(link.href)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setFocused(link.href)}
              onBlur={() => setFocused(undefined)}
              onClick={(e) => onNavigate?.(link, e)}
              className={cn(
                line,
                "cursor-pointer outline-hidden transition-colors duration-200",
                link.href === current || link.href === goal ? "text-foreground" : "text-muted-foreground",
              )}
              style={{ height: pitch }}
            >
              <span
                ref={(el) => {
                  words.current[i] = el
                }}
                className="block leading-[1.5]"
              >
                {link.label}
              </span>
            </a>
          </li>
        ))}
      </ul>

      {maps && (
        <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
          <filter ref={filter} id={id} x="0" y="0" width="1" height="1" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            {maps.map((href, i) => (
              <feImage key={i} href={href} x="0" y="0" width="20" height="40" preserveAspectRatio="none" result={`m${i}`} />
            ))}
            <feMerge result="map">
              <feMergeNode in="m0" />
              <feMergeNode in="m2" />
              <feMergeNode in="m1" />
            </feMerge>
            {CHANNELS.map(({ name, matrix }) => [
              <feDisplacementMap key={`${name}-bend`} in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result={`${name}-bent`} />,
              <feColorMatrix key={name} in={`${name}-bent`} values={matrix} result={name} />,
            ])}
            <feBlend in="red" in2="green" mode="screen" result="warm" />
            <feBlend in="warm" in2="blue" mode="screen" />
          </filter>
        </svg>
      )}

      <div
        ref={lens}
        aria-hidden
        inert
        className="pointer-events-none absolute top-0 left-0"
        style={{
          opacity: 0,
          boxShadow:
            "0 calc(var(--g, 0) * 10px) calc(var(--g, 0) * 26px) -8px rgb(0 0 0 / calc(var(--g, 0) * .38)), 0 1px calc(var(--g, 0) * 4px) rgb(0 0 0 / calc(var(--g, 0) * .16))",
        }}
      >
        <span
          ref={plate}
          className={cn("absolute inset-0 rounded-[inherit]", focused && !hover && "ring-2 ring-foreground/70")}
          style={{ backgroundColor: restColor ?? "color-mix(in oklab, var(--foreground) 10%, transparent)" }}
        />
        <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
          {/* The filter adds its three colours as light, which dark text has none of. So the light theme
              bends the text in its opposite colour and turns the result over. */}
          <div ref={glass} className="absolute inset-0 overflow-hidden text-white [--flip:invert(1)] dark:text-foreground dark:[--flip:invert(0)]">
            <div
              ref={copy}
              className="absolute top-0 left-0 w-max origin-top-left text-[rgb(from_var(--foreground)_calc(255_-_r)_calc(255_-_g)_calc(255_-_b))] dark:text-foreground"
            >
              {links.map((link) => (
                <span key={link.href} className={line} style={{ height: pitch }}>
                  <span className="block leading-[1.5]">{link.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        {/* The body of the glass darkens a little toward its lower rim; light sits on two opposite corners. */}
        <span
          ref={light}
          className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_9%,transparent)]"
        >
          <span
            className="absolute inset-0 rounded-[inherit]"
            style={{
              background: "linear-gradient(180deg, color-mix(in oklab, var(--foreground) 3%, transparent), color-mix(in oklab, var(--foreground) 7%, transparent))",
              boxShadow: `inset 0 -6px 14px -8px rgb(0 0 0 / .28), inset 4px 5px 10px -7px ${lightColor}, inset -4px -5px 10px -7px ${lightColor}`,
            }}
          />
          <span
            className="absolute inset-0 rounded-[inherit] p-[1.25px]"
            style={
              {
                background: `conic-gradient(from 300deg, ${lightColor}, color-mix(in srgb, ${lightColor} 22%, transparent) 20%, color-mix(in srgb, ${lightColor} 14%, transparent) 34%, color-mix(in srgb, ${lightColor} 80%, transparent) 50%, color-mix(in srgb, ${lightColor} 14%, transparent) 66%, color-mix(in srgb, ${lightColor} 22%, transparent) 80%, ${lightColor})`,
                mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                opacity: 0.75,
              } as CSSProperties
            }
          />
        </span>
      </div>
    </nav>
  )
}
