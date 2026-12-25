"use client"

// Rebuilt from Power User Passport by vishal Bhardwaj (https://www.spottedinprod.com/vishlbhardwaj). Only the video was used.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type PassportStamp = {
  place: string
  date: string
}

export type PassportBookHandle = {
  setOpen: (open: boolean) => void
  /** Press the next stamp on the upper page, at a share across and down. */
  stamp: (x: number, y: number) => void
}

export type PassportBookProps = {
  /** Who gave it out, printed on both pages. */
  issuer: string
  surname: string
  name: string
  number: string
  /** Address of the portrait. */
  portrait: string
  /** Lines beside the portrait, up to four. */
  fields?: { label: string; value: string }[]
  /** Stamps to press on the upper page, used in turn. */
  stamps?: PassportStamp[]
  /** The sign on the cover and in the upper page. A rosette by default. */
  emblem?: ReactNode
  /** Written under the portrait, such as an SVG of a signature. */
  signature?: ReactNode
  /** Called when it has been opened or closed. */
  onOpenChange?: (open: boolean) => void
  /** How far it leans to the pointer, in degrees. */
  tilt?: number
  /** Leather of the cover. */
  coverColor?: string
  /** Stitches and the sign on the cover. */
  foilColor?: string
  /** First colour of the shimmer in the paper. */
  firstColor?: string
  /** Second colour of the shimmer. */
  secondColor?: string
  /** Third colour of the shimmer. */
  thirdColor?: string
  /** Print on the pages. */
  inkColor?: string
  /** Ink of the stamps. */
  stampColor?: string
  ref?: Ref<PassportBookHandle>
  className?: string
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

const ROSE = Array.from({ length: 12 }, (_, i) => i * 30)
/** Fine waves, as on money: many lines of one sine, each a little later. */
const LINES = Array.from({ length: 26 }, (_, n) => {
  let d = ""
  for (let i = 0; i <= 52; i++) {
    const x = (i / 52) * 260
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${(n * 7 - 4 + Math.sin(x * 0.075 + n * 0.55) * 3.4 + Math.sin(x * 0.19 - n * 0.3) * 1.5).toFixed(2)}`
  }
  return d
})
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" stitchTiles="stitch"/><feDiffuseLighting lighting-color="#fff" surfaceScale="1.1"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting></filter><rect width="180" height="180" filter="url(#n)"/></svg>')}")`

const plain = (s: string) => s.normalize("NFD").replace(/[^a-z0-9]/gi, (c) => (c === " " || c === "-" ? "<" : "")).toUpperCase()
const pad = (s: string) => s.padEnd(44, "<").slice(0, 44)

function Rosette() {
  return (
    <svg viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeWidth={1.5} className="size-full">
      {ROSE.map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <ellipse cy={-24} rx={11} ry={22} />
          <ellipse cy={-17} rx={6} ry={13} strokeWidth={0.9} />
        </g>
      ))}
      <circle r={7} strokeWidth={2} />
      <circle r={47.5} strokeWidth={0.8} />
    </svg>
  )
}

/**
 * A passport you can open. Pull the cover up, or press it: the leather swings over, the paper shimmers as
 * it leans, and every press on the upper page leaves a stamp.
 */
export function PassportBook({
  issuer,
  surname,
  name,
  number,
  portrait,
  fields = [],
  stamps = [],
  emblem = <Rosette />,
  signature,
  onOpenChange,
  tilt = 7,
  coverColor = "#20233a",
  foilColor = "#d9c08c",
  firstColor = "#c5ddf5",
  secondColor = "#f4cbe4",
  thirdColor = "#d9d2f3",
  inkColor = "#2a2740",
  stampColor = "#a4366d",
  ref,
  className,
}: PassportBookProps) {
  const still = useStill()
  const [open, setOpenState] = useState(false)
  const [marks, setMarks] = useState<(PassportStamp & { id: number; x: number; y: number; turn: number; round: boolean })[]>([])
  const root = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; from: number; on: boolean; at: number; time: number; speed: number; target: Element } | null>(null)
  const state = useRef({ open: 0, speed: 0, goal: 0, held: false, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 })
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ tilt, still })
  useEffect(() => {
    latest.current = { tilt, still }
    wake.current()
  })

  useEffect(() => {
    let frame = 0
    let last = 0
    const step = (now: number) => {
      const o = latest.current
      const s = state.current
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000)
      last = now
      if (o.still) {
        if (!s.held) s.open = s.goal
        s.x = s.y = 0
      } else
        for (let i = 0; i < 2; i++) {
          const h = dt / 2
          if (!s.held) {
            s.speed += ((s.goal - s.open) * 62 - s.speed * 11.5) * h
            s.open += s.speed * h
          }
          s.vx += ((s.tx - s.x) * 90 - s.vx * 13) * h
          s.vy += ((s.ty - s.y) * 90 - s.vy * 13) * h
          s.x += s.vx * h
          s.y += s.vy * h
        }
      const rest = s.held || (Math.abs(s.goal - s.open) < 0.0005 && Math.abs(s.speed) < 0.003)
      const calm = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) < 0.004
      if (rest && !s.held) s.open = s.goal
      const p = s.open
      const lift = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI)
      const b = book.current
      if (b) {
        b.style.transform = `translateY(${(-(1 - p) * 25).toFixed(2)}%) rotateX(${((1 - p) * 26 + lift * 9 - s.y * o.tilt).toFixed(2)}deg) rotateY(${(s.x * o.tilt).toFixed(2)}deg)`
        b.style.setProperty("--turn", `${(Math.min(1.02, Math.max(0, p)) * 180).toFixed(2)}deg`)
        b.style.setProperty("--shine", `${(50 + s.x * 26 + s.y * 14 + (1 - p) * 60).toFixed(1)}%`)
        // The leaf is in shade while it stands, and shades the page below it.
        b.style.setProperty("--shade", `${(lift * 0.42).toFixed(3)}`)
        b.style.setProperty("--under", `${(Math.max(0, 1 - p * 1.5) * 0.5).toFixed(3)}`)
        b.style.setProperty("--gleam", `${(30 + s.x * 40 + p * 60).toFixed(1)}%`)
      }
      frame = rest && calm ? 0 : requestAnimationFrame(step)
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    wake.current()
    return () => {
      cancelAnimationFrame(frame)
      wake.current = () => {}
    }
  }, [])

  const setOpen = useCallback(
    (next: boolean) => {
      state.current.held = false
      state.current.goal = next ? 1 : 0
      wake.current()
      setOpenState((was) => {
        if (was !== next) queueMicrotask(() => onOpenChange?.(next))
        return next
      })
    },
    [onOpenChange],
  )
  const stamp = useCallback(
    (x: number, y: number) => {
      if (!stamps.length) return
      setMarks((all) => {
        const n = all.length ? all[all.length - 1].id + 1 : 0
        // The page holds nine. After that the oldest one fades out.
        return [...all.slice(-8), { ...stamps[n % stamps.length], id: n, x: Math.min(0.87, Math.max(0.15, x)), y: Math.min(0.8, Math.max(0.2, y)), turn: ((n * 47) % 34) - 17, round: n % 2 === 0 }]
      })
      if (!latest.current.still) {
        state.current.vy -= 2.2
        wake.current()
      }
    },
    [stamps],
  )
  useImperativeHandle(ref, () => ({ setOpen, stamp }), [setOpen, stamp])

  const lean = (e: PointerEvent) => {
    if (e.pointerType === "touch" && !drag.current) return
    const r = root.current!.getBoundingClientRect()
    state.current.tx = ((e.clientX - r.left) / r.width) * 2 - 1
    state.current.ty = ((e.clientY - r.top) / r.height) * 2 - 1
    wake.current()
  }
  const down = (e: PointerEvent) => {
    if (e.button || drag.current) return
    state.current.held = false
    drag.current = { id: e.pointerId, y: e.clientY, from: state.current.open, on: false, at: e.clientY, time: e.timeStamp, speed: 0, target: e.target as Element }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    lean(e)
    const d = drag.current
    if (d?.id !== e.pointerId) return
    if (!d.on && Math.abs(e.clientY - d.y) < 6) return
    d.on = true
    d.speed = d.speed * 0.5 + ((e.clientY - d.at) / Math.max(1, e.timeStamp - d.time)) * 0.5
    d.at = e.clientY
    d.time = e.timeStamp
    const s = state.current
    s.held = true
    s.speed = 0
    s.open = Math.min(1, Math.max(0, d.from - (e.clientY - d.y) / (book.current!.offsetHeight * 0.72)))
    wake.current()
  }
  const up = (e: PointerEvent, cancel = false) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (d.on) return setOpen(state.current.open - d.speed * 0.45 > 0.5)
    if (cancel) return
    if (!open) return setOpen(true)
    if (!page.current?.contains(d.target)) return setOpen(false)
    // The page may lean, so the place is read from its own corners.
    const r = page.current.getBoundingClientRect()
    stamp((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }

  const paper = "bg-[linear-gradient(102deg,var(--one),var(--three)_22%,var(--two)_42%,var(--three)_60%,var(--one)_80%,var(--two))] [background-position:var(--shine)_0] [background-size:230%_100%]"
  const print = (
    <svg aria-hidden viewBox="0 0 260 170" preserveAspectRatio="none" fill="none" stroke="var(--ink)" strokeWidth={0.35} className="absolute inset-0 size-full opacity-[.3]">
      {LINES.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  )
  const leather = <span aria-hidden className="absolute inset-0 opacity-45 mix-blend-soft-light" style={{ backgroundImage: GRAIN, backgroundSize: "9em" }} />

  return (
    <div
      ref={root}
      onPointerMove={lean}
      onPointerLeave={() => {
        state.current.tx = state.current.ty = 0
        wake.current()
      }}
      className={cn("grid place-items-center text-[14px] select-none [container-type:size] [perspective:1100px]", className)}
      style={{ "--cover": coverColor, "--foil": foilColor, "--one": firstColor, "--two": secondColor, "--three": thirdColor, "--ink": inkColor, "--stamp": stampColor } as CSSProperties}
    >
      <div
        ref={book}
        role="group"
        aria-label={`Passport of ${name} ${surname}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => up(e, true)}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation()
            setOpen(false)
          }
        }}
        className="relative h-[34em] w-[25em] cursor-pointer touch-none text-[min(2.6cqh,3.35cqw)] text-(--ink) [transform-style:preserve-3d]"
        style={{ transform: "translateY(-25%) rotateX(26deg)", "--turn": "0deg", "--shine": "110%", "--shade": 0, "--under": 0.5, "--gleam": "30%" } as CSSProperties}
      >
        {/* The page with the portrait, on the back cover */}
        <div className="absolute inset-x-0 top-1/2 h-1/2 rounded-b-[1.1em] bg-(--cover) shadow-[0_2.2em_3.4em_-1.4em_rgb(0_0_0/.45),0_.3em_.8em_rgb(0_0_0/.18)]">
          <div inert={!open} className={cn("absolute inset-x-[.22em] top-0 bottom-[.22em] overflow-clip rounded-b-[.95em]", paper)}>
            {print}
            <div className="relative flex h-full flex-col px-[1.5em] pt-[1.1em] pb-[1em] font-mono leading-tight">
              <div className="flex justify-between border-b border-(--ink)/35 pb-[.55em] text-[.72em] font-medium tracking-[.06em] uppercase">
                <span>{issuer}</span>
                <span>{number}</span>
              </div>
              <div className="mt-[.95em] flex min-h-0 flex-1 gap-[1.35em]">
                <div className="w-[6em] shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={portrait} alt={`${name} ${surname}`} draggable={false} className="h-[7.3em] w-full rounded-[.35em] object-cover" />
                  <div className="-mt-[.7em] h-[2.4em] text-(--ink)">{signature}</div>
                </div>
                <dl className="grid flex-1 grid-cols-2 content-start gap-x-[1em] gap-y-[.36em]">
                  {[{ label: "Surname", value: surname, wide: true }, { label: "Name", value: name, wide: true }, ...fields.slice(0, 4).map((f) => ({ ...f, wide: false }))].map((f) => (
                    <div key={f.label} className={cn("min-w-0 border-b border-(--ink)/25 pb-[.22em]", f.wide && "col-span-2")}>
                      <dt className="text-[.5em] tracking-[.08em] uppercase opacity-65">{f.label}</dt>
                      <dd className="mt-[.12em] truncate text-[.8em] font-semibold uppercase">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p aria-hidden className="text-[.82em] leading-[1.45] tracking-[.015em] whitespace-nowrap">
                {pad(`P<${plain(issuer).slice(0, 3)}${plain(surname)}<<${plain(name)}`)}
                <br />
                {pad(`${plain(number)}<${fields.map((f) => plain(f.value)).join("<")}`)}
              </p>
            </div>
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(rgb(20_16_40),transparent_85%)] opacity-(--under)" />
            <span aria-hidden className="absolute inset-x-0 top-0 h-[1.4em] bg-[linear-gradient(rgb(20_16_40/.28),transparent)]" />
          </div>
        </div>

        {/* The leaf: leather on one side, the page for stamps on the other */}
        <div className="absolute inset-x-0 top-1/2 h-1/2 origin-top [transform:rotateX(var(--turn))] [transform-style:preserve-3d]">
          <div className="absolute inset-0 overflow-clip rounded-b-[1.1em] bg-(--cover) text-(--foil) [backface-visibility:hidden]">
            {leather}
            <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_20%,rgb(255_255_255/.17)_42%,transparent_62%)] [background-position:var(--gleam)_0] [background-size:260%_100%]" />
            <span aria-hidden className="absolute inset-x-0 top-0 h-[1.5em] bg-[linear-gradient(rgb(0_0_0/.4),rgb(255_255_255/.08)_70%,transparent)]" />
            <span aria-hidden className="absolute inset-[.85em] rounded-[.55em] border-[.11em] border-dashed border-(--foil)/80" />
            <button
              type="button"
              aria-expanded={open}
              aria-label="Open the passport"
              inert={open}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return
                e.preventDefault()
                setOpen(true)
              }}
              className="absolute inset-0 grid cursor-pointer place-items-center rounded-b-[1.1em] outline-offset-4 outline-ring focus-visible:outline-2"
            >
              <span className="size-[5.6em] drop-shadow-[0_.06em_0_rgb(0_0_0/.6)]">{emblem}</span>
            </button>
            <span aria-hidden className="absolute inset-0 bg-black opacity-(--shade)" />
          </div>
          <div className="absolute inset-0 rounded-t-[1.1em] bg-(--cover) [backface-visibility:hidden] [transform:rotateX(180deg)]">
            <div ref={page} className={cn("absolute inset-x-[.22em] top-[.22em] bottom-0 overflow-clip rounded-t-[.95em]", paper)}>
              {print}
              <span aria-hidden className="absolute top-1/2 left-1/2 size-[9.4em] -translate-1/2 opacity-40">{emblem}</span>
              <span className="absolute top-1/2 left-[1.5em] font-mono text-[1.15em] tracking-[.06em] [transform:translate(-50%,-50%)_translateX(.4em)_rotate(-90deg)]">{number}</span>
              {marks.map((m) => (
                <span key={m.id} aria-hidden className="absolute size-0 mix-blend-multiply" style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}>
                  <span
                    className={cn("absolute grid -translate-1/2 animate-[passport-stamp_.34s_cubic-bezier(.3,1.5,.5,1)_both] place-content-center border-[.16em] border-double border-(--stamp) text-center font-mono leading-[1.15] font-bold whitespace-nowrap text-(--stamp) uppercase opacity-80 motion-reduce:animate-none", m.round ? "size-[5.6em] rounded-full" : "h-[3.7em] rounded-[.4em] px-[.9em]")}
                    style={{ rotate: `${m.turn}deg` }}
                  >
                    <span className="text-[.74em]">{m.place}</span>
                    <span className="text-[.6em] opacity-85">{m.date}</span>
                  </span>
                </span>
              ))}
              {stamps.length > 0 && (
                <button
                  type="button"
                  inert={!open}
                  aria-label="Stamp this page"
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return
                    e.preventDefault()
                    stamp(0.25 + ((marks.length * 0.37) % 0.6), 0.3 + ((marks.length * 0.23) % 0.45))
                  }}
                  className="absolute inset-0 cursor-pointer rounded-t-[.95em] outline-ring focus-visible:outline-2 focus-visible:-outline-offset-4"
                />
              )}
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-black opacity-(--shade)" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.4em] bg-[linear-gradient(transparent,rgb(20_16_40/.24))]" />
            </div>
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {open ? (marks.length ? `${marks.length} stamps` : "Open") : "Closed"}
      </span>
      <style>{"@keyframes passport-stamp{from{opacity:0;scale:1.9}}"}</style>
    </div>
  )
}
