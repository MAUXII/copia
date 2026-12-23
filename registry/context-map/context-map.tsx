"use client"

// Rebuilt from the context map by Flo (https://x.com/flohoeller/status/2113915401495351697). Only the video was used.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { X } from "lucide-react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react"
import { cn } from "@/lib/utils"

export type ContextKind = "system" | "tools" | "memory" | "file" | "chat" | "result"
export type ContextItem = {
  id: string
  label: string
  kind: ContextKind
  tokens: number
  /** One line about it: "Read at 0:24". */
  detail?: string
  /** What is inside, shown when the block is opened. */
  parts?: string[]
  /** Cannot be dropped, such as the system prompt. */
  fixed?: boolean
}

export type ContextMapProps = {
  items: ContextItem[]
  /** Size of the window, in tokens. */
  limit: number
  title?: ReactNode
  /** Adds a way to drop a block from the window. */
  onDrop?: (id: string) => void
  /** Adds a Compact button once the window is nearly full. */
  onCompact?: () => void
  /** Share of the window at which it counts as nearly full. */
  warnAt?: number
  /** Space between blocks, in px. */
  gap?: number
  systemColor?: string
  toolsColor?: string
  memoryColor?: string
  fileColor?: string
  chatColor?: string
  resultColor?: string
  className?: string
}

type Box = { x: number; y: number; w: number; h: number }
const KIND: Record<ContextKind, string> = { system: "System", tools: "Tools", memory: "Memory", file: "File", chat: "Chat", result: "Tool result" }
const SPRING = { type: "spring", stiffness: 260, damping: 32 } as const

