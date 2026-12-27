"use client"

/* eslint-disable @next/next/no-img-element */
import { type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type CrowdFace = {
  id: string
  name: string
  src?: string
  /** Behind the letters when there is no photo. */
  color?: string
}

export type FaceCrowdProps = {
  /** Add one to the list and it falls into the crowd. */
  people: CrowdFace[]
  /** Colour of the shape that holds everybody. */
  color?: string
  /** Largest size of a face, in px. All get smaller when the room is full. */
  size?: number
  /** Space between the faces, in px. */
  gap?: number
  onSelect?: (person: CrowdFace) => void
  className?: string
}

type Body = { x: number; y: number; vx: number; vy: number; grow: number; el: HTMLElement | null }

/** Corners of the smallest shape around all points. */
function hull(points: { x: number; y: number }[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (sorted.length < 3) return sorted
  const half = (list: typeof sorted) => {
    const out: typeof sorted = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]]
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

/** People arrive one by one, find a place, and the shape around them stretches to take them in. */
export function FaceCrowd({ people, color = "#4f8cff", size = 58, gap = 3, onSelect, className }: FaceCrowdProps) {
  const root = useRef<HTMLDivElement>(null)
  const skin = useRef<SVGPathElement>(null)
  const bodies = useRef(new Map<string, Body>())
  const look = useRef({ people, size, gap })
  const wake = useRef(() => {})
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const grab = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null)
  const [named, setNamed] = useState<string | null>(null)

  useEffect(() => {
    look.current = { people, size, gap }
    wake.current()
  }, [people, size, gap])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0
    let last = 0
    let zoom = 1
    let rest = 0
    const paint = (time: number) => {
      frame = 0
      const dt = Math.min(0.032, last ? (time - last) / 1000 : 1 / 60)
      last = time
      const { people, size, gap } = look.current
      const W = el.clientWidth
      const H = el.clientHeight
      const all = bodies.current
      for (const key of [...all.keys()]) if (!people.some((p) => p.id === key)) all.delete(key)
      // Radius of the crowd once it is packed.
      const reach = ((size + gap) * Math.sqrt(all.size / 0.74)) / 2
      people.forEach((p, i) => {
        if (all.has(p.id)) return
        // New people come in at the edge of the crowd, always on another side.
        const a = i * 2.4
        const far = people.length > all.size + 3 || !all.size ? (i ? 20 + 36 * Math.sqrt(i) : 0) : reach + size * 0.6
        all.set(p.id, { x: Math.cos(a) * far, y: Math.sin(a) * far, vx: 0, vy: 0, grow: 0, el: el.querySelector(`[data-face="${CSS.escape(p.id)}"]`) })
      })
      const list = people.map((p) => all.get(p.id)!)
      const held = grab.current && all.get(grab.current.id)
      // Room for everybody: the packing fills about four fifths of a circle.
      const need = (size + gap) * Math.sqrt(list.length / 0.74) + size * 0.5
      const goal = Math.min(1, (Math.min(W, H) - 8) / need)
      zoom += (goal - zoom) * (calm ? 1 : 1 - Math.exp(-dt * 5))
      let busy = Math.abs(goal - zoom)
      const steps = calm ? 200 : 2
      for (let s = 0; s < steps; s++) {
        const h = calm ? 0.02 : dt / 2
        for (const b of list) {
          b.grow = calm ? 1 : Math.min(1, b.grow + h * 3.4)
          b.vx += (-b.x * 26 - b.vx * 7.5) * h
          b.vy += (-b.y * 26 - b.vy * 7.5) * h
          if (pointer.current && !held) {
            // The crowd makes room for the pointer, but not so much that you cannot press a face.
            const dx = b.x - pointer.current.x / zoom
            const dy = b.y - pointer.current.y / zoom
            const d = Math.hypot(dx, dy) || 1
            const push = Math.max(0, 1 - Math.abs(d - size * 1.15) / (size * 0.75)) * 900
            b.vx += (dx / d) * push * h
            b.vy += (dy / d) * push * h
          }
          b.x += b.vx * h
          b.y += b.vy * h
        }
        if (held && grab.current) {
          held.vx = (grab.current.x / zoom - held.x) * 18
          held.vy = (grab.current.y / zoom - held.y) * 18
          held.x = grab.current.x / zoom
          held.y = grab.current.y / zoom
        }
        for (let pass = 0; pass < 3; pass++)
          for (let i = 0; i < list.length; i++)
            for (let j = i + 1; j < list.length; j++) {
              const [a, b] = [list[i], list[j]]
              const dx = b.x - a.x || 0.01
              const dy = b.y - a.y
              const d = Math.hypot(dx, dy)
              const want = (size + gap) * (0.25 + 0.75 * ((a.grow + b.grow) / 2))
              if (d >= want) continue
              const k = ((want - d) / d) * 0.5 * 0.7
              const [ma, mb] = [a === held ? 0 : b === held ? 2 : 1, b === held ? 0 : a === held ? 2 : 1]
              a.x -= dx * k * ma
              a.y -= dy * k * ma
              b.x += dx * k * mb
              b.y += dy * k * mb
              const rub = 0.06 / steps
              a.vx -= dx * k * rub * 60
              a.vy -= dy * k * rub * 60
              b.vx += dx * k * rub * 60
              b.vy += dy * k * rub * 60
            }
      }
      for (const b of list) {
        busy += (Math.hypot(b.vx, b.vy) * 0.01) / list.length + (1 - b.grow)
        const pop = b.grow * (1 + 0.35 * Math.sin(b.grow * Math.PI) * (1 - b.grow))
        if (b.el) b.el.style.transform = `translate(${(W / 2 + b.x * zoom).toFixed(2)}px, ${(H / 2 + b.y * zoom).toFixed(2)}px) translate(-50%, -50%) scale(${(zoom * pop).toFixed(4)})`
      }
      // The line is as thick as a face, so the shape has round corners by itself.
      const lean = (b: Body) => 0.55 + 0.45 * Math.min(1, b.grow * 1.2)
      const corners = hull(list.map((b) => ({ x: W / 2 + b.x * zoom * lean(b), y: H / 2 + b.y * zoom * lean(b) })))
      if (skin.current) {
        skin.current.setAttribute("d", corners.length ? `M${corners.map((c) => `${c.x.toFixed(2)} ${c.y.toFixed(2)}`).join("L")}Z` : "")
        skin.current.style.strokeWidth = `${((size + gap * 2) * zoom).toFixed(2)}px`
      }
      rest = busy < 0.02 && !pointer.current && !held ? rest + 1 : 0
      if (rest < 20 && !calm) frame = requestAnimationFrame(paint)
      else last = 0
    }
    wake.current = () => {
      rest = 0
      frame ||= requestAnimationFrame(paint)
    }
    const observer = new ResizeObserver(() => wake.current())
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      wake.current = () => {}
    }
  }, [])

  const place = (e: PointerEvent) => {
    const box = root.current!.getBoundingClientRect()
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 }
  }

  return (
    <div
      ref={root}
      role="list"
      aria-label={`${people.length} people`}
      onPointerMove={(e) => {
        const at = place(e)
        if (grab.current) {
          if (Math.hypot(at.x - grab.current.x, at.y - grab.current.y) > 3) grab.current.moved = true
          Object.assign(grab.current, at)
        }
        pointer.current = e.pointerType === "touch" ? null : at
        wake.current()
      }}
      onPointerLeave={() => {
        pointer.current = null
        setNamed(null)
        wake.current()
      }}
      className={cn("relative h-full w-full select-none", className)}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <path ref={skin} fill={color} stroke={color} strokeLinejoin="round" />
      </svg>
      {people.map((person) => (
        <div
          key={person.id}
          role="listitem"
          data-face={person.id}
          ref={(node) => {
            const body = bodies.current.get(person.id)
            if (body) body.el = node
          }}
          className={cn("absolute top-0 left-0 will-change-transform", named === person.id && "z-10")}
          style={{ width: size, height: size, transform: "scale(0)" }}
        >
          <button
            type="button"
            aria-label={person.name}
            onPointerEnter={() => setNamed(person.id)}
            onFocus={() => setNamed(person.id)}
            onBlur={() => setNamed(null)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              grab.current = { id: person.id, ...place(e), moved: false }
            }}
            onPointerUp={() => {
              if (!grab.current?.moved) onSelect?.(person)
              grab.current = null
              wake.current()
            }}
            onPointerCancel={() => (grab.current = null)}
            onClick={(e) => e.detail === 0 && onSelect?.(person)}
            className="grid size-full cursor-grab touch-none place-items-center overflow-hidden rounded-full border-2 border-white bg-muted text-[17px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing"
            style={person.src ? undefined : { background: person.color, color: "#fff" }}
          >
            {person.src ? <img src={person.src} alt="" draggable={false} className="size-full object-cover" /> : person.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </button>
          <span aria-hidden className={cn("pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 rounded-full bg-foreground px-3 py-1 text-[13px] font-medium whitespace-nowrap text-background transition-[opacity,translate,scale] duration-150", named === person.id ? "opacity-100" : "translate-y-1 scale-90 opacity-0")}>{person.name}</span>
        </div>
      ))}
    </div>
  )
}
