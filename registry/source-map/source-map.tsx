"use client"

// Rebuilt from a source map component by Flo (https://x.com/flohoeller/status/2128439382818345045).
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SourceField = {
  /** Name of the field. */
  name: string
  /** What was read. Leave out while it is still being read; `null` means the message does not say it. */
  value?: string | null
  /** The words of the message it came from, exactly as written there. */
  from?: string
  /** Colour of the field, its words and its thread. Defaults to the next of five. */
  color?: string
}

export type SourceMapProps = {
  /** The text the fields were read from. Line breaks are kept. */
  message: string
  /** Subject above the message. */
  title?: string
  /** Who sent it, under the subject. */
  from?: string
  /** The fields, in order. Fill their values one by one to show them being read. */
  fields: SourceField[]
  /** Text shown for a field with a `null` value. */
  missingLabel?: string
  /** Name of the field that is lit, when you control it. `null` lights none. */
  active?: string | null
  /** Called with the field under the pointer, focused or pinned by a press, or null. */
  onActiveChange?: (name: string | null) => void
  /** One colour for every field, instead of five. */
  threadColor?: string
  /** The two panels. Defaults to the theme's muted surface. */
  surfaceColor?: string
  /** Extra classes for the root. */
  className?: string
}

const PALETTE = ["#3f9ae8", "#9a5be8", "#25b283", "#f08a3c", "#e0489b"]
/** Closest two threads may leave the message, in px. */
const APART = 9
const OUT = [0.22, 1, 0.36, 1] as const

type Thread = { from: number; to: number }

/** The message cut into plain text and the words each field came from. */
function cut(message: string, fields: SourceField[]) {
  const found = fields
    .map((field, index) => ({ index, start: field.from ? message.indexOf(field.from) : -1, length: field.from?.length ?? 0 }))
    .filter((f) => f.start >= 0)
    .sort((a, b) => a.start - b.start)
  const parts: { text: string; field?: number }[] = []
  let at = 0
  for (const f of found) {
    // Words can only belong to one field: the first one keeps them.
    if (f.start < at) continue
    if (f.start > at) parts.push({ text: message.slice(at, f.start) })
    parts.push({ text: message.slice(f.start, f.start + f.length), field: f.index })
    at = f.start + f.length
  }
  if (at < message.length) parts.push({ text: message.slice(at) })
  return parts
}

/**
 * A message and the fields read from it, joined by threads: each one leaves the message at the
 * height of its words and lands on its field. Point at either end to light the pair, press to pin it.
 */
