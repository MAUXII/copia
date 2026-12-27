"use client"

import Link from "next/link"
import { Check, Copy } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { NAMESPACE } from "@/lib/site"
import { cn } from "@/lib/utils"
import { EmberFluid } from "./ember-fluid"
import type { Featured } from "./landing"
import { Lettering } from "./lettering"
import { Peek } from "./peek"

const HOLD = 5200 // ms each piece stays
const ROLL = { duration: 0.8, ease: [0.7, 0, 0.15, 1] } as const

/** A pencil arrow in two strokes: the line, then its head. */
function Arrow({ line, head, delay, className }: { line: string; head: string; delay: number; className?: string }) {
  const still = useReducedMotion()
  const stroke = (d: string, at: number, duration: number) => (
    <motion.path d={d} initial={still ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ pathLength: { duration, delay: at, ease: "easeInOut" }, opacity: { duration: 0.01, delay: at } }} />
  )
  return (
    <svg viewBox="0 0 100 80" aria-hidden className={cn("absolute h-auto w-[2.3em] overflow-visible fill-none stroke-current", className)} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
      {stroke(line, delay, 0.42)}
      {stroke(head, delay + 0.4, 0.2)}
    </svg>
  )
}

/** Words written by hand from left to right. The old ones go before the new ones come. */
function Written({ id, delay, className, children }: { id: string; delay: number; className?: string; children: ReactNode }) {
  const still = useReducedMotion()
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={id}
        className={cn("absolute block whitespace-nowrap", className)}
        initial={still ? false : { clipPath: "inset(-30% 100% -30% -4%)" }}
        animate={{ clipPath: "inset(-30% -4% -30% -4%)", opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        transition={{ duration: 0.75, delay, ease: [0.4, 0, 0.5, 1] }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}

function Command({ slug, room }: { slug: string; room: number }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const start = `npx shadcn add ${NAMESPACE}/`
  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : `Copy the install command for ${slug}`}
      onClick={async () => {
        await navigator.clipboard.writeText(start + slug)
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 1500)
      }}
      className="flex h-12 items-center gap-2 rounded-2xl bg-[#121214] pr-4 pl-5 font-mono text-[12px] font-medium text-white transition-transform outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:scale-[0.98] sm:text-[13px]"
    >
      <span className="flex">
        {start}
        <span className="relative block h-[1.5em] overflow-hidden text-left leading-[1.5]" style={{ width: `${room}ch` }}>
          <AnimatePresence initial={false}>
            <motion.span key={slug} className="absolute inset-0 text-white/50" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }} transition={{ ...ROLL, delay: 0.12 }}>
              {slug}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
      {copied ? <Check aria-hidden className="size-3.5 text-[#ff7a45]" /> : <Copy aria-hidden className="size-3.5 text-white/50" />}
    </button>
  )
}

/** The opening: fire that follows the pointer, and one sentence that keeps changing its piece and its maker. */
export function Hero({ pieces, total }: { pieces: Featured[]; total: number }) {
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState(false)
  const [seen, setSeen] = useState(true)
  const [peek, setPeek] = useState(false)
  const at = useRef({ x: 0, y: 0 })
  const root = useRef<HTMLElement>(null)
  const still = useReducedMotion()
  const piece = pieces[turn % pieces.length]

  useEffect(() => {
    const io = new IntersectionObserver((notes) => setSeen(notes[notes.length - 1].isIntersecting))
    if (root.current) io.observe(root.current)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (held || !seen || still) return
    const t = setInterval(() => !document.hidden && setTurn((n) => n + 1), HOLD)
    return () => clearInterval(t)
  }, [held, seen, still])

  // Kept small and faint: the title comes first. The notes wait for the letters to land the first time.
  const wait = turn === 0 ? 0.9 : 0.25
  const note = 'relative w-full font-[family-name:var(--font-hand)] text-[17px] text-foreground/80 leading-[1.12] tracking-[-0.02em] [font-variation-settings:"BNCE"_14,"INFM"_100] sm:text-[clamp(17px,1.2vw,25px)]'
  return (
    <section ref={root} className="relative isolate flex h-svh min-h-[620px] flex-col items-center justify-center px-4 pt-[53px]">
      <style>{`@keyframes hero-in{from{opacity:0;transform:translateY(14%)}}`}</style>
      <div className="absolute inset-x-0 top-0 -z-10 h-[128%] animate-[hero-in_1.8s_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-none">
        <EmberFluid level={0.46} foot={0.3} />
      </div>
      {/* Stops on whatever the reader reaches for. */}
      <div className="contents" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        <p className={cn(note, "h-[2.3em]")}>
          <Written id={piece.slug} delay={wait} className="right-[calc(50%-0.6em)] bottom-[0.95em] -rotate-4">
            <Link
              href={`/c/${piece.slug}`}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return
                at.current = { x: e.clientX, y: e.clientY }
                setPeek(true)
              }}
              onPointerMove={(e) => (at.current = { x: e.clientX, y: e.clientY })}
              onPointerLeave={() => setPeek(false)}
              className="transition-colors outline-none hover:text-foreground focus-visible:underline"
            >
              {piece.name}
            </Link>
          </Written>
          <Arrow key={`a${turn}`} delay={wait + 0.6} line="M4 22C30 6 66 12 78 66" head="M60 52C68 57 73 61 78.5 68C81 60 85 53 92 46" className="bottom-[0.1em] left-[calc(50%+0.9em)]" />
        </p>
        <h1 className="my-[0.17em] flex flex-col items-center gap-[0.13em] text-[56px] text-[#141414] sm:text-[clamp(84px,6.9vw,150px)] dark:text-[#f1efec]">
          <span className="sr-only">Copia: {total} interfaces worth copying</span>
          <Lettering word="WORTH" turn={turn} delay={0.05} />
          <Lettering word="COPYING" turn={turn} delay={0.1} from="top" />
        </h1>
        <p className={cn(note, "h-[3.4em] sm:h-[2.5em]")}>
          <Arrow key={`b${turn}`} delay={wait + 0.25} line="M92 62C58 74 26 60 20 14" head="M4 32C10 26 15 20 19.5 12C26 18 32 23 40 27" className="top-[0.15em] right-[calc(50%+1em)]" />
          <Written id={piece.slug} delay={wait + 0.35} className="top-[1.1em] left-[calc(50%-0.7em)] -rotate-3">
            first made by
            <br className="sm:hidden" /> {piece.by}
          </Written>
        </p>
        <div className="mt-[6svh] flex flex-wrap items-center justify-center gap-2">
          <Command slug={piece.slug} room={Math.max(...pieces.map((p) => p.slug.length))} />
          <Link href="/components" className="flex h-12 items-center rounded-2xl bg-[#ebe9e6] px-5 text-[15px] font-semibold tracking-[-0.02em] text-[#141414] transition-transform outline-none dark:bg-white hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:scale-[0.98]">
            Browse all {total}
          </Link>
        </div>
      </div>
      <Peek shown={peek ? { slug: piece.slug, piece: piece.name } : null} at={at} beside />
    </section>
  )
}
