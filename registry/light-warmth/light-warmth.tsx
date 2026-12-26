"use client"

import { Power, SunDim } from "lucide-react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type LightValue = { kelvin: number; brightness: number; on: boolean }

export type LightWarmthProps = {
  label: string
  value?: LightValue
  defaultValue?: LightValue
  onValueChange?: (value: LightValue) => void
  /** Which side is open. */
  open?: "warmth" | "brightness"
  onOpenChange?: (open: "warmth" | "brightness") => void
  /** Coldest and warmest, in kelvin. The left end is cold. */
  cold?: number
  warm?: number
  coldColor?: string
  warmColor?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))

/** A number whose digits roll when they change. */
function Digits({ text }: { text: string }) {
  return (
    <span className="inline-flex leading-[1.2] tabular-nums" aria-hidden>
      {[...text].map((c, i) => {
        const digit = c >= "0" && c <= "9"
        return digit ? (
          <span key={text.length - i} className="relative inline-block h-[1.2em] w-[0.62em] overflow-hidden leading-[1.2]">
            <motion.span className="absolute inset-x-0 top-0 text-center" initial={false} animate={{ y: `${-Number(c) * 1.2}em` }} transition={{ type: "spring", stiffness: 1100, damping: 62 }}>
              {"0123456789".split("").map((d) => <span key={d} className="block h-[1.2em]">{d}</span>)}
            </motion.span>
          </span>
        ) : (
          <span key={`s${text.length - i}`} className="whitespace-pre">{c}</span>
        )
      })}
    </span>
  )
}

