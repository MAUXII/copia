"use client"

// Rebuilt from Password Strength by DesignBookmark (https://designbookmark.com/motion/password-strength).
import { useId, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type PasswordStrengthProps = {
  /** Text above the field. */
  label?: string
  /** Controlled password. Leave out to let the field keep it. */
  value?: string
  /** Called on every change. */
  onValueChange?: (value: string) => void
  /** Controlled visibility. Leave out to let the eye button keep it. */
  revealed?: boolean
  /** Called when the eye is pressed. */
  onRevealedChange?: (revealed: boolean) => void
  /** Score of a password, 0 to 4. Plug in zxcvbn or your own rules. */
  rate?: (password: string) => number
  /** Line on the right. Gets the password and its score; by default it names the next thing missing. */
  hint?: (password: string, score: number) => string
  /** Words for the scores 0 to 4. */
  words?: [string, string, string, string, string]
  /** Colour at score 1. */
  weakColor?: string
  /** Colour at score 2. */
  fairColor?: string
  /** Colour at score 3. */
  goodColor?: string
  /** Colour at score 4. */
  strongColor?: string
  /** `name` of the input. */
  name?: string
  className?: string
}

// Springs from the reference.
const BAR = { type: "spring", stiffness: 260, damping: 24 } as const
const EYE = { type: "spring", stiffness: 300, damping: 24 } as const
const POP = { type: "spring", stiffness: 520, damping: 16 } as const
const BAR_STAGGER = 0.06
const SWEEP = 0.028 // seconds between characters when the eye opens or closes
const SLASH = 22
const NOW = { duration: 0 }

const ratePassword = (p: string) => {
  if (p.length < 6) return 0
  let s = 1
  if (p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p) && p.length >= 10) s++
  return s
}

const nextStep = (p: string) => {
  const more = (to: number) => `${to - p.length} more character${to - p.length > 1 ? "s" : ""}`
  if (!p) return "8 characters or more"
  if (p.length < 6) return more(6)
  if (!/\d/.test(p)) return "Add a number"
  if (!/[a-z]/.test(p)) return "Add a small letter"
  if (!/[A-Z]/.test(p)) return "Add a capital letter"
  if (p.length < 8) return more(8)
  if (!/[^A-Za-z0-9]/.test(p)) return "Add a symbol"
  return p.length < 10 ? more(10) : ""
}

/**
 * A password field with a four bar meter. The bars fill one after another and walk from
 * red to green, and opening the eye sweeps the characters out of their dots.
 */
