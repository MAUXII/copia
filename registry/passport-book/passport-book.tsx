"use client"

// Rebuilt from Power User Passport by vishal Bhardwaj (https://www.spottedinprod.com/vishlbhardwaj). Only the video was used.
import { useCallback, useEffect, useId, useImperativeHandle, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type PassportBookHandle = {
  setOpen: (open: boolean) => void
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
  /** The sign on the cover and in the upper page. A woven knot by default. */
  emblem?: ReactNode
  /** Written under the portrait, such as an SVG of a signature. */
  signature?: ReactNode
  /** Called when it has been opened or closed. */
  onOpenChange?: (open: boolean) => void
  /** How far it leans to the pointer, in degrees. */
  tilt?: number
  /** Leather of the cover. */
  coverColor?: string
  /** Stitches on the cover. The sign is a paler metal of the same colour. */
  foilColor?: string
  /** First colour of the shimmer in the paper. */
  firstColor?: string
  /** Second colour of the shimmer. */
  secondColor?: string
  /** Third colour of the shimmer, and the sign printed in the paper. */
  thirdColor?: string
  /** Print on the pages. */
  inkColor?: string
  ref?: Ref<PassportBookHandle>
  className?: string
}

/** How far the closed cover stands open, in degrees. */
const CLOSED = 27

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** The paper: groups of straight lines, and between them fine waves that cross each other. White on nothing. */
const PAPER = (() => {
  const [w, h] = [96, 52]
  let d = ""
  for (let n = 0; n < 17; n++) {
    const swell = 2.6 * Math.sin((n / 16) * Math.PI)
    for (let x = 0; x <= w; x += 4) d += `${x ? "L" : "M"}${x} ${(9 + n * 2.6 + swell * Math.sin((x / w) * Math.PI * 4 + (n % 2) * Math.PI)).toFixed(2)}`
  }
  const lines = [1, 3, 5, 7].map((y) => `M0 ${y}H${w}`).join("")
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="#fff"><path d="${lines}" stroke-width=".95" stroke-opacity=".9"/><path d="${d}" stroke-width=".7" stroke-opacity=".62" stroke-dasharray="2.4 .8"/></svg>`)}")`
})()
/** Leather: soft noise lit from one side, grey on average, so it only adds grain. */
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="4" stitchTiles="stitch"/><feDiffuseLighting lighting-color="#fff" surfaceScale="1.5"><feDistantLight azimuth="235" elevation="25"/></feDiffuseLighting></filter><rect width="220" height="220" filter="url(#n)"/></svg>')}")`

/** One ribbon that winds round and passes over and under itself, as short pieces from the lowest to the highest. */
const KNOT = (() => {
  const [turns, waves, steps, piece] = [3, 7, 504, 6]
  const at = (i: number) => {
    const t = (i / steps) * Math.PI * 2
    const far = 27 + 13.5 * Math.cos(waves * t)
    return [far * Math.cos(turns * t), far * Math.sin(turns * t)]
  }
  const line = (from: number, to: number, side: number) => {
    let d = ""
    for (let i = from; i <= to; i++) {
      const [[x, y], [a, b], [c, e]] = [at(i), at(i - 1), at(i + 1)]
      const long = Math.hypot(c - a, e - b)
      d += `${i > from ? "L" : "M"}${(x - ((e - b) / long) * side).toFixed(2)} ${(y + ((c - a) / long) * side).toFixed(2)}`
    }
    return d
  }
  return Array.from({ length: steps / piece }, (_, n) => {
    const i = n * piece
    return { high: Math.sin(waves * ((i + piece / 2) / steps) * Math.PI * 2), body: line(i - 1, i + piece + 1, 0), hatch: [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7].map((side) => line(i - 1, i + piece + 1, side)).join("") }
  }).sort((a, b) => a.high - b.high)
})()

const plain = (s: string) => s.normalize("NFD").replace(/[^a-z0-9]/gi, (c) => (c === " " || c === "-" ? "<" : "")).toUpperCase()
const pad = (s: string) => s.padEnd(64, "<").slice(0, 64)

/** The default sign: solid metal on the cover, fine lines on the paper. */
function Knot({ printed }: { printed?: boolean }) {
  const id = useId()
  return (
    <svg viewBox="-50 -50 100 100" fill="none" className="size-full overflow-visible">
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-40} y1={-26} x2={40} y2={26}>
        <stop stopColor="color-mix(in oklab, var(--foil) 42%, #6d6662)" />
        <stop offset=".45" stopColor="color-mix(in oklab, var(--foil) 14%, #e2dedb)" />
        <stop offset=".7" stopColor="color-mix(in oklab, var(--foil) 22%, #a7a09b)" />
        <stop offset="1" stopColor="color-mix(in oklab, var(--foil) 12%, #efecea)" />
      </linearGradient>
      {KNOT.map(({ body, hatch }, i) => (
        <g key={i}>
          <path d={body} strokeWidth={printed ? 8.1 : 7.6} stroke={printed ? "var(--print)" : "var(--cover)"} />
          <path d={body} strokeWidth={printed ? 7.3 : 4.3} stroke={printed ? "color-mix(in oklab, var(--three), white 38%)" : `url(#${id})`} />
          {printed && <path d={hatch} strokeWidth={0.24} stroke="var(--print)" />}
        </g>
      ))}
    </svg>
  )
}