const short = (n: number) => (n >= 99_950 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(".0", "")}k` : String(Math.round(n)))

/**
 * Splits a list where its weight halves, again and again, always across the longer side. The order
 * stays, so blocks keep their neighbours while they grow.
 */
function layout(items: ContextItem[], box: Box, out: Map<string, Box>) {
  if (!items.length) return
  if (items.length === 1) {
    out.set(items[0].id, box)
    return
  }
  const total = items.reduce((n, i) => n + i.tokens, 0) || 1
  let cut = 1
  let sum = items[0].tokens
  while (cut < items.length - 1 && Math.abs(sum + items[cut].tokens - total / 2) < Math.abs(sum - total / 2)) sum += items[cut++].tokens
  const share = sum / total
  const [a, b] = box.w > box.h * 1.1
    ? [{ ...box, w: box.w * share }, { ...box, x: box.x + box.w * share, w: box.w * (1 - share) }]
    : [{ ...box, h: box.h * share }, { ...box, y: box.y + box.h * share, h: box.h * (1 - share) }]
  layout(items.slice(0, cut), a, out)
  layout(items.slice(cut), b, out)
}

/** A number that runs to its new value. */
function Count({ value, format }: { value: number; format: (n: number) => string }) {
  const el = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const reduce = useReducedMotion()
  const first = useRef(format(value))
  useEffect(() => {
    const run = animate(shown.current, value, {
      duration: reduce ? 0 : 0.6,
      ease: "easeOut",
      onUpdate: (v) => {
        shown.current = v
        if (el.current) el.current.textContent = format(v)
      },
    })
    return () => run.stop()
  }, [value, format, reduce])
  return (
    <span ref={el} className="tabular-nums">
      {first.current}
    </span>
  )
}
const percent = (n: number) => `${Math.round(n * 100)}%`

/**
 * What fills an agent's context window, drawn to size. Every block is as large as its tokens, and the
 * hatched rest is free. Point at one for its share, open it to see what is inside or to drop it.
 */
export function ContextMap({
  items,
  limit,
  title = "Context",
  onDrop,
  onCompact,
  warnAt = 0.75,
  gap = 5,
  systemColor = "#7d8590",
  toolsColor = "#1f9ab8",
  memoryColor = "#6b5cf0",
  fileColor = "#3b7bf6",
  chatColor = "#a855d8",
  resultColor = "#ee8a2c",
  className,
}: ContextMapProps) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const colors: Record<ContextKind, string> = { system: systemColor, tools: toolsColor, memory: memoryColor, file: fileColor, chat: chatColor, result: resultColor }
  const used = items.reduce((n, i) => n + i.tokens, 0)
  const share = Math.min(1, used / limit)
  const full = used / limit >= warnAt
  const lit = opened ?? over
  const item = items.find((i) => i.id === lit)
  const left = useMotionValue(0)
  const top = useMotionValue(0)
  const x = useSpring(left, { stiffness: 700, damping: 48 })
  const y = useSpring(top, { stiffness: 700, damping: 48 })
  const placed = useRef(false)
  /** Opens the card once the pointer rests, so passing over the map does not cover it. */
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(rest.current), [])

  useLayoutEffect(() => {
    const el = area.current!
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const [boxes, free] = useMemo(() => {
    const out = new Map<string, Box>()
    if (!size) return [out, null] as const
    const wide = size.w > size.h
    layout(items, wide ? { x: 0, y: 0, w: size.w * share, h: size.h } : { x: 0, y: 0, w: size.w, h: size.h * share }, out)
    return [out, wide ? { x: size.w * share, y: 0, w: size.w * (1 - share), h: size.h } : { x: 0, y: size.h * share, w: size.w, h: size.h * (1 - share) }] as const
  }, [items, size, share])

  /** Puts the card beside a point, inside the map. */
  const place = (px: number, py: number) => {
    const el = card.current
    const box = area.current
    if (!el || !box) return
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const nx = px + 18 + w > box.clientWidth ? Math.max(0, px - w - 18) : px + 18
    const ny = Math.min(Math.max(0, py - h / 2), Math.max(0, box.clientHeight - h))
    left.set(nx)
    top.set(ny)
    if (!placed.current || reduce) {
      x.jump(nx)
      y.jump(ny)
      placed.current = true
    }
  }
  const beside = (id: string) => {
    const b = boxes.get(id)
    if (b) requestAnimationFrame(() => place(b.x + b.w * 0.6, b.y + b.h / 2))
  }
  useEffect(() => {
    if (!lit) placed.current = false
  }, [lit])
  useEffect(() => {
    if (!opened) return
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpened(null)
    }
    addEventListener("pointerdown", away)
    addEventListener("keydown", away)
    return () => {
      removeEventListener("pointerdown", away)
      removeEventListener("keydown", away)
    }
  }, [opened])

  const move = reduce ? { duration: 0 } : SPRING
  const inset = (b: Box) => ({ x: b.x + gap / 2, y: b.y + gap / 2, width: Math.max(0, b.w - gap), height: Math.max(0, b.h - gap) })

  return (
    <div ref={root} className={cn("flex w-full flex-col gap-3 text-sm text-foreground", className)}>
      <div className="flex min-h-8 items-center justify-between gap-3 px-1">
        <div className="min-w-0 truncate font-medium">{title}</div>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <AnimatePresence initial={false}>
            {full && onCompact && (
              <motion.button
                type="button"
                onClick={onCompact}
                initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
                transition={{ duration: 0.2 }}
                className="h-8 cursor-pointer rounded-full bg-foreground px-3.5 font-medium text-background outline-offset-2 outline-ring focus-visible:outline-2"
              >
                Compact
              </motion.button>
            )}
          </AnimatePresence>
          <span>
            <span className="font-medium">
              <Count value={used} format={short} />
            </span>
            <span className="text-muted-foreground"> / {short(limit)}</span>
          </span>
          <span className="min-w-11 rounded-lg bg-muted px-2 py-1 text-center font-medium transition-colors duration-300" style={full ? { backgroundColor: `color-mix(in oklab, ${resultColor} 22%, var(--background))`, color: `color-mix(in oklab, ${resultColor} 75%, var(--foreground))` } : undefined}>
            <Count value={used / limit} format={percent} />
          </span>
        </div>
      </div>
      <div
        ref={area}
        onPointerLeave={() => {
          clearTimeout(rest.current)
          setOver(null)
        }}
        className="relative min-h-40 flex-1">
        {free && (
          <motion.div
            aria-hidden
            initial={false}
            animate={inset(free)}
            transition={move}
            className="absolute top-0 left-0 overflow-hidden rounded-xl border border-dashed border-foreground/12 bg-[repeating-linear-gradient(135deg,transparent_0_7px,color-mix(in_oklab,var(--foreground)_5%,transparent)_7px_8px)]"
          >
            <div className={cn("p-3 leading-snug whitespace-nowrap text-muted-foreground transition-opacity", (free.w < 70 || free.h < 48) && "opacity-0")}>
              Free
              <div className="opacity-70">
                <Count value={Math.max(0, limit - used)} format={short} />
              </div>
            </div>
          </motion.div>
        )}
        <AnimatePresence initial={false}>
          {items.map((i) => {
            const b = boxes.get(i.id)
            if (!b) return null
            const at = inset(b)
            const roomy = at.width > 42 && at.height > 28
            return (
              <motion.button
                key={i.id}
                type="button"
                aria-label={`${i.label}, ${KIND[i.kind]}, ${short(i.tokens)} tokens, ${percent(i.tokens / limit)} of the window`}
                aria-expanded={opened === i.id}
                initial={{ ...at, opacity: 0, scale: 0.6 }}
                animate={{ ...at, opacity: lit && lit !== i.id ? 0.5 : 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, filter: "blur(6px)", transition: { duration: 0.22 } }}
                transition={{ ...move, opacity: { duration: 0.2 } }}
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse" || opened) return
                  const r = area.current!.getBoundingClientRect()
                  const k = r.width / area.current!.offsetWidth
                  const [px, py] = [(e.clientX - r.left) / k, (e.clientY - r.top) / k]
                  clearTimeout(rest.current)
                  if (over && card.current) {
                    setOver(i.id)
                    place(px, py)
                  } else
                    rest.current = setTimeout(() => {
                      setOver(i.id)
                      requestAnimationFrame(() => place(px, py))
                    }, 300)
                }}
                onFocus={(e) => {
                  if (!e.currentTarget.matches(":focus-visible")) return
                  setOver(i.id)
                  beside(i.id)
                }}
                onBlur={() => setOver(null)}
                onClick={() => {
                  clearTimeout(rest.current)
                  setOpened(opened === i.id ? null : i.id)
                  beside(i.id)
                }}
                className="absolute top-0 left-0 cursor-pointer overflow-hidden rounded-xl border border-[color-mix(in_oklab,var(--c)_34%,var(--background))] bg-[color-mix(in_oklab,var(--c)_15%,var(--background))] text-left text-[color-mix(in_oklab,var(--c)_72%,var(--foreground))] outline-ring focus-visible:outline-2"
                style={{ "--c": colors[i.kind] } as CSSProperties}
              >
                <span className={cn("absolute inset-0 px-3 py-2 leading-snug whitespace-nowrap transition-opacity duration-200 [mask-image:linear-gradient(90deg,black_calc(100%-22px),transparent_calc(100%-4px))]", !roomy && "opacity-0")}>
                  <span className="block font-medium">{i.label}</span>
                  <span className={cn("block opacity-75 transition-opacity", at.height < 50 && "opacity-0")}>
                    <Count value={i.tokens} format={short} />
                    {at.width > 110 && ` · ${KIND[i.kind]}`}
                  </span>
                </span>
              </motion.button>
            )
          })}
        </AnimatePresence>
        <AnimatePresence>
          {item && (
            <motion.div
              ref={card}
              key="card"
              initial={{ opacity: 0, scale: 0.94, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
              transition={{ duration: 0.16 }}
              style={{ x, y }}
              className={cn("absolute top-0 left-0 z-10 w-max max-w-[min(280px,100%)] rounded-2xl border border-border bg-background/95 p-3.5 shadow-xl shadow-black/10 backdrop-blur-md", !opened && "pointer-events-none")}
            >
              <div className="flex items-center gap-2 font-medium">
                <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: colors[item.kind] }} />
                {item.label}
              </div>
              <div className="mt-1 text-muted-foreground">
                {KIND[item.kind]} · {short(item.tokens)} tokens · {((item.tokens / limit) * 100).toFixed(1)}%
              </div>
              {item.detail && <div className="mt-0.5">{item.detail}</div>}
              {opened && item.parts && (
                <ul className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-1 border-t border-border pt-2.5">
                  {item.parts.map((p) => (
                    <li key={p} className="truncate">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
              {opened && onDrop && !item.fixed && (
                <button
                  type="button"
                  onClick={() => {
                    setOpened(null)
                    setOver(null)
                    onDrop(item.id)
                  }}
                  className="mt-3 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-muted px-3 font-medium outline-ring hover:bg-foreground/12 focus-visible:outline-2"
                >
                  <X className="size-3.5" aria-hidden />
                  Drop {short(item.tokens)} tokens
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
