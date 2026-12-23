"use client"

// Rebuilt from the preview of Squash zip by DesignBookmark (https://designbookmark.com/motion/squash-zip). No source code was used.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type SquashZipFile = {
  /** File name with its extension. The extension goes on the badge and picks the drawing. */
  name: string
  /** Quiet line at the bottom of the sheet, such as "4.1 MB". */
  size: string
  /** Your own preview, in place of the drawing. */
  art?: ReactNode
}

export type SquashZipProps = {
  /** The files, left to right. Four is the sweet spot; more share the same width. */
  files: SquashZipFile[]
  /** Name on the zip. */
  zipName?: string
  /** Quiet line on the zip, such as the total size. */
  zipNote?: string
  /** Controlled state: true while the files are in the zip. */
  zipped?: boolean
  /** Starting state when uncontrolled. */
  defaultZipped?: boolean
  /** Called on every press with the new state. */
  onZippedChange?: (zipped: boolean) => void
  /** Surface of the files and the zip. Defaults to a soft grey, light or dark with the theme. */
  paperColor?: string
  /** Text and drawings. Defaults to the theme's foreground. */
  inkColor?: string
  /** Metal of the zipper. Defaults to a grey that follows the theme. */
  zipperColor?: string
  className?: string
}

// Fitted to the preview.
const FAN = { type: "spring", stiffness: 460, damping: 27 } as const
const STRETCH = { type: "spring", stiffness: 300, damping: 22 } as const
const LAND = { type: "spring", stiffness: 375, damping: 9 } as const
const PULL = { type: "spring", stiffness: 240, damping: 24 } as const

const BURST = 160 // ms the zip strains before the files get out
const INNER = 0.25 // s, the rush of the middle files
const LATE = 0.12 // s, the outer ones wait
const IMPACT = (INNER + LATE) * 1000

const FILE_W = 98
const FILE_H = 130
const ZIP_W = 120
const ZIP_H = 154
const TEETH = 9
const TRACK = 62 // how far the slider runs

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** Small drawings, one per kind of file, in the ink colour. */
function Drawing({ ext }: { ext: string }) {
  const kind = /^(png|jpe?g|webp|gif|heic|svg|avif)$/.test(ext)
    ? "image"
    : /^(mp4|mov|webm|avi)$/.test(ext)
      ? "video"
      : /^(fig|sketch|psd|ai|xd)$/.test(ext)
        ? "design"
        : /^(mp3|wav|m4a|aac|flac)$/.test(ext)
          ? "audio"
          : "text"
  return (
    <svg viewBox="0 0 74 40" className="block h-10 w-full rounded-[7px]" fill="currentColor">
      {kind === "text" ? (
        <g opacity=".17">
          <rect y="4" width="74" height="4.5" rx="2.25" />
          <rect y="13.5" width="52" height="4.5" rx="2.25" />
          <rect y="23" width="66" height="4.5" rx="2.25" />
          <rect y="32.5" width="34" height="4.5" rx="2.25" />
        </g>
      ) : kind === "audio" ? (
        <g opacity=".24">
          {[10, 20, 32, 16, 26, 38, 22, 12, 28, 18, 8].map((h, i) => (
            <rect key={i} x={i * 7} y={20 - h / 2} width="4" height={h} rx="2" />
          ))}
        </g>
      ) : (
        <>
          <rect width="74" height="40" rx="7" opacity=".09" />
          {kind === "image" ? (
            <>
              <circle cx="57" cy="12" r="4.5" opacity=".3" />
              <path d="M0 33 18 17q4-3.500 8 0L46 36l8-7q3-2.500 6 0l14 11h-67Q0 40 0 33Z" opacity=".22" />
            </>
          ) : kind === "video" ? (
            <path d="M31 12.800c0-1.700 1.900-2.800 3.400-1.900l11.200 7.200a2.200 2.200 0 0 1 0 3.800l-11.200 7.200c-1.500.9-3.400-.2-3.400-1.900Z" opacity=".42" />
          ) : (
            <>
              <rect x="9" y="9" width="22" height="22" rx="5" opacity=".2" />
              <circle cx="47" cy="20" r="11" opacity=".3" />
            </>
          )}
        </>
      )}
    </svg>
  )
}

