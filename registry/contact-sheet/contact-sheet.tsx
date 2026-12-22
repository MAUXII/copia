"use client"

// Based on Contact Sheet by Kokonut UI (https://kokonutui.com/docs/media/contact-sheet), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { Check, ZoomIn } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/** How much the loupe magnifies, and its size in px. */
const ZOOM = 3
const LOUPE = 136
const DRAW_EASE = [0.6, 0, 0.3, 1] as const

// Springs for the parts Copia added (stiffness, damping).
const TRAVEL = { type: "spring", stiffness: 170, damping: 20 } as const // picks gathering
const SOFT = { type: "spring", stiffness: 260, damping: 24 } as const // a frame settling
const LEAVE = { type: "spring", stiffness: 680, damping: 42 } as const // the rest stepping out

/** Space between gathered picks, in sheet widths: enough for two circles side by side. */
const GATHER_GAP = 0.06

export type ContactFrame = {
  /** A 3:2 image. */
  src: string
  /** What the photo shows, for screen readers. */
  alt: string
  /** Where this frame sits in the shot across, 0 to 1. Frames from one scene differ a little. */
  x?: number
  /** Where this frame sits in the shot down, 0 to 1. */
  y?: number
  /** 1 shows the whole image. */
  zoom?: number
}

export type ContactMark = "pick" | "reject"
export type ContactMarks = Record<number, ContactMark>

export type ContactSheetProps = {
  /** The photos, in order. */
  frames: ContactFrame[]
  /** Frames per strip. */
  perStrip?: number
  /** Number of the first frame, for screen readers and the film edge. */
  firstFrame?: number
  /** Controlled marks by frame index. Leave out to let the sheet keep them. */
  marks?: ContactMarks
  /** Starting marks when uncontrolled. */
  defaultMarks?: ContactMarks
  /** Called with the new marks on every change. */
  onMarksChange?: (marks: ContactMarks) => void
  /** Show only the picks: they travel together and grow, the rest step out. Leave out to let the sheet keep it. */
  picksOnly?: boolean
  /** Called when the sheet switches between every frame and only the picks (V key, or the button in `actions`). */
  onPicksOnlyChange?: (picksOnly: boolean) => void
  /** Look at the detail through a loupe while hovering. */
  loupe?: boolean
  /** Heading above the photos. Also names the sheet for screen readers. */
  title?: string
  /** Quiet line under the heading. */
  hint?: string
  /** Show a row with the count, the loupe switch, Picks, Clear and Export. */
  actions?: boolean
  /** Called with the picked indexes when Export is pressed (needs `actions`). */
  onExport?: (picked: number[]) => void
  /** Print the photos on film: a dark strip with sprocket holes and frame numbers. */
  film?: boolean
  /** Ink of the marker. Defaults to red, a step brighter in dark mode. */
  markColor?: string
  /** Rim of the loupe. */
  loupeColor?: string
  /** The film base (needs `film`). */
  filmColor?: string
  /** Numbers on the film edge (needs `film`). */
  filmTextColor?: string
  className?: string
}

/** A small seeded random, so every frame keeps its own wobble. */
const seeded = (seed: number) => {
  let s = seed * 9301 + 49_297
  return () => {
    s = (s * 9301 + 49_297) % 233_280
    return s / 233_280
  }
}

/**
 * A china-marker loop: a lopsided ellipse that runs past where it started,
 * drawn in the frame's own 150 x 100 box.
 */
function loopPath(seed: number) {
  const rand = seeded(seed + 1)
  const start = -2.2 + rand() * 0.6
  const sweep = Math.PI * 2 + 0.35 + rand() * 0.3
  const tilt = (rand() - 0.5) * 0.12
  const steps = 56
  const points: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = start + sweep * t
    // The hand drifts outward as it goes round, so the ends don't meet.
    const grow = 1 + t * 0.06
    const wobble = 1 + Math.sin(a * 3 + seed) * 0.015
    const rx = 52 * grow * wobble
    const ry = 55 * grow * wobble
    const x = 50 + Math.cos(a) * rx - Math.sin(a) * ry * tilt
    const y = 50 + Math.sin(a) * ry + Math.cos(a) * rx * tilt
    points.push(`${i === 0 ? "M" : "L"}${(x * 1.5).toFixed(2)} ${y.toFixed(2)}`)
  }
  return points.join(" ")
}

