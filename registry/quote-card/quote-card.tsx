"use client"

import { Check, Copy, Download, Quote, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type QuoteLook = {
  name: string
  paper: string
  ink: string
  /** Colour of the marker. Leave it out for no marker. */
  marker?: string
  font: "serif" | "sans" | "mono"
  /** Shows the passage where it stands in its paragraph, like a page of a book. */
  page?: boolean
}
export type QuotePassage = { text: string; /** Paragraph that it comes from. */ context?: string }

export type QuoteCardProps = {
  /** Your article. Select a passage in it. */
  children: ReactNode
  /** Title and place of the article, at the foot of the card. */
  title: string
  source: string
  looks?: QuoteLook[]
  /** Marker colour of the looks that have no colour of their own. */
  marker?: string
  /** Paper of the plain card. */
  color?: string
  /** Passage on the cards. Null closes them. */
  passage?: QuotePassage | null
  onPassageChange?: (passage: QuotePassage | null) => void
  /** Card in front. */
  look?: number
  onLookChange?: (index: number) => void
  className?: string
}

/** The plain looks take the font of your site. */
const FONT = { serif: 'Charter, "Iowan Old Style", Georgia, serif', sans: "ui-sans-serif, system-ui, sans-serif", mono: 'ui-monospace, "Cascadia Mono", Consolas, monospace' }
/** Cards are 4 by 5, the shape of a post. */
const [W, H] = [1080, 1350]

type Word = { text: string; marked: boolean }
type Line = { words: Word[]; width: number }

function wrap(pen: CanvasRenderingContext2D, words: Word[], width: number) {
  const lines: Line[] = []
  let line: Word[] = []
  for (const word of words) {
    const next = [...line, word]
    if (line.length && pen.measureText(next.map((w) => w.text).join(" ")).width > width) {
      lines.push({ words: line, width: pen.measureText(line.map((w) => w.text).join(" ")).width })
      line = [word]
    } else line = next
  }
  if (line.length) lines.push({ words: line, width: pen.measureText(line.map((w) => w.text).join(" ")).width })
  return lines
}

/** One drawing for the screen and for the file, so you get what you saw. `ink` runs the marker, 0 to 1. */
function draw(pen: CanvasRenderingContext2D, look: QuoteLook, passage: QuotePassage, title: string, source: string, ink: number, site?: string) {
  const family = look.font === "sans" && site ? site : FONT[look.font]
  const pad = 104
  const room = W - pad * 2
  const foot = 190
  pen.fillStyle = look.paper
  pen.fillRect(0, 0, W, H)
  pen.textBaseline = "alphabetic"

  const split = (text: string, marked: boolean) => text.split(/\s+/).filter(Boolean).map((word) => ({ text: word, marked }))
  let words = split(passage.text, true)
  const context = passage.context ?? ""
  const at = context.indexOf(passage.text)
  if (look.page && at >= 0) words = [...split(context.slice(0, at), false).slice(-14), ...words, ...split(context.slice(at + passage.text.length), false)]

  // As big as it fits.
  const weight = look.font === "sans" ? "650" : "400"
  let size = look.page ? 50 : look.font === "mono" ? 60 : 84
  const lead = look.font === "sans" ? 1.2 : 1.42
  let lines: Line[] = []
  for (; size > 26; size -= 2) {
    pen.font = `${weight} ${size}px ${family}`
    pen.letterSpacing = look.font === "sans" ? `${-size * 0.03}px` : "0px"
    lines = wrap(pen, words, room)
    if (lines.length * size * lead < H - pad - foot || look.page) break
  }
  const most = Math.floor((H - pad - foot) / (size * lead))
  const marks = lines.slice(0, most).filter((l) => l.words.some((w) => w.marked)).length
  let row = 0
  let y = pad + size
  for (const line of lines.slice(0, most)) {
    const text = line.words.map((w) => w.text).join(" ")
    const first = line.words.findIndex((w) => w.marked)
    if (first >= 0) {
      if (look.marker) {
        // Line by line, from left to right, with ends that are not quite straight.
        const part = Math.max(0, Math.min(1, ink * marks - row))
        const before = line.words.slice(0, first).map((w) => w.text).join(" ")
        const last = line.words.findLastIndex((w) => w.marked)
        const from = pad + (first ? pen.measureText(`${before} `).width : 0)
        const to = pad + pen.measureText(line.words.slice(0, last + 1).map((w) => w.text).join(" ")).width
        const [a, b, x] = [y - size * 0.92, y + size * 0.3, from - 12 + (to - from + 24) * part]
        if (part > 0) {
          pen.fillStyle = look.marker
          pen.beginPath()
          pen.moveTo(from - 14, a + (row % 2) * 5)
          pen.lineTo(x + 5, a + ((row + 1) % 3) * 3)
          pen.lineTo(x, b)
          pen.lineTo(from - 9, b - (row % 3) * 3)
          pen.fill()
        }
      }
      row++
    }
    // On dark paper the marked words are dark. They change where the marker has been.
    const dark = look.marker && luminance(look.paper) < 0.3
    pen.fillStyle = look.ink
    pen.globalAlpha = look.page && first < 0 ? 0.6 : 1
    pen.fillText(text, pad, y)
    pen.globalAlpha = 1
    if (dark && first >= 0) {
      const part = Math.max(0, Math.min(1, ink * marks - row + 1))
      pen.save()
      pen.beginPath()
      pen.rect(pad - 14, y - size * 1.2, (line.width + 28) * part, size * 1.8)
      pen.clip()
      pen.fillStyle = look.paper
      pen.fillText(text, pad, y)
      pen.restore()
    }
    y += size * lead
  }

  pen.fillStyle = look.ink
  pen.letterSpacing = "0px"
  pen.font = `600 31px ${family}`
  pen.fillText(title, pad, H - pad - 20, room)
  pen.globalAlpha = 0.65
  pen.font = `400 29px ${family}`
  pen.fillText(source, pad, H - pad + 24, room)
  pen.globalAlpha = 1
}
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return 0.21 * r + 0.72 * g + 0.07 * b
}

