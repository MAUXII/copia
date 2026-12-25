"use client"

// Rebuilt from feedback you can pick up by Alim Joldaspayev (https://x.com/alimdesigner_/status/2112076284172136933). Only the video was used.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowUp, Quote, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type PickupQuote = {
  /** Id of the message it came from. */
  message: string
  /** First and last word, counted from 0. */
  from: number
  to: number
}

export type PickupMessage = {
  id: string
  author: string
  time?: string
  text: string
  /** Address of a picture. The first letter of the name when left out. */
  avatar?: string
  /** Quotes above the text. */
  quotes?: PickupQuote[]
}

export type WordPickupProps = {
  messages: PickupMessage[]
  /** Called with the reply and what it quotes. */
  onSend?: (text: string, quotes: PickupQuote[]) => void
  placeholder?: string
  /** Quotes one reply can hold. */
  max?: number
  /** Degrees a tile leans at most. */
  tilt?: number
  /** The marked words, the dotted line and the box that waits for a drop. */
  color?: string
  className?: string
}

type Tile = { text: string; x: number; y: number; vx: number; vy: number; homeX: number; homeY: number; offX: number; offY: number; width: number; lean: number; stiff: number }
type Flight = { phase: "held" | "home" | "landing"; quote: PickupQuote; pointer: { x: number; y: number }; tiles: Tile[]; since: number }

const same = (a: PickupQuote, b: PickupQuote) => a.message === b.message && a.from <= b.to && b.from <= a.to
const words = (text: string) => text.split(/\s+/)

