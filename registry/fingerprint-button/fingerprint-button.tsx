"use client"

import { type ComponentProps, type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type FingerprintButtonProps = Omit<ComponentProps<"button">, "color"> & {
  color?: string
  textColor?: string
  /** How far it sinks, in px. */
  depth?: number
  /** How well the prints show, 0 to 1. */
  smudge?: number
  /** Seconds until a print is gone. 0 keeps it. */
  fade?: number
}

type Print = { x: number; y: number; turn: number; seed: number; born: number }

const noise = (n: number) => {
  const s = Math.sin(n * 91.7 + 4.1) * 43758.5453
  return s - Math.floor(s)
}
/** One finger: ridges that loop around a core, broken by pores and dry spots. Drawn once for each print. */
function finger(seed: number, dpr: number) {
  const sheet = document.createElement("canvas")
  const [w, h] = [58, 74]
  sheet.width = w * dpr
  sheet.height = h * dpr
  const pen = sheet.getContext("2d")!
  pen.scale(dpr, dpr)
  pen.translate(w / 2, h / 2)
  pen.lineWidth = 1.05
  pen.lineCap = "round"
  const lean = (noise(seed) - 0.5) * 0.7
  for (let r = 1; r < 26; r++) {
    const size = r * 1.95
    pen.strokeStyle = `rgb(255 255 255 / ${0.75 + noise(seed + r) * 0.25})`
    pen.setLineDash([6 + noise(r + seed) * 16, 0.6 + noise(r * 3 + seed) * 1.4, 3 + noise(r * 7) * 9, 0.8])
    pen.lineDashOffset = noise(r * 5 + seed) * 20
    pen.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2
      const wave = Math.sin(a * 2 + seed) * 0.05 + Math.sin(a * 3 - r * 0.16 + seed * 2) * 0.035
      // The ridges are pulled down, as in a loop print.
      const drop = Math.max(0, Math.sin(a)) ** 2 * size * 0.55
      const x = Math.cos(a) * size * (0.72 + wave) + drop * lean
      const y = Math.sin(a) * size * (0.86 + wave) + drop - 7
      if (i) pen.lineTo(x, y)
      else pen.moveTo(x, y)
    }
    pen.stroke()
  }
  // Skin first touches in the middle, so the edge is soft, and the oil leaves a haze.
  pen.setLineDash([])
  pen.globalCompositeOperation = "destination-in"
  const soft = pen.createRadialGradient(0, 0, 4, 0, 0, 36)
  soft.addColorStop(0, "rgb(0 0 0 / 1)")
  soft.addColorStop(0.62, "rgb(0 0 0 / 0.85)")
  soft.addColorStop(1, "rgb(0 0 0 / 0)")
  pen.fillStyle = soft
  pen.save()
  pen.scale(0.78, 1)
  pen.fillRect(-60, -60, 120, 120)
  pen.restore()
  pen.globalCompositeOperation = "destination-over"
  const oil = pen.createRadialGradient(0, 0, 2, 0, 0, 30)
  oil.addColorStop(0, "rgb(255 255 255 / 0.24)")
  oil.addColorStop(0.75, "rgb(255 255 255 / 0.13)")
  oil.addColorStop(1, "rgb(255 255 255 / 0)")
  pen.scale(0.74, 1)
  pen.fillStyle = oil
  pen.beginPath()
  pen.arc(0, 0, 31, 0, Math.PI * 2)
  pen.fill()
  return sheet
}