function Sheet({ file, place, spread, out, hidden, reduce }: { file: SquashZipFile; place: number; spread: number; out: boolean; hidden: boolean; reduce: boolean }) {
  const p = useMotionValue(out ? 1 : 0) // 0 in the pile, 1 in the fan
  const far = Math.abs(place)

  useEffect(() => {
    const from = p.get()
    if (from === (out ? 1 : 0)) return
    if (reduce) return p.jump(out ? 1 : 0)
    const wait = far > 1 ? LATE : 0
    const run = out
      ? animate(p, 1, FAN)
      : from < 0.8
        ? animate(p, 0, { duration: INNER, ease: "easeIn" }) // caught on the way out: no wind-up
        : animate(p, [from, 1.12, 0], { duration: INNER + wait, times: [0, 0.42, 1], ease: ["easeOut", "easeIn"] })
    return () => run.stop()
  }, [out, reduce, far, p])

  // The faster it falls into the pile, the flatter it gets.
  const flat = (v: number) => (v > 1 ? (1 - v) * 0.5 : Math.pow(clamp01(1 - v), 0.7))
  const x = useTransform(p, (v) => v * place * spread)
  const y = useTransform(p, (v) => v * (place * place * 8 - 4))
  const z = useTransform(p, (v) => v * far * -40)
  const rotateY = useTransform(p, (v) => v * place * -13)
  const rotate = useTransform(p, (v) => v * place * 7)
  const scaleX = useTransform(p, (v) => 1 + 0.3 * flat(v))
  const scaleY = useTransform(p, (v) => 1 - 0.2 * flat(v))

  const dot = file.name.lastIndexOf(".")
  const ext = dot > 0 ? file.name.slice(dot + 1) : "file"
  return (
    <motion.span
      className="pointer-events-auto absolute top-1/2 left-1/2 flex flex-col rounded-[17px] bg-(--paper) p-3 text-left shadow-[0_0_0_0.5px_rgb(0_0_0/0.07),0_1px_1px_rgb(0_0_0/0.05),0_6px_14px_-4px_rgb(0_0_0/0.16)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_0_0_0.5px_rgb(0_0_0/0.5),0_6px_14px_-4px_rgb(0_0_0/0.6)]"
      style={{
        width: FILE_W,
        height: FILE_H,
        marginLeft: -FILE_W / 2,
        marginTop: -FILE_H / 2,
        zIndex: 10 - Math.round(far * 2),
        visibility: hidden ? "hidden" : "visible",
        transformPerspective: 800,
        x,
        y,
        z,
        rotate,
        rotateY,
        scaleX,
        scaleY,
      }}
    >
      <span className="self-start rounded-[6px] bg-(--ink)/10 px-1.5 py-[3px] text-[10px] leading-none font-bold tracking-wide uppercase">{ext}</span>
      <span className="mt-2.5 block h-10">{file.art ?? <Drawing ext={ext.toLowerCase()} />}</span>
      <span className="mt-auto truncate text-[11px] leading-[14px] font-medium">{dot > 0 ? file.name.slice(0, dot) : file.name}</span>
      <span className="truncate text-[10.5px] leading-[13px] tabular-nums opacity-55">{file.size}</span>
    </motion.span>
  )
}

/**
 * Files fanned out like sheets on a desk. Press, and they wind up, rush together and
 * squash into one zip, which closes itself. Press the zip and they burst back out.
 */
