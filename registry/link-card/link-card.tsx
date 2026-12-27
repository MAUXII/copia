"use client"

import { AnimatePresence, animate, motion, MotionConfig, useMotionValue } from "motion/react"
import { ArrowRight, ArrowUpRight, Check, Copy, Link2, Minimize2, Pencil, Undo2, X } from "lucide-react"
import { type FormEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type LinkPreview = { url: string; title: string; text?: string; image?: string; icon?: string }

export type LinkCardProps = {
  /** Gets the title, text and photo of an address. */
  load: (url: string) => Promise<LinkPreview>
  value?: LinkPreview | null
  defaultValue?: LinkPreview | null
  onValueChange?: (link: LinkPreview | null) => void
  label?: string
  placeholder?: string
  /** Seconds to take a removed link back. */
  undo?: number
  /** Colour while you pull the link away. */
  removeColor?: string
  /** Colour of the tick after a copy. */
  doneColor?: string
  className?: string
}

type Stage = "idle" | "field" | "loading" | "card" | "pill"

const SPRING = { type: "spring", stiffness: 340, damping: 32 } as const
const FADE = { initial: { opacity: 0, filter: "blur(6px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(6px)" }, transition: { duration: 0.2 } }
const RADIUS: Record<Stage, number> = { idle: 22, field: 22, loading: 22, card: 22, pill: 22 }

/** "copiaui.dev/a" becomes a full address. Anything that is not one gives null. */
function address(text: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`)
    return /^[^.\s]+(\.[^.\s]+)+$/.test(url.hostname) ? url.href : null
  } catch {
    return null
  }
}
const site = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

function SiteIcon({ link }: { link: LinkPreview }) {
  return link.icon ? (
    <img src={link.icon} alt="" className="size-5 shrink-0 rounded-[6px] object-cover" />
  ) : (
    <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-foreground text-[11px] font-semibold text-background uppercase">{site(link.url)[0]}</span>
  )
}

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button type="button" aria-label={label} title={label} onClick={onClick} whileTap={{ scale: 0.92 }} className="grid size-7 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3.5">
      {children}
    </motion.button>
  )
}

/** One button that becomes a field, waits, and opens into the page you linked. */
export function LinkCard({ load, value, defaultValue = null, onValueChange, label = "Add link", placeholder = "Paste a link", undo = 5, removeColor = "#ff3b30", doneColor = "#34c759", className }: LinkCardProps) {
  const [own, setOwn] = useState<LinkPreview | null>(defaultValue)
  const link = value === undefined ? own : value
  const [stage, setStage] = useState<Stage>(link ? "card" : "idle")
  const [text, setText] = useState("")
  const [wrong, setWrong] = useState<string | null>(null)
  const [gone, setGone] = useState<LinkPreview | null>(null)
  const [copied, setCopied] = useState(false)
  const [far, setFar] = useState(false)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const ask = useRef(0)
  const held = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const shake = useMotionValue(0)
  // A link that was removed from outside closes the card.
  const view: Stage = !link && (stage === "card" || stage === "pill") ? "idle" : stage

  const change = (next: LinkPreview | null) => {
    setOwn(next)
    onValueChange?.(next)
  }
  // The box follows the size of what is in it.
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const read = () => setSize({ width: el.offsetWidth, height: el.offsetHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!gone) return
    const timer = setTimeout(() => setGone(null), undo * 1000)
    return () => clearTimeout(timer)
  }, [gone, undo])
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const edit = (from: string) => {
    setText(from)
    setWrong(null)
    setGone(null)
    setStage("field")
    requestAnimationFrame(() => {
      field.current?.focus({ preventScroll: true })
      field.current?.select()
    })
  }
  const open = async (raw: string) => {
    const url = address(raw)
    if (!url) {
      setWrong("That is not a link.")
      animate(shake, [0, -6, 5, -3, 2, 0], { duration: 0.35 })
      return
    }
    const turn = ++ask.current
    setText(raw)
    setWrong(null)
    setStage("loading")
    try {
      const found = await load(url)
      if (turn !== ask.current) return
      change(found)
      setStage("card")
    } catch {
      if (turn !== ask.current) return
      setStage("field")
      setWrong("This page did not answer.")
    }
  }
  const remove = () => {
    if (link) setGone(link)
    change(null)
    setStage("idle")
  }
  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
    } catch {
      // The browser may say no. The tick then only answers the press.
    }
    setCopied(true)
  }

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = { x: e.clientX - x.get(), y: e.clientY - y.get(), moved: false }
  }
  const move = (e: PointerEvent) => {
    const h = held.current
    if (!h) return
    const dx = e.clientX - h.x
    const dy = e.clientY - h.y
    if (!h.moved && Math.hypot(dx, dy) < 4) return
    h.moved = true
    x.set(dx)
    y.set(dy)
    setFar(Math.hypot(dx, dy) > 72)
  }
  const up = () => {
    const h = held.current
    held.current = null
    if (!h) return
    if (h.moved && far) remove()
    setFar(false)
    animate(x, 0, SPRING)
    animate(y, 0, SPRING)
  }
  const parts = /^(https?:\/\/)?([^/]*)(.*)$/i.exec(text)

  const inside = {
    idle: (
      <div className="flex h-11 items-stretch text-[15px] font-medium">
        <button type="button" onClick={() => edit("")} className="flex items-center gap-2 rounded-l-[22px] pr-4 pl-3.5 outline-none hover:bg-foreground/5 focus-visible:bg-foreground/8">
          <Link2 className="size-4" /> {label}
        </button>
        {gone && (
          <motion.button type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => { change(gone); setGone(null); setStage("card") }} className="relative flex items-center gap-2 border-l border-foreground/10 pr-4 pl-3 outline-none hover:bg-foreground/5 focus-visible:bg-foreground/8">
            <span className="relative grid size-5 place-items-center">
              <Undo2 className="size-3" />
              <svg viewBox="0 0 20 20" className="absolute inset-0 -rotate-90">
                <motion.circle key={gone.url} cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" initial={{ pathLength: 1 }} animate={{ pathLength: 0 }} transition={{ duration: undo, ease: "linear" }} />
              </svg>
            </span>
            Undo
          </motion.button>
        )}
      </div>
    ),
    field: (
      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); void open(text) }}
        className="flex h-11 w-[min(320px,86vw)] items-center gap-2 pr-1.5 pl-3.5 text-[15px]"
      >
        <Link2 className="size-4 shrink-0 text-muted-foreground" />
        <span className="relative h-full min-w-0 flex-1 overflow-hidden">
          {/* The field is on top, with clear letters. The colours come from the line under it. */}
          <span aria-hidden className="absolute inset-0 flex items-center whitespace-pre">
            {text ? <span className="truncate"><span className="text-muted-foreground">{parts?.[1]}</span><span className="font-medium">{parts?.[2]}</span><span className="text-muted-foreground">{parts?.[3]}</span></span> : <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <input
            ref={field}
            type="text"
            inputMode="url"
            aria-label={label}
            aria-invalid={!!wrong}
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(e) => { setText(e.target.value); setWrong(null) }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text")
              if (text || !address(pasted)) return
              e.preventDefault()
              void open(pasted)
            }}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return
              e.stopPropagation()
              setStage(link ? "card" : "idle")
            }}
            className="absolute inset-0 size-full bg-transparent text-transparent caret-foreground outline-none"
          />
        </span>
        <motion.button type="submit" aria-label="Open" whileTap={{ scale: 0.94 }} animate={{ opacity: text ? 1 : 0.35 }} className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <ArrowRight className="size-4" />
        </motion.button>
      </form>
    ),
    loading: (
      <div role="status" className="flex h-11 items-center px-5 text-[15px] font-medium">
        <motion.span
          className="bg-clip-text text-transparent"
          style={{ backgroundImage: "linear-gradient(100deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)", backgroundSize: "300% 100%" }}
          animate={{ backgroundPositionX: ["100%", "0%"] }}
          transition={{ duration: 1.3, ease: "linear", repeat: Infinity }}
        >
          {site(address(text) ?? text)}
        </motion.span>
      </div>
    ),
    card: link && (
      <div className="w-[min(330px,86vw)] p-1.5">
        <div className="flex h-9 items-center gap-2 pl-2">
          <SiteIcon link={link} />
          <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{site(link.url)}</span>
          <Tool label="Make it small" onClick={() => setStage("pill")}><Minimize2 /></Tool>
          <Tool label={copied ? "Copied" : "Copy the link"} onClick={copy}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={String(copied)} {...FADE} initial={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} style={{ color: copied ? doneColor : undefined }}>
                {copied ? <Check strokeWidth={3} /> : <Copy />}
              </motion.span>
            </AnimatePresence>
          </Tool>
          <Tool label="Change the link" onClick={() => edit(link.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}><Pencil /></Tool>
          <Tool label="Remove" onClick={remove}><X /></Tool>
        </div>
        <a href={link.url} target="_blank" rel="noreferrer" className="group block rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-ring">
          {link.image && (
            <span className="relative mt-1 block aspect-[2/1] overflow-hidden rounded-2xl bg-foreground/5">
              <img src={link.image} alt="" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
              <span className="absolute top-2.5 right-2.5 grid size-8 translate-y-1 place-items-center rounded-full bg-background text-foreground opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"><ArrowUpRight className="size-4" /></span>
            </span>
          )}
          <span className="block px-2.5 pt-3 pb-2.5">
            <span className="block text-[15px] leading-5 font-medium text-pretty">{link.title}</span>
            {link.text && <span className="mt-1 line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">{link.text}</span>}
          </span>
        </a>
      </div>
    ),
    pill: link && (
      <button
        type="button"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => Math.hypot(x.get(), y.get()) < 4 && setStage("card")}
        onKeyDown={(e) => (e.key === "Delete" || e.key === "Backspace") && remove()}
        title="Press to open, pull away to remove"
        className="flex h-11 cursor-grab touch-none items-center gap-2 pr-4 pl-3 text-[15px] font-medium outline-none active:cursor-grabbing"
      >
        <SiteIcon link={link} />
        <span className="max-w-52 truncate">{site(link.url)}</span>
      </button>
    ),
  }[view]

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={cn("relative w-fit text-foreground", className)}>
        <motion.div style={{ x, y }} className={cn("relative", stage === "pill" && "z-10")}>
          <motion.div style={{ x: shake }}>
            <motion.div
              initial={false}
              animate={{ width: size?.width ?? "auto", height: size?.height ?? "auto", borderRadius: RADIUS[view], backgroundColor: far ? removeColor : "var(--muted)", scale: far ? 0.95 : 1 }}
              transition={{ ...SPRING, backgroundColor: { duration: 0.18 } }}
              className={cn("relative overflow-hidden bg-muted transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-transparent has-[button:focus-visible]:outline-ring", far && "text-white")}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={view} ref={measure} {...FADE} className="w-max">{inside}</motion.div>
              </AnimatePresence>
            </motion.div>
          </motion.div>
          <AnimatePresence>
            {far && (
              <motion.p key="far" role="status" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="absolute inset-x-0 top-full mt-2 text-center text-[13px] font-medium whitespace-nowrap" style={{ color: removeColor }}>
                Release to remove
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
        <AnimatePresence>
          {wrong && view === "field" && (
            <motion.p key="wrong" role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="absolute top-full left-4 mt-2 text-[13px] whitespace-nowrap text-muted-foreground">
              {wrong}
            </motion.p>
          )}
        </AnimatePresence>
        <span role="status" className="sr-only">{copied ? "Copied" : ""}</span>
      </div>
    </MotionConfig>
  )
}