/** A key of glossy plastic. It sinks where you press it, and keeps your fingerprint for a while. */
export function FingerprintButton({ children, color = "#6d2be0", textColor = "#ffffff", depth = 6, smudge = 0.5, fade = 14, className, style, onPointerDown, onKeyDown, onKeyUp, onBlur, ...props }: FingerprintButtonProps) {
  const [down, setDown] = useState(false)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const glass = useRef<HTMLCanvasElement>(null)
  const prints = useRef<Print[]>([])
  const wake = useRef(() => {})
  const look = useRef({ smudge, fade })
  useEffect(() => {
    look.current = { smudge, fade }
    wake.current()
  }, [smudge, fade])

  useEffect(() => {
    const el = glass.current
    const pen = el?.getContext("2d")
    if (!el || !pen) return
    const drawn = new Map<number, HTMLCanvasElement>()
    const dpr = Math.min(2, devicePixelRatio || 1)
    let timer = 0
    const paint = () => {
      timer = 0
      const { smudge, fade } = look.current
      const now = performance.now()
      if (fade) prints.current = prints.current.filter((p) => now - p.born < fade * 1000)
      pen.setTransform(dpr, 0, 0, dpr, 0, 0)
      pen.clearRect(0, 0, el.width, el.height)
      for (const p of prints.current) {
        if (!drawn.has(p.seed)) drawn.set(p.seed, finger(p.seed, dpr))
        const age = fade ? (now - p.born) / (fade * 1000) : 0
        pen.save()
        pen.globalAlpha = smudge * (1 - age ** 2)
        pen.translate(p.x, p.y)
        pen.rotate(p.turn)
        pen.drawImage(drawn.get(p.seed)!, -29, -37, 58, 74)
        pen.restore()
      }
      // Prints fade slowly, so ten pictures a second are enough.
      if (fade && prints.current.length) timer = window.setTimeout(paint, 100)
    }
    wake.current = () => {
      clearTimeout(timer)
      paint()
    }
    const fit = () => {
      el.width = el.clientWidth * dpr
      el.height = el.clientHeight * dpr
      wake.current()
    }
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      wake.current = () => {}
    }
  }, [])

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(e)
    if (props.disabled || e.button) return
    const box = e.currentTarget.getBoundingClientRect()
    const [x, y] = [e.clientX - box.left, e.clientY - box.top]
    const seed = Math.floor(Math.random() * 999)
    prints.current = [...prints.current.slice(-4), { x, y, turn: (Math.random() - 0.5) * 0.9, seed, born: performance.now() }]
    wake.current()
    setTilt({ x: (x / box.width - 0.5) * 2, y: (y / box.height - 0.5) * 2 })
    setDown(true)
    const up = () => {
      setDown(false)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
    }
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
  }
  const mix = (with_: string, part: number) => `color-mix(in oklab, ${color}, ${with_} ${part}%)`
  return (
    <button
      type="button"
      {...props}
      onPointerDown={press}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key === " " || e.key === "Enter") {
          setTilt({ x: 0, y: 0 })
          setDown(true)
        }
      }}
      onKeyUp={(e) => (onKeyUp?.(e), setDown(false))}
      onBlur={(e) => (onBlur?.(e), setDown(false))}
      className={cn("group relative inline-block cursor-pointer touch-manipulation rounded-[18px] text-[22px] font-semibold tracking-[-0.02em] outline-none select-none disabled:cursor-default disabled:opacity-50", className)}
      style={{ color: textColor, perspective: 500, paddingBottom: depth, ...style }}
    >
      {/* The side of the key, and its shadow on the table. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 rounded-[inherit] transition-[box-shadow] duration-150" style={{ top: depth, background: mix("black", 38), boxShadow: down ? `0 1px 2px rgb(0 0 0 / 0.4)` : `0 1px 2px rgb(0 0 0 / 0.3), 0 10px 20px -8px ${mix("transparent", 45)}` }} />
      <span
        className="relative block rounded-[inherit] px-10 py-5 transition-transform group-focus-visible:outline-3 group-focus-visible:outline-offset-4 group-focus-visible:outline-ring motion-reduce:transition-none"
        style={{
          transitionDuration: down ? "60ms" : "260ms",
          transitionTimingFunction: down ? "ease-out" : "cubic-bezier(0.3, 1.9, 0.5, 1)",
          transform: down ? `translateY(${depth - 1}px) rotateX(${(-tilt.y * 3).toFixed(2)}deg) rotateY(${(tilt.x * 3).toFixed(2)}deg) scale(0.99)` : "none",
          background: `linear-gradient(${mix("white", 13)}, ${color} 55%, ${mix("black", 6)})`,
          boxShadow: `inset 0 1px 1px rgb(255 255 255 / 0.55), inset 0 0 0 1px rgb(255 255 255 / 0.14), inset 0 -10px 18px -10px rgb(255 255 255 / 0.35), inset 0 12px 20px -14px rgb(255 255 255 / 0.6)${down ? ", inset 0 3px 9px rgb(0 0 0 / 0.28)" : ""}`,
        }}
      >
        <canvas ref={glass} aria-hidden className="pointer-events-none absolute inset-0 size-full rounded-[inherit] mix-blend-screen" />
        <span className="relative" style={{ textShadow: "0 1px 1px rgb(0 0 0 / 0.28)" }}>{children}</span>
      </span>
    </button>
  )
}
