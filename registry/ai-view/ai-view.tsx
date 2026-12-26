"use client"

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { Bot, Check, Copy, UserRound } from "lucide-react"
import { Fragment, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type Reader = "human" | "machine"

export type AiViewProps = {
  /** The page, in Markdown. Both views come from this one text. */
  markdown: string
  value?: Reader
  defaultValue?: Reader
  onValueChange?: (reader: Reader) => void
  labels?: { human: string; machine: string }
  /** Colour of the sweep. */
  color?: string
  /** Seconds for the sweep. */
  duration?: number
  /** Width of the noise around the sweep, in px. */
  noise?: number
  className?: string
}

type Block =
  | { kind: "title"; level: number; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[]; ordered: boolean }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "code"; lang: string; text: string }

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim())

/** Reads the common part of Markdown: titles, text, lists, tables and code. */
function read(markdown: string): { block: Block; raw: string }[] {
  const lines = markdown.replace(/\r/g, "").trim().split("\n")
  const out: { block: Block; raw: string }[] = []
  for (let i = 0; i < lines.length; ) {
    if (!lines[i].trim()) {
      i++
      continue
    }
    const start = i
    const take = (test: (l: string) => boolean) => {
      while (i < lines.length && test(lines[i])) i++
      return lines.slice(start, i)
    }
    let block: Block
    const title = /^(#{1,4})\s+(.*)$/.exec(lines[i])
    if (title) {
      i++
      block = { kind: "title", level: title[1].length, text: title[2] }
    } else if (lines[i].startsWith("```")) {
      i++
      while (i < lines.length && !lines[i].startsWith("```")) i++
      i++
      block = { kind: "code", lang: lines[start].slice(3), text: lines.slice(start + 1, i - 1).join("\n") }
    } else if (/^\s*([-*]|\d+\.)\s/.test(lines[i])) {
      const rows = take((l) => /^\s*([-*]|\d+\.)\s/.test(l))
      block = { kind: "list", ordered: /^\s*\d/.test(rows[0]), items: rows.map((r) => r.replace(/^\s*([-*]|\d+\.)\s+/, "")) }
    } else if (lines[i].trim().startsWith("|")) {
      const rows = take((l) => l.trim().startsWith("|"))
      block = { kind: "table", head: cells(rows[0]), rows: rows.slice(2).map(cells) }
    } else {
      const rows = take((l) => !!l.trim() && !/^(#{1,4}\s|```|\||\s*([-*]|\d+\.)\s)/.test(l))
      block = { kind: "text", text: rows.join(" ") }
    }
    out.push({ block, raw: lines.slice(start, Math.max(i, start + 1)).join("\n") })
    if (i === start) i++
  }
  return out
}

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g
/** Only addresses that are safe to open become links. */
const safe = (url: string) => /^(https?:|mailto:|\/|#)/i.test(url)

function inline(text: string): ReactNode {
  return text.split(INLINE).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (link) return safe(link[2]) ? <a key={i} href={link[2]} className="rounded-sm underline decoration-foreground/25 underline-offset-[3px] outline-none hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring">{link[1]}</a> : link[1]
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
    if (/^`.+`$/.test(part)) return <code key={i} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.88em]">{part.slice(1, -1)}</code>
    return <Fragment key={i}>{part}</Fragment>
  })
}

/** The signs of Markdown are quiet, the words are not. */
function source(raw: string): ReactNode {
  return raw.split(/(^#{1,4}\s|\*\*|`+\w*|\[|\]\([^)\s]+\)|\||^[-*]\s|^\d+\.\s|:?-{3,}:?)/gm).map((part, i) => (i % 2 ? <span key={i} className="text-muted-foreground">{part}</span> : part))
}

function Human({ block }: { block: Block }) {
  if (block.kind === "title") {
    const Tag = `h${Math.min(6, block.level + 1)}` as "h2"
    return <Tag className={cn("font-semibold tracking-[-0.03em] text-balance", block.level === 1 ? "text-[30px] leading-9" : block.level === 2 ? "pt-2 text-[19px] leading-7" : "text-[15px] leading-6")}>{inline(block.text)}</Tag>
  }
  if (block.kind === "text") return <p className="text-[15px] leading-6 text-pretty">{inline(block.text)}</p>
  if (block.kind === "code") return <pre className="overflow-x-auto rounded-xl bg-muted px-4 py-3 font-mono text-[13px] leading-5">{block.text}</pre>
  if (block.kind === "list") {
    const Tag = block.ordered ? "ol" : "ul"
    return <Tag className={cn("space-y-1 pl-5 text-[15px] leading-6 marker:text-muted-foreground", block.ordered ? "list-decimal" : "list-disc")}>{block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}</Tag>
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-[14px] leading-5">
        <thead className="bg-muted text-muted-foreground"><tr>{block.head.map((c, i) => <th key={i} className="px-3.5 py-2 font-medium">{inline(c)}</th>)}</tr></thead>
        <tbody>{block.rows.map((row, i) => <tr key={i} className="border-t border-border">{row.map((c, j) => <td key={j} className={cn("px-3.5 py-2", j > 0 && "text-muted-foreground")}>{inline(c)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const GLYPHS = "#*[]()|-_`01<>/=+:;"

/** One page for people and for machines. A sweep of noise turns the text into its Markdown, line by line in the same place. */
export function AiView({ markdown, value, defaultValue = "human", onValueChange, labels = { human: "Human", machine: "Machine" }, color = "#22c55e", duration = 1.1, noise = 90, className }: AiViewProps) {
  const id = useId()
  const calm = useReducedMotion()
  const [own, setOwn] = useState<Reader>(defaultValue)
  const reader = value ?? own
  const [copied, setCopied] = useState(false)
  const blocks = useMemo(() => read(markdown), [markdown])
  const page = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // Where the sweep stands, 0 to 1. Left of it is the machine's view.
  const at = useRef(reader === "machine" ? 1 : 0)
  const look = useRef({ color, duration, noise })
  useEffect(() => {
    look.current = { color, duration, noise }
  }, [color, duration, noise])

  useEffect(() => {
    const el = page.current
    const board = canvas.current
    const ctx = board?.getContext("2d")
    if (!el || !board || !ctx) return
    const goal = reader === "machine" ? 1 : 0
    const show = () => el.style.setProperty("--cut", at.current >= 1 ? "200%" : at.current <= 0 ? "-200%" : `${at.current * el.clientWidth}px`)
    const from = at.current
    if (calm || from === goal) {
      at.current = goal
      show()
      return
    }
    let frame = 0
    const start = performance.now()
    const ratio = Math.min(2, devicePixelRatio || 1)
    const w = el.clientWidth
    const h = el.clientHeight
    board.width = Math.round(w * ratio)
    board.height = Math.round(h * ratio)
    let bits: { x: number; y: number; w: number; h: number; a: number; sign: string | null; until: number }[] = []
    const paint = (now: number) => {
      const t = Math.min(1, (now - start) / (look.current.duration * 1000 * Math.max(0.3, Math.abs(goal - from))))
      const k = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
      at.current = from + (goal - from) * k
      show()
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      bits = bits.filter((b) => b.until > now)
      if (t < 1) {
        const wide = look.current.noise
        const x = at.current * w
        // Thin streaks and loose signs, dense at the line and rare away from it.
        for (let i = 0; i < h / 13; i++) {
          const off = (Math.random() + Math.random() - 1) * wide
          const near = 1 - Math.abs(off) / wide
          const sign = Math.random() > 0.62 ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : null
          bits.push({ x: x + off, y: Math.floor((Math.random() * h) / 6) * 6, w: 4 + Math.random() ** 3 * 74 * near, h: Math.random() > 0.8 ? 5 : 2, a: 0.25 + near * 0.75, sign, until: now + 40 + Math.random() * 110 })
        }
      }
      ctx.fillStyle = look.current.color
      ctx.font = "12px ui-monospace, monospace"
      for (const b of bits) {
        ctx.globalAlpha = b.a
        if (b.sign) ctx.fillText(b.sign, b.x, b.y)
        else ctx.fillRect(b.x - b.w / 2, b.y, b.w, b.h)
      }
      ctx.globalAlpha = 1
      if (t < 1 || bits.length) frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(frame)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, board.width, board.height)
    }
  }, [reader, calm])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const choose = (next: Reader) => {
    setOwn(next)
    if (next !== reader) onValueChange?.(next)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
    } catch {
      return
    }
    setCopied(true)
  }

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 34 }}>
      <div className={cn("w-full text-foreground", className)}>
        <div className="mb-5 flex h-9 items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Who reads this page" className="flex h-9 rounded-full bg-muted p-0.5 text-[13px] font-medium">
            {(["human", "machine"] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={reader === r}
                tabIndex={reader === r ? 0 : -1}
                onClick={() => choose(r)}
                onKeyDown={(e) => {
                  if (!/^Arrow/.test(e.key)) return
                  e.preventDefault()
                  choose(r === "human" ? "machine" : "human")
                  ;((e.currentTarget.nextElementSibling ?? e.currentTarget.previousElementSibling) as HTMLElement | null)?.focus()
                }}
                className={cn("relative flex items-center gap-1.5 rounded-full px-3 transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring", reader !== r && "text-muted-foreground hover:text-foreground")}
              >
                {reader === r && <motion.span layoutId={`${id}-on`} className="absolute inset-0 rounded-full bg-background shadow-[0_1px_2px_rgb(0_0_0/0.12)]" />}
                {r === "human" ? <UserRound className="relative size-3.5" /> : <Bot className="relative size-3.5" />}
                <span className="relative">{labels[r]}</span>
              </button>
            ))}
          </div>
          <AnimatePresence initial={false}>
            {reader === "machine" && (
              <motion.button key="copy" type="button" onClick={copy} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }} whileTap={{ scale: 0.97 }} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                {copied ? <Check className="size-3.5" strokeWidth={3} style={{ color }} /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <div ref={page} className="relative space-y-4 overflow-x-clip" style={{ ["--cut" as string]: defaultValue === "machine" ? "200%" : "-200%" }}>
          {blocks.map(({ block, raw }, i) => (
            // Both views of a block lie in one cell, so nothing moves when they change.
            <div key={i} className="grid grid-cols-[minmax(0,1fr)] items-start *:col-start-1 *:row-start-1">
              <div inert={reader !== "human"} style={{ clipPath: "inset(-8px -8px -8px var(--cut))" }}><Human block={block} /></div>
              <pre inert={reader !== "machine"} className="font-mono text-[13px] leading-5 whitespace-pre-wrap" style={{ clipPath: "inset(-8px calc(100% - var(--cut)) -8px -8px)" }}>{source(raw)}</pre>
            </div>
          ))}
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        </div>
      </div>
    </MotionConfig>
  )
}