export function PasswordStrength({
  label = "Create a password",
  value,
  onValueChange,
  revealed,
  onRevealedChange,
  rate = ratePassword,
  hint = nextStep,
  words = ["Too short", "Weak", "Fair", "Good", "Strong"],
  weakColor = "#ff5a5f",
  fairColor = "#ff9f0a",
  goodColor = "#ffd23f",
  strongColor = "#34d17a",
  name = "new-password",
  className,
}: PasswordStrengthProps) {
  const reduce = !!useReducedMotion()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const letters = useRef<HTMLSpanElement>(null)
  const [own, setOwn] = useState("")
  const [ownShown, setOwnShown] = useState(false)
  const [focused, setFocused] = useState(false)
  const password = value ?? own
  const shown = revealed ?? ownShown
  const chars = Array.from(password)

  // How many characters the running sweep covers; one typed later appears at once.
  const [sweep, setSweep] = useState({ password, shown, length: 0 })
  if (sweep.shown !== shown) setSweep({ password, shown, length: chars.length })
  else if (sweep.password !== password) setSweep({ password, shown, length: 0 })

  const score = Math.max(0, Math.min(4, Math.round(rate(password))))
  const tone = [weakColor, weakColor, fairColor, goodColor, strongColor][score]
  const word = words[score]
  const tip = hint(password, score)

  const toggle = () => {
    const el = input.current
    const caret = [el?.selectionStart ?? null, el?.selectionEnd ?? null] as const
    setOwnShown(!shown)
    onRevealedChange?.(!shown)
    // Changing the input's type may move the caret.
    requestAnimationFrame(() => {
      if (el && document.activeElement === el) el.setSelectionRange(...caret)
    })
  }
  const follow = () => {
    if (letters.current && input.current) letters.current.style.translate = `${-input.current.scrollLeft}px 0`
  }

  return (
    <div
      className={cn("w-[340px] max-w-full rounded-[28px] bg-muted p-5 text-foreground", className)}
      style={{ "--tone": tone } as CSSProperties}
    >
      <label htmlFor={id} className="block text-[17px] leading-tight font-semibold tracking-[-0.01em]">
        {label}
      </label>

      <div className="mt-3.5 flex h-[52px] items-center rounded-2xl bg-foreground/[.07] pr-1.5 outline-foreground/30 has-[input:focus-visible]:outline-2">
        <div className="relative h-full min-w-0 flex-1 font-mono text-[17px] tracking-[.04em]">
          {/* The real input keeps the caret, selection, paste and password managers. Its text is drawn below. */}
          <input
            ref={input}
            id={id}
            name={name}
            type={shown ? "text" : "password"}
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby={`${id}-strength`}
            value={password}
            onChange={(e) => {
              setOwn(e.target.value)
              onValueChange?.(e.target.value)
            }}
            onScroll={follow}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="absolute inset-0 size-full bg-transparent pl-4 outline-none"
            style={{ WebkitTextFillColor: "transparent", caretColor: "var(--foreground)" }}
          />
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 left-4 flex items-center overflow-hidden">
            <span ref={letters} className="flex whitespace-pre">
              {chars.map((char, i) => (
                <Cell
                  key={i}
                  char={char}
                  shown={shown}
                  // The wave leaves from the eye and goes back into it.
                  delay={i < sweep.length ? (shown ? sweep.length - 1 - i : i) * SWEEP : 0}
                  reduce={reduce}
                />
              ))}
            </span>
          </span>
        </div>
        <button
          type="button"
          aria-label={shown ? "Hide password" : "Show password"}
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()} // keep typing where you were
          onClick={toggle}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground transition-[color,scale] duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground/60 active:scale-90 motion-reduce:active:scale-100"
        >
          <svg viewBox="0 0 24 24" className="size-[22px] fill-none stroke-current stroke-[1.9]" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
            <motion.circle
              cx="12"
              cy="12"
              r="2.8"
              initial={false}
              animate={{ scale: shown ? 1 : 0.5 }}
              transition={reduce ? NOW : EYE}
            />
            <motion.path
              d="M4.5 4.5l15 15"
              strokeDasharray={SLASH}
              initial={false}
              animate={{ strokeDashoffset: shown ? SLASH : 0, opacity: shown ? 0 : 1 }}
              transition={reduce ? NOW : { strokeDashoffset: EYE, opacity: { duration: 0.05, delay: shown ? 0.3 : 0 } }}
            />
          </svg>
        </button>
      </div>

      <div aria-hidden className="mt-3.5 flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[.12]">
            <motion.span
              className="absolute inset-y-0 left-0 rounded-full bg-(--tone) transition-[background-color] duration-300"
              initial={false}
              animate={{ width: i < score ? "100%" : "0%" }}
              // They fill from the left and drain from the right.
              transition={reduce ? NOW : { ...BAR, delay: (i < score ? i : 3 - i) * BAR_STAGGER }}
            />
          </span>
        ))}
      </div>

      <div aria-hidden className="mt-3 flex justify-between gap-3 text-[13px] leading-[18px]">
        <Swap
          text={word}
          reduce={reduce}
          className={cn(
            "font-semibold transition-colors duration-300",
            // On a light surface the bare tones are too pale to read as text.
            score
              ? "[color:color-mix(in_oklab,var(--tone)_62%,black)] dark:[color:var(--tone)]"
              : "text-muted-foreground",
          )}
        />
        <Swap text={tip} reduce={reduce} className="justify-items-end text-muted-foreground" />
      </div>
      <span id={`${id}-strength`} className="sr-only" aria-live={focused ? "polite" : "off"}>
        {[word, tip].filter(Boolean).join(". ")}
      </span>
    </div>
  )
}

/** One character: a dot that pops in, and the letter that comes out of it. */
function Cell({ char, shown, delay, reduce }: { char: string; shown: boolean; delay: number; reduce: boolean }) {
  return (
    <span className="relative inline-block">
      {/* Same glyph the input draws, so the caret always sits between the cells. */}
      <span className="invisible">{shown ? char : "•"}</span>
      <span className="absolute inset-0 grid place-items-center">
        <motion.span
          className="size-[7px] rounded-full bg-foreground"
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: shown ? 0 : 1 }}
          transition={reduce ? NOW : shown ? { ...EYE, delay } : { ...POP, delay }}
        />
      </span>
      <AnimatePresence>
        {shown && (
          <motion.span
            className="absolute inset-0"
            initial={reduce ? false : { opacity: 0, y: 10, scale: 0.4 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: reduce ? NOW : { ...POP, damping: 22, delay } }}
            exit={{ opacity: 0, y: 6, scale: 0.4, transition: reduce ? NOW : { ...EYE, stiffness: 520, damping: 36, delay } }}
          >
            {char}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

/** Text that changes with a small rise. */
function Swap({ text, reduce, className }: { text: string; reduce: boolean; className?: string }) {
  return (
    <span className={cn("grid whitespace-nowrap", className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="[grid-area:1/1]"
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: reduce ? NOW : { duration: 0.12 } }}
          transition={reduce ? NOW : EYE}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