/** The warmth of a lamp, painted with the light that it gives. Push the handle against the end and it bends like the wall. */
export function LightWarmth({ label, value, defaultValue = { kelvin: 2600, brightness: 40, on: true }, onValueChange, open, onOpenChange, cold = 6500, warm = 1000, coldColor = "#a9c1ff", warmColor = "#ff3d1f", className }: LightWarmthProps) {
  const [own, setOwn] = useState(defaultValue)
  const [ownOpen, setOwnOpen] = useState<"warmth" | "brightness">("warmth")
  const now = value ?? own
  const side = open ?? ownOpen
  const calm = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const held = useRef(false)
  const warmth = side === "warmth"
  // Colour follows 1/K, as the eye does.
  const part = warmth ? clamp((1 / now.kelvin - 1 / cold) / (1 / warm - 1 / cold)) : now.brightness / 100
  const x = useMotionValue(part)
  const bend = useMotionValue(0)
  const left = useTransform(x, (n) => `calc(18px + ${n} * (100% - 36px))`)
  const arc = useTransform(bend, (b) => `M${6 - b * 3} 2 Q${6 + b * 5} 12 ${6 - b * 3} 22`)
  const fill = useTransform(x, (n) => `calc(26px + ${n} * (100% - 36px))`)

  useEffect(() => {
    const run = held.current || calm ? undefined : animate(x, part, SPRING)
    if (!run) x.set(part)
    return () => run?.stop()
  }, [part, side, calm, x])

  const change = (next: Partial<LightValue>) => {
    const all = { ...now, ...next }
    setOwn(all)
    onValueChange?.(all)
  }
  const put = (n: number) => {
    const c = clamp(n)
    if (warmth) change({ kelvin: Math.round(1 / (1 / cold + c * (1 / warm - 1 / cold)) / 50) * 50, on: true })
    else change({ brightness: Math.round(c * 100), on: c > 0 })
  }
  const drag = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect()
    const n = (e.clientX - box.left - 18) / (box.width - 36)
    // Past the end the value stays and the handle takes the round shape of the wall.
    bend.set(n > 1 ? clamp((n - 1) * 9) : n < 0 ? -clamp(-n * 9) : 0)
    put(n)
  }
  const drop = () => {
    held.current = false
    animate(bend, 0, SPRING)
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[e.key]
    if (by) {
      e.preventDefault()
      const big = e.shiftKey ? 5 : 1
      if (warmth) change({ kelvin: Math.round(clamp(now.kelvin - Math.sign(by) * 50 * big, warm, cold)), on: true })
      else put(part + by * big)
    }
    if (e.key === "Home") put(0)
    if (e.key === "End") put(1)
  }
  const swap = () => {
    const next = warmth ? "brightness" : "warmth"
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const light = (n: number) => (n < 0.5 ? `color-mix(in oklab, ${coldColor}, white ${n * 200}%)` : `color-mix(in oklab, white, ${warmColor} ${(n - 0.5) * 200}%)`)
  const lamp = clamp((1 / now.kelvin - 1 / cold) / (1 / warm - 1 / cold))
  const text = warmth ? `${now.kelvin} K` : `${now.brightness}%`
  const right = part < 0.55
  return (
    <div className={cn("w-full text-foreground", className)}>
      <div className="mb-2.5 flex items-center justify-between text-[15px] font-medium">
        {label}
        <button type="button" role="switch" aria-checked={now.on} aria-label={`${label} light`} onClick={() => change({ on: !now.on })} className={cn("grid size-8 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring", now.on ? "text-foreground" : "text-muted-foreground")}><Power className="size-4" strokeWidth={2.3} /></button>
      </div>
      <div className={cn("flex h-13 gap-2 transition-[filter,opacity] duration-300", !now.on && "opacity-55 saturate-50")}>
        {(["warmth", "brightness"] as const).map((kind) => {
          const on = kind === side
          return (
            <motion.div key={kind} initial={false} animate={{ flexGrow: on ? 1 : 0, flexBasis: on ? "0px" : kind === "warmth" ? "52px" : "84px" }} transition={calm ? { duration: 0 } : SPRING} className="relative h-full min-w-0 overflow-hidden rounded-[18px] bg-muted">
              {kind === "warmth" && (
                <>
                  <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(90deg in oklab, ${coldColor}, white 50%, ${warmColor})` }} />
                  <motion.span aria-hidden initial={false} animate={{ opacity: on ? 0 : 1 }} transition={{ duration: 0.2 }} className="absolute inset-0" style={{ background: light(lamp) }} />
                </>
              )}
              {on ? (
                <div
                  ref={track}
                  role="slider"
                  tabIndex={0}
                  aria-label={`${label} ${kind}`}
                  aria-valuemin={warmth ? warm : 0}
                  aria-valuemax={warmth ? cold : 100}
                  aria-valuenow={warmth ? now.kelvin : now.brightness}
                  aria-valuetext={text}
                  onKeyDown={keys}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    held.current = true
                    drag(e)
                  }}
                  onPointerMove={(e) => held.current && drag(e)}
                  onPointerUp={drop}
                  onPointerCancel={drop}
                  className={cn("absolute inset-0 cursor-ew-resize touch-none rounded-[18px] outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset", warmth ? "text-black" : "text-foreground")}
                >
                  {!warmth && <motion.span aria-hidden className="absolute inset-y-0 left-0 rounded-[18px] bg-foreground/20" style={{ width: fill }} />}
                  <motion.span aria-hidden className="absolute top-1/2 h-6 w-3 -translate-1/2" style={{ left }}>
                    <svg viewBox="0 0 12 24" className="size-full overflow-visible"><motion.path d={arc} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                  </motion.span>
                  {/* The number walks with the handle, on the side that has room. */}
                  <motion.span className="absolute top-1/2 -translate-y-1/2 text-[15px] font-semibold" style={{ left }}>
                    <motion.span initial={false} animate={{ x: right ? "14px" : "calc(-100% - 14px)" }} transition={calm ? { duration: 0 } : SPRING} className="block"><Digits text={text} /></motion.span>
                  </motion.span>
                </div>
              ) : (
                <button type="button" onClick={swap} aria-label={kind === "warmth" ? `Set the warmth, now ${now.kelvin} K` : `Set the brightness, now ${now.brightness}%`} className="absolute inset-0 flex cursor-pointer items-center justify-center gap-1.5 rounded-[18px] text-[14px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset">
                  {kind === "brightness" && <><SunDim className="size-4.5" />{now.brightness}%</>}
                </button>
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
