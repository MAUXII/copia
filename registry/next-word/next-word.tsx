"use client"

// Shaped by the Predictive Text effect of Osmo (https://www.osmo.supply/resource/predictive-text).
// Copia's own: every choice shows its odds, stays open to change, and sends the sentence down another branch.

import { AnimatePresence, motion } from "motion/react"
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type NextWordOption = {
  word: string
  /** Odds of this word, in percent. */
  chance: number
  /** How the sentence goes on after this word, before the rest of it. */
  then?: NextWordStep[]
}

/** Plain text, or a place where the model has to choose. */
export type NextWordStep = string | { options: NextWordOption[] }

export type NextWordProps = {
  steps: NextWordStep[]
  /** Colour of the chosen words and the caret. */
  color?: string
  /** How fast it writes. 2 is twice as fast. */
  speed?: number
  /** Wait before the first word, in ms. */
  delay?: number
  /** Shows the odds beside each candidate. */
  showChances?: boolean
  /** When the sentence is done, goes back to one word and tries another. Stops when someone presses it. */
  explore?: boolean
  onComplete?: (sentence: string) => void
  className?: string
}

type Token = { id: string; text: string } | { id: string; options: NextWordOption[]; picked: number }
type Picks = Record<string, number>

const SPRING = { type: "spring", bounce: 0.18, duration: 0.45 } as const

/** Where the best odds are. */
const likeliest = (options: NextWordOption[]) => options.reduce((best, o, i) => (o.chance > options[best].chance ? i : best), 0)

/** Punctuation sticks to the word before it. */
const glued = (text: string) => /^[,.;:!?…]/.test(text)

/** The sentence as a flat list, following the branch of every choice. */
function flatten(steps: NextWordStep[], picks: Picks, path = ""): Token[] {
  return steps.flatMap((step, i): Token[] => {
    const id = `${path}${i}`
    if (typeof step === "string") return step.split(/\s+/).filter(Boolean).map((text, k) => ({ id: `${id}.${k}`, text }))
    const picked = picks[id] ?? likeliest(step.options)
    return [{ id, options: step.options, picked }, ...flatten(step.options[picked].then ?? [], picks, `${id}:${picked}/`)]
  })
}

const read = (tokens: Token[]) => tokens.reduce((line, t) => {
  const word = "text" in t ? t.text : t.options[t.picked].word
  return line + (line && !glued(word) ? " " : "") + word
}, "")

function useCalm() {
  const [calm, setCalm] = useState(false)
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)")
    const read = () => setCalm(query.matches)
    read()
    query.addEventListener("change", read)
    return () => query.removeEventListener("change", read)
  }, [])
  return calm
}

