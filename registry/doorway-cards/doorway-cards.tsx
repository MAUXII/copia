"use client"

// Rebuilt from doorway hover states by Adrian (https://x.com/adriankuleszo/status/2128308269613736088).
import { useId, useState, type ComponentType, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

/** Drawn twice on the same 300 x 552 sheet: once as lines, once as the lit scene. */
export type DoorwayArt = {
  /** The line drawing. Strokes use `currentColor`. */
  Line: ComponentType
  /** The scene that shows on hover, filling the whole sheet. */
  Scene: ComponentType
  /** Its lamps: light on black, screened over the scene. They come on a beat after it. */
  Lamps?: ComponentType
  /** The scene's main colour, for the dot on the other cards and for your page. */
  color: string
}

export type DoorwayCard = {
  /** The heading. */
  title: string
  /** Where the card goes. */
  href: string
  /** One of the doors in this file (`townhouse`, `lift`, `theatre`) or your own. */
  art: DoorwayArt
}

export type DoorwayCardsProps = {
  /** The cards, left to right. */
  cards: DoorwayCard[]
  /** Controlled lit card. Leave out to let hover and focus decide. */
  active?: number | null
  /** Called with the card that lights up. It stays lit until another one does. */
  onActiveChange?: (index: number) => void
  /** Words at the foot of every card. */
  action?: string
  /** Colour of an unlit card. Defaults to the theme's muted surface. */
  paperColor?: string
  /** Lines and text of an unlit card. Defaults to the theme's foreground. */
  lineColor?: string
  /** Text on a lit card. */
  litTextColor?: string
  /** Classes for the row. Set its height or width here. */
  className?: string
}

const FADE = 280 // ms, measured in the clip

const STYLES = `
@keyframes doorway-lamp { 0%, 24% { opacity: 0 } 30% { opacity: .75 } 40% { opacity: .2 } 52% { opacity: .9 } 60% { opacity: .55 } 100% { opacity: 1 } }
`

/**
 * A row of doors drawn in thin lines. The one you point at or focus turns into the real place,
 * and its lamps flicker on a beat later.
 */
export function DoorwayCards({
  cards,
  active: activeProp,
  onActiveChange,
  action = "Step inside",
  paperColor,
  lineColor,
  litTextColor = "#ffffff",
  className,
}: DoorwayCardsProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState<number | null>(null)
  const active = activeProp === undefined ? own : activeProp
  const tint = active === null ? undefined : cards[active]?.art.color

  const light = (index: number) => {
    if (index === active) return
    setOwn(index)
    onActiveChange?.(index)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const links = [...event.currentTarget.querySelectorAll("a")]
    const from = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (from < 0) return
    event.preventDefault()
    links[(from + step + links.length) % links.length].focus()
  }

  const fade = `${reduce ? 0 : FADE}ms`

  return (
    <ul
      onKeyDown={onKeyDown}
      className={cn("grid auto-cols-fr grid-flow-col gap-1.5", className)}
      style={{ "--paper": paperColor, "--fade": fade } as CSSProperties}
    >
      <style href="copia-doorway-cards" precedence="medium">
        {STYLES}
      </style>
      {cards.map(({ title, href, art }, i) => {
        const lit = i === active
        return (
          <li key={title} className="min-w-0">
            <a
              href={href}
              onPointerEnter={(event) => event.pointerType !== "touch" && light(i)}
              onPointerDown={() => light(i)}
              onFocus={() => light(i)}
              className="relative isolate block aspect-[300/552] overflow-hidden rounded-[6px] bg-[var(--paper,var(--muted))] text-foreground outline-offset-2 transition-[color,background-color] duration-[var(--fade)] select-none [container-type:inline-size] focus-visible:outline-2 focus-visible:outline-ring"
              style={{ color: lit ? litTextColor : lineColor, backgroundColor: lit ? art.color : undefined }}
            >
              <Sheet className="-z-20" style={{ opacity: lit ? 0 : 1, transition: `opacity ${fade} ease-out` }}>
                <art.Line />
              </Sheet>
              <Sheet className="-z-10" style={{ opacity: lit ? 1 : 0, transition: `opacity ${fade} ease-out` }}>
                <art.Scene />
              </Sheet>
              {art.Lamps ? (
                <Sheet
                  className="-z-10 mix-blend-screen"
                  style={{
                    opacity: lit ? 1 : 0,
                    transition: `opacity ${fade} ease-out`,
                    animation: lit && !reduce ? "doorway-lamp .75s linear" : undefined,
                  }}
                >
                  <art.Lamps />
                </Sheet>
              ) : null}
              <span className="absolute top-[7.6%] left-[9.5%] text-[max(7px,3.4cqw)] leading-none tabular-nums opacity-50">
                ({String(i + 1).padStart(2, "0")})
              </span>
              <span className="absolute top-[10.6%] right-[6%] left-[9.5%] truncate text-[11.4cqw] leading-[1.2] font-medium tracking-[-0.03em]">
                {title}
              </span>
              <span
                aria-hidden
                className="absolute top-[3.4%] right-[6%] size-[4.6cqw] rounded-full bg-current transition-[background-color,opacity] duration-[var(--fade)]"
                style={{ backgroundColor: tint && `color-mix(in oklab, ${tint} 72%, currentColor)`, opacity: lit ? 0 : 1 }}
              />
              <span className="absolute inset-x-0 bottom-[3.4%] flex items-center justify-center gap-[2.6cqw] text-[max(6.5px,3.7cqw)] leading-none font-semibold tracking-[0.04em] uppercase">
                <Arrow in={lit} side={1} />
                {action}
                <Arrow in={lit} side={-1} />
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function Sheet({ children, className, style }: { children: ReactNode; className: string; style: CSSProperties }) {
  return (
    <svg viewBox="0 0 300 552" aria-hidden className={cn("absolute inset-0 size-full will-change-[opacity]", className)} style={style}>
      {children}
    </svg>
  )
}

function Arrow({ in: near, side }: { in: boolean; side: 1 | -1 }) {
  return (
    <svg
      viewBox="0 0 12 8"
      aria-hidden
      className="h-[2.5cqw] w-[3.8cqw] transition-[translate] duration-300 ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none"
      style={{ scale: `${side} 1`, translate: near ? `${side}cqw 0` : "0 0" }}
    >
      <path d="M0 3.3h6V.8L12 4 6 7.2V4.7H0z" fill="currentColor" />
    </svg>
  )
}

/* ------------------------------------------------------------------ the doors */

/** Pointed-corner panel seen from the front: four mitred edges around a face. */
function Panel({ x, y, w, h, d = 5, face, edges }: { x: number; y: number; w: number; h: number; d?: number; face: string; edges: [string, string, string, string] }) {
  const [X, Y] = [x + w, y + h]
  return (
    <>
      <path d={`M${x} ${y}H${X}L${X - d} ${y + d}H${x + d}z`} fill={edges[0]} />
      <path d={`M${X} ${y}V${Y}L${X - d} ${Y - d}V${y + d}z`} fill={edges[1]} />
      <path d={`M${X} ${Y}H${x}L${x + d} ${Y - d}H${X - d}z`} fill={edges[2]} />
      <path d={`M${x} ${Y}V${y}L${x + d} ${y + d}V${Y - d}z`} fill={edges[3]} />
      <rect x={x + d} y={y + d} width={w - 2 * d} height={h - 2 * d} fill={face} />
    </>
  )
}

function PanelLine({ x, y, w, h, d = 5 }: { x: number; y: number; w: number; h: number; d?: number }) {
  const [X, Y] = [x + w, y + h]
  return (
    <path
      d={`M${x} ${y}H${X}V${Y}H${x}zM${x + d} ${y + d}H${X - d}V${Y - d}H${x + d}zM${x} ${y}l${d} ${d}M${X} ${y}l${-d} ${d}M${x} ${Y}l${d} ${-d}M${X} ${Y}l${-d} ${-d}`}
    />
  )
}

const Lines = ({ children }: { children: ReactNode }) => (
  <g fill="none" stroke="currentColor" strokeWidth={1.15} strokeOpacity={0.72} strokeLinejoin="round">
    {children}
  </g>
)
/** Fill for a drawn part that stands in front of others. */
const PAPER = "var(--paper, var(--muted))"
const Dots = ({ d }: { d: string }) => <path d={d} strokeDasharray="1.2 3.4" strokeOpacity={0.6} />

type Stop = [offset: number, color: string, opacity?: number]
const stops = (list: Stop[]) => list.map(([o, c, a], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={a} />)
/** Gradient along a line, in sheet units. */
const Lin = ({ id, p, s }: { id: string; p: [number, number, number, number]; s: Stop[] }) => (
  <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={p[0]} y1={p[1]} x2={p[2]} y2={p[3]}>
    {stops(s)}
  </linearGradient>
)
/** Round gradient; `sy` flattens it. */
const Rad = ({ id, c, r, sy = 1, s }: { id: string; c: [number, number]; r: number; sy?: number; s: Stop[] }) => (
  <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={r} gradientTransform={`translate(${c[0]} ${c[1]}) scale(1 ${sy})`}>
    {stops(s)}
  </radialGradient>
)
const Blur = ({ id, by }: { id: string; by: number }) => (
  <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation={by} />
  </filter>
)
/** A fine film grain over everything, so large soft gradients do not look plastic. */
const Grain = ({ id }: { id: string }) => (
  <>
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" />
      <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .5 .5 0 0 -.12" />
    </filter>
    <rect width="300" height="552" filter={`url(#${id})`} opacity={0.16} style={{ mixBlendMode: "overlay" }} />
  </>
)
const useIds = () => {
  const id = useId().replace(/\W/g, "")
  return { id: (name: string) => `${id}${name}`, url: (name: string) => `url(#${id}${name})` }
}

/** Point on a circle, degrees clockwise from the right. */
const at = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`
}
/** A slice of a ring between two angles. */
const slice = (cx: number, cy: number, r0: number, r1: number, a: number, b: number) =>
  `M${at(cx, cy, r0, a)}L${at(cx, cy, r1, a)}A${r1} ${r1} 0 0 1 ${at(cx, cy, r1, b)}L${at(cx, cy, r0, b)}A${r0} ${r0} 0 0 0 ${at(cx, cy, r0, a)}z`
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

const BRASS: Stop[] = [
  [0, "#5a3b12"],
  [0.18, "#b98736"],
  [0.38, "#ffe7a6"],
  [0.52, "#d9a24a"],
  [0.78, "#8a5c1f"],
  [1, "#3f2709"],
]

/* Townhouse: an arched front door between two clipped trees, light in the fanlight. */

const FAN = range(7).map((i) => slice(150, 252, 19, 50, 180 + i * 25.7 + 2, 180 + (i + 1) * 25.7 - 2))
const TREES = [38, 262]

function TownhouseLine() {
  return (
    <Lines>
      <path d="M66 246a84 84 0 0 1 168 0M86 246a64 64 0 0 1 128 0M94 252a56 56 0 0 1 112 0z" />
      <path d="M136 158h28l-5 34h-18z" fill={PAPER} />
      {FAN.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M137 252a13 13 0 0 1 26 0" />
      <path d="M56 246h188v10H56zM66 256h22v212H66zM212 256h22v212h-22zM94 262h112v216H94zM98 266h104v212" />
      <path d="M60 456h34v22H60zM206 456h34v22h-34z" fill={PAPER} />
      <PanelLine x={108} y={278} w={36} h={86} />
      <PanelLine x={156} y={278} w={36} h={86} />
      <PanelLine x={108} y={398} w={36} h={62} />
      <PanelLine x={156} y={398} w={36} h={62} />
      <path d="M134 376h32v11h-32zM194 372a3.4 3.4 0 1 0 .1 0" />
      <Dots d="M77 268v176M223 268v176M76 246a74 74 0 0 1 58 -72M224 246a74 74 0 0 0 -58 -72" />
      {TREES.map((x) => (
        <g key={x}>
          <circle cx={x} cy={392} r={24} />
          <path d={`M${x - 2} 416v28M${x + 2} 416v28M${x - 14.6} 450h29.2l-3 28h-23.2zM${x - 17} 444h34v6h-34z`} />
          <path strokeDasharray="1.2 3.4" d={`M${x - 14} 386a16 16 0 0 1 26 -7M${x - 10} 402a18 18 0 0 0 24 0`} />
        </g>
      ))}
      <Dots d="M6 478h288" />
    </Lines>
  )
}

function TownhouseScene() {
  const { id, url } = useIds()
  const edges: [string, string, string, string] = ["#050d1c", "#28466f", "#3c6190", "#0a1730"]
  return (
    <>
      <defs>
        <Lin id={id("wall")} p={[0, 0, 0, 480]} s={[[0, "#101c30"], [0.5, "#1c3150"], [1, "#0f1c30"]]} />
        <Lin id={id("stone")} p={[66, 0, 234, 0]} s={[[0, "#2d4a70"], [0.12, "#4d719c"], [0.3, "#2b466b"], [0.7, "#233c5e"], [0.9, "#456893"], [1, "#1b2f4c"]]} />
        <Lin id={id("jambL")} p={[66, 0, 88, 0]} s={[[0, "#223a5b"], [0.25, "#5a7faa"], [0.55, "#34547d"], [1, "#0e1b2f"]]} />
        <Lin id={id("jambR")} p={[212, 0, 234, 0]} s={[[0, "#13233b"], [0.3, "#2f4d74"], [0.7, "#547aa6"], [1, "#1a2e4a"]]} />
        <Lin id={id("cornice")} p={[0, 244, 0, 258]} s={[[0, "#6d93bd"], [0.35, "#3d5f8a"], [1, "#101d32"]]} />
        <Lin id={id("door")} p={[94, 262, 206, 478]} s={[[0, "#1b3357"], [0.45, "#254673"], [1, "#0e1d36"]]} />
        <Lin id={id("face")} p={[108, 278, 192, 460]} s={[[0, "#1a3054"], [0.5, "#294b7a"], [1, "#122443"]]} />
        <Rad id={id("glass")} c={[150, 250]} r={58} s={[[0, "#fff3cf"], [0.35, "#ffd27d"], [0.75, "#ee9a3f"], [1, "#a9561c"]]} />
        <Lin id={id("brass")} p={[134, 374, 166, 388]} s={BRASS} />
        <Rad id={id("knob")} c={[192.6, 374.4]} r={5.6} s={[[0, "#fff6d6"], [0.35, "#e9b65c"], [1, "#5a3a10"]]} />
        <Lin id={id("floor")} p={[0, 478, 0, 552]} s={[[0, "#3a4353"], [0.12, "#2a3344"], [1, "#0d121c"]]} />
        <Lin id={id("pot")} p={[-16, 0, 16, 0]} s={[[0, "#2a2f38"], [0.3, "#6b7482"], [0.6, "#3a414d"], [1, "#12151b"]]} />
        <Rad id={id("leaf")} c={[-7, -9]} r={34} s={[[0, "#7da05a"], [0.35, "#456f38"], [0.75, "#1e3d22"], [1, "#0c1f14"]]} />
        <Lin id={id("shade")} p={[0, 0, 0, 552]} s={[[0, "#04070d", 0.62], [0.32, "#04070d", 0.12], [0.75, "#04070d", 0], [1, "#04070d", 0.7]]} />
        <Blur id={id("b3")} by={3} />
        <Blur id={id("b7")} by={7} />
      </defs>
      <rect width="300" height="480" fill={url("wall")} />
      {/* Courses of painted brick, every other row half a brick along. */}
      {range(34).map((row) => (
        <g key={row}>
          {range(8).map((col) => {
            const x = col * 44 - (row % 2 ? 22 : 0)
            return <rect key={col} x={x + 0.8} y={row * 14 + 0.8} width={42.4} height={12.4} rx={0.8} fill="#a9c6ea" opacity={0.022 + (((row * 7 + col * 13) % 5) / 5) * 0.045} />
          })}
          <path d={`M0 ${row * 14 + 0.8}H300`} stroke="#9fc0e8" strokeWidth={0.5} opacity={0.12} />
        </g>
      ))}
      <path d="M60 478V246a90 90 0 0 1 184 0v232z" fill="#02060d" opacity={0.6} filter={url("b7")} transform="translate(3 6)" />
      <path d="M66 250a84 84 0 0 1 168 0h-20a64 64 0 0 0-128 0z" fill={url("stone")} />
      {range(9).map((i) => (
        <path key={i} d={`M${at(150, 250, 64, 190 + i * 20)}L${at(150, 250, 84, 190 + i * 20)}`} stroke="#0c1829" strokeWidth={0.9} opacity={0.7} />
      ))}
      <path d="M67 249a83 83 0 0 1 166 0" fill="none" stroke="#9dbde0" strokeWidth={1.2} opacity={0.55} />
      <path d="M86 250a64 64 0 0 1 128 0h-8a56 56 0 0 0-112 0z" fill="#0a1526" />
      <path d="M94 252a56 56 0 0 1 112 0z" fill="#132542" />
      {FAN.map((d) => (
        <path key={d} d={d} fill={url("glass")} />
      ))}
      <path d="M137 252a13 13 0 0 1 26 0z" fill={url("glass")} />
      <path d="M95 252a55 55 0 0 1 110 0" fill="none" stroke="#5d83b0" strokeWidth={1.2} opacity={0.6} />
      <path d="M136 158h28l-5 34h-18z" fill={url("cornice")} />
      <path d="M136 158h28l-2 5h-24z" fill="#86a9d0" />
      <rect x="66" y="256" width="22" height="212" fill={url("jambL")} />
      <rect x="212" y="256" width="22" height="212" fill={url("jambR")} />
      <path d="M73 262v192M80 262v192M219 262v192M226 262v192" stroke="#08111f" strokeWidth={1.6} opacity={0.5} />
      <path d="M74.4 262v192M220.4 262v192M227.4 262v192" stroke="#9dbfe6" strokeWidth={0.7} opacity={0.5} />
      <rect x="88" y="256" width="124" height="222" fill="#050a13" />
      <rect x="94" y="262" width="112" height="216" fill={url("door")} />
      <path d="M94 262h112v12H94z" fill="#02060e" opacity={0.6} filter={url("b3")} />
      {[
        [108, 278, 36, 86],
        [156, 278, 36, 86],
        [108, 398, 36, 62],
        [156, 398, 36, 62],
      ].map(([x, y, w, h]) => (
        <g key={`${x}${y}`}>
          <Panel x={x} y={y} w={w} h={h} face={url("face")} edges={edges} />
          <path d={`M${x + 8} ${y + h - 9}V${y + 9}h7L${x + 12} ${y + h - 9}z`} fill="#cfe2fa" opacity={0.09} />
        </g>
      ))}
      <path d="M94.7 262v216" stroke="#7fa6d6" strokeWidth={0.8} opacity={0.5} />
      {/* Brass: letterbox, knocker, knob. */}
      <rect x="134" y="378" width="32" height="11" rx="1.4" fill="#02060d" opacity={0.7} filter={url("b3")} />
      <rect x="134" y="376" width="32" height="11" rx="1.4" fill={url("brass")} />
      <rect x="137" y="378.6" width="26" height="5.8" rx="0.8" fill="#6d4614" stroke="#f3cf85" strokeWidth={0.5} />
      <circle cx="150" cy="292" r="3.4" fill={url("brass")} />
      <path d="M145.6 294.5a5.4 6.8 0 1 0 8.8 0" fill="none" stroke="#e2b25d" strokeWidth={2} strokeLinecap="round" />
      <path d="M146.4 296.5a4.6 5.6 0 0 0 .8 7" fill="none" stroke="#fff0c2" strokeWidth={0.8} strokeLinecap="round" />
      <circle cx="194" cy="377.5" r="5" fill="#02060d" opacity={0.6} filter={url("b3")} />
      <circle cx="194" cy="375.5" r="4.6" fill={url("knob")} />
      <rect x="56" y="246" width="188" height="10" fill={url("cornice")} />
      <path d="M56 256h188v8H56z" fill="#02060d" opacity={0.55} filter={url("b3")} />
      <path d="M60 456h34v22H60zM206 456h34v22h-34z" fill={url("stone")} />
      <path d="M60 456.6h34M206 456.6h34" stroke="#9dbde0" strokeWidth={1} opacity={0.7} />
      {/* Step and pavement. */}
      <path d="M0 478h300v74H0z" fill={url("floor")} />
      <path d="M52 478h196l10 13H42z" fill="#76849a" />
      <path d="M42 491h216v9H42z" fill="#39445a" />
      <path d="M42 500h216l-4 8H46z" fill="#04070d" opacity={0.7} filter={url("b3")} />
      <path d="M0 522h300M70 500 40 552M150 508v44M230 500l30 52" stroke="#05080f" strokeWidth={1} opacity={0.6} />
      {TREES.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <ellipse cx="5" cy="481" rx="24" ry="4.5" fill="#02040a" opacity={0.75} filter={url("b3")} />
          <ellipse cx="7" cy="398" rx="25" ry="25" fill="#02060d" opacity={0.55} filter={url("b7")} />
          <path d="M-2.4 412h4.8v36h-4.8z" fill="#4a3520" />
          <path d="M-16 444h32l-4 38h-24z" fill={url("pot")} />
          <path d="M-17.5 443h35v7h-35z" fill={url("pot")} />
          <path d="M-17.5 443.4h35" stroke="#a7b2c2" strokeWidth={0.8} opacity={0.7} />
          <g transform="translate(0 392)">
            <circle r="24" fill={url("leaf")} />
            {range(120).map((i) => {
              // Leaves on a sunflower spiral, lighter toward the upper left.
              const r = 24.5 * Math.sqrt((i + 0.5) / 120)
              const a = i * 137.5
              const [lx, ly] = at(0, 0, r, a).split(" ").map(Number)
              const bright = Math.max(0, 1 - Math.hypot(lx + 8, ly + 10) / 32)
              return <ellipse key={i} cx={lx} cy={ly} rx={2.7} ry={1.4} transform={`rotate(${(a * 1.7) % 180} ${lx} ${ly})`} fill={bright > 0.45 ? "#a4c46c" : bright > 0.2 ? "#5b8a45" : "#1c3a22"} opacity={0.45 + bright * 0.5} />
            })}
          </g>
        </g>
      ))}
      <rect width="300" height="552" fill={url("shade")} />
      <Grain id={id("grain")} />
    </>
  )
}

function TownhouseLamps() {
  const { id, url } = useIds()
  return (
    <>
      <defs>
        <Rad id={id("halo")} c={[150, 236]} r={130} s={[[0, "#ffb75a", 0.75], [0.3, "#e8852c", 0.32], [0.65, "#8b4310", 0.1], [1, "#000", 0]]} />
        <Rad id={id("spill")} c={[150, 492]} r={120} sy={0.32} s={[[0, "#ffc677", 0.75], [0.5, "#c97a30", 0.26], [1, "#000", 0]]} />
        <Rad id={id("core")} c={[150, 244]} r={56} s={[[0, "#fff2cc", 0.95], [0.5, "#ffc566", 0.4], [1, "#000", 0]]} />
      </defs>
      <rect y="90" width="300" height="300" fill={url("halo")} />
      <path d="M94 252a56 56 0 0 1 112 0z" fill={url("core")} />
      <rect y="450" width="300" height="102" fill={url("spill")} />
      <path d="M95 477.4h110" stroke="#ffdc9a" strokeWidth={2} />
    </>
  )
}

/** A painted front door under a lit fanlight, between two clipped trees. */
export const townhouse: DoorwayArt = { Line: TownhouseLine, Scene: TownhouseScene, Lamps: TownhouseLamps, color: "#12233d" }

/* Lift: polished brass doors with a sunburst, a floor dial above, green marble around. */

const RAYS = range(9).map((i) => 270 + (i - 4) * 9.2)

/** One ray of the sunburst, cut off by its door leaf. */
const ray = (deg: number, spread: number) => `M150 470L${at(150, 470, 230, deg - spread)}L${at(150, 470, 230, deg + spread)}z`
const TICKS = range(9).map((i) => 190 + i * 20)

function LiftLine() {
  const { id, url } = useIds()
  return (
    <Lines>
      <defs>
        <clipPath id={id("doors")}>
          <path d="M92 266h116v206H92z" />
        </clipPath>
      </defs>
      <path d="M60 478V246h16v-12h148v12h16v232M70 478V256h160v222M80 478V260h140v218M92 478V266h116v212M150 266v212" />
      <path d="M100 226a50 50 0 0 1 100 0zM110 222a40 40 0 0 1 80 0z" />
      {TICKS.filter((t) => t < 351).map((t) => (
        <path key={t} d={`M${at(150, 222, 32, t)}L${at(150, 222, 37, t)}`} />
      ))}
      <path d="M150 222l20-25M150 218a4 4 0 1 0 .1 0" />
      <g clipPath={url("doors")}>
        {RAYS.map((deg) => (
          <path key={deg} d={ray(deg, 2.4)} />
        ))}
        <circle cx="150" cy="478" r="44" fill={PAPER} />
        <circle cx="150" cy="478" r="32" />
      </g>
      <path d="M252 350h16v42h-16zM260 360a4 4 0 1 0 .1 0M260 374a4 4 0 1 0 .1 0" />
      <Dots d="M65 262v210M235 262v210M86 270v202M214 270v202M20 160v300M280 160v170M280 410v60" />
      <Dots d="M6 478h288" />
    </Lines>
  )
}

/** Veins of the marble, drawn once on each side. */
const VEINS = [
  "M-6 60C30 92 22 130 58 168S40 240 66 300 34 380 58 470",
  "M20 0C44 60 78 74 96 132S130 170 170 160",
  "M306 40C262 80 280 140 246 170S268 260 238 330 270 420 244 480",
  "M210 0C196 40 236 84 214 128S160 128 140 104",
  "M0 330C18 344 30 392 60 410M300 230C284 250 262 252 240 290",
]

function LiftScene() {
  const { id, url } = useIds()
  return (
    <>
      <defs>
        <Lin id={id("wall")} p={[0, 0, 300, 480]} s={[[0, "#0a231d"], [0.45, "#15463a"], [1, "#071a16"]]} />
        <Lin id={id("frame")} p={[60, 0, 240, 0]} s={[[0, "#4b2f0d"], [0.05, "#e9bd68"], [0.09, "#8a5c20"], [0.5, "#c7923f"], [0.91, "#8a5c20"], [0.95, "#ffe2a0"], [1, "#4b2f0d"]]} />
        <Lin id={id("top")} p={[0, 232, 0, 262]} s={[[0, "#ffe9b4"], [0.3, "#c08a38"], [1, "#4a2e0c"]]} />
        <Lin id={id("leafL")} p={[92, 0, 150, 0]} s={[[0, "#6b4415"], [0.3, "#b57f33"], [0.62, "#f0c777"], [0.8, "#c8923f"], [1, "#7a4f1a"]]} />
        <Lin id={id("leafR")} p={[150, 0, 208, 0]} s={[[0, "#8a5a1e"], [0.24, "#e2b05a"], [0.42, "#ffe3a3"], [0.7, "#b27c30"], [1, "#5c390f"]]} />
        <Lin id={id("rayA")} p={[150, 470, 150, 260]} s={[[0, "#fff1c4"], [0.45, "#f0c26c"], [1, "#a87229"]]} />
        <Lin id={id("rayB")} p={[150, 470, 150, 260]} s={[[0, "#6e4413"], [1, "#3b230a"]]} />
        <Lin id={id("fall")} p={[0, 266, 0, 478]} s={[[0, "#1c0f02", 0.6], [0.2, "#1c0f02", 0.05], [0.7, "#1c0f02", 0], [1, "#1c0f02", 0.45]]} />
        <Rad id={id("dial")} c={[150, 214]} r={48} s={[[0, "#fff6dd"], [0.6, "#f3dcab"], [1, "#b98d4c"]]} />
        <Lin id={id("floor")} p={[0, 478, 0, 552]} s={[[0, "#1d5546"], [0.3, "#0f3229"], [1, "#04100d"]]} />
        <Lin id={id("mirror")} p={[0, 478, 0, 548]} s={[[0, "#e3ae57", 0.55], [0.55, "#b57f33", 0.14], [1, "#b57f33", 0]]} />
        <Lin id={id("shade")} p={[0, 0, 0, 552]} s={[[0, "#010806", 0.7], [0.3, "#010806", 0.16], [0.78, "#010806", 0], [1, "#010806", 0.6]]} />
        <Blur id={id("b1")} by={1.1} />
        <Blur id={id("b3")} by={3} />
        <Blur id={id("b7")} by={8} />
        <clipPath id={id("doors")}>
          <path d="M92 266h116v212H92z" />
        </clipPath>
      </defs>
      <rect width="300" height="480" fill={url("wall")} />
      {VEINS.map((d, i) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path d={d} stroke="#5fae95" strokeWidth={9} opacity={0.16} filter={url("b7")} />
          <path d={d} stroke="#a8e0cc" strokeWidth={i % 2 ? 0.8 : 1.4} opacity={0.32} filter={url("b1")} />
          <path d={d} stroke="#062019" strokeWidth={1.6} opacity={0.4} transform="translate(5 3)" filter={url("b1")} />
        </g>
      ))}
      <path d="M20 0v478M280 0v478M0 148h300" stroke="#03100c" strokeWidth={1.4} opacity={0.8} />
      <path d="M21.4 0v478M281.4 0v478M0 149.4h300" stroke="#8fd0ba" strokeWidth={0.7} opacity={0.35} />
      {/* The stepped surround. */}
      <path d="M56 480V242h16v-12h156v12h16v238z" fill="#010604" opacity={0.75} filter={url("b7")} transform="translate(0 5)" />
      <path d="M60 478V246h16v-12h148v12h16v232z" fill={url("frame")} />
      <path d="M60 246h16v-12h148v12h16v10H60z" fill={url("top")} />
      <path d="M70 478V256h160v222" fill="#2a1905" />
      <path d="M72 478V258h156v220" fill={url("frame")} />
      <path d="M80 478V260h140v218" fill="#160c02" />
      <path d="M82 478V262h136v216" fill={url("frame")} opacity={0.75} />
      <path d="M61 247.2h15v-12h148v12h15" fill="none" stroke="#fff4d2" strokeWidth={1} opacity={0.8} />
      {/* Floor dial. */}
      <path d="M96 228a54 54 0 0 1 108 0z" fill="#010604" opacity={0.7} filter={url("b3")} transform="translate(0 4)" />
      <path d="M100 226a50 50 0 0 1 100 0z" fill={url("top")} />
      <path d="M101 225.4a49 49 0 0 1 98 0" fill="none" stroke="#ffefc0" strokeWidth={1} />
      <path d="M108 222a42 42 0 0 1 84 0z" fill="#3a2309" />
      <path d="M110 222a40 40 0 0 1 80 0z" fill={url("dial")} />
      {TICKS.filter((t) => t < 351).map((t, i) => (
        <path key={t} d={`M${at(150, 222, i % 2 ? 33 : 30, t)}L${at(150, 222, 37, t)}`} stroke="#3a2309" strokeWidth={i % 2 ? 1 : 1.8} />
      ))}
      <path d="M149 221l22-26-19 28z" fill="#7a1710" />
      <circle cx="150" cy="222" r="4.4" fill={url("top")} />
      {/* The doors: rays rising from the threshold. */}
      <rect x="92" y="266" width="58" height="212" fill={url("leafL")} />
      <rect x="150" y="266" width="58" height="212" fill={url("leafR")} />
      <g clipPath={url("doors")}>
        {RAYS.map((deg) => (
          <g key={deg}>
            <path d={ray(deg, 3.1)} fill={url("rayB")} />
            <path d={ray(deg, 2.4)} fill={url("rayA")} />
            <path d={`M150 470L${at(150, 470, 230, deg - 2.4)}`} stroke="#fff6d8" strokeWidth={0.7} opacity={0.8} />
          </g>
        ))}
        <circle cx="150" cy="478" r="46" fill="#3b230a" />
        <circle cx="150" cy="478" r="44" fill={url("leafR")} />
        <circle cx="150" cy="478" r="33" fill="#3b230a" />
        <circle cx="150" cy="478" r="31.5" fill={url("rayA")} />
        <path d="M106 478a44 44 0 0 1 88 0M118.5 478a31.5 31.5 0 0 1 63 0" fill="none" stroke="#fff3cd" strokeWidth={0.9} opacity={0.85} />
      </g>
      <rect x="92" y="266" width="116" height="212" fill={url("fall")} />
      <path d="M92 266h116v9H92z" fill="#100700" opacity={0.8} filter={url("b3")} />
      <path d="M150 266v212" stroke="#1b0e02" strokeWidth={1.6} />
      <path d="M151.2 266v212" stroke="#fff0c4" strokeWidth={0.6} opacity={0.7} />
      <path d="M92.5 266v212M207.5 266v212" stroke="#1b0e02" strokeWidth={1.4} />
      {/* Call plate. */}
      <rect x="252" y="353" width="16" height="42" rx="1.5" fill="#010604" opacity={0.75} filter={url("b3")} />
      <rect x="252" y="350" width="16" height="42" rx="1.5" fill={url("top")} />
      <rect x="252.6" y="350.6" width="14.8" height="40.8" rx="1.2" fill="none" stroke="#fff0c4" strokeWidth={0.6} opacity={0.7} />
      <circle cx="260" cy="364" r="4.2" fill="#2a1804" />
      <circle cx="260" cy="378" r="4.2" fill="#2a1804" />
      <circle cx="260" cy="378" r="3" fill="#e9d6ad" />
      {/* Polished floor. */}
      <rect y="478" width="300" height="74" fill={url("floor")} />
      <path d="M60 478h180l8 74H52z" fill={url("mirror")} filter={url("b1")} />
      <path d="M150 478v64M92 478l-4 60M208 478l4 60" stroke="#2a1804" strokeWidth={1.6} opacity={0.45} filter={url("b1")} />
      <path d="M0 478.6h300" stroke="#9adcc5" strokeWidth={0.8} opacity={0.4} />
      <path d="M0 512h300M74 478 30 552M226 478l44 74" stroke="#020a08" strokeWidth={1} opacity={0.6} />
      <rect width="300" height="552" fill={url("shade")} />
      <Grain id={id("grain")} />
    </>
  )
}

function LiftLamps() {
  const { id, url } = useIds()
  return (
    <>
      <defs>
        <Rad id={id("halo")} c={[150, 212]} r={150} s={[[0, "#ffdf9c", 0.6], [0.25, "#d79a3c", 0.3], [0.6, "#5a7a45", 0.12], [1, "#000", 0]]} />
        <Rad id={id("sun")} c={[150, 470]} r={130} s={[[0, "#fff0bd", 0.75], [0.3, "#ffbf57", 0.36], [1, "#000", 0]]} />
        <Rad id={id("glow")} c={[150, 480]} r={110} sy={0.42} s={[[0, "#ffd98c", 0.6], [0.45, "#c98a35", 0.22], [1, "#000", 0]]} />
        <Rad id={id("call")} c={[260, 364]} r={22} s={[[0, "#fff1c9"], [0.16, "#ffb347", 0.9], [0.5, "#c9661b", 0.24], [1, "#000", 0]]} />
      </defs>
      <rect y="60" width="300" height="320" fill={url("halo")} />
      <path d="M92 266h116v212H92z" fill={url("sun")} />
      <rect y="478" width="300" height="74" fill={url("glow")} />
      <circle cx="260" cy="364" r="22" fill={url("call")} />
    </>
  )
}

/** Brass lift doors with a sunburst, under a floor dial, in green marble. */
export const lift: DoorwayArt = { Line: LiftLine, Scene: LiftScene, Lamps: LiftLamps, color: "#0c2e26" }

/* Theatre: padded double doors under a canopy of bulbs, with a carpet and a rope. */

const BULBS = range(11).map((i) => 45 + i * 21)
const DOORS = [84, 152]
const tufts = (x: number) =>
  range(7).flatMap((row) => range(row % 2 ? 2 : 3).map((col) => [x + (row % 2 ? 21 : 10.5) + col * 21, 338 + row * 18] as const))
const POSTS = [40, 260]

function TheatreLine() {
  return (
    <Lines>
      <path d="M30 190h240v52H30zM36 196h228v32H36zM24 242h252l-6 10H30z" />
      {BULBS.map((x) => (
        <circle key={x} cx={x} cy={235} r={3.2} />
      ))}
      <path d="M92 190v-14h116v14M112 176v-12h76v12" />
      <path d="M150 201l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1.1zM100 212h30M170 212h30M112 206v12M188 206v12" />
      <path d="M66 252v226M74 252v226M226 252v226M234 252v226M80 262h140v216M150 262v216" />
      {DOORS.map((x, i) => (
        <g key={x}>
          <path d={`M${x} 266h62v212h-62z`} />
          <circle cx={x + 31} cy={298} r={18} />
          <circle cx={x + 31} cy={298} r={14} />
          {tufts(x).map(([tx, ty]) => (
            <circle key={`${tx}${ty}`} cx={tx} cy={ty} r={0.9} />
          ))}
          <path strokeDasharray="1.2 3.4" d={`M${x + 5} 326h52v144h-52z`} />
          <rect x={i ? x + 3 : x + 53} y={360} width={6} height={58} rx={3} fill={PAPER} />
        </g>
      ))}
      {POSTS.map((x) => (
        <path key={x} d={`M${x - 2} 408h4v64h-4zM${x} 398a5 5 0 1 0 .1 0M${x - 11} 472h22v6h-22z`} />
      ))}
      <path d="M42 414c8 34 20 40 34 40M258 414c-8 34-20 40-34 40" />
      <Dots d="M6 478h288" />
    </Lines>
  )
}

function TheatreScene() {
  const { id, url } = useIds()
  return (
    <>
      <defs>
        <Lin id={id("wall")} p={[0, 0, 0, 480]} s={[[0, "#23060b"], [0.5, "#4d0f18"], [1, "#22060a"]]} />
        <Lin id={id("stripe")} p={[0, 0, 24, 0]} s={[[0, "#000", 0.28], [0.5, "#ff8a7a", 0.1], [1, "#000", 0.28]]} />
        <Lin id={id("sign")} p={[0, 196, 0, 228]} s={[[0, "#f6dfae"], [0.5, "#fff3d2"], [1, "#e7bf79"]]} />
        <Lin id={id("gold")} p={[0, 186, 0, 252]} s={[[0, "#ffe6a6"], [0.2, "#c98f3c"], [0.55, "#8b5a1c"], [0.8, "#d8a350"], [1, "#4a2c0a"]]} />
        <Lin id={id("pil")} p={[0, 0, 12, 0]} s={BRASS} />
        <Lin id={id("under")} p={[0, 240, 0, 254]} s={[[0, "#5c3810"], [1, "#1a0d02"]]} />
        <Lin id={id("pad")} p={[0, 266, 0, 478]} s={[[0, "#5d101b"], [0.4, "#99202f"], [0.8, "#6f1522"], [1, "#360910"]]} />
        <Rad id={id("puff")} c={[-3, -4]} r={13} s={[[0, "#ff8f8f", 0.42], [0.5, "#d23a4a", 0.18], [1, "#000", 0]]} />
        <Rad id={id("port")} c={[0, 2]} r={16} s={[[0, "#fff6d9"], [0.5, "#ffd486"], [1, "#c9702a"]]} />
        <Lin id={id("ring")} p={[-18, -18, 18, 18]} s={BRASS} />
        <Lin id={id("bar")} p={[0, 0, 6, 0]} s={BRASS} />
        <Lin id={id("floor")} p={[0, 478, 0, 552]} s={[[0, "#2b1210"], [1, "#0b0403"]]} />
        <Lin id={id("carpet")} p={[0, 478, 0, 552]} s={[[0, "#c22a3b"], [0.4, "#94182a"], [1, "#4b0b15"]]} />
        <Lin id={id("shade")} p={[0, 0, 0, 552]} s={[[0, "#0a0102", 0.72], [0.28, "#0a0102", 0.2], [0.72, "#0a0102", 0], [1, "#0a0102", 0.55]]} />
        <Blur id={id("b1")} by={1} />
        <Blur id={id("b3")} by={3} />
        <Blur id={id("b7")} by={8} />
      </defs>
      <rect width="300" height="480" fill={url("wall")} />
      {/* Draped walls. */}
      {range(13).map((i) => (
        <rect key={i} width="24" height="480" transform={`translate(${i * 24 - 6} 0)`} fill={url("stripe")} />
      ))}
      <path d="M0 440h300v38H0z" fill="#1c0508" />
      <path d="M0 440.6h300M0 446h300" stroke="#c98f3c" strokeWidth={0.8} opacity={0.6} />
      <path d="M20 200h260v80H20z" fill="#080102" opacity={0.75} filter={url("b7")} />
      {/* Doorway. */}
      {[64, 224].map((x) => (
        <rect key={x} width="12" height="226" transform={`translate(${x} 252)`} fill={url("pil")} />
      ))}
      <rect x="76" y="252" width="148" height="226" fill="#0d0203" />
      {DOORS.map((x, i) => (
        <g key={x}>
          <rect x={x} y="264" width="64" height="214" fill={url("pad")} />
          {tufts(x + 1).map(([tx, ty]) => (
            <g key={`${tx}${ty}`} transform={`translate(${tx} ${ty})`}>
              <circle r="13" fill={url("puff")} transform="translate(0 -9)" />
              <path d="M0 0L-10.5 18M0 0L10.5 18M0 0L-10.5 -18M0 0L10.5 -18" stroke="#2b060c" strokeWidth={1.5} opacity={0.42} filter={url("b1")} />
            </g>
          ))}
          {tufts(x + 1).map(([tx, ty]) => (
            <g key={`${tx}${ty}`}>
              <circle cx={tx} cy={ty + 0.8} r={2.4} fill="#1f0408" opacity={0.7} />
              <circle cx={tx} cy={ty} r={1.7} fill="#e8b55e" />
              <circle cx={tx - 0.5} cy={ty - 0.5} r={0.6} fill="#fff3cf" />
            </g>
          ))}
          <rect x={x + 0.6} y="264.6" width="62.8" height="213" fill="none" stroke="#1c0407" strokeWidth={1.4} />
          <path d={`M${x + 1.8} 266v212`} stroke="#ff9d9d" strokeWidth={0.7} opacity={0.4} />
          <g transform={`translate(${x + 32} 298)`}>
            <circle r="19" cy="2.5" fill="#120204" opacity={0.75} filter={url("b3")} />
            <circle r="18.5" fill={url("ring")} />
            <circle r="14.6" fill="#2a1403" />
            <circle r="13.6" fill={url("port")} />
            <path d="M-13.6 0h27.2M0 -13.6v27.2" stroke="#8a5a1e" strokeWidth={1.4} />
            <path d="M-9 -7a11.6 11.6 0 0 1 7 -4" stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.75} />
          </g>
          <g transform={`translate(${i ? x + 5 : x + 53} 360)`}>
            <rect x="1.5" y="3" width="6" height="58" rx="3" fill="#120204" opacity={0.8} filter={url("b3")} />
            <rect width="6" height="58" rx="3" fill={url("bar")} />
            <path d="M-1 6h8v4h-8zM-1 48h8v4h-8z" fill="#7d501a" />
          </g>
        </g>
      ))}
      <path d="M150 264v214" stroke="#0d0203" strokeWidth={2} />
      <path d="M76 252h148v26H76z" fill="#080102" opacity={0.8} filter={url("b7")} />
      {/* Canopy. */}
      <path d="M112 178v-14h76v14zM92 192v-16h116v16z" fill={url("gold")} />
      <path d="M112 164.6h76M92 176.6h116" stroke="#fff1c4" strokeWidth={1} opacity={0.8} />
      <rect x="30" y="190" width="240" height="52" fill={url("gold")} />
      <rect x="36" y="196" width="228" height="31" fill="#2a1403" />
      <rect x="37.4" y="197.4" width="225.2" height="28.2" fill={url("sign")} />
      <path d="M37 205h226M37 214h226" stroke="#b98b46" strokeWidth={0.6} opacity={0.5} />
      <path d="M150 201l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1.1z" fill="#8d1626" />
      <path d="M58 207h66v4H58zM74 214h50v4H74zM176 207h66v4h-66zM176 214h50v4h-50z" fill="#3a1214" />
      <path d="M30.5 190.6h239" stroke="#fff4d0" strokeWidth={1.2} />
      <path d="M24 242h252l-6 11H30z" fill={url("under")} />
      {BULBS.map((x) => (
        <g key={x}>
          <circle cx={x} cy={235} r={4.2} fill="#4a2c0a" />
          <circle cx={x} cy={235} r={3.1} fill="#e8b765" />
        </g>
      ))}
      {/* Floor, carpet, posts and rope. */}
      <rect y="478" width="300" height="74" fill={url("floor")} />
      <path d="M0 500h300M0 526h300M60 478 20 552M240 478l40 74" stroke="#000" strokeWidth={1} opacity={0.5} />
      <path d="M84 478h132l42 74H42z" fill="#080102" opacity={0.7} filter={url("b3")} />
      <path d="M86 478h128l40 74H46z" fill={url("carpet")} />
      <path d="M92 478 56 552M208 478l36 74" stroke="#e8b55e" strokeWidth={1.3} opacity={0.75} />
      {POSTS.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <ellipse cx="4" cy="481" rx="16" ry="3.6" fill="#080102" opacity={0.85} filter={url("b3")} />
          <path d="M-11 479.5a11 4 0 0 0 22 0v-4h-22z" fill="#7d501a" />
          <ellipse cy="475.5" rx="11" ry="4" fill={url("ring")} />
          <g transform="translate(-3 0) scale(1 1)">
            <rect y="408" width="6" height="67" fill={url("bar")} />
          </g>
          <g transform="translate(0 403) scale(.32)">
            <circle r="18" fill={url("ring")} />
            <circle r="5" cx="-6" cy="-7" fill="#fff8e0" />
          </g>
        </g>
      ))}
      {["M42 414c8 34 20 42 36 42", "M258 414c-8 34-20 42-36 42"].map((d) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path d={d} stroke="#080102" strokeWidth={7} opacity={0.6} filter={url("b3")} transform="translate(1 5)" />
          <path d={d} stroke="#4f0a14" strokeWidth={6.4} />
          <path d={d} stroke="#a81d30" strokeWidth={4} transform="translate(-.4 -.8)" />
          <path d={d} stroke="#f0697a" strokeWidth={1.1} opacity={0.75} transform="translate(-.6 -2)" />
        </g>
      ))}
      <rect width="300" height="552" fill={url("shade")} />
      <Grain id={id("grain")} />
    </>
  )
}

function TheatreLamps() {
  const { id, url } = useIds()
  return (
    <>
      <defs>
        <Rad id={id("halo")} c={[150, 236]} r={190} sy={0.62} s={[[0, "#ffc067", 0.62], [0.35, "#e0702e", 0.3], [0.7, "#7a1f12", 0.14], [1, "#000", 0]]} />
        <Rad id={id("bulb")} c={[0, 0]} r={13} s={[[0, "#fff"], [0.22, "#ffe9b0"], [0.4, "#ffb04a", 0.6], [1, "#000", 0]]} />
        <Rad id={id("port")} c={[0, 0]} r={34} s={[[0, "#ffe7b0", 0.7], [0.4, "#ffab4a", 0.35], [1, "#000", 0]]} />
        <Rad id={id("pool")} c={[150, 486]} r={130} sy={0.3} s={[[0, "#ff9d6b", 0.55], [1, "#000", 0]]} />
      </defs>
      <rect y="110" width="300" height="250" fill={url("halo")} />
      <rect x="37" y="197" width="226" height="29" fill="#ffd98e" opacity={0.5} />
      {BULBS.map((x) => (
        <circle key={x} r="13" transform={`translate(${x} 235)`} fill={url("bulb")} />
      ))}
      {DOORS.map((x) => (
        <circle key={x} r="34" transform={`translate(${x + 32} 298)`} fill={url("port")} />
      ))}
      <rect y="440" width="300" height="112" fill={url("pool")} />
    </>
  )
}

/** Padded theatre doors under a canopy of bulbs, with a carpet and ropes. */
export const theatre: DoorwayArt = { Line: TheatreLine, Scene: TheatreScene, Lamps: TheatreLamps, color: "#3c0b13" }
