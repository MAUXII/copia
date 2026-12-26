"use client"

import { motion, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ChatMessage = {
  id: string
  from: "user" | "assistant"
  content: ReactNode
  /** Short text for the map. Needed when the content of a question is not plain text. */
  title?: string
}

export type ChatMinimapProps = {
  messages: ChatMessage[]
  /** Under the conversation, for example your input. */
  footer?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Question that is pointed at, when you drive the map from outside. */
  pointed?: string | null
  /** Runs when somebody jumps to a question. */
  onJump?: (id: string) => void
  /** Blur of the conversation behind the map, in px. */
  blur?: number
  className?: string
}

const SPRING = { type: "spring", stiffness: 330, damping: 32, mass: 0.9 } as const
const bubble = "rounded-[18px] px-3.5 py-2 text-[14px] leading-5"

/** Go to the edge of a long chat and your questions leave their places to stand in a list. Press one and it takes you there. */
export function ChatMinimap({ messages, footer, open, onOpenChange, pointed, onJump, blur = 7, className }: ChatMinimapProps) {
  const [own, setOwn] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const [near, setNear] = useState(0)
  /** Where each question stands in the conversation, from the top of the visible part. Null: the map is put away. */
  const [homes, setHomes] = useState<Record<string, number> | null>(null)
  const [tall, setTall] = useState(400)
  const scroller = useRef<HTMLDivElement>(null)
  const jumped = useRef<string | null>(null)
  const calm = useReducedMotion()
  const spread = open ?? own
  const questions = messages.filter((m) => m.from === "user")
  const aim = pointed ?? hot

  const measure = () => {
    const el = scroller.current
    if (!el) return {}
    const at: Record<string, number> = {}
    const top = el.getBoundingClientRect().top
    el.querySelectorAll<HTMLElement>("[data-question]").forEach((q) => {
      const y = q.getBoundingClientRect().top - top
      // Those far away wait just outside.
      at[q.dataset.question!] = Math.max(-70, Math.min(el.clientHeight + 40, y))
    })
    return at
  }
  const setOpen = (next: boolean) => {
    setOwn(next)
    if (!next) setHot(null)
    onOpenChange?.(next)
  }

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    if (spread) {
      const frame = requestAnimationFrame(() => {
        setTall(el.clientHeight)
        setHomes(measure())
      })
      return () => cancelAnimationFrame(frame)
    }
    // On the way back each question looks for its place again: the page may have moved.
    const target = jumped.current
    jumped.current = null
    if (target) {
      const q = el.querySelector<HTMLElement>(`[data-question="${CSS.escape(target)}"]`)
      if (q) el.scrollTop += q.getBoundingClientRect().top - el.getBoundingClientRect().top - 20
    }
    const frame = requestAnimationFrame(() => setHomes((was) => was && measure()))
    const done = setTimeout(() => setHomes(null), calm ? 0 : 480)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(done)
    }
  }, [spread, calm])

  // The tick of the question that you are reading is longer.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const look = () => {
      const top = el.getBoundingClientRect().top
      const all = [...el.querySelectorAll<HTMLElement>("[data-question]")]
      setNear(Math.max(0, all.findLastIndex((q) => q.getBoundingClientRect().top - top < el.clientHeight * 0.4)))
    }
    look()
    el.addEventListener("scroll", look, { passive: true })
    return () => el.removeEventListener("scroll", look)
  }, [messages])

  const step = Math.min(42, (tall - 24) / Math.max(1, questions.length))
  const away = homes !== null
  return (
    <div onKeyDown={(e) => e.key === "Escape" && spread && setOpen(false)} className={cn("relative flex h-full w-full flex-col overflow-hidden text-foreground", className)}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <motion.div
          ref={scroller}
          tabIndex={0}
          aria-label="Conversation"
          initial={false}
          animate={{ filter: `blur(${spread ? blur : 0}px)`, opacity: spread ? 0.45 : 1 }}
          transition={{ duration: calm ? 0 : 0.28 }}
          className="absolute inset-0 overflow-y-auto overscroll-contain px-4 py-5 pr-9 outline-none [scrollbar-width:none]"
        >
          <div className="flex flex-col gap-5">
            {messages.map((m) =>
              m.from === "user" ? (
                <p key={m.id} data-question={m.id} className={cn(bubble, "max-w-[80%] self-end bg-muted", away && "invisible")}>{m.content}</p>
              ) : (
                <div key={m.id} className="text-[14px] leading-6">{m.content}</div>
              ),
            )}
          </div>
        </motion.div>

        {/* The edge: one tick for each question. */}
        <button
          type="button"
          aria-label="Show your questions"
          aria-expanded={spread}
          onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
          onClick={() => setOpen(true)}
          className={cn("group absolute inset-y-0 right-0 flex w-8 cursor-pointer flex-col items-end justify-center gap-2 pr-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", spread && "pointer-events-none")}
        >
          {questions.map((q, i) => (
            <span key={q.id} className={cn("h-0.5 rounded-full bg-foreground transition-[width,opacity] duration-200", i === near ? "w-4" : "w-2.5 opacity-30", spread && "opacity-0")} />
          ))}
        </button>

        {spread && <div aria-hidden className="absolute inset-0" onPointerDown={() => setOpen(false)} />}
        {homes && (
          <div role="menu" aria-label="Your questions" onPointerLeave={(e) => e.pointerType === "mouse" && spread && setOpen(false)} className={cn("absolute inset-y-0 right-0 w-[min(340px,86%)]", !spread && "pointer-events-none")}>
            {questions.map((q, i) => {
              const seat = tall - 12 - (questions.length - i) * step
              const on = spread && aim === q.id
              return (
                <motion.div key={q.id} initial={{ y: homes[q.id] }} animate={{ y: spread ? seat : homes[q.id] }} transition={calm ? { duration: 0 } : { ...SPRING, delay: spread ? Math.abs(questions.length - 1 - i) * 0.012 : 0 }} className="absolute top-0 right-0 left-0 flex justify-end pr-9">
                  <button
                    type="button"
                    role="menuitem"
                    onPointerEnter={() => setHot(q.id)}
                    onFocus={() => setHot(q.id)}
                    onClick={() => {
                      jumped.current = q.id
                      onJump?.(q.id)
                      setOpen(false)
                    }}
                    className={cn(bubble, "max-w-full cursor-pointer truncate transition-[background-color,color,scale] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]", on ? "bg-foreground text-background" : "bg-muted text-foreground")}
                  >
                    {q.title ?? q.content}
                  </button>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
      {footer}
    </div>
  )
}