/** A sentence that writes itself and shows the words it nearly used. Press a chosen word to send it another way. */
export function NextWord({ steps, color = "#0a84ff", speed = 1, delay = 130, showChances = true, explore = false, onComplete, className }: NextWordProps) {
  const [picks, setPicks] = useState<Picks>({})
  // How many tokens are on the page. The last one, when it is a choice, may still be open.
  const [shown, setShown] = useState(0)
  const [open, setOpen] = useState<{ id: string; by: "model" | "reader"; look: number } | null>(null)
  const [touched, setTouched] = useState(false)
  const calm = useCalm()
  const root = useRef<HTMLParagraphElement>(null)
  const done = useRef(onComplete)
  const turn = useRef(0)

  const tokens = useMemo(() => flatten(steps, picks), [steps, picks])
  const sentence = useMemo(() => read(tokens), [tokens])
  const finished = shown >= tokens.length && !open

  useEffect(() => {
    done.current = onComplete
  }, [onComplete])

  useEffect(() => {
    if (finished) done.current?.(sentence)
  }, [finished, sentence])

  // The writer: one timer at a time decides what happens next.
  useEffect(() => {
    if (open?.by === "reader") return
    const pace = (calm ? 0.35 : 1) / speed
    let wait: number
    let next: () => void
    if (open) {
      const token = tokens.find((t) => t.id === open.id)
      if (!token || "text" in token) return
      // Looks down the list, then settles on its pick.
      const path = [0, ...(token.picked ? [token.picked] : [])]
      const at = path.indexOf(open.look)
      const last = at === path.length - 1
      wait = last ? 1050 : 560
      next = () => (last ? setOpen(null) : setOpen({ ...open, look: path[at + 1] }))
    } else if (shown < tokens.length) {
      const token = tokens[shown]
      const before = tokens[shown - 1]
      wait = !before ? delay : "text" in before ? 60 + before.text.length * 16 : 130
      next = () => {
        setShown(shown + 1)
        if (!("text" in token)) setOpen({ id: token.id, by: "model", look: 0 })
      }
    } else if (explore && !touched) {
      wait = 1100
      next = () => {
        // The last places first, then back to the start, so each pass shows another ending.
        const choices = tokens.flatMap((t, i) => ("text" in t ? [] : [{ t, i }]))
        if (!choices.length) return
        const { t, i } = choices[choices.length - 1 - (turn.current++ % choices.length)]
        setPicks((old) => ({ ...old, [t.id]: (t.picked + 1) % t.options.length }))
        setShown(i + 1)
        setOpen({ id: t.id, by: "model", look: 0 })
      }
    } else return
    const timer = setTimeout(next, wait * pace)
    return () => clearTimeout(timer)
  }, [open, shown, tokens, speed, delay, explore, touched, calm])

  const reopen = (id: string, index: number, picked: number) => {
    setTouched(true)
    setShown(index + 1)
    setOpen({ id, by: "reader", look: picked })
  }

  const choose = (id: string, option: number) => {
    setTouched(true)
    setPicks((old) => ({ ...old, [id]: option }))
    setOpen(null)
    root.current?.querySelector<HTMLElement>(`[data-word="${id}"]`)?.focus({ preventScroll: true })
  }

  const keys = (event: KeyboardEvent, id: string, picked: number, count: number) => {
    if (event.key === "Escape") choose(id, picked)
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    event.preventDefault()
    setOpen((now) => now && { ...now, look: (now.look + (event.key === "ArrowDown" ? 1 : count - 1)) % count })
  }

  // The keyboard follows the candidate it is on.
  useEffect(() => {
    if (open?.by !== "reader") return
    root.current?.querySelector<HTMLElement>(`[data-option="${open.look}"]`)?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.("[data-choice]")) setOpen(null)
    }
    window.addEventListener("pointerdown", away)
    return () => window.removeEventListener("pointerdown", away)
  }, [open])

  return (
    <div className={cn("relative grid *:[grid-area:1/1]", className)}>
      {/* Holds the room of the finished sentence, so nothing around it moves while it writes. */}
      <span aria-hidden className="invisible">
        {sentence}
      </span>
      <p ref={root} aria-label={sentence}>
        {tokens.slice(0, shown).map((token, i) => {
          const isText = "text" in token
          const word = isText ? token.text : token.options[token.picked].word
          const next = tokens[i + 1]
          const last = i === shown - 1
          const isOpen = open?.id === token.id
          const space = next && !(("text" in next) && glued(next.text)) ? " " : ""
          return (
            <span key={token.id}>
              <span className="whitespace-nowrap">
                {isText ? (
                  <motion.span className="inline-block" initial={calm ? false : { opacity: 0, y: "0.12em", filter: "blur(5px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.24 }}>
                    {word}
                  </motion.span>
                ) : (
                  <span data-choice="" className="relative inline-block" onKeyDown={(e) => isOpen && open.by === "reader" && keys(e, token.id, token.picked, token.options.length)}>
                    {isOpen && <Caret color={color} />}
                    <button
                      type="button"
                      data-word={token.id}
                      aria-label={`${word}. Change this word`}
                      aria-expanded={isOpen}
                      disabled={isOpen}
                      onClick={() => reopen(token.id, i, token.picked)}
                      className={cn("relative rounded-[0.15em] outline-none after:absolute after:inset-x-0 after:bottom-[0.04em] after:border-b-2 after:border-dotted after:border-current after:opacity-0 after:transition-opacity hover:after:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", isOpen && "invisible")}
                      style={{ color }}
                    >
                      {word}
                    </button>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.span className="absolute top-0 left-0 z-10 flex flex-col" exit={{ opacity: 0, transition: { duration: 0.18 } }}>
                          {candidates(token.options, open.by === "reader" ? 0 : open.look).map((o, row) => {
                            const option = token.options[o]
                            const lit = open.look === o
                            return (
                              <motion.button
                                layout={!calm}
                                key={o}
                                type="button"
                                data-option={o}
                                tabIndex={open.by === "reader" ? 0 : -1}
                                aria-label={`${option.word}, ${option.chance}%`}
                                onPointerEnter={() => open.by === "reader" && setOpen({ ...open, look: o })}
                                onClick={() => choose(token.id, o)}
                                initial={calm ? false : { opacity: 0, y: "0.35em", filter: "blur(6px)" }}
                                animate={{ opacity: lit ? 1 : 0.34, y: 0, filter: "blur(0px)" }}
                                transition={{ layout: SPRING, y: { ...SPRING, delay: row * 0.05 }, opacity: { duration: 0.22, delay: lit ? 0 : row * 0.04 }, filter: { duration: 0.22, delay: row * 0.05 } }}
                                className="flex items-baseline gap-[0.35em] text-left whitespace-nowrap outline-none"
                              >
                                <span className="transition-colors duration-200" style={{ color: lit ? color : undefined }}>
                                  {option.word}
                                </span>
                                {showChances && <span className="font-mono text-[max(0.32em,10px)] font-normal tracking-normal tabular-nums opacity-70">{option.chance}%</span>}
                              </motion.button>
                            )
                          })}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                )}
                {last && !open && <Caret color={color} blink={finished} />}
                {/* Punctuation never starts a line on its own. */}
              </span>
              {space}
            </span>
          )
        })}
        {shown === 0 && <Caret color={color} />}
      </p>
    </div>
  )
}

/** The candidate the model looks at moves to the first row; the rest keep their order. */
const candidates = (options: NextWordOption[], first: number) => {
  const order = options.map((_, i) => i)
  return [first, ...order.filter((i) => i !== first)]
}

function Caret({ color, blink = false }: { color: string; blink?: boolean }) {
  return <span aria-hidden className={cn("absolute mt-[0.12em] -ml-[0.02em] h-[1em] w-[max(0.045em,2px)] rounded-full", blink && "motion-safe:animate-pulse")} style={{ background: color }} />
}
