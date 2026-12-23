"use client"

// Rebuilt from Springy Input by DesignBookmark (https://designbookmark.com/motion/springy-input).
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type HTMLInputTypeAttribute } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type SpringyInputProps = {
  /** Floats up when the field is focused or filled. */
  label?: string
  /** Kind of text: picks the touch keyboard. */
  type?: Extract<HTMLInputTypeAttribute, "text" | "email" | "tel" | "url" | "search">
  /** Name of the input in the form. */
  name?: string
  autoComplete?: string
  /** Text to start with. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Return a message to refuse the value: it shows under the field and the letters shake. Checks for an email by default. */
  validate?: (value: string) => string | null | undefined
  /** Called with a valid value. Return a promise to make the button wait for it; resolve to a message, or reject, to refuse the value. */
  onSubmit?: (value: string) => unknown
  /** Accessible name of the button. */
  submitLabel?: string
  /** What the pill says once it is done. */
  successText?: string
  /** Shown when `onSubmit` rejects without a message of its own. */
  failureText?: string
  /** Seconds the pill stays before the field comes back empty. `null` keeps it. */
  resetAfter?: number | null
  /** The pill. */
  successColor?: string
  /** Text and check on the pill. */
  onSuccessColor?: string
  /** Error ring and message. Defaults to an orange for each theme. */
  errorColor?: string
  /** Letters and caret. Defaults to the theme's foreground. */
  color?: string
  /** Field. Defaults to the theme's muted surface. */
  surfaceColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })

type Letter = { id: number; char: string; /** ms */ delay: number }
type Phase = "idle" | "waiting" | "fly" | "done"

const PILL = 232 // px, width of the done pill
const FALL = "cubic-bezier(.2, .8, .2, 1)"
const LIFT = "cubic-bezier(.5, 0, .75, 0)"

/** Lands with a bounce. */
const DROP: Keyframe[] = [
  { transform: "translateY(14px) rotate(-16deg) scale(.5)", opacity: 0, filter: "blur(3px)", easing: FALL },
  { transform: "translateY(-3px) rotate(4deg) scale(1.1)", opacity: 1, filter: "none", offset: 0.55, easing: FALL },
  { transform: "translateY(1px) rotate(-1deg) scale(.98)", offset: 0.8, easing: FALL },
  { transform: "none", opacity: 1, filter: "none" },
]
const OUT: Keyframe[] = [{ transform: "none" }, { transform: "translateY(-18px) rotate(20deg) scale(.5)", opacity: 0, filter: "blur(3px)" }]
const FLY: Keyframe[] = [{ transform: "none" }, { transform: "translateY(-28px) scale(.6)", opacity: 0, filter: "blur(4px)" }]
const NOPE: Keyframe[] = [
  { transform: "none", easing: "ease" },
  { transform: "translateX(-4px) rotate(-8deg)", easing: "ease" },
  { transform: "translateX(4px) rotate(6deg)", easing: "ease" },
  { transform: "translateX(-2px)", easing: "ease" },
  { transform: "translateX(1px)", easing: "ease" },
  { transform: "none" },
]

const isEmail = (value: string) =>
  !value ? "Type your email first" : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? null : "That does not look like an email yet"

/**
 * A field whose letters land with a bounce and float away when deleted, with a caret that
 * stretches as it travels. A wrong value shakes the letters; a right one sends them up and
 * the field closes into a pill.
 */