export function SquashZip({
  files,
  zipName = "Files.zip",
  zipNote,
  zipped: controlled,
  defaultZipped = false,
  onZippedChange,
  paperColor,
  inkColor,
  zipperColor,
  className,
}: SquashZipProps) {
  const reduce = !!useReducedMotion()
  const listId = useId()
  const [own, setOwn] = useState(defaultZipped)
  const zipped = controlled ?? own

  // What is on stage. For a moment on the way out, both are.
  const [zipOn, setZipOn] = useState(zipped)
  const [out, setOut] = useState(!zipped)
  const stage = useRef({ zipped, zipOn: zipped })

  const squash = useMotionValue(0) // above 0 wide and flat, below 0 tall and thin
  const pull = useMotionValue(zipped ? 1 : 0) // the zipper: 0 open, 1 closed
  const zipOpacity = useMotionValue(zipped ? 1 : 0)
  const scaleX = useTransform(squash, (v) => 1 + v)
  const scaleY = useTransform(squash, (v) => 1 - v * 0.85)
  const sliderY = useTransform(pull, (v) => v * TRACK)
  const teeth = useTransform(pull, (v) => `inset(0 0 ${(1 - clamp01(v)) * 100}% 0)`)

  useEffect(() => {
    if (stage.current.zipped === zipped) return
    stage.current.zipped = zipped
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))
    const showZip = (on: boolean) => {
      stage.current.zipOn = on
      setZipOn(on)
    }

    if (zipped) {
      if (stage.current.zipOn) {
        // Changed your mind before the files got out.
        animate(squash, 0, LAND)
        animate(pull, 1, PULL)
      } else {
        later(0, () => setOut(false))
        later(reduce ? 0 : IMPACT, () => {
          showZip(true)
          zipOpacity.jump(1)
          if (reduce) return pull.jump(1)
          squash.jump(0.27)
          animate(squash, 0, LAND)
          pull.jump(0)
          animate(pull, 1, { ...PULL, delay: 0.09 })
        })
      }
    } else if (stage.current.zipOn) {
      if (!reduce) {
        animate(squash, -0.2, STRETCH)
        animate(pull, 0, { duration: 0.16, ease: "easeIn" })
      }
      later(reduce ? 0 : BURST, () => {
        showZip(false)
        setOut(true)
        if (reduce) zipOpacity.jump(0)
        else animate(zipOpacity, 0, { duration: 0.14, ease: "easeOut" })
      })
    } else {
      later(0, () => setOut(true))
    }
    return () => timers.forEach(clearTimeout)
  }, [zipped, reduce, squash, pull, zipOpacity])

  const toggle = () => {
    if (controlled === undefined) setOwn(!zipped)
    onZippedChange?.(!zipped)
  }

  const middle = (files.length - 1) / 2
  const spread = 101 * Math.min(1, 3 / Math.max(1, files.length - 1))
  const vars = {
    ...(paperColor && { "--paper": paperColor }),
    ...(inkColor && { "--ink": inkColor }),
    ...(zipperColor && { "--metal": zipperColor }),
  } as CSSProperties

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={zipped ? `Open ${zipName}` : `Compress ${files.length} files into ${zipName}`}
      aria-describedby={listId}
      style={vars}
      className={cn(
        "group pointer-events-none relative block h-[176px] w-[368px] text-(--ink) select-none [-webkit-tap-highlight-color:transparent] [--ink:var(--foreground)] [--metal:#a9a9ae] [--paper:#f3f3f4] focus-visible:outline-none dark:[--metal:#7d7d84] dark:[--paper:#29292b]",
        className,
      )}
    >
      <span id={listId} hidden>
        {files.map((f) => `${f.name}, ${f.size}`).join("; ")}
      </span>
      <span
        aria-hidden
        className="pointer-events-auto absolute cursor-pointer top-1/2 left-1/2 -translate-1/2 rounded-[28px] group-focus-visible:outline-2 group-focus-visible:outline-ring"
        style={zipped ? { width: ZIP_W + 16, height: ZIP_H + 16 } : { width: "calc(100% + 22px)", height: "calc(100% + 12px)" }}
      />
      <span aria-hidden className="absolute inset-0 cursor-pointer transition-transform duration-150 ease-out group-active:scale-[0.97]">
        {files.map((file, i) => (
          <Sheet key={`${file.name}-${i}`} file={file} place={i - middle} spread={spread} out={out} hidden={zipOn && !out} reduce={reduce} />
        ))}
        <motion.span
          className="absolute top-1/2 left-1/2 overflow-hidden rounded-[24px] bg-(--paper) shadow-[0_0_0_0.5px_rgb(0_0_0/0.07),0_1px_1px_rgb(0_0_0/0.05),0_8px_18px_-5px_rgb(0_0_0/0.18)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_8px_18px_-5px_rgb(0_0_0/0.6)]"
          style={{
            width: ZIP_W,
            height: ZIP_H,
            marginLeft: -ZIP_W / 2,
            marginTop: -ZIP_H / 2,
            originY: 1,
            scaleX,
            scaleY,
            opacity: zipOpacity,
            zIndex: zipOn ? 20 : 0, // the files leave in front of it
            pointerEvents: zipOn ? "auto" : "none",
          }}
        >
          {/* The tape, the teeth the slider has closed so far, and the slider. */}
          <span className="absolute top-0 left-1/2 h-[88px] w-[22px] -translate-x-1/2 rounded-b-[8px] bg-(--ink)/[0.05]" />
          <motion.span className="absolute top-0 left-1/2 h-[66px] w-[18px] -translate-x-1/2" style={{ clipPath: teeth }}>
            {Array.from({ length: TEETH }, (_, i) => (
              <span
                key={i}
                className="absolute h-[4px] w-[10px] rounded-[1.5px] bg-(--metal)"
                style={{ top: 1 + i * 7, [i % 2 ? "right" : "left"]: 0 }}
              />
            ))}
          </motion.span>
          <motion.span className="absolute top-0 left-1/2 -ml-[8px] h-[24px] w-[16px]" style={{ y: sliderY }}>
            <span className="absolute inset-0 rounded-[5px] bg-(--metal) bg-linear-to-b from-white/35 to-black/10 shadow-[0_1px_2px_rgb(0_0_0/0.3)]" />
            <span className="absolute bottom-[4px] left-1/2 h-[8px] w-[6px] -translate-x-1/2 rounded-[2px] bg-(--paper) shadow-[inset_0_1px_1px_rgb(0_0_0/0.35)]" />
          </motion.span>
          <span className="absolute inset-x-2 bottom-3.5 flex flex-col items-center">
            <span className="max-w-full truncate text-[14px] leading-[18px] font-semibold tracking-tight">{zipName}</span>
            {zipNote ? <span className="max-w-full truncate text-[11.5px] leading-[15px] tabular-nums opacity-55">{zipNote}</span> : null}
          </span>
        </motion.span>
      </span>
    </button>
  )
}
