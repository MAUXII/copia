"use client"

// Rebuilt from the iOS text selection by Raphael Salaja (https://x.com/raphaelsalaja/status/2120978574735798507). Only the video was used.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type IosCaretAction = {
  label: string
  /** Gets the selected words. Return a text to put in their place. */
  run: (words: string) => string | void
}

export type IosCaretProps = {
  /** The text. Leave it out and the field keeps its own. */
  value?: string
  /** The text it starts with when you do not control it. */
  defaultValue?: string
  /** Called with the text after every change. */
  onValueChange?: (value: string) => void
  /** Called when the caret moves or the selection changes. */
  onSelectionChange?: (start: number, end: number) => void
  /** Your own words in the menu, after Cut, Copy and Paste. */
  actions?: IosCaretAction[]
  /** Shows the menu. */
  menu?: boolean
  /** A plain loupe. Without it the words bend along the rim, like under real glass. */
  flat?: boolean
  /** How large the loupe shows the words. */
  magnification?: number
  /** Lets people select and copy, not write. */
  readOnly?: boolean
  /** Caret, handles and selection. */
  color?: string
  /** The words. The theme's text colour when left out. */
  textColor?: string
  /** Name for screen readers. */
  label?: string
  className?: string
}

type Place = { l: number; r: number; y: number }
type Drag = { mode: "press" | "range" | "start" | "end" | "caret"; id: number; x: number; y: number; dx: number; dy: number; moved: boolean }