export function SourceMap({
  message,
  title,
  from,
  fields,
  missingLabel = "Not in message",
  active,
  onActiveChange,
  threadColor,
  surfaceColor,
  className,
}: SourceMapProps) {
  const reduce = useReducedMotion()
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const lit = active !== undefined ? active : (hovered ?? pinned)

  const root = useRef<HTMLDivElement>(null)
  const gap = useRef<HTMLDivElement>(null)
  const words = useRef<(HTMLElement | null)[]>([])
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const [threads, setThreads] = useState<(Thread | null)[]>([])
  const [width, setWidth] = useState(0)

  const parts = useMemo(() => cut(message, fields), [message, fields])
  const colorOf = (i: number) => threadColor ?? fields[i].color ?? PALETTE[i % PALETTE.length]
  const isRead = (i: number) => fields[i].value !== undefined && fields[i].value !== null

  // Where every thread starts and lands, measured inside the space between the panels.
  useLayoutEffect(() => {
    const measure = () => {
      const space = gap.current
      if (!space || !space.offsetWidth) {
        setWidth(0)
        return
      }
      const box = space.getBoundingClientRect()
      const scale = box.width / space.offsetWidth || 1
      const middle = (rect: DOMRect) => (rect.top + rect.height / 2 - box.top) / scale
      const next = fields.map((_, i) => {
        const word = words.current[i]
        const row = rows.current[i]
        return word && row ? { from: middle(word.getBoundingClientRect()), to: middle(row.getBoundingClientRect()) } : null
      })
      // Words on the same line leave from one height: spread them, in the order they land.
      const order = next.filter((t) => t !== null).sort((a, b) => a.from - b.from || a.to - b.to)
      for (let i = 0; i < order.length; ) {
        let end = i + 1
        while (end < order.length && order[end].from - order[end - 1].from < APART) end++
        const group = order.slice(i, end)
        const centre = group.reduce((sum, t) => sum + t.from, 0) / group.length
        if (group.length > 1) group.forEach((t, n) => (t.from = centre + (n - (group.length - 1) / 2) * APART))
        i = end
      }
      setWidth(space.offsetWidth)
      setThreads(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (root.current) for (const el of [root.current, ...root.current.children]) observer.observe(el)
    return () => observer.disconnect()
  }, [fields, parts])

  const light = (name: string | null) => {
    setHovered(name)
    onActiveChange?.(name ?? pinned)
  }
  const pin = (name: string) => {
    const next = pinned === name ? null : name
    setPinned(next)
    if (!next) setHovered(null)
    onActiveChange?.(next)
  }

  const letGo = useRef(() => {})
  useEffect(() => {
    letGo.current = () => {
      setPinned(null)
      setHovered(null)
      onActiveChange?.(null)
    }
  })
  useEffect(() => {
    if (pinned === null) return
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && letGo.current()
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [pinned])

  /** How strong a field's parts are while another one is lit. */
  const dim = (i: number) => (lit !== null && fields[i].name !== lit ? "opacity-25" : "opacity-100")
  const panel = "min-w-0 rounded-[24px] bg-[var(--surface,var(--muted))]"

  return (
    <div
      ref={root}
      style={{ "--surface": surfaceColor } as CSSProperties}
      className={cn(
        "@container grid w-full max-w-[560px] items-center gap-y-3 text-[13px] [grid-template-columns:minmax(0,1fr)] min-[440px]:[grid-template-columns:minmax(0,1.02fr)_clamp(28px,9%,52px)_minmax(0,1fr)]",
        className,
      )}
    >
      <div className={cn(panel, "p-5")}>
        {title && <p className="text-[15px] leading-tight font-semibold tracking-[-0.02em] text-foreground">{title}</p>}
        {from && <p className="mt-0.5 truncate text-muted-foreground">{from}</p>}
        <p className={cn("leading-[1.7] whitespace-pre-line text-foreground/75", (title || from) && "mt-3")}>
          {parts.map((part, n): ReactNode => {
            const i = part.field
            if (i === undefined) return <span key={n}>{part.text}</span>
            const read = isRead(i)
            return (
              <mark
                key={n}
                ref={(el) => {
                  words.current[i] = el
                }}
                onPointerEnter={(event) => event.pointerType === "mouse" && read && light(fields[i].name)}
                onPointerLeave={(event) => event.pointerType === "mouse" && light(null)}
                onClick={() => read && pin(fields[i].name)}
                style={
                  {
                    "--c": colorOf(i),
                    backgroundSize: read ? "100% 100%" : "0% 100%",
                  } as CSSProperties
                }
                className={cn(
                  "rounded-[5px] box-decoration-clone bg-transparent bg-no-repeat px-[.16em] py-[.12em] -mx-[.08em] text-inherit transition-[background-size,color,opacity,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none",
                  "bg-[linear-gradient(color-mix(in_srgb,var(--c)_24%,transparent),color-mix(in_srgb,var(--c)_24%,transparent))] dark:bg-[linear-gradient(color-mix(in_srgb,var(--c)_34%,transparent),color-mix(in_srgb,var(--c)_34%,transparent))]",
                  read && "cursor-pointer font-medium text-foreground",
                  read && lit === fields[i].name && "shadow-[0_0_0_1.5px_var(--c)]",
                  read && dim(i),
                )}
              >
                {part.text}
              </mark>
            )
          })}
        </p>
      </div>

      <div ref={gap} aria-hidden className="relative z-10 hidden self-stretch min-[440px]:block">
        {width > 0 && (
          <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
            {fields.map((field, i) => {
              const t = threads[i]
              if (!t) return null
              const d = `M0 ${t.from}C${width / 2} ${t.from} ${width / 2} ${t.to} ${width} ${t.to}`
              const on = lit === field.name
              return (
                <AnimatePresence key={field.name}>
                  {isRead(i) && (
                    <motion.g
                      stroke={colorOf(i)}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      className={cn("transition-opacity duration-200", lit !== null && !on && "opacity-20")}
                    >
                      <motion.path
                        d={d}
                        strokeLinecap="round"
                        initial={reduce ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.42, ease: OUT }}
                        className="transition-[stroke-width] duration-200"
                        style={{ strokeWidth: on ? 2.5 : 1.5 }}
                      />
                      {[0, 1].map((end) => (
                        <motion.circle
                          key={end}
                          cx={end * width}
                          cy={end ? t.to : t.from}
                          r="3.5"
                          strokeWidth="1.75"
                          className="fill-background"
                          initial={reduce ? false : { scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 520, damping: 20, delay: end * 0.3 }}
                        />
                      ))}
                    </motion.g>
                  )}
                </AnimatePresence>
              )
            })}
          </svg>
        )}
      </div>

      <ul className={cn(panel, "p-2")}>
        {fields.map((field, i) => {
          const read = isRead(i)
          const on = lit === field.name
          return (
            <li
              key={field.name}
              ref={(el) => {
                rows.current[i] = el
              }}
              style={{ "--c": colorOf(i) } as CSSProperties}
            >
              <button
                type="button"
                disabled={!read}
                aria-pressed={pinned === field.name}
                aria-label={read ? `${field.name}: ${field.value}` : undefined}
                onPointerEnter={(event) => event.pointerType === "mouse" && light(field.name)}
                onPointerLeave={(event) => event.pointerType === "mouse" && light(null)}
                onFocus={(event) => event.currentTarget.matches(":focus-visible") && light(field.name)}
                onBlur={() => light(null)}
                onClick={() => pin(field.name)}
                className={cn(
                  "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-2.5 outline-ring transition-[background-color,opacity,scale] duration-200 active:scale-[.98] focus-visible:outline-2 disabled:cursor-default disabled:active:scale-100",
                  on && read && "bg-background",
                  dim(i),
                )}
              >
                <span
                  className={cn(
                    "shrink-0 rounded-lg px-2 py-1 leading-none font-medium transition-colors duration-300",
                    read
                      ? "bg-[color-mix(in_srgb,var(--c)_18%,transparent)] text-[color-mix(in_srgb,var(--c)_72%,black)] dark:bg-[color-mix(in_srgb,var(--c)_24%,transparent)] dark:text-[color-mix(in_srgb,var(--c)_65%,white)]"
                      : "bg-foreground/[.07] text-muted-foreground",
                  )}
                >
                  {field.name}
                </span>
                {read ? (
                  <motion.span
                    initial={reduce ? false : { opacity: 0, filter: "blur(5px)", x: -6 }}
                    animate={{ opacity: 1, filter: "blur(0px)", x: 0 }}
                    transition={{ duration: 0.32, delay: 0.16, ease: OUT }}
                    className="truncate font-semibold tracking-[-0.01em] text-foreground tabular-nums"
                  >
                    {field.value}
                  </motion.span>
                ) : field.value === null ? (
                  <span className="truncate text-xs text-muted-foreground">{missingLabel}</span>
                ) : (
                  <span aria-hidden className="h-2 w-12 rounded-full bg-foreground/10 motion-safe:animate-pulse" />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