export function SpringyInput({
  label = "Email address",
  type = "email",
  name = "email",
  autoComplete = "email",
  defaultValue = "",
  onValueChange,
  validate = isEmail,
  onSubmit,
  submitLabel = "Send",
  successText = "You're in",
  failureText = "Something went wrong, try again",
  resetAfter = 2.5,
  successColor = "#34d17a",
  onSuccessColor = "#000000",
  errorColor,
  color,
  surfaceColor,
  className,
}: SpringyInputProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  const [letters, setLetters] = useState<Letter[]>(() => [...defaultValue].map((char, id) => ({ id, char, delay: 0 })))
  const [gone, setGone] = useState<(Letter & { left: number })[]>([])
  const [phase, setPhase] = useState<Phase>("idle")
  const [error, setError] = useState<string | null>(null)

  const field = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const caret = useRef<HTMLSpanElement>(null)
  const title = useRef<HTMLLabelElement>(null)
  const done = useRef<HTMLSpanElement>(null)
  const spans = useRef(new Map<number, HTMLSpanElement>())
  const nextId = useRef(letters.length)
  const lastMove = useRef(0)
  const focused = useRef(false)
  const scroll = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const alive = useRef(true)
  const springs = useRef({
    caret: spring(0, 700, 32),
    label: spring(defaultValue ? 1 : 0, 420, 26),
    width: spring(0, 300, 20), // 0: as wide as its parent
    shake: spring(0, 700, 10),
  })

  useEffect(() => {
    const list = timers.current
    alive.current = true
    return () => {
      alive.current = false
      list.forEach(clearTimeout)
    }
  }, [])
  const after = (seconds: number, run: () => void) => timers.current.push(setTimeout(run, seconds * 1000))

  const animate = (el: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    if (reduce) return
    el?.getAnimations().forEach((a) => a.cancel())
    el?.animate(frames, { fill: "both", ...options })
  }

  const change = (next: string) => {
    if (phase !== "idle") return
    // Compare by code unit, but never cut an emoji in half.
    const now = letters.map((l) => l.char)
    const then = [...next]
    let a = 0
    while (a < now.length && a < then.length && now[a] === then[a]) a++
    let b = 0
    while (b < now.length - a && b < then.length - a && now[now.length - 1 - b] === then[then.length - 1 - b]) b++
    // Removed letters float away from where they were; new ones land one after another, so a paste is a wave.
    const removed = letters.slice(a, now.length - b).map((l) => ({ ...l, left: spans.current.get(l.id)?.offsetLeft ?? 0 }))
    const added = then.slice(a, then.length - b).map((char, i) => ({ id: nextId.current++, char, delay: Math.min(i, 30) * 18 }))
    setLetters([...letters.slice(0, a), ...added, ...letters.slice(now.length - b)])
    if (!reduce) setGone((g) => [...g, ...removed])
    setValue(next)
    setError(null)
    lastMove.current = performance.now()
    onValueChange?.(next)
  }

  // New letters bounce in.
  const landed = useRef(new Set(letters.map((l) => l.id)))
  useLayoutEffect(() => {
    for (const l of letters) {
      if (landed.current.has(l.id)) continue
      landed.current.add(l.id)
      animate(spans.current.get(l.id), DROP, { duration: 500, delay: l.delay })
    }
  })

  const refuse = (message: string, refocus: boolean) => {
    setPhase("idle")
    setError(message)
    letters.forEach((l, i) => animate(spans.current.get(l.id), NOPE, { duration: 460, delay: i * 14 }))
    if (!reduce) springs.current.shake.v += 420
    if (refocus) input.current?.focus()
  }

  const reset = () => {
    const { width } = springs.current
    width.k = 240 // a softer way back
    width.to = field.current?.parentElement?.clientWidth ?? 0
    after(0.6, () => {
      width.x = width.to = width.v = 0
    })
    setLetters([])
    setGone([])
    setValue("")
    setPhase("idle")
  }

  const finish = () => {
    setPhase("fly")
    letters.forEach((l, i) => animate(spans.current.get(l.id), FLY, { duration: 420, delay: i * 16, easing: LIFT }))
    after(reduce ? 0 : 0.25 + letters.length * 0.016, () => {
      const { width } = springs.current
      const full = field.current?.parentElement?.clientWidth ?? 0
      width.x = full
      width.v = 0
      width.k = 300
      width.to = Math.min(full, Math.max(PILL, (done.current?.offsetWidth ?? 0) + 48))
      setPhase("done")
      input.current?.blur()
      if (resetAfter !== null) after(resetAfter, reset)
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (phase !== "idle") return
    const refocus = e.nativeEvent.isTrusted
    const text = value.trim()
    const problem = validate(text)
    if (problem) return refuse(problem, refocus)
    try {
      const answer = onSubmit?.(text)
      if (answer instanceof Promise) setPhase("waiting")
      const message = await answer
      if (!alive.current) return
      if (typeof message === "string" && message) refuse(message, refocus)
      else finish()
    } catch (failure) {
      if (alive.current) refuse((failure instanceof Error && failure.message) || failureText, refocus)
    }
  }

  useAnimationFrame((_, delta) => {
    if (!input.current || !box.current || !layer.current || !caret.current || !title.current || !field.current) return
    const s = springs.current
    const at = input.current.selectionEnd ?? value.length
    let units = 0
    let target = 0
    for (const l of letters) {
      const el = spans.current.get(l.id)
      if (!el) continue
      if (units >= at) {
        target = el.offsetLeft
        break
      }
      target = el.offsetLeft + el.offsetWidth
      units += l.char.length
    }
    s.caret.to = target
    s.label.to = focused.current || value ? 1 : 0
    const dt = Math.min(delta / 1000, 1 / 30)
    for (const o of Object.values(s)) {
      if (reduce) {
        o.x = o.to
        o.v = 0
        continue
      }
      for (let i = 0; i < 4; i++) {
        o.v += ((o.k * (o.to - o.x) - o.c * o.v) * dt) / 4
        o.x += (o.v * dt) / 4
      }
    }
    // Keep the caret in view when the text is wider than the field.
    const want = Math.max(0, target - box.current.clientWidth + 6)
    scroll.current += (want - scroll.current) * 0.25
    if (reduce || Math.abs(want - scroll.current) < 0.3) scroll.current = want
    layer.current.style.transform = `translateX(${-scroll.current}px)`
    input.current.scrollLeft = scroll.current

    // The caret gets longer with speed, and the extra length trails behind it.
    const speed = Math.abs(s.caret.v)
    const stretch = Math.min(speed / 80, 7)
    const now = performance.now()
    const idle = now - lastMove.current > 550 && speed < 5
    const blink = idle && now % 1000 >= 500
    const c = caret.current.style
    c.width = `${2 + stretch}px`
    c.transform = `translateX(${s.caret.x - scroll.current - (s.caret.v > 0 ? stretch : 0)}px)`
    c.opacity = focused.current && (phase === "idle" || phase === "waiting") && !blink ? "1" : "0"

    title.current.style.transform = `translateY(${-13 * s.label.x}px) scale(${1 - 0.3 * s.label.x})`
    field.current.style.width = s.width.x > 1 ? `${s.width.x}px` : ""
    field.current.style.transform = `translateX(${s.shake.x}px)`
  })

  const moved = () => {
    lastMove.current = performance.now()
  }
  const finished = phase === "done"
  const hidden = finished && "pointer-events-none opacity-0"
  const ink = "inline-block origin-[50%_80%] leading-6 whitespace-pre"

  return (
    <div
      className={cn("flex w-full max-w-[340px] flex-col items-center gap-3.5 text-foreground [--springy-error:#c2660a] dark:[--springy-error:#ff9f0a]", className)}
      style={errorColor ? ({ "--springy-error": errorColor } as React.CSSProperties) : undefined}
    >
      <form
        ref={field}
        noValidate
        onSubmit={submit}
        aria-busy={phase === "waiting"}
        className="relative h-[60px] w-full overflow-hidden rounded-[30px] bg-muted transition-[box-shadow,background-color] duration-[250ms,300ms] will-change-[width,transform]"
        style={{
          backgroundColor: finished ? successColor : surfaceColor,
          boxShadow: `inset 0 0 0 1.5px ${error ? "var(--springy-error)" : "transparent"}`,
        }}
      >
        <label
          ref={title}
          htmlFor={id}
          className={cn("pointer-events-none absolute top-5 left-[22px] origin-top-left text-base leading-5 whitespace-nowrap text-muted-foreground transition-opacity duration-200", hidden)}
        >
          {label}
        </label>
        <div
          ref={box}
          className={cn("absolute top-[27px] right-[62px] left-[22px] h-6 text-base font-medium [font-kerning:none]", hidden)}
          style={{ color }}
        >
          {/* What you see is this copy of the text, one span per letter. The real input lies on top with clear ink. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div ref={layer} className="absolute top-0 left-0 h-6 whitespace-pre">
              {letters.map((l) => (
                <span
                  key={l.id}
                  ref={(el) => {
                    if (el) spans.current.set(l.id, el)
                    else spans.current.delete(l.id)
                  }}
                  className={ink}
                >
                  {l.char}
                </span>
              ))}
              {gone.map((l) => (
                <span
                  key={l.id}
                  ref={(el) => {
                    if (el && !el.getAnimations().length)
                      el.animate(OUT, { duration: 340, easing: LIFT, fill: "both" }).onfinish = () => setGone((g) => g.filter((o) => o.id !== l.id))
                  }}
                  className={cn(ink, "absolute top-0")}
                  style={{ left: l.left }}
                >
                  {l.char}
                </span>
              ))}
            </div>
          </div>
          <input
            ref={input}
            id={id}
            // An email input hides its selection from scripts, and then the caret could not follow the arrow keys.
            type={type === "email" ? "text" : type}
            inputMode={type}
            autoCapitalize={type === "text" ? undefined : "none"}
            name={name}
            autoComplete={autoComplete}
            spellCheck={false}
            value={value}
            readOnly={phase !== "idle"}
            tabIndex={finished ? -1 : undefined}
            aria-invalid={!!error}
            aria-describedby={`${id}-help`}
            onChange={(e) => change(e.target.value)}
            onFocus={() => {
              focused.current = true
              moved()
            }}
            onBlur={() => {
              focused.current = false
            }}
            onKeyDown={moved}
            onSelect={moved}
            className="absolute inset-0 size-full appearance-none border-0 bg-transparent p-0 leading-6 tracking-normal text-transparent caret-transparent outline-none [-webkit-text-fill-color:transparent] selection:bg-foreground/[.14] selection:text-transparent autofill:transition-[background-color] autofill:delay-[99999s] [&::-webkit-search-cancel-button]:hidden"
          />
          <span ref={caret} aria-hidden className="pointer-events-none absolute top-0.5 left-0 h-5 w-0.5 rounded-[2px] bg-foreground opacity-0" style={{ backgroundColor: color }} />
        </div>
        <button
          type="submit"
          aria-label={submitLabel}
          tabIndex={finished ? -1 : undefined}
          className={cn(
            "absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full bg-foreground text-background transition-[scale,opacity] duration-[350ms,250ms] ease-[cubic-bezier(.34,1.56,.64,1),ease] outline-offset-2 outline-ring focus-visible:outline-2 active:scale-[.88]",
            !value && "scale-[.82] opacity-35",
            hidden,
          )}
        >
          <ArrowRight aria-hidden strokeWidth={2.2} className={cn("size-5", phase === "waiting" && "animate-pulse")} />
        </button>
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 grid place-items-center text-base font-medium whitespace-nowrap",
            finished
              ? "transition-[opacity,scale] delay-150 duration-[300ms,600ms] ease-[ease,cubic-bezier(.16,1,.3,1)]"
              : "scale-90 opacity-0",
          )}
          style={{ color: onSuccessColor }}
        >
          <span ref={done} className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                strokeDasharray={24}
                strokeDashoffset={finished ? 0 : 24}
                className={finished ? "transition-[stroke-dashoffset] delay-300 duration-[450ms] ease-[cubic-bezier(.65,0,.35,1)] motion-reduce:transition-none" : undefined}
              />
            </svg>
            {successText}
          </span>
        </div>
      </form>
      <p
        id={`${id}-help`}
        aria-live="polite"
        className="h-[18px] text-[13px] leading-[18px]"
        style={{ color: "var(--springy-error)" }}
      >
        {finished ? <span className="sr-only">{successText}</span> : error}
      </p>
    </div>
  )
}