function MarkStroke({
  mark,
  index,
  color,
  reduceMotion,
}: {
  mark: ContactMark
  index: number
  color?: string
  reduceMotion: boolean
}) {
  const draw = (delay: number) => ({
    // Hidden until its turn: a zero-length stroke with round caps would show as a dot.
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: reduceMotion
      ? { duration: 0 }
      : {
          pathLength: { duration: 0.32, ease: DRAW_EASE, delay },
          opacity: { duration: 0, delay },
        },
  })
  const paths = mark === "pick" ? [loopPath(index)] : ["M21 16 Q 72 46 129 84", "M126 14 Q 81 50 24 86"]
  return (
    <motion.svg
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1.5 z-10 h-[calc(100%+12px)] w-[calc(100%+12px)] overflow-visible text-red-600 dark:text-red-500"
      exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.15 } }}
      preserveAspectRatio="none"
      style={color ? { color } : undefined}
      viewBox="0 0 150 100"
    >
      {paths.map((d, i) => (
        <motion.path
          d={d}
          fill="none"
          key={d}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3}
          {...draw(i * 0.2)}
        />
      ))}
    </motion.svg>
  )
}

/** Image layer for a frame: the shot, framed and zoomed. */
const frameStyle = (frame: ContactFrame): CSSProperties => ({
  backgroundImage: `url("${frame.src}")`,
  backgroundSize: `${(frame.zoom ?? 1) * 100}%`,
  backgroundPosition: `${(frame.x ?? 0.5) * 100}% ${(frame.y ?? 0.5) * 100}%`,
})

type Lens = {
  frame: ContactFrame
  /** Loupe center, in the sheet's px. */
  left: number
  top: number
  /** Background for the loupe. */
  size: string
  position: string
}

/** What the loupe shows over `frame` (width x height), for a pointer at (px, py) in it. */
function lensFor(
  frame: ContactFrame,
  width: number,
  height: number,
  px: number,
  py: number,
): Pick<Lens, "size" | "position"> {
  const zoom = frame.zoom ?? 1
  const w = width * zoom
  const h = height * zoom
  const ix = px - (width - w) * (frame.x ?? 0.5)
  const iy = py - (height - h) * (frame.y ?? 0.5)
  return {
    size: `${w * ZOOM}px ${h * ZOOM}px`,
    position: `${LOUPE / 2 - ix * ZOOM}px ${LOUPE / 2 - iy * ZOOM}px`,
  }
}

const nextMark = (mark: ContactMark | undefined): ContactMark | undefined => {
  if (!mark) return "pick"
  return mark === "pick" ? "reject" : undefined
}

type Cell = { x: number; y: number; w: number; h: number }

/** Every frame in strips, in units of the sheet's width. */
function sheetLayout(count: number, perStrip: number, aspect: number, gapX: number, gapY: number) {
  const w = (1 - (perStrip - 1) * gapX) / perStrip
  const h = w / aspect
  const rows = Math.max(1, Math.ceil(count / perStrip))
  const cells = Array.from({ length: count }, (_, i): Cell => ({
    x: (i % perStrip) * (w + gapX),
    y: Math.floor(i / perStrip) * (h + gapY),
    w,
    h,
  }))
  return { cells, height: rows * h + (rows - 1) * gapY }
}

/** The picks as large as they fit in the same sheet, centred. */
function gather(count: number, height: number, aspect: number, gapX: number, gapY: number): Cell[] {
  let best = { cols: 1, w: 0 }
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols)
    const w = Math.min((1 - (cols - 1) * gapX) / cols, ((height - (rows - 1) * gapY) / rows) * aspect)
    if (w > best.w) best = { cols, w }
  }
  const { cols, w } = best
  const h = w / aspect
  const rows = Math.ceil(count / cols)
  const top = (height - rows * h - (rows - 1) * gapY) / 2
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, count - row * cols)
    const left = (1 - inRow * w - (inRow - 1) * gapX) / 2
    return { x: left + (i % cols) * (w + gapX), y: top + row * (h + gapY), w, h }
  })
}