/**
 * A passport you can open. Pull the cover up, or press it: the leather swings over your head, and the bands of
 * colour in the paper slide as it leans.
 */
export function PassportBook({
  issuer,
  surname,
  name,
  number,
  portrait,
  fields = [],
  emblem,
  signature,
  onOpenChange,
  tilt = 7,
  coverColor = "#23273f",
  foilColor = "#e0c56e",
  firstColor = "#a9cbec",
  secondColor = "#efc2e4",
  thirdColor = "#c5c0e8",
  inkColor = "#17181f",
  ref,
  className,
}: PassportBookProps) {
  const still = useStill()
  const [open, setOpenState] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; from: number; on: boolean; at: number; time: number; speed: number } | null>(null)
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
      const near = Math.min(1.02, Math.max(-0.04, p))
      const lift = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI)
      const b = book.current
      if (b) {
        b.style.transform = `translateY(${(-(1 - p) * 24).toFixed(2)}%) rotateX(${(-s.y * o.tilt).toFixed(2)}deg) rotateY(${(s.x * o.tilt).toFixed(2)}deg)`
        // Closed is not flat: the cover stands a little open, so it is nearer than the page below it.
        b.style.setProperty("--turn", `${(CLOSED + near * (180 - CLOSED)).toFixed(2)}deg`)
        b.style.setProperty("--shine", `${(100 - s.x * 30 - s.y * 14 + (1 - p) * 40).toFixed(1)}%`)
        b.style.setProperty("--shade", `${(lift * 0.5).toFixed(3)}`)
        b.style.setProperty("--under", `${(Math.max(0, 1 - p * 1.6) * 0.42).toFixed(3)}`)
        b.style.setProperty("--gleam", `${(50 + s.x * 34 + p * 60).toFixed(1)}%`)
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
  useImperativeHandle(ref, () => ({ setOpen }), [setOpen])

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
    drag.current = { id: e.pointerId, y: e.clientY, from: state.current.open, on: false, at: e.clientY, time: e.timeStamp, speed: 0 }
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
    setOpen(!open)
  }

  const lit = "linear-gradient(96deg,var(--one),var(--pale)_11%,var(--pale)_17%,var(--three)_24%,var(--two)_32%,var(--pale)_41%,var(--one)_50%,var(--pale)_61%,var(--pale)_67%,var(--three)_74%,var(--two)_82%,var(--pale)_91%,var(--one))".replaceAll("_", " ")
  const paper = { backgroundImage: `${PAPER}, ${lit}`, backgroundSize: "4.6em 2.5em, 200% 100%", backgroundPosition: "0 0, var(--shine) 0" }
  const rows = [{ label: "Surname", value: surname, wide: true }, { label: "Name", value: name, wide: true }, ...fields.slice(0, 4).map((f) => ({ ...f, wide: false }))]

  return (
    <div
      ref={root}
      onPointerMove={lean}
      onPointerLeave={() => {
        state.current.tx = state.current.ty = 0
        wake.current()
      }}
      className={cn("grid place-items-center text-[14px] select-none [container-type:size]", className)}
      style={{ "--cover": coverColor, "--foil": foilColor, "--one": firstColor, "--two": secondColor, "--three": thirdColor, "--ink": inkColor, "--pale": `color-mix(in oklab, ${firstColor} 34%, #f1f0fb)`, "--print": `color-mix(in oklab, ${thirdColor}, ${inkColor} 38%)` } as CSSProperties}
    >
      <div className="text-[min(2.7cqh,3.1cqw)] [perspective:80em]">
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
          className="relative h-[34em] w-[26.6em] cursor-pointer touch-none text-(--ink) [transform-style:preserve-3d]"
          style={{ transform: "translateY(-24%)", "--turn": `${CLOSED}deg`, "--shine": "140%", "--shade": 0, "--under": 0.42, "--gleam": "50%" } as CSSProperties}
        >
          {/* The page with the portrait */}
          <div className="absolute inset-x-0 top-1/2 h-1/2 rounded-b-[1em] shadow-[0_1.4em_3.4em_-.4em_rgb(52_48_96/.34),0_.2em_1.6em_rgb(52_48_96/.16)]">
            <div inert={!open} className="absolute inset-0 overflow-clip rounded-b-[1em] font-mono leading-none" style={paper}>
              <div className="absolute inset-x-0 top-0 flex h-[2.4em] items-end justify-between border-b-[.04em] border-(--ink)/60 px-[1.42em]">
                <span className="pb-[1em] text-[.61em] uppercase">{issuer}</span>
                <span className="pb-[1em] text-[.61em] uppercase">{number}</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portrait} alt={`${name} ${surname}`} draggable={false} className="absolute top-[3.3em] left-[1.4em] h-[6.75em] w-[6.75em] object-cover contrast-[.94] saturate-[.6]" />
              <div className="absolute top-[9.6em] left-[1.5em] h-[2.5em] w-[6.4em]">{signature}</div>
              <dl className="absolute top-[3.35em] right-[1.42em] left-[11em] grid grid-cols-[51%_49%]">
                {rows.map((f, i) => (
                  <div key={f.label} className={cn("h-[2.46em] min-w-0", f.wide && "col-span-2", i < rows.length - 2 && "border-b-[.04em] border-(--ink)/60")}>
                    <dt className="pt-[.75em] text-[.44em] uppercase opacity-70">{f.label}</dt>
                    <dd className="mt-[.38em] truncate text-[.7em] leading-[1.2] uppercase">{f.value}</dd>
                  </div>
                ))}
              </dl>
              <p aria-hidden className="absolute bottom-[1.1em] left-[2.3em] text-[.617em] leading-[1.75] whitespace-pre">
                {pad(`P<${plain(issuer).slice(0, 3)}${plain(surname)}<<${plain(name)}`)}
                <br />
                {pad(`${plain(number)}<<<<${fields.map((f) => plain(f.value)).join("<<")}`)}
              </p>
              <span aria-hidden className="absolute inset-x-0 top-0 h-[1.1em] bg-[linear-gradient(rgb(40_36_80/.17),transparent)]" />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(rgb(30_26_60),rgb(30_26_60/.35))] opacity-(--under)" />
            </div>
          </div>

          {/* The leaf: leather on one side, paper on the other */}
          <div className="absolute inset-x-0 top-1/2 h-1/2 origin-top [transform:rotateX(var(--turn))] [transform-style:preserve-3d]">
            <div className="absolute inset-0 overflow-clip rounded-b-[1em] bg-(--cover) [backface-visibility:hidden]">
              <span aria-hidden className="absolute inset-0 opacity-90 mix-blend-soft-light" style={{ backgroundImage: GRAIN, backgroundSize: "9em" }} />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(104deg,transparent_36%,rgb(214_220_255/.12)_50%,rgb(214_220_255/.05)_60%,transparent_68%)] [background-position:var(--gleam)_0] [background-size:220%_100%]" />
              <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_130%_at_50%_30%,transparent_52%,rgb(0_0_0/.34)),linear-gradient(rgb(0_0_0/.26),transparent_5%)]" />
              <svg aria-hidden viewBox="0 0 266 170" fill="none" strokeLinecap="round" className="absolute inset-0 size-full">
                <path d="M7.5 7.5H258.5V158Q258.5 162.5 254 162.500H12Q7.5 162.5 7.5 158Z" stroke="black" strokeOpacity=".5" strokeWidth={2.1} />
                <path d="M7.5 8H258.5V158.500Q258.5 163 254 163H12Q7.5 163 7.5 158.500Z" stroke="black" strokeOpacity=".5" strokeWidth={1.2} strokeDasharray="3.1 2.5" />
                <path d="M7.5 7.5H258.5V158Q258.5 162.5 254 162.500H12Q7.5 162.5 7.5 158Z" stroke="var(--foil)" strokeWidth={1.05} strokeDasharray="3.1 2.5" />
              </svg>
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
                className="absolute inset-0 grid cursor-pointer place-items-center rounded-b-[1em] text-(--foil) outline-offset-4 outline-ring focus-visible:outline-2"
              >
                <span className="size-[4.7em] drop-shadow-[0_.05em_.03em_rgb(0_0_0/.55)]">{emblem ?? <Knot />}</span>
              </button>
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-black opacity-(--shade)" />
            </div>
            <div className="absolute inset-0 rounded-t-[1em] shadow-[0_-.2em_3em_rgb(52_48_96/.2)] [backface-visibility:hidden] [transform:rotateX(180deg)]">
              <div className="absolute inset-0 overflow-clip rounded-t-[1em]" style={paper}>
                <span aria-hidden className="absolute top-[44%] left-[52%] size-[8.6em] -translate-1/2 text-(--print)">{emblem ?? <Knot printed />}</span>
                <span className="absolute top-1/2 left-[2.3em] font-mono leading-none [transform:translate(-50%,-50%)_rotate(-90deg)]"><span className="text-[1.56em]">{number}</span></span>
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-[1.3em] border-b-[.05em] border-(--ink)/45 bg-[linear-gradient(transparent,rgb(40_36_80/.13))]" />
                <span aria-hidden className="absolute inset-0 bg-[rgb(70_72_96)] opacity-(--shade)" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {open ? "Open" : "Closed"}
      </span>
    </div>
  )
}
