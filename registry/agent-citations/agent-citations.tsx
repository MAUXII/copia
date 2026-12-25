"use client"

// Rebuilt from agent citations by stoic (https://x.com/stoicdesignn/status/2123466163103650004). Only the video was used.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type CitationSource = {
  id: string
  /** Short name on the chip. */
  site: string
  title: string
  /** The passage the agent read. */
  quote: string
  /** The words of the passage that carry the claim. */
  mark?: string
  url?: string
  /** A small square picture. The first letter of the site when left out. */
  icon?: ReactNode
}

export type CitedSentence = {
  text: string
  /** Ids of the sources behind it. */
  sources?: string[]
}

export type AgentCitationsProps = {
  /** The answer, sentence by sentence. It may keep growing. */
  sentences: CitedSentence[]
  sources: CitationSource[]
  /** Words per second. 0 shows it all at once. */
  speed?: number
  /** The sentence whose card is open, when you control it. */
  active?: number | null
  onActiveChange?: (sentence: number | null) => void
  /** Called once the last word is there. */
  onDone?: () => void
  /** The caret, the light that runs over a claim and the mark in the passage. */
  color?: string
  /** Words beside the pile of icons. */
  sourcesLabel?: (count: number) => string
  className?: string
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const

function Icon({ source, className }: { source: CitationSource; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-[1.3em] shrink-0 place-items-center overflow-hidden rounded-[.36em] bg-foreground font-semibold text-background", className)}>
      {source.icon ?? <span className="text-[.75em] leading-none">{source.site[0]}</span>}
    </span>
  )
}

function Passage({ quote, mark, color }: { quote: string; mark?: string; color: string }) {
  const at = mark ? quote.indexOf(mark) : -1
  if (!mark || at < 0) return quote
  return (
    <>
      {quote.slice(0, at)}
      <mark className="rounded-[.2em] box-decoration-clone px-[.15em] py-[.08em] text-foreground" style={{ backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)` }}>
        {mark}
      </mark>
      {quote.slice(at + mark.length)}
    </>
  )
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * An answer that shows where it comes from. Point at a chip: a light runs over the words it backs, and a
 * card opens with the passage the agent read. The list of sources lights them the other way round.
 */
export function AgentCitations({
  sentences,
  sources,
  speed = 22,
  active: activeProp,
  onActiveChange,
  onDone,
  color = "#e8603c",
  sourcesLabel = (n) => `${n} ${n === 1 ? "source" : "sources"}`,
  className,
}: AgentCitationsProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const chips = useRef<(HTMLButtonElement | null)[]>([])
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pinned = useRef(false)
  const [own, setOwn] = useState<number | null>(null)
  const [page, setPage] = useState(0)
  const [listed, setListed] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [place, setPlace] = useState<{ left: number; top?: number; bottom?: number } | null>(null)

  const byId = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources])
  const words = useMemo(() => sentences.map((s) => s.text.split(" ")), [sentences])
  const starts = useMemo(() => words.map((_, i) => words.slice(0, i).reduce((n, w) => n + w.length, 0)), [words])
  const total = words.reduce((n, w) => n + w.length, 0)

  // One head walks over the words. Each word settles on its own once the head has passed.
  const instant = !speed || !!reduce
  const [head, setHead] = useState(0)
  const shown = instant ? total : head
  const writing = shown < total
  const [settled, setSettled] = useState(instant)
  useEffect(() => {
    if (!writing) return
    const timer = setTimeout(() => setHead((h) => h + 1), 1000 / speed)
    return () => clearTimeout(timer)
  }, [writing, head, speed])
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (writing) return setSettled(false)
    const timer = setTimeout(() => {
      setSettled(true)
      done.current?.()
    }, 380)
    return () => clearTimeout(timer)
  }, [writing])

  const active = writing ? null : activeProp !== undefined ? activeProp : own
  const cited = active === null ? [] : (sentences[active]?.sources ?? []).flatMap((id) => byId.get(id) ?? [])
  const source = cited[Math.min(page, cited.length - 1)]

  const open = (i: number | null) => {
    clearTimeout(closing.current)
    if (i !== active) setPage(0)
    if (i === null) pinned.current = false
    setOwn(i)
    onActiveChange?.(i)
  }
  const leave = () => {
    clearTimeout(closing.current)
    if (!pinned.current) closing.current = setTimeout(() => open(null), 180)
  }
  useEffect(() => () => clearTimeout(closing.current), [])

  const placed = !!place
  // The card sits over the chip, or under it when there is no room, and never leaves the text sideways.
  useLayoutEffect(() => {
    const box = root.current
    const chip = active === null ? null : chips.current[active]
    if (!box || !chip) return setPlace(null)
    const read = () => {
      const b = box.getBoundingClientRect()
      const c = chip.getBoundingClientRect()
      const em = parseFloat(getComputedStyle(box).fontSize)
      const width = Math.min(22 * em, b.width)
      const height = card.current?.offsetHeight ?? 10 * em
      const left = Math.max(0, Math.min(b.width - width, c.left - b.left + c.width / 2 - width * 0.4))
      const above = c.top > height + 12 || c.top > innerHeight - c.bottom
      setPlace(above ? { left, bottom: b.bottom - c.top + 6 } : { left, top: c.bottom - b.top + 6 })
    }
    read()
    addEventListener("resize", read)
    return () => removeEventListener("resize", read)
  }, [active, source, placed])

  useEffect(() => {
    if (active === null) return
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") open(null)
      if (cited.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault()
        setPage((p) => (p + (e.key === "ArrowRight" ? 1 : cited.length - 1)) % cited.length)
      }
    }
    const press = (e: PointerEvent) => !root.current?.contains(e.target as Node) && open(null)
    addEventListener("keydown", key)
    addEventListener("pointerdown", press)
    return () => {
      removeEventListener("keydown", key)
      removeEventListener("pointerdown", press)
    }
  })

  const lit = (i: number) => i === active || (listed !== null && !!sentences[i].sources?.includes(listed))
  const busy = active !== null || listed !== null
  const used = sources.filter((s) => sentences.some((t) => t.sources?.includes(s.id)))
  const muted = "color-mix(in oklab, var(--foreground) 62%, var(--background))"
  const faint = "color-mix(in oklab, var(--foreground) 40%, var(--background))"

  return (
    <div ref={root} className={cn("relative w-full text-[14px] text-foreground", className)}>
      <p className="leading-[1.75] text-pretty">
        {sentences.map((sentence, i) => {
          const backing = (sentence.sources ?? []).flatMap((id) => byId.get(id) ?? [])
          const ended = shown >= starts[i] + words[i].length
          return (
            <span key={i}>
              {settled ? (
                // The gradient runs through all the lines of the sentence as if they were one.
                <span
                  className={cn("bg-clip-text text-transparent selection:text-foreground", !reduce && "transition-[background-position] duration-700 ease-out")}
                  style={{
                    backgroundImage: `linear-gradient(90deg, var(--foreground) 40%, ${color} 47%, ${busy ? faint : muted} 60%)`,
                    backgroundSize: "250% 100%",
                    backgroundPosition: lit(i) ? "0% 0" : "100% 0",
                  }}
                >
                  {sentence.text}
                </span>
              ) : (
                words[i].map((word, w) => {
                  const n = starts[i] + w
                  return (
                    <span key={w}>
                      <span className={cn("relative transition-[opacity,filter] duration-300 ease-out", n < shown ? "opacity-100 blur-0" : "opacity-0 blur-[5px]")}>
                        {word}
                      </span>
                      {n === shown - 1 && writing && <span aria-hidden className="absolute ml-[.12em] h-[1.3em] w-[2px] translate-y-[.2em] rounded-full" style={{ backgroundColor: color }} />}
                      {w < words[i].length - 1 && " "}
                    </span>
                  )
                })
              )}{" "}
              {backing.length > 0 && (
                <button
                  ref={(el) => {
                    chips.current[i] = el
                  }}
                  type="button"
                  tabIndex={ended ? 0 : -1}
                  aria-expanded={active === i}
                  aria-label={`${sourcesLabel(backing.length)}: ${backing.map((s) => s.title).join(", ")}`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && !pinned.current && open(i)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && open(i)}
                  onBlur={(e) => !card.current?.contains(e.relatedTarget) && leave()}
                  onClick={() => {
                    const shut = pinned.current && active === i
                    open(shut ? null : i)
                    pinned.current = !shut
                  }}
                  className={cn(
                    "relative inline-flex h-[1.7em] cursor-pointer items-center gap-[.4em] rounded-[.5em] bg-muted pr-[.5em] pl-[.2em] align-middle text-[.82em] leading-none whitespace-nowrap text-muted-foreground transition-[opacity,scale,color,background-color] duration-300 outline-none after:absolute after:-inset-x-1 after:-inset-y-1.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                    ended ? "scale-100 opacity-100" : "scale-90 opacity-0",
                    lit(i) && "bg-foreground/12 text-foreground",
                  )}
                >
                  <span className="flex">
                    {backing.slice(0, 3).map((s, n) => (
                      <Icon key={s.id} source={s} className={cn(n > 0 && "-ml-[.3em] ring-2 ring-muted")} />
                    ))}
                  </span>
                  <span>
                    {backing[0].site}
                    {backing.length > 1 && <span className="ml-[.3em] opacity-60">+{backing.length - 1}</span>}
                  </span>
                </button>
              )}{" "}
            </span>
          )
        })}
      </p>

      <div className={cn("mt-[1em] transition-opacity duration-500", settled ? "opacity-100" : "pointer-events-none opacity-0")} inert={!settled}>
        <button
          type="button"
          aria-expanded={listOpen}
          onClick={() => setListOpen(!listOpen)}
          className="-ml-[.4em] flex cursor-pointer items-center gap-[.6em] rounded-[.6em] px-[.4em] py-[.3em] text-[.9em] text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex">
            {used.map((s, i) => (
              <motion.span key={s.id} initial={false} animate={{ marginLeft: i === 0 ? "0em" : listOpen ? ".25em" : "-.3em" }} transition={reduce ? { duration: 0 } : SPRING} className="flex">
                <Icon source={s} className="ring-2 ring-background" />
              </motion.span>
            ))}
          </span>
          {sourcesLabel(used.length)}
          <ChevronRight aria-hidden className={cn("size-[1em] transition-transform duration-300", listOpen && "rotate-90")} />
        </button>
        <AnimatePresence initial={false}>
          {listOpen && (
            <motion.ol
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
              className="overflow-hidden"
              onPointerLeave={() => setListed(null)}
            >
              {used.map((s, i) => {
                const Tag = s.url ? "a" : "button"
                return (
                  <li key={s.id}>
                    <Tag
                      {...(s.url ? { href: s.url, target: "_blank", rel: "noreferrer" } : { type: "button" as const })}
                      onPointerEnter={() => setListed(s.id)}
                      onFocus={() => setListed(s.id)}
                      onBlur={() => setListed(null)}
                      className={cn("flex w-full items-center gap-[.7em] py-[.38em] text-left text-[.9em] transition-colors outline-none", listed === s.id ? "text-foreground" : "text-muted-foreground")}
                    >
                      <span className="w-[1em] tabular-nums transition-colors" style={listed === s.id ? { color } : undefined}>
                        {i + 1}
                      </span>
                      <Icon source={s} />
                      <span className="min-w-0 flex-1 truncate">{s.title}</span>
                      <span className="opacity-60">{s.site}</span>
                    </Tag>
                  </li>
                )
              })}
            </motion.ol>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {source && place && (
          <motion.div
            key={place.top === undefined ? "above" : "below"}
            ref={card}
            role="group"
            aria-label={`${source.site}: ${source.title}`}
            initial={{ opacity: 0, filter: "blur(8px)", y: place.top === undefined ? 8 : -8, scale: 0.97, ...place }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0, scale: 1, ...place }}
            exit={{ opacity: 0, filter: "blur(8px)", scale: 0.98, transition: { duration: reduce ? 0 : 0.16 } }}
            transition={reduce ? { duration: 0 } : { ...SPRING, opacity: { duration: 0.18 }, filter: { duration: 0.22 } }}
            onPointerEnter={() => clearTimeout(closing.current)}
            onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
            className="absolute z-20 w-[min(22em,100%)] rounded-[1em] bg-popover text-popover-foreground shadow-[0_0_0_1px_var(--border),0_1em_2.6em_-.8em_rgb(0_0_0/.35)]"
            style={{ "--mark": color } as CSSProperties}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={source.id}
                initial={{ opacity: 0, filter: "blur(5px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(5px)" }}
                transition={{ duration: reduce ? 0 : 0.18 }}
                className="w-full p-[.9em]"
              >
                <span className="flex items-center gap-[.5em] text-[.85em] text-muted-foreground">
                  <Icon source={source} />
                  {source.site}
                </span>
                <p className="mt-[.45em] font-medium">{source.title}</p>
                <p className="mt-[.35em] text-[.88em] leading-[1.6] text-muted-foreground">
                  <Passage quote={source.quote} mark={source.mark} color={color} />
                </p>
                {source.url && (
                  <a href={source.url} target="_blank" rel="noreferrer" className="mt-[.7em] block truncate rounded-[.5em] bg-muted px-[.6em] py-[.35em] font-mono text-[.76em] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    {source.url.replace(/^https?:\/\//, "")}
                  </a>
                )}
              </motion.div>
            </AnimatePresence>
            {cited.length > 1 && (
              <div className="-mt-[.3em] flex items-center gap-[.5em] px-[.6em] pb-[.6em] text-[.85em] text-muted-foreground tabular-nums">
                {[-1, 1].map((step) => (
                  <button
                    key={step}
                    type="button"
                    aria-label={step < 0 ? "Previous source" : "Next source"}
                    onClick={() => {
                      pinned.current = true
                      setPage((page + step + cited.length) % cited.length)
                    }}
                    className={cn("grid size-[1.9em] cursor-pointer place-items-center rounded-[.5em] outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", step > 0 && "order-3")}
                  >
                    {step < 0 ? <ChevronLeft className="size-[1.1em]" /> : <ChevronRight className="size-[1.1em]" />}
                  </button>
                ))}
                <span className="order-2">
                  <span className="text-foreground">{Math.min(page, cited.length - 1) + 1}</span>/{cited.length}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