function Card({ look, passage, title, source, front, calm }: { look: QuoteLook; passage: QuotePassage; title: string; source: string; front: boolean; calm: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const pen = canvas.current?.getContext("2d")
    if (!pen) return
    let frame = 0
    let start = 0
    const run = (time: number) => {
      start ||= time
      const t = !front ? 0 : calm ? 1 : Math.max(0, Math.min(1, (time - start - 180) / 620))
      draw(pen, look, passage, title, source, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, getComputedStyle(pen.canvas).fontFamily)
      if (front && t < 1 && look.marker) frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [look, passage, title, source, front, calm])
  return <canvas ref={canvas} width={W} height={H} role="img" aria-label={`${look.name}: ${passage.text}`} className="h-full rounded-[14px] shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_16px_36px_-14px_rgb(0_0_0/0.35)]" />
}

/** Select a passage and it becomes a card to share. The marker runs over it while you choose a look. */
export function QuoteCard({ children, title, source, looks, marker = "#f6e64b", color = "#2448ff", passage, onPassageChange, look, onLookChange, className }: QuoteCardProps) {
  const [own, setOwn] = useState<QuotePassage | null>(null)
  const [ownLook, setOwnLook] = useState(0)
  const [spot, setSpot] = useState<{ x: number; y: number; passage: QuotePassage } | null>(null)
  const [done, setDone] = useState<"copy" | "save" | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const calm = !!useReducedMotion()
  const now = passage === undefined ? own : passage
  const front = look ?? ownLook
  const all = useMemo<QuoteLook[]>(
    () =>
      looks ?? [
        { name: "Marker", paper: "#ffffff", ink: "#16130f", marker, font: "serif" },
        { name: "Colour", paper: color, ink: luminance(color) > 0.55 ? "#111111" : "#ffffff", font: "sans" },
        { name: "Page", paper: "#e9e4da", ink: "#2c2720", marker, font: "serif", page: true },
        { name: "Night", paper: "#111111", ink: "#f4f4f4", marker, font: "sans" },
        { name: "Typed", paper: "#f4f2ee", ink: "#26241f", font: "mono" },
      ],
    [looks, marker, color],
  )

  const setPassage = useCallback(
    (next: QuotePassage | null) => {
      setOwn(next)
      onPassageChange?.(next)
    },
    [onPassageChange],
  )
  const setLook = (next: number) => {
    setOwnLook(next)
    onLookChange?.(next)
  }

  // The button stands over the selection, wherever it was made: mouse, finger or keyboard.
  useEffect(() => {
    const change = () => {
      const picked = getSelection()
      const el = article.current
      const text = picked?.toString().replace(/\s+/g, " ").trim() ?? ""
      if (!el || !picked?.rangeCount || text.length < 8 || !el.contains(picked.anchorNode) || !el.contains(picked.focusNode)) return setSpot(null)
      const range = picked.getRangeAt(0)
      const line = range.getClientRects()[0]
      const box = root.current!.getBoundingClientRect()
      if (!line) return
      const start = range.startContainer.nodeType === 1 ? (range.startContainer as Element) : range.startContainer.parentElement
      const context = start?.closest("p, li, blockquote, h1, h2, h3")?.textContent?.replace(/\s+/g, " ").trim()
      setSpot({ x: Math.max(60, Math.min(box.width - 60, line.left + line.width / 2 - box.left)), y: Math.max(48, line.top - box.top), passage: { text: text.slice(0, 420), context } })
    }
    document.addEventListener("selectionchange", change)
    return () => document.removeEventListener("selectionchange", change)
  }, [])

  // A look that is set from outside brings its card to the middle.
  useEffect(() => {
    const el = track.current
    const card = el?.children[front] as HTMLElement | undefined
    if (!el || !card || !now) return
    const to = card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2
    if (Math.abs(el.scrollLeft - to) > card.offsetWidth * 0.5) el.scrollTo({ left: to, behavior: calm ? "auto" : "smooth" })
  }, [front, now, calm])

  const flash = (what: "copy" | "save") => {
    setDone(what)
    setTimeout(() => setDone(null), 1400)
  }
  const file = async () => {
    const canvas = document.createElement("canvas")
    canvas.width = W
    canvas.height = H
    draw(canvas.getContext("2d")!, all[front], now!, title, source, 1, getComputedStyle(root.current!).fontFamily)
    return new Promise<Blob>((ok, no) => canvas.toBlob((blob) => (blob ? ok(blob) : no(new Error("No image"))), "image/png"))
  }
  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": file() })])
    } catch {
      // Some browsers copy only text.
      await navigator.clipboard.writeText(`“${now!.text}” ${title}, ${source}`).catch(() => {})
    }
    flash("copy")
  }
  const save = async () => {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(await file())
    link.download = "quote.png"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    flash("save")
  }

  const pill = "flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] [&_svg]:size-4"
  return (
    <div ref={root} onKeyDown={(e) => e.key === "Escape" && now && setPassage(null)} className={cn("relative h-full w-full overflow-hidden bg-background text-foreground", className)}>
      <motion.div ref={article} inert={!!now} initial={false} animate={{ scale: now && !calm ? 0.96 : 1, opacity: now ? 0.25 : 1, filter: `blur(${now ? 6 : 0}px)` }} transition={{ duration: calm ? 0 : 0.35, ease: [0.3, 0, 0.2, 1] }} onScroll={() => setSpot(null)} className="h-full overflow-y-auto [scrollbar-width:none]">
        {children}
      </motion.div>

      <AnimatePresence>
        {spot && !now && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.8, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
            transition={{ type: "spring", bounce: 0.35, duration: 0.35 }}
            // The press must not clear the selection.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              setPassage(spot.passage)
              setLook(0)
              setSpot(null)
              getSelection()?.removeAllRanges()
            }}
            className="absolute z-10 flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-foreground px-3.5 text-[13px] font-medium text-background shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ left: spot.x, top: spot.y - 44, translate: "-50% 0" }}
          >
            <Quote className="size-3.5" fill="currentColor" /> Quote
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {now && (
          <motion.div role="dialog" aria-label="Quote card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.2 }} className="absolute inset-0 flex flex-col items-center gap-3 py-4 [container-type:size]">
            <motion.div
              ref={track}
              tabIndex={0}
              aria-label="Looks"
              initial={calm ? false : { y: 60, scale: 0.86 }}
              animate={{ y: 0, scale: 1 }}
              exit={calm ? undefined : { y: 40, scale: 0.92, transition: { duration: 0.2 } }}
              transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
              onScroll={(e) => {
                const el = e.currentTarget
                const middle = el.scrollLeft + el.clientWidth / 2
                const cards = [...el.children] as HTMLElement[]
                const near = cards.reduce((best, card, i) => (Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - middle) ? i : best), 0)
                if (near !== front && look === undefined) setLook(near)
              }}
              className="flex min-h-0 w-full flex-1 snap-x snap-mandatory items-center gap-4 overflow-x-auto px-[50%] outline-none [scrollbar-width:none]"
            >
              {all.map((item, i) => (
                <button
                  key={item.name}
                  type="button"
                  tabIndex={-1}
                  aria-label={item.name}
                  onClick={(e) => {
                    const card = e.currentTarget
                    track.current?.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - track.current.clientWidth / 2, behavior: calm ? "auto" : "smooth" })
                    setLook(i)
                  }}
                  className={cn("aspect-[4/5] h-[calc(100%-28px)] shrink-0 snap-center transition-[scale,opacity] duration-300 first:-ml-[calc((100cqh-134px)*0.4)] last:-mr-[calc((100cqh-134px)*0.4)]", i === front ? "scale-100" : "scale-90 opacity-70")}
                >
                  <Card look={item} passage={now} title={title} source={source} front={i === front} calm={calm} />
                </button>
              ))}
            </motion.div>
            <div aria-hidden className="flex gap-1.5">
              {all.map((item, i) => (
                <span key={item.name} className={cn("h-1.5 rounded-full bg-foreground transition-all duration-300", i === front ? "w-4" : "w-1.5 opacity-25")} />
              ))}
            </div>
            <div className="flex w-full max-w-[340px] gap-2 px-4">
              <button type="button" aria-label="Close" onClick={() => setPassage(null)} className={cn(pill, "max-w-10 bg-muted")}><X /></button>
              <button type="button" onClick={() => void copy()} className={cn(pill, "bg-muted")}>{done === "copy" ? <Check /> : <Copy />} {done === "copy" ? "Copied" : "Copy"}</button>
              <button type="button" onClick={() => void save()} className={cn(pill, "bg-foreground text-background")}>{done === "save" ? <Check /> : <Download />} {done === "save" ? "Saved" : "Save"}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