const POP = { type: "spring", stiffness: 520, damping: 28 } as const
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(a, v))
const WORD = /[\p{L}\p{N}'’-]/u

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function wordAt(text: string, i: number): [number, number] {
  if (!WORD.test(text[i] ?? "") && WORD.test(text[i - 1] ?? "")) i--
  let [a, b] = [i, i]
  while (a > 0 && WORD.test(text[a - 1])) a--
  while (b < text.length && WORD.test(text[b])) b++
  return a === b ? [a, Math.min(text.length, a + 1)] : [a, b]
}

/** The picture that tells the glass where to look: straight through in the middle, ever further out along the rim. */
function rim(w: number, h: number, pad: number, push: number) {
  const [cw, ch] = [w + pad * 2, h + pad * 2]
  const c = Object.assign(document.createElement("canvas"), { width: cw, height: ch })
  const g = c.getContext("2d")!
  const img = g.createImageData(cw, ch)
  const r = h / 2
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      // Distance from the spine of the capsule: 0 in the middle, 1 on the rim
      const px = x + 0.5 - cw / 2
      const dx = px - clamp(px, r - w / 2, w / 2 - r)
      const dy = y + 0.5 - ch / 2
      const far = Math.min(1, Math.hypot(dx, dy) / r)
      const k = far > 0.5 ? ((far - 0.5) / 0.5) ** 2.6 * pad * 0.92 : 0
      const n = Math.hypot(dx, dy) || 1
      const i = (y * cw + x) * 4
      img.data[i] = 127.5 + ((dx / n) * k * 255) / push
      img.data[i + 1] = 127.5 + ((dy / n) * k * 255) / push
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

/**
 * A text field that feels like an iPhone's. Press twice on a word, pull the handles, and a loupe shows the
 * letters your finger covers. Under it is a real text field, so typing, undo and screen readers work.
 */
export function IosCaret({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSelectionChange,
  actions = [],
  menu = true,
  flat = false,
  magnification = 1.25,
  readOnly = false,
  color = "#0a7cff",
  textColor,
  label = "Text",
  className,
}: IosCaretProps) {
  const id = useId().replace(/[^\w-]/g, "")
  const reduce = useStill()
  const [own, setOwn] = useState(defaultValue)
  const value = valueProp ?? own
  const [sel, setSel] = useState<[number, number]>([0, 0])
  const [on, setOn] = useState(false)
  const [open, setOpen] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [layout, setLayout] = useState<{ at: Place[]; line: number; em: number; width: number }>({ at: [], line: 0, em: 16, width: 0 })
  const root = useRef<HTMLDivElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const tap = useRef({ time: 0, x: 0, y: 0, count: 0 })
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  const clip = useRef("")
  /** Where a mouse selection started. */
  const anchor = useRef(0)
  const [start, end] = [Math.min(sel[0], value.length), Math.min(sel[1], value.length)]
  const range = end > start

  // The place of every letter, read once per text and size.
  const measure = useCallback(() => {
    const node = mirror.current?.firstChild
    const el = root.current
    if (!node || !el) return
    const box = el.getBoundingClientRect()
    const zoom = box.width / el.offsetWidth || 1
    const css = getComputedStyle(el)
    const r = document.createRange()
    const at: Place[] = []
    const n = node.textContent!.length
    for (let i = 0; i < n; i++) {
      r.setStart(node, i)
      r.setEnd(node, i + 1)
      const list = r.getClientRects()
      const q = list[list.length - 1] ?? box
      at.push({ l: (q.left - box.left) / zoom, r: (q.right - box.left) / zoom, y: (q.top + q.height / 2 - box.top) / zoom })
    }
    setLayout({ at, line: parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.5, em: parseFloat(css.fontSize), width: el.offsetWidth })
  }, [])
  useLayoutEffect(measure, [measure, value])
  useEffect(() => {
    const watch = new ResizeObserver(measure)
    watch.observe(root.current!)
    document.fonts?.ready.then(measure)
    return () => watch.disconnect()
  }, [measure])
  useEffect(() => () => clearTimeout(hold.current), [])

  const { at, line, em } = layout
  const place = (i: number): Place => at[Math.min(i, at.length - 1)] ?? { l: 0, r: 0, y: line / 2 }
  const select = (a: number, b: number) => {
    const [from, to] = a <= b ? [a, b] : [b, a]
    setSel([from, to])
    if (from !== start || to !== end) onSelectionChange?.(from, to)
    field.current?.setSelectionRange(from, to)
  }
  const nearest = (x: number, y: number) => {
    let best = 0
    let score = Infinity
    at.forEach((p, i) => {
      const s = Math.max(0, Math.abs(p.y - y) - line * 0.02) * 40 + Math.abs(p.l - x)
      if (s < score) [best, score] = [i, s]
    })
    return Math.min(best, value.length)
  }

  // The loupe glides after the finger.
  const spring = { stiffness: 900, damping: 62, mass: 0.9 }
  const lx = useSpring(0, spring)
  const ly = useSpring(0, spring)
  const W = Math.round(line * 3.5)
  const H = Math.round(line * 2.6)
  // Words beyond the rim, for the glass to pull in
  const pad = Math.round(H * 0.3)
  const lift = line * 2.28
  const [bound, setBound] = useState(-1e4)
  const loupeX = useTransform(lx, (x) => x - W / 2)
  const loupeY = useTransform(ly, (y) => Math.max(bound, y - lift - H / 2))
  const innerX = useTransform(lx, (x) => pad + W / 2 - x * magnification)
  const innerY = useTransform(ly, (y) => pad + H / 2 - y * magnification)
  const looking = drag !== null && drag.mode !== "press"
  const look = (x: number, i: number, jump = false) => {
    const y = place(i).y
    if (jump || reduce) {
      lx.jump(x)
      ly.jump(y)
    } else {
      lx.set(x)
      ly.set(y)
    }
  }
  const [map, setMap] = useState("")
  const push = pad * 2
  useEffect(() => {
    // Safari cannot use a picture inside this kind of filter, so its loupe stays flat.
    const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent)
    setMap(!flat && !safari && layout.width ? rim(W, H, pad, push) : "")
  }, [flat, W, H, pad, push, layout.width])

  const point = (e: { clientX: number; clientY: number }) => {
    const box = root.current!.getBoundingClientRect()
    const zoom = box.width / root.current!.offsetWidth || 1
    return [(e.clientX - box.left) / zoom, (e.clientY - box.top) / zoom]
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || drag || (e.target as Element).closest("[data-menu]")) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {} // A pointer made by code cannot be captured.
    const [x, y] = point(e)
    setBound(-root.current!.getBoundingClientRect().top + 6)
    const next: Drag = { mode: "press", id: e.pointerId, x, y, dx: 0, dy: 0, moved: false }
    const reach = Math.max(18, em * 0.95)
    const grab = (i: number, edge: "start" | "end") => {
      const p = edge === "end" ? { l: place(i - 1).r, y: place(i - 1).y } : place(i)
      const top = edge === "start" ? -line * 0.5 : line * 0.5
      const near = Math.hypot(x - p.l, y - p.y - top) < reach || (Math.abs(x - p.l) < reach * 0.5 && Math.abs(y - p.y) < line * 0.6)
      if (near) Object.assign(next, { mode: edge, dx: p.l - x, dy: p.y - y })
      return near
    }
    if (on && range) {
      if (!grab(end, "end")) grab(start, "start")
    } else if (on) {
      const p = place(start)
      if (Math.abs(p.l - x) < reach * 0.8 && Math.abs(p.y - y) < line * 0.6) Object.assign(next, { mode: "caret", dx: p.l - x, dy: p.y - y })
    }
    setDrag(next.mode === "caret" ? { ...next, mode: "press" } : next)
    if (next.mode === "start" || next.mode === "end") {
      setOpen(false)
      look(x + next.dx, next.mode === "start" ? start : end - 1, true)
    }
    clearTimeout(hold.current)
    if (e.pointerType !== "mouse" && (next.mode === "press" || next.mode === "caret")) {
      // Rest the finger and the caret comes along with it.
      hold.current = setTimeout(() => {
        const i = nearest(x, y)
        setOn(true)
        setOpen(false)
        select(i, i)
        look(x, i, true)
        setDrag({ ...next, mode: "caret", dx: 0, dy: 0, moved: true })
      }, 380)
    }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return
    const [px, py] = point(e)
    const far = Math.hypot(px - drag.x, py - drag.y) > 5
    let now = drag
    if (drag.mode === "press") {
      if (!far) return
      clearTimeout(hold.current)
      // A finger that slides at once wants to scroll. A mouse wants to select.
      if (e.pointerType !== "mouse") return setDrag({ ...drag, moved: true })
      const i = nearest(drag.x, drag.y)
      const caret = on && !range && Math.abs(place(start).l - drag.x) < em * 0.5 && Math.abs(place(start).y - drag.y) < line * 0.6
      now = { ...drag, mode: caret ? "caret" : "range", moved: true }
      setOn(true)
      setOpen(false)
      if (!caret) {
        anchor.current = i
        look(px, i, true)
      }
    }
    const [x, y] = [px + now.dx, py + now.dy]
    const i = nearest(x, y)
    if (now.mode === "caret") select(i, i)
    if (now.mode === "range") select(anchor.current, i)
    // Past the other handle, the two trade places.
    if (now.mode === "end") {
      if (i < start) now = { ...now, mode: "start" }
      if (i !== start) select(start, i)
    } else if (now.mode === "start") {
      if (i > end) now = { ...now, mode: "end" }
      if (i !== end) select(i, end)
    }
    look(clamp(x, 0, layout.width), i)
    if (now !== drag || !drag.moved) setDrag({ ...now, moved: true })
  }
  const onPointerUp = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return
    clearTimeout(hold.current)
    setDrag(null)
    if (e.nativeEvent.isTrusted) field.current?.focus({ preventScroll: true })
    setOn(true)
    if (drag.mode !== "press") return setOpen(true)
    if (drag.moved) return
    const [x, y] = [drag.x, drag.y]
    const t = tap.current
    const again = e.timeStamp - t.time < 420 && Math.hypot(x - t.x, y - t.y) < 24
    tap.current = { time: e.timeStamp, x, y, count: again ? t.count + 1 : 1 }
    const i = nearest(x, y)
    if (tap.current.count === 2) {
      select(...wordAt(value, i))
      return setOpen(true)
    }
    if (tap.current.count > 2) {
      select(0, value.length)
      return setOpen(true)
    }
    if (range && i >= start && i <= end) return setOpen(!open)
    // A finger lands between words, a mouse exactly where it points.
    const [a, b] = wordAt(value, i)
    const to = e.pointerType === "mouse" || i <= a || i >= b ? i : i - a < b - i ? a : b
    if (!range && to === start && on) return setOpen(!open)
    select(to, to)
    setOpen(false)
  }

  const insert = (words: string) => {
    const el = field.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(start, end)
    // This way the browser keeps it in its undo list.
    if (document.execCommand(words ? "insertText" : "delete", false, words)) return
    el.setRangeText(words, start, end, "end")
    change(el.value)
  }
  const change = (next: string) => {
    setOwn(next)
    onValueChange?.(next)
    const el = field.current!
    setSel([el.selectionStart, el.selectionEnd])
    setOpen(false)
  }
  const words = value.slice(start, end)
  const copy = () => {
    clip.current = words
    navigator.clipboard?.writeText(words).catch(() => {})
  }
  const paste = async () => insert((await navigator.clipboard?.readText().catch(() => "")) || clip.current)
  const items: [string, () => void][] = range
    ? [
        ...(readOnly ? [] : [["Cut", () => (copy(), insert(""))] as [string, () => void]]),
        ["Copy", copy],
        ...(readOnly ? [] : [["Paste", paste] as [string, () => void]]),
        ...actions.map(({ label: name, run }): [string, () => void] => [
          name,
          () => {
            const out = run(words)
            if (typeof out !== "string" || readOnly) return
            insert(out)
            field.current!.setSelectionRange(start, start + out.length)
            setSel([start, start + out.length])
          },
        ]),
      ]
    : [
        ["Select", () => select(...wordAt(value, start))],
        ["Select All", () => select(0, value.length)],
        ...(readOnly ? [] : [["Paste", paste] as [string, () => void]]),
      ]

  // One block of colour per line
  const blocks: { l: number; r: number; y: number }[] = []
  for (let i = start; i < end; i++) {
    const p = place(i)
    const b = blocks.at(-1)
    if (b && Math.abs(b.y - p.y) < line * 0.4) b.r = Math.max(b.r, p.r)
    else blocks.push({ ...p })
  }
  const first = blocks[0]
  const lastBlock = blocks.at(-1)
  const caret = place(start)
  const menuBox = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState({ x: 0, y: 0, below: false })
  const showMenu = menu && on && open && !drag && (range || !readOnly)
  const top = (range ? first!.y : caret.y) - line * 0.5
  const bottom = (range ? lastBlock!.y : caret.y) + line * 0.5
  const mid = !range ? caret.l : blocks.length === 1 ? (first!.l + first!.r) / 2 : layout.width / 2
  useLayoutEffect(() => {
    if (!showMenu || !menuBox.current) return
    const w = menuBox.current.offsetWidth
    const h = menuBox.current.offsetHeight
    const gap = em * (range ? 0.45 : 0.3)
    const below = root.current!.getBoundingClientRect().top + top - gap - h < 4
    const x = clamp(mid - w / 2, 0, layout.width - w)
    const y = below ? bottom + gap : top - gap - h
    setSpot({ x, y, below })
  }, [showMenu, range, top, bottom, mid, em, layout.width])

  const thick = Math.max(2, em * 0.085)
  const ball = em * 0.365
  const fill = on && blocks.map((b, i) => <i key={i} className="absolute opacity-20" style={{ background: color, left: b.l, width: b.r - b.l, top: b.y - line / 2, height: line }} />)
  const marks = (inLoupe: boolean) =>
    on && (
      <>
        {range ? (
          (["start", "end"] as const).map((edge) => {
            const p = edge === "start" ? { x: first!.l, y: first!.y } : { x: lastBlock!.r, y: lastBlock!.y }
            const big = drag?.mode === edge && !inLoupe
            return (
              <motion.i key={edge} initial={inLoupe ? false : { scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={reduce ? { duration: 0 } : POP} className="absolute" style={{ left: p.x - thick / 2, top: p.y - line / 2, width: thick, height: line, background: color }}>
                <i className="absolute left-1/2 -translate-x-1/2 rounded-full transition-[scale] duration-150" style={{ background: color, width: ball * 2, height: ball * 2, scale: big ? 1.25 : 1, [edge === "start" ? "bottom" : "top"]: "calc(100% - 1px)" }} />
              </motion.i>
            )
          })
        ) : (
          <i className="absolute transition-[translate] duration-120 ease-out motion-reduce:transition-none" style={{ translate: `${caret.l - thick / 2}px ${caret.y - em * 0.62}px`, left: 0, top: 0, width: thick, height: em * 1.24 }}>
            <i key={`${start}-${drag?.mode}`} className={cn("block size-full rounded-full transition-[scale] duration-150", !drag && "[animation:ios-caret-blink_1.1s_.45s_infinite]", drag?.mode === "caret" && !inLoupe && "scale-[1.5_1.15]")} style={{ background: color }} />
          </i>
        )}
      </>
    )
  const type = "font-[inherit] leading-[inherit] tracking-[inherit] whitespace-pre-wrap [overflow-wrap:break-word]"

  return (
    <div
      ref={root}
      className={cn("relative cursor-text touch-pan-y text-[20px] leading-[1.48] text-foreground select-none [-webkit-touch-callout:none] [-webkit-user-select:none]", className)}
      style={{ color: textColor } as CSSProperties}
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        clearTimeout(hold.current)
        setDrag(null)
      }}
    >
      <style>{"@keyframes ios-caret-blink{0%,45%{opacity:1}60%,85%{opacity:0}100%{opacity:1}}"}</style>
      <textarea
        ref={field}
        aria-label={label}
        readOnly={readOnly}
        spellCheck={false}
        value={value}
        onChange={(e) => change(e.target.value)}
        onSelect={(e) => {
          const { selectionStart: a, selectionEnd: b } = e.currentTarget
          if (drag || (a === start && b === end) || document.activeElement !== e.currentTarget) return
          setSel([a, b])
          onSelectionChange?.(a, b)
          setOpen(b > a)
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return
          if (open) setOpen(false)
          else e.currentTarget.blur()
        }}
        onFocus={() => setOn(true)}
        onBlur={(e) => {
          if (e.relatedTarget && root.current?.contains(e.relatedTarget)) return
          setOn(false)
          setOpen(false)
        }}
        className={cn("pointer-events-none absolute inset-0 z-[-1] m-0 size-full resize-none overflow-hidden border-0 bg-transparent p-0 opacity-0 outline-none", type)}
      />
      <div aria-hidden>
        <div className="absolute inset-0">
          {fill}
          {marks(false)}
        </div>
        {/* The empty letter at the end gives the caret a place after the last one */}
        <div ref={mirror} className={cn("relative", type)}>{`${value}\u200b`}</div>
      </div>

      <AnimatePresence>
        {looking && (
          <motion.div
            aria-hidden
            key="loupe"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.3, transition: { duration: 0.13, ease: "easeIn" } }}
            transition={reduce ? { duration: 0.1 } : { scale: { type: "spring", stiffness: 420, damping: 30 }, opacity: { duration: 0.24, ease: "linear" } }}
            className="pointer-events-none absolute top-0 left-0 z-20 overflow-clip bg-background shadow-[0_0_.5em_rgb(0_0_0/.05),0_0_0_1px_rgb(0_0_0/.035)] dark:shadow-[0_0_.9em_rgb(0_0_0/.5),0_0_0_1px_rgb(255_255_255/.13)]"
            style={{ x: loupeX, y: loupeY, width: W, height: H, borderRadius: H / 2, transformOrigin: `50% ${100 + ((lift - H / 2) / H) * 100}%` }}
          >
            {map && (
              <svg className="absolute size-0">
                <filter id={`${id}-glass`} x="0" y="0" width={W + pad * 2} height={H + pad * 2} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                  <feImage href={map} x="0" y="0" width={W + pad * 2} height={H + pad * 2} preserveAspectRatio="none" result="rim" />
                  <feDisplacementMap in="SourceGraphic" in2="rim" scale={push} xChannelSelector="R" yChannelSelector="G" />
                </filter>
              </svg>
            )}
            <div className="absolute overflow-clip" style={{ inset: -pad, filter: map ? `url(#${id}-glass)` : undefined }}>
              <motion.div className="absolute top-0 left-0" style={{ width: layout.width, x: innerX, y: innerY, scale: magnification, transformOrigin: "0 0" }}>
                {fill}
                <div className={cn("relative", type)}>{`${value}\u200b`}</div>
              </motion.div>
            </div>
            {/* The handles lie on the glass, so the rim does not squash them */}
            <div className="absolute" style={{ inset: -pad }}>
              <motion.div className="absolute top-0 left-0" style={{ width: layout.width, x: innerX, y: innerY, scale: magnification, transformOrigin: "0 0" }}>
                {marks(true)}
              </motion.div>
            </div>
            <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_.5em_rgb(0_0_0/.045)] dark:shadow-[inset_0_0_.5em_rgb(255_255_255/.07)]" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMenu && (
          <motion.div
            ref={menuBox}
            key={range ? "range" : "caret"}
            data-menu
            role="toolbar"
            aria-label="Edit"
            initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={reduce ? { duration: 0.1 } : { ...POP, opacity: { duration: 0.18, ease: "linear" } }}
            onPointerMove={(e) => e.stopPropagation()}
            className="absolute z-30 flex h-[2.95em] w-max cursor-default overflow-clip rounded-full bg-popover/74 text-[clamp(12px,.67em,20px)] leading-none text-popover-foreground shadow-[0_.5em_2em_rgb(0_0_0/.1),0_.1em_.4em_rgb(0_0_0/.05),0_0_0_1px_color-mix(in_oklab,var(--foreground)_9%,transparent)]"
            style={{ left: spot.x, top: spot.y, transformOrigin: spot.below ? "50% 0%" : "50% 100%" }}
          >
            {/* Milk glass: thick in the middle, so the words below come through along the edges */}
            <i aria-hidden className="absolute inset-0 bg-foreground/4 backdrop-blur-md [mask:linear-gradient(transparent,#000_34%,#000_62%,transparent)]" />
            {items.map(([name, run], i) => (
              <span key={name} className="relative flex items-center">
                {i > 0 && <i className="h-[1.2em] w-px bg-foreground/14" />}
                <button
                  type="button"
                  onClick={() => {
                    run()
                    // Choosing words leaves the menu there for the next step.
                    if (!name.startsWith("Select")) setOpen(false)
                  }}
                  className="h-full cursor-pointer px-[1.35em] whitespace-nowrap outline-ring transition-colors duration-100 hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-4 active:bg-foreground/15"
                >
                  {name}
                </button>
              </span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