function Face({ message, className }: { message: PickupMessage; className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[.55em] bg-muted font-medium text-muted-foreground", className)}>
      {message.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={message.avatar} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-[.9em]">{message.author[0]}</span>
      )}
    </span>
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
 * A chat where you answer the exact words. Mark some words, pick them up as small tiles and drop them in
 * the box: they line up as a quote, and a dotted line stays where they came from.
 */
export function WordPickup({ messages, onSend, placeholder = "Write a reply", max = 3, tilt = 5, color = "#1592e6", className }: WordPickupProps) {
  const reduce = useStill()
  const root = useRef<HTMLFormElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const drop = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const flight = useRef<Flight | null>(null)
  const nodes = useRef<(HTMLSpanElement | null)[]>([])
  const marking = useRef<{ message: string; word: number } | null>(null)
  const pressed = useRef<{ x: number; y: number } | null>(null)
  const [mark, setMark] = useState<PickupQuote | null>(null)
  const [quotes, setQuotes] = useState<PickupQuote[]>([])
  const [tiles, setTiles] = useState<{ text: string; lean: number }[]>([])
  const [phase, setPhase] = useState<Flight["phase"] | null>(null)
  const [over, setOver] = useState(false)
  const [landing, setLanding] = useState<PickupQuote | null>(null)
  const [text, setText] = useState("")
  const byId = new Map(messages.map((m) => [m.id, m]))
  const said = (q: PickupQuote) => words(byId.get(q.message)?.text ?? "").slice(q.from, q.to + 1)
  const full = quotes.length >= max

  // New messages push the talk up
  useLayoutEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: reduce ? "auto" : "smooth" })
  }, [messages.length, quotes.length, reduce])

  const lift = (quote: PickupQuote, x: number, y: number) => {
    const box = root.current
    if (!box || flight.current || full) return null
    const b = box.getBoundingClientRect()
    const wide = parseFloat(getComputedStyle(box).fontSize) * 16
    const list: Tile[] = []
    let row = 0
    let left = 0
    for (let i = quote.from; i <= quote.to; i++) {
      const el = box.querySelector<HTMLElement>(`[data-message="${quote.message}"] [data-word="${i}"]`)
      if (!el) continue
      const r = el.getBoundingClientRect()
      const width = r.width + 12
      if (left && left + width > wide) {
        row++
        left = 0
      }
      const n = list.length
      const homeX = r.left - b.left - 6
      const homeY = r.top - b.top
      list.push({ text: el.textContent ?? "", x: homeX, y: homeY, vx: 0, vy: 0, homeX, homeY, offX: left - 56, offY: row * (r.height + 7) - r.height * 2.4, width, lean: Math.sin(n * 2.4 + 1) * tilt, stiff: 210 + ((n * 67) % 5) * 45 })
      left += width + 6
    }
    flight.current = { phase: "held", quote, pointer: { x: x - b.left, y: y - b.top }, tiles: list, since: performance.now() }
    setTiles(list.map((t) => ({ text: t.text, lean: t.lean })))
    setPhase("held")
    return flight.current
  }

  const land = (f: Flight) => {
    f.phase = "landing"
    f.since = performance.now()
    setPhase("landing")
    setOver(false)
    setMark(null)
    setLanding(f.quote)
    setQuotes((q) => [...q, f.quote])
  }

  // The tiles: one spring each, all after the same hand, none equally fast.
  useEffect(() => {
    if (!phase) return
    let frame = 0
    let last = 0
    const step = (now: number) => {
      const f = flight.current
      const box = root.current
      if (!f || !box) return
      const dt = Math.min(0.032, (now - (last || now - 16)) / 1000)
      last = now
      const b = box.getBoundingClientRect()
      const slots = f.phase === "landing" ? box.querySelectorAll<HTMLElement>("[data-slot]") : null
      let far = 0
      f.tiles.forEach((t, i) => {
        let x = f.pointer.x + t.offX
        let y = f.pointer.y + t.offY
        if (f.phase === "home") [x, y] = [t.homeX, t.homeY]
        const slot = slots?.[i]?.getBoundingClientRect()
        if (slot) [x, y] = [slot.left - b.left - 6, slot.top - b.top]
        const k = f.phase === "held" ? t.stiff : t.stiff * 1.5
        const c = 2 * Math.sqrt(k) * (f.phase === "held" ? 0.72 : 0.92)
        for (let n = 0; n < 2; n++) {
          t.vx += ((x - t.x) * k - t.vx * c) * (dt / 2)
          t.vy += ((y - t.y) * k - t.vy * c) * (dt / 2)
          t.x += t.vx * (dt / 2)
          t.y += t.vy * (dt / 2)
        }
        far = Math.max(far, Math.hypot(x - t.x, y - t.y))
        const el = nodes.current[i]
        if (el) {
          const lean = f.phase === "held" ? t.lean + Math.max(-12, Math.min(12, t.vx * 0.012)) : 0
          el.style.transform = `translate(${t.x}px, ${t.y}px) rotate(${lean}deg)`
        }
      })
      if (f.phase !== "held" && ((far < 0.8 && now - f.since > 160) || now - f.since > 1200 || reduce)) {
        flight.current = null
        setPhase(null)
        setTiles([])
        setLanding(null)
        if (f.phase === "landing") input.current?.focus({ preventScroll: true })
        return
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [phase, reduce])

  // Listening on the window keeps the hand even when it leaves the chat.
  useEffect(() => {
    const inside = (x: number, y: number) => {
      const r = drop.current?.getBoundingClientRect()
      return !!r && x > r.left - 10 && x < r.right + 10 && y > r.top - 28 && y < r.bottom + 40
    }
    const move = (e: PointerEvent) => {
      if (marking.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-word]")
        const { message, word } = marking.current
        if (el?.closest<HTMLElement>("[data-message]")?.dataset.message !== message) return
        const at = Number(el.dataset.word)
        setMark({ message, from: Math.min(word, at), to: Math.max(word, at) })
        return
      }
      const start = pressed.current
      if (start && mark && !flight.current && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) lift(mark, start.x, start.y)
      const f = flight.current
      const b = root.current?.getBoundingClientRect()
      if (f?.phase !== "held" || !b) return
      f.pointer = { x: e.clientX - b.left, y: e.clientY - b.top }
      setOver(inside(e.clientX, e.clientY))
    }
    const up = (e: PointerEvent) => {
      const start = pressed.current
      marking.current = null
      pressed.current = null
      const f = flight.current
      if (f?.phase === "held") {
        if (inside(e.clientX, e.clientY)) return land(f)
        f.phase = "home"
        f.since = performance.now()
        setPhase("home")
        setOver(false)
      } else if (start && mark && !f) quoteNow(mark)
    }
    addEventListener("pointermove", move)
    addEventListener("pointerup", up)
    addEventListener("pointercancel", up)
    return () => {
      removeEventListener("pointermove", move)
      removeEventListener("pointerup", up)
      removeEventListener("pointercancel", up)
    }
  })

  /** Without a drag: the tiles find the way on their own. */
  const quoteNow = (quote: PickupQuote) => {
    if (full || quotes.some((q) => same(q, quote))) return
    const box = root.current?.getBoundingClientRect()
    const to = drop.current?.getBoundingClientRect()
    if (!box || !to) return
    const f = lift(quote, to.left + 80, to.top)
    if (f) setTimeout(() => flight.current === f && f.phase === "held" && land(f), reduce ? 0 : 260)
  }

  const send = (e?: FormEvent) => {
    e?.preventDefault()
    if (phase || (!text.trim() && !quotes.length)) return
    onSend?.(text.trim(), quotes)
    setText("")
    setQuotes([])
  }

  const waits = phase === "held"
  const ready = !!text.trim() || quotes.length > 0
  return (
    <form ref={root} onSubmit={send} className={cn("relative flex size-full min-h-0 flex-col text-[14px] text-foreground [--tile:#ffffff] dark:[--tile:#303036]", className)} style={{ "--pick": color } as CSSProperties}>
      <div ref={list} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[.3em] pt-[1em] [mask-image:linear-gradient(transparent,#000_2.2em)] [scrollbar-width:none]">
        <div className="mt-auto flex flex-col gap-[1.15em] pb-[1.1em]">
          {messages.map((m, i) => (
            <motion.div key={m.id} data-message={m.id} initial={i ? { opacity: 0, y: reduce ? 0 : 14 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }} className="group flex gap-[.85em]">
              <Face message={m} className="mt-[.15em] size-[2.3em]" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-[.6em]">
                  <span className="font-medium">{m.author}</span>
                  {m.time && <span className="text-[.85em] text-muted-foreground">{m.time}</span>}
                  <button type="button" onClick={() => quoteNow({ message: m.id, from: 0, to: words(m.text).length - 1 })} className="flex cursor-pointer items-center gap-[.35em] rounded-full px-[.5em] text-[.85em] text-muted-foreground opacity-0 transition-opacity outline-none group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring">
                    <Quote aria-hidden className="size-[.95em]" />
                    Quote all
                  </button>
                </p>
                {m.quotes?.map((q, n) => (
                  <p key={n} className="my-[.3em] border-l-2 border-border pl-[.8em] text-muted-foreground">
                    <span className="block text-[.82em]">{byId.get(q.message)?.author}</span>
                    {said(q).join(" ")}
                  </p>
                ))}
                <p className="touch-pan-y leading-[1.65] text-pretty select-none">
                  {words(m.text).map((w, n, all) => {
                    const marked = !!mark && mark.message === m.id && n >= mark.from && n <= mark.to
                    const lifted = marked && !!phase
                    const kept = [...quotes, ...messages.flatMap((x) => x.quotes ?? [])].find((q) => q.message === m.id && n >= q.from && n <= q.to)
                    const on = (q: PickupQuote | null | undefined | false) => !!q && n < q.to
                    return (
                      <span
                        key={n}
                        data-word={n}
                        onPointerDown={(e) => {
                          if (e.button || flight.current) return
                          if (marked) pressed.current = { x: e.clientX, y: e.clientY }
                          else {
                            marking.current = { message: m.id, word: n }
                            setMark({ message: m.id, from: n, to: n })
                          }
                        }}
                        className={marked ? "cursor-grab touch-none" : "cursor-text"}
                      >
                        <span
                          className={cn("relative py-[.12em] transition-[opacity,background-color] duration-200", n === mark?.from && marked && "rounded-l-[.25em]", n === mark?.to && marked && "rounded-r-[.25em]", lifted && "opacity-40")}
                          style={{ backgroundColor: marked && !lifted ? "color-mix(in oklab, var(--pick) 24%, transparent)" : undefined }}
                        >
                          {w}
                          <span aria-hidden className="absolute -bottom-[.02em] left-0 h-[2px] bg-[radial-gradient(circle,var(--pick)_1px,transparent_1.2px)] bg-[size:4px_2px] transition-[clip-path] duration-500 ease-out" style={{ right: on(kept || (lifted && mark)) ? "-.28em" : 0, clipPath: kept || lifted ? "inset(0)" : "inset(0 100% 0 0)" }} />
                        </span>
                        {n < all.length - 1 && <span className="py-[.12em]" style={{ backgroundColor: marked && !lifted && on(mark) ? "color-mix(in oklab, var(--pick) 24%, transparent)" : undefined }}> </span>}
                      </span>
                    )
                  })}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div
        ref={drop}
        className="shrink-0 rounded-[1.2em] border bg-background transition-[border-color,box-shadow] duration-200"
        style={{ borderColor: waits ? (over ? "var(--pick)" : "color-mix(in oklab, var(--pick) 50%, var(--border))") : "var(--border)", boxShadow: over ? "0 0 0 3px color-mix(in oklab, var(--pick) 22%, transparent)" : "0 0 0 0 transparent" }}
      >
        <motion.div initial={false} animate={{ height: waits && over ? "2.6em" : 0 }} transition={reduce || phase === "landing" ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }} />
        <AnimatePresence initial={false}>
          {quotes.map((q) => {
            const flying = landing === q
            return (
              <motion.div key={`${q.message}-${q.from}-${q.to}`} initial={{ height: over ? "2.6em" : 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <div className="mx-[.9em] mt-[.8em] flex items-start gap-[.5em] border-l-2 border-border pl-[.8em]">
                  <div className="min-w-0 flex-1">
                    <span className={cn("block text-[.82em] text-muted-foreground transition-opacity duration-300", flying && "opacity-0")}>{byId.get(q.message)?.author}</span>
                    <p className="leading-[1.6]">
                      {said(q).map((w, i) => (
                        <span key={i}>
                          <span data-slot={flying ? "" : undefined} className={cn(flying && "opacity-0")}>
                            {w}
                          </span>{" "}
                        </span>
                      ))}
                    </p>
                  </div>
                  <button type="button" aria-label={`Remove the quote: ${said(q).join(" ")}`} onClick={() => setQuotes((all) => all.filter((x) => x !== q))} className="grid size-[1.7em] shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    <X className="size-[1em]" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
        <div className="flex items-end gap-[.6em] p-[.5em] pl-[.9em]">
          <textarea
            ref={input}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
              if (e.key === "Backspace" && !text && quotes.length) setQuotes(quotes.slice(0, -1))
            }}
            aria-label={placeholder}
            placeholder={placeholder}
            className="field-sizing-content max-h-[7em] min-w-0 flex-1 resize-none self-center bg-transparent leading-[1.6] outline-none placeholder:text-muted-foreground"
          />
          <button type="submit" aria-label="Send" disabled={!ready} className="grid size-[2.2em] shrink-0 cursor-pointer place-items-center rounded-[.75em] bg-foreground text-background transition-[opacity,scale] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95 disabled:cursor-default disabled:opacity-20">
            <ArrowUp className="size-[1.15em]" />
          </button>
        </div>
      </div>

      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        {tiles.map((t, i) => (
          <span
            key={i}
            ref={(el) => {
              nodes.current[i] = el
            }}
            className={cn("absolute top-0 left-0 rounded-[.45em] px-[6px] py-[.12em] leading-[1.35] whitespace-nowrap transition-[background-color,box-shadow] duration-300", phase === "landing" ? "bg-transparent shadow-none" : "bg-[var(--tile)] shadow-[0_0_0_1px_rgb(0_0_0/.08),0_.35em_.8em_-.2em_rgb(0_0_0/.28)] dark:shadow-[0_0_0_1px_rgb(255_255_255/.12),0_.5em_1em_-.2em_rgb(0_0_0/.7)]")}
          >
            {t.text}
          </span>
        ))}
      </div>
      <span role="status" className="sr-only">
        {quotes.length > 0 && `Quoted: ${said(quotes[quotes.length - 1]).join(" ")}`}
      </span>
    </form>
  )
}
