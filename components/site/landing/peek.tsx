"use client"

import { motion } from "motion/react"
import { useEffect, useId, useRef, useState } from "react"

export type Shown = { slug: string; piece: string }
type Point = { x: number; y: number }

const W = 336
const H = 210
const PAD = 130 // room around the card for the neck and the drop
const BEADS = 4

/** What somebody made, in a drop of liquid that hangs over the pointer. It comes late, leans into the turn and swings to rest. `beside`: hangs to the left and a little up, for lines with something large under them. */
export function Peek({ shown, at, beside }: { shown: Shown | null; at: React.RefObject<Point>; beside?: boolean }) {
  const goo = useId()
  const box = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const slab = useRef<SVGRectElement>(null)
  const drop = useRef<SVGCircleElement>(null)
  const beads = useRef<(SVGCircleElement | null)[]>([])
  const open = useRef(false)
  const wake = useRef(() => {})
  // The last few, so a new picture pours over the one before it.
  const [stack, setStack] = useState<Shown[]>([])
  if (shown && stack.at(-1)?.slug !== shown.slug) setStack([...stack.filter((s) => s.slug !== shown.slug).slice(-1), shown])

  useEffect(() => {
    open.current = !!shown
    wake.current()
  }, [shown])

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const body = { x: 0, y: 0, vx: 0, vy: 0, s: 0, vs: 0, r: 0, vr: 0 }
    const tip = { x: 0, y: 0 }
    let frame = 0, last = 0, side = -1
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000)
      last = now
      side = !beside && at.current.y - H - 70 < 60 ? 1 : -1
      // The drop stays clear of the name it belongs to.
      const p = { x: at.current.x, y: at.current.y + side * 24 }
      if (body.s < 0.02 && open.current) {
        // Born at the pointer.
        Object.assign(body, { x: p.x, y: p.y, vx: 0, vy: 0, r: 0, vr: 0 })
        Object.assign(tip, p)
      }
      const goal = beside ? { x: p.x - W / 2 - 138, y: p.y - 40 } : { x: Math.max(W / 2 + 12, Math.min(innerWidth - W / 2 - 12, p.x)), y: p.y + side * (H / 2 + 34) }
      if (!open.current) goal.y = p.y
      if (still) {
        Object.assign(body, { x: goal.x, y: goal.y, s: open.current ? 1 : 0, r: 0 })
        Object.assign(tip, p)
      } else {
        const h = dt / 3
        for (let i = 0; i < 3; i++) {
          body.vx += ((goal.x - body.x) * 130 - body.vx * 15) * h
          body.vy += ((goal.y - body.y) * 130 - body.vy * 15) * h
          body.x += body.vx * h
          body.y += body.vy * h
          body.vs += (((open.current ? 1 : 0) - body.s) * (open.current ? 190 : 260) - body.vs * (open.current ? 19 : 30)) * h
          body.s = Math.max(0, body.s + body.vs * h)
          // It hangs from the pointer, so it leans the way it is dragged.
          body.vr += ((Math.max(-16, Math.min(16, body.vx * 0.016)) - body.r) * 150 - body.vr * 13) * h
          body.r += body.vr * h
        }
        const k = 1 - Math.exp(-dt * 26)
        tip.x += (p.x - tip.x) * k
        tip.y += (p.y - tip.y) * k
      }
      const el = box.current!
      const s = body.s
      const speed = Math.min(1, Math.hypot(body.vx, body.vy) / 2600)
      const turn = Math.atan2(body.vy, body.vx)
      const local = (q: Point) => ({ x: q.x - body.x + W / 2 + PAD, y: q.y - body.y + H / 2 + PAD })
      el.style.transform = `translate3d(${body.x - W / 2 - PAD}px,${body.y - H / 2 - PAD}px,0)`
      el.style.visibility = s > 0.02 ? "visible" : "hidden"
      // Stretched along the way it goes, thinner across.
      const deg = (turn * 180) / Math.PI
      const shape = `rotate(${body.r}deg) rotate(${deg}deg) scale(${s * (1 + speed * 0.14)},${s * (1 - speed * 0.1)}) rotate(${-deg}deg)`
      card.current!.style.transform = shape
      slab.current!.style.transform = shape
      const end = local(tip)
      const reach = Math.hypot(end.x - W / 2 - PAD, end.y - H / 2 - PAD)
      const thin = Math.max(0, Math.min(1, 1.9 - reach / 150))
      drop.current!.setAttribute("cx", `${end.x}`)
      drop.current!.setAttribute("cy", `${end.y}`)
      drop.current!.setAttribute("r", `${8 * Math.min(1, s * 1.6)}`)
      beads.current.forEach((b, i) => {
        const t = (i + 1) / (BEADS + 1)
        // From the drop to the near edge of the card.
        const edge = beside ? H / 2 + PAD + 24 : H / 2 + PAD - side * (H / 2 - 6)
        b?.setAttribute("cx", `${end.x + (beside ? W + PAD - 14 - end.x : (W / 2 + PAD - end.x) * 0.55) * t}`)
        b?.setAttribute("cy", `${end.y + (edge - end.y) * t}`)
        b?.setAttribute("r", `${(7 + t * t * 13) * thin * Math.min(1, s)}`)
      })
      const resting = Math.abs(body.vx) + Math.abs(body.vy) + Math.abs(body.vr) + Math.abs(body.vs) < 0.4 && Math.hypot(tip.x - p.x, tip.y - p.y) < 0.3 && Math.hypot(goal.x - body.x, goal.y - body.y) < 0.3
      frame = (resting && open.current) || (!open.current && s < 0.02) ? 0 : requestAnimationFrame(step)
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const move = () => open.current && wake.current()
    addEventListener("pointermove", move, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      frame = 0
      removeEventListener("pointermove", move)
    }
  }, [at, beside])

  return (
    <div ref={box} aria-hidden className="pointer-events-none invisible fixed top-0 left-0 z-40 [--peek:#ececee] dark:[--peek:#232326]" style={{ width: W + PAD * 2, height: H + PAD * 2 }}>
      <svg className="absolute inset-0 size-full overflow-visible drop-shadow-[0_18px_30px_rgba(0,0,0,.22)]">
        <filter id={goo} filterUnits="userSpaceOnUse" x="0" y="0" width={W + PAD * 2} height={H + PAD * 2} colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="7" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
        </filter>
        <g filter={`url(#${goo})`} fill="var(--peek)">
          <rect ref={slab} x={PAD} y={PAD} width={W} height={H} rx="30" style={{ transformOrigin: `${W / 2 + PAD}px ${H / 2 + PAD}px` }} />
          <circle ref={drop} />
          {Array.from({ length: BEADS }, (_, i) => (
            <circle key={i} ref={(el) => void (beads.current[i] = el)} />
          ))}
        </g>
      </svg>
      <div ref={card} className="absolute isolate overflow-hidden rounded-[26px] bg-[var(--peek)]" style={{ left: PAD, top: PAD, width: W, height: H }}>
        {stack.map((s) => (
          <motion.div
            key={s.slug}
            className="absolute inset-0 isolate bg-[var(--peek)]"
            initial={{ clipPath: "circle(0% at 50% 108%)" }}
            animate={{ clipPath: "circle(135% at 50% 108%)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            {["", "-light"].map((suffix) => (
              <video key={suffix} src={`/previews/${s.slug}${suffix}.mp4`} poster={`/previews/${s.slug}${suffix}.webp`} autoPlay muted loop playsInline preload="none" className={suffix ? "absolute inset-0 size-full object-cover mix-blend-darken dark:hidden" : "absolute inset-0 hidden size-full object-cover mix-blend-lighten dark:block"} />
            ))}
          </motion.div>
        ))}
      </div>
    </div>
  )
}