const percent = (value: number) => `${(value * 100).toFixed(3)}%`

/** A row of sprocket holes along the film edge. Sizes are in the frame's own width. */
function Sprockets() {
  return (
    <span
      aria-hidden
      className="block h-[3cqw] w-full bg-[repeating-linear-gradient(to_right,var(--muted)_0_5cqw,transparent_5cqw_10cqw)]"
    />
  )
}

function Frame({
  frame,
  index,
  number,
  mark,
  loupe,
  film,
  hidden,
  markColor,
  reduceMotion,
  onMark,
  onLens,
  onLeave,
  onToggleView,
}: {
  frame: ContactFrame
  index: number
  number: number
  mark: ContactMark | undefined
  loupe: boolean
  film: boolean
  hidden: boolean
  markColor?: string
  reduceMotion: boolean
  onMark: (index: number, mark: ContactMark | undefined) => void
  onLens: (event: PointerEvent<HTMLButtonElement>, frame: ContactFrame) => void
  onLeave: () => void
  onToggleView: () => void
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Leave Ctrl+P, Cmd+X and friends to the browser.
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (key === "v") onToggleView()
    else if (key === "p") onMark(index, mark === "pick" ? undefined : "pick")
    else if (key === "x") onMark(index, mark === "reject" ? undefined : "reject")
    else if (key === "backspace") onMark(index, undefined)
    else return
    event.preventDefault()
  }
  let state = ""
  if (mark) state = mark === "pick" ? ", picked" : ", struck"
  let scale = mark === "reject" ? 0.95 : 1
  if (hidden) scale = 0.6

  const photo = (
    <div className="relative">
      <button
        aria-label={`Frame ${number}: ${frame.alt}${state}`}
        className={cn(
          "relative block aspect-[3/2] w-full cursor-pointer overflow-hidden bg-foreground/[.06] outline-none transition-transform duration-200 ease-[cubic-bezier(.23,1,.32,1)] focus-visible:ring-2 focus-visible:ring-foreground/80 focus-visible:ring-offset-2 focus-visible:ring-offset-muted active:scale-[.97] motion-reduce:active:scale-100",
          film ? "rounded-[2px]" : "rounded-xl",
          loupe && "cursor-none",
        )}
        onClick={() => {
          // Lift the loupe so you see the mark go down.
          onLeave()
          onMark(index, nextMark(mark))
        }}
        onKeyDown={onKeyDown}
        onPointerLeave={onLeave}
        onPointerMove={(event) => onLens(event, frame)}
        type="button"
      >
        <span
          className={cn(
            "absolute inset-0 bg-no-repeat transition-opacity duration-200",
            mark === "reject" && "opacity-35",
          )}
          style={frameStyle(frame)}
        />
      </button>
      <AnimatePresence initial={false}>
        {mark && (
          <MarkStroke color={markColor} index={index} key={mark} mark={mark} reduceMotion={reduceMotion} />
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <motion.div
      animate={{ scale, opacity: hidden ? 0 : 1 }}
      initial={false}
      transition={reduceMotion ? { duration: 0 } : hidden ? LEAVE : SOFT}
    >
      {film ? (
        <div className="@container bg-(--film)">
          <div className="grid aspect-[5/4] content-between px-[1.5cqw] py-[1.5cqw]">
            <Sprockets />
            {photo}
            <span
              aria-hidden
              className="flex justify-between px-[3cqw] font-mono text-[5.5cqw] leading-none text-(--film-text)"
            >
              <span>{number}</span>
              <span>▸{number}A</span>
            </span>
            <Sprockets />
          </div>
        </div>
      ) : (
        photo
      )}
    </motion.div>
  )
}

const PILL =
  "flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium outline-none transition-[background-color,color,opacity,scale] duration-150 active:scale-[.97] focus-visible:ring-2 focus-visible:ring-foreground/80 disabled:pointer-events-none disabled:opacity-40 motion-reduce:active:scale-100"

/**
 * A photographer's contact sheet, for picking from a shoot. Click a frame to
 * circle it in china marker, again to strike it out, and hover to look
 * through a loupe at the detail before you decide. Then keep only the picks:
 * they travel together and grow while the rest step out.
 */
export function ContactSheet({
  frames,
  perStrip = 3,
  firstFrame = 1,
  marks: controlledMarks,
  defaultMarks = {},
  onMarksChange,
  picksOnly: controlledPicksOnly,
  onPicksOnlyChange,
  loupe = true,
  title,
  hint,
  actions = false,
  onExport,
  film = false,
  markColor,
  loupeColor = "#18181b",
  filmColor = "#09090b",
  filmTextColor = "#ffb86a",
  className,
}: ContactSheetProps) {
  const [ownMarks, setOwnMarks] = useState<ContactMarks>(defaultMarks)
  const [ownPicksOnly, setOwnPicksOnly] = useState(false)
  const [lens, setLens] = useState<Lens | null>(null)
  const [loupeOn, setLoupeOn] = useState(true)
  const [exported, setExported] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const photosRef = useRef<HTMLUListElement>(null)
  const reduceMotion = Boolean(useReducedMotion())

  const marks = controlledMarks ?? ownMarks
  const picked = frames.map((_, i) => i).filter((i) => marks[i] === "pick")
  const struck = frames.filter((_, i) => marks[i] === "reject").length
  // With nothing picked there is nothing to gather, so the whole sheet stays.
  const gathered = (controlledPicksOnly ?? ownPicksOnly) && picked.length > 0
  // The loupe is for deciding; the gathered picks are already large.
  const looking = loupe && loupeOn && !gathered

  const aspect = film ? 5 / 4 : 3 / 2
  const gapX = film ? 0 : 0.018
  const gapY = film ? 0.027 : 0.018
  const sheet = sheetLayout(frames.length, Math.max(1, Math.round(perStrip)), aspect, gapX, gapY)
  const cells = [...sheet.cells]
  if (gathered) {
    let together = gather(picked.length, sheet.height, aspect, GATHER_GAP, GATHER_GAP)
    // Many picks: keep the sheet's own gaps rather than shrink the photos.
    if (together[0].w < sheet.cells[0].w) together = gather(picked.length, sheet.height, aspect, gapX, gapY)
    picked.forEach((frame, i) => (cells[frame] = together[i]))
  }

  // A focused frame that steps out hands its focus to the first pick.
  const firstPick = picked[0]
  useEffect(() => {
    if (!gathered) return
    const items = photosRef.current?.children
    const focused = document.activeElement?.closest("li")
    if (!items || !focused || focused.parentElement !== photosRef.current) return
    if (focused.hasAttribute("data-out")) items[firstPick]?.querySelector("button")?.focus()
  }, [gathered, firstPick])

  const commit = (next: ContactMarks) => {
    setExported(false)
    setOwnMarks(next)
    onMarksChange?.(next)
  }

  const mark = (index: number, next: ContactMark | undefined) => {
    const copy = { ...marks }
    if (next) copy[index] = next
    else delete copy[index]
    commit(copy)
  }

  const toggleView = () => {
    if (picked.length === 0) return
    setLens(null)
    setOwnPicksOnly(!gathered)
    onPicksOnlyChange?.(!gathered)
  }

  const onLens = (event: PointerEvent<HTMLButtonElement>, frame: ContactFrame) => {
    const el = sheetRef.current
    if (!(looking && el) || event.pointerType !== "mouse") {
      setLens(null)
      return
    }
    const box = el.getBoundingClientRect()
    const rect = event.currentTarget.getBoundingClientRect()
    // Client px per sheet px, so the loupe stays under the pointer inside a scaled parent.
    const k = box.width / el.offsetWidth || 1
    setLens({
      frame,
      left: (event.clientX - box.left) / k,
      top: (event.clientY - box.top) / k,
      ...lensFor(
        frame,
        rect.width / k,
        rect.height / k,
        (event.clientX - rect.left) / k,
        (event.clientY - rect.top) / k,
      ),
    })
  }

  const shownLens = looking ? lens : null

  return (
    <section
      aria-label={title ?? "Contact sheet"}
      className={cn("relative w-full max-w-[480px] rounded-[28px] bg-muted p-5 text-foreground", className)}
      ref={sheetRef}
      style={{ "--film": filmColor, "--film-text": filmTextColor } as CSSProperties}
    >
      {(title || hint) && (
        <div className="mb-4 grid gap-0.5">
          {title && <p className="text-[17px] leading-tight font-semibold tracking-[-0.01em]">{title}</p>}
          {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
        </div>
      )}

      <ul className="relative" ref={photosRef} style={{ aspectRatio: 1 / sheet.height }}>
        {frames.map((frame, i) => {
          const cell = cells[i]
          const out = gathered && marks[i] !== "pick"
          const place = {
            left: percent(cell.x),
            top: percent(cell.y / sheet.height),
            width: percent(cell.w),
            height: percent(cell.h / sheet.height),
          }
          const turn = Math.max(0, picked.indexOf(i))
          return (
            <motion.li
              animate={place}
              className="absolute"
              data-out={out || undefined}
              inert={out}
              initial={false}
              key={i}
              style={{ zIndex: marks[i] === "pick" ? 2 : marks[i] ? 1 : 0 }}
              transition={reduceMotion ? { duration: 0 } : { ...TRAVEL, delay: turn * 0.06 }}
            >
              <Frame
                film={film}
                frame={frame}
                hidden={out}
                index={i}
                loupe={looking}
                mark={marks[i]}
                markColor={markColor}
                number={firstFrame + i}
                onLeave={() => setLens(null)}
                onLens={onLens}
                onMark={mark}
                onToggleView={toggleView}
                reduceMotion={reduceMotion}
              />
            </motion.li>
          )
        })}
      </ul>

      {actions && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {picked.length} picked · {struck} struck
          </p>
          <div className="flex items-center gap-1.5">
            {loupe && (
              <button
                aria-label="Loupe"
                aria-pressed={loupeOn}
                className={cn(PILL, "w-9 justify-center px-0", loupeOn ? "bg-foreground/[.09]" : "text-muted-foreground")}
                onClick={() => setLoupeOn((on) => !on)}
                type="button"
              >
                <ZoomIn aria-hidden className="size-4" />
              </button>
            )}
            <button
              aria-pressed={gathered}
              className={cn(PILL, gathered ? "bg-foreground/[.09]" : "text-muted-foreground")}
              disabled={picked.length === 0}
              onClick={toggleView}
              type="button"
            >
              Picks
            </button>
            <button
              className={cn(PILL, "text-muted-foreground")}
              disabled={picked.length + struck === 0}
              onClick={() => commit({})}
              type="button"
            >
              Clear
            </button>
            <button
              className={cn(
                PILL,
                "tabular-nums",
                exported ? "bg-foreground/[.09] text-foreground" : "bg-foreground text-background",
              )}
              disabled={picked.length === 0}
              onClick={() => {
                onExport?.(picked)
                setExported(true)
              }}
              type="button"
            >
              {exported && <Check aria-hidden className="size-3.5" strokeWidth={2.5} />}
              {exported ? "Exported" : `Export ${picked.length}`}
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {shownLens && (
          <motion.div
            animate={{ opacity: 1 }}
            aria-hidden="true"
            className="pointer-events-none absolute z-20 rounded-full bg-no-repeat"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            style={{
              width: LOUPE,
              height: LOUPE,
              left: shownLens.left - LOUPE / 2,
              top: shownLens.top - LOUPE / 2,
              backgroundColor: loupeColor,
              backgroundImage: `url("${shownLens.frame.src}")`,
              backgroundSize: shownLens.size,
              backgroundPosition: shownLens.position,
              boxShadow: `0 8px 24px rgb(0 0 0 / .35), 0 0 0 1px rgb(255 255 255 / .5), 0 0 0 4px color-mix(in srgb, ${loupeColor} 90%, transparent)`,
            }}
            transition={{ duration: reduceMotion ? 0 : 0.12 }}
          />
        )}
      </AnimatePresence>
    </section>
  )
}
