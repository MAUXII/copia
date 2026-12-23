"use client"

// Rebuilt from the preview of Letter limit by DesignBookmark (https://designbookmark.com/motion/letter-limit). No source code was used.
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LetterLimitHandle = {
  /** Types text at the end, as a person would. What does not fit falls. */
  type: (text: string) => void
  /** Deletes characters from the end. */
  erase: (count?: number) => void
  /** Sends fallen letters back up, as many as fit. */
  putBack: () => void
}

export type LetterLimitProps = {
  ref?: Ref<LetterLimitHandle>
  /** How many characters fit. */
  limit?: number
  /** Controlled text. Leave out to let the box keep it. */
  value?: string
  /** Starting text when uncontrolled. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Called with the text by the button, or by Ctrl or Command + Enter. */
  onSubmit?: (value: string) => void
  /** Called with the characters that fell out. */
  onOverflow?: (letters: string) => void
  placeholder?: string
  /** Accessible name of the box. */
  label?: string
  submitLabel?: string
  /** Lines of text the box shows. */
  rows?: number
  /** From how many characters left the counter warns. */
  warnAt?: number
  /** Keep fallen letters when text is deleted, instead of letting one go for each. */
  keepFallen?: boolean
  /** Colour of the counter near the limit. */
  warnColor?: string
  /** Colour of the counter at the limit and of falling letters. */
  overColor?: string
  /** Fill of the button. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Text of the button. Defaults to the theme's background. */
  buttonTextColor?: string
  className?: string
}

const PIT = 78 // room below the box for the pile
const GRAVITY = 1500
const LIVE = 80 // letters that move; more are counted, not drawn
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

type Letter = {
  char: string
  el: HTMLSpanElement | null
  mode: "wait" | "fall" | "rise" | "fly"
  /** Middle of the drawn glyph, and where it was a step ago. */
  x: number
  y: number
  px: number
  py: number
  /** Its middle inside the span, and its size as a disc. */
  gx: number
  gy: number
  r: number
  /** Taller than wide: rolls until it lies down. */
  thin: boolean
  angle: number
  spin: number
  t: number
  delay: number
  fromX: number
  fromY: number
  fromA: number
  hot: boolean
}

type Segmenter = { segment: (text: string) => Iterable<{ segment: string }> }
/** Splits text into what a person calls characters, so an emoji counts once. */
function split(text: string): string[] {
  const make = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => Segmenter }).Segmenter
  return make ? Array.from(new make(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : Array.from(text)
}

/**
 * A text box with a hard limit you can see. Letters past it do not fit: they hop off the
 * end of the line, fall through the box and pile up below it. Deleting lets them go
 * again, and pressing the pile sends as many back into the text as there is room for.
 */
export function LetterLimit({
  ref,
  limit = 60,
  value,
  defaultValue = "",
  onValueChange,
  onSubmit,
  onOverflow,
  placeholder = "What is happening?",
  label = "Message",
  submitLabel = "Post",
  rows = 3,
  warnAt = 10,
  keepFallen = false,
  warnColor = "#ff9f0a",
  overColor = "#ff5a60",
  buttonColor,
  buttonTextColor,
  className,
}: LetterLimitProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const [own, setOwn] = useState(defaultValue)
  const text = value ?? own
  const [fallen, setFallen] = useState(0)

  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const letters = useRef<Letter[]>([])
  const caret = useRef<number | null>(null)
  const composing = useRef(false)
  const loop = useRef({ frame: 0, last: 0, calm: 0, nudge: 0, nudgeV: 0 })
  const now = useRef({ text, limit, keepFallen, controlled: value !== undefined, onValueChange, onOverflow, reduce: !!reduce })
  const shown = useRef(text)

  const length = split(text).length
  const room = Math.max(0, limit - length)

  const set = useCallback((next: string) => {
    const n = now.current
    if (next === n.text) return
    n.text = next
    if (!n.controlled) setOwn(next)
    n.onValueChange?.(next)
  }, [])

  /** Places of the characters from index `from` on, in the coordinates of the root. */
  const measure = useCallback((chars: string[], from: number) => {
    const box = mirror.current
    const el = root.current
    if (!box || !el) return []
    const base = el.getBoundingClientRect()
    const scale = base.width / el.offsetWidth || 1
    // The last character keeps its place even if the line would break after it.
    box.textContent = chars.join("")
    const node = box.firstChild
    if (!node) return []
    let at = chars.slice(0, from).join("").length
    const scroll = area.current?.scrollTop ?? 0
    return chars.slice(from).map((char) => {
      const range = document.createRange()
      range.setStart(node, at)
      at += char.length
      range.setEnd(node, at)
      const r = range.getBoundingClientRect()
      return { char, x: (r.left - base.left) / scale, y: (r.top - base.top) / scale - scroll, h: r.height / scale }
    })
  }, [])

  const step = useCallback((dt: number) => {
    const el = root.current
    const box = card.current
    if (!el || !box) return false
    const l = loop.current
    const all = letters.current
    const floor = el.offsetHeight - 4
    const under = box.offsetHeight
    const wide = el.offsetWidth
    let busy = false

    const sub = Math.max(1, Math.ceil(dt / 0.006))
    const h = dt / sub
    for (let s = 0; s < sub; s++) {
      const loose = all.filter((b) => b.el && b.mode === "fall")
      for (const b of loose) {
        if (b.delay > 0) {
          b.delay -= h
          busy = true
          continue
        }
        const vx = (b.x - b.px) * 0.999
        const vy = (b.y - b.py) * 0.9995
        b.px = b.x
        b.py = b.y
        b.x += vx
        b.y += vy + GRAVITY * h * h
        b.angle += b.spin * h
      }
      // Letters are discs to each other: push apart, then rub, so they heap and stay.
      const down = loose.filter((b) => b.delay <= 0 && b.y > under - 12)
      for (let k = 0; k < 5; k++) {
        for (let i = 0; i < down.length; i++) {
          const a = down[i]
          for (let j = i + 1; j < down.length; j++) {
            const b = down[j]
            let dx = b.x - a.x
            const dy = b.y - a.y
            const need = a.r + b.r
            if (Math.abs(dx) > need || Math.abs(dy) > need) continue
            // Two exactly above each other would balance: tip them.
            if (Math.abs(dx) < 0.4) dx = (i + j) % 2 ? 0.4 : -0.4
            const d = Math.hypot(dx, dy)
            if (d >= need) continue
            const push = ((need - d) / d) * 0.5 * 0.92
            a.x -= dx * push
            a.y -= dy * push
            b.x += dx * push
            b.y += dy * push
            a.px += (a.x - a.px) * 0.05
            b.px += (b.x - b.px) * 0.05
            a.py += (a.y - a.py) * 0.03
            b.py += (b.y - b.py) * 0.03
            if (a.hot || b.hot) for (const c of [a, b]) c.t = Math.max(c.t, 0.001)
          }
          if (a.y > floor - a.r) {
            const fall = a.y - a.py
            a.y = floor - a.r
            a.py = a.y + fall * 0.22
            a.px += (a.x - a.px) * 0.16
            a.t = Math.max(a.t, 0.001)
          }
          if (a.x < a.r + 6) a.x = a.r + 6
          if (a.x > wide - a.r - 6) a.x = wide - a.r - 6
        }
      }
      for (const a of down) {
        // On the ground a letter rolls with its way, and slim ones end up lying down.
        if (a.t > 0) {
          const roll = (a.x - a.px) / h / a.r
          a.spin += (clamp(roll, -14, 14) - a.spin) * Math.min(1, h * 16)
          if (a.thin) {
            const lie = Math.PI / 2 + Math.PI * Math.round((a.angle - Math.PI / 2) / Math.PI)
            a.angle += (lie - a.angle) * Math.min(1, h * 6)
          }
        }
      }
    }

    let gone = false
    for (const b of all) {
      const e = b.el
      if (!e || b.mode === "wait") continue
      let scale = 1
      if (b.mode === "fall") {
        const speed = Math.hypot(b.x - b.px, b.y - b.py) / h
        if (speed > 9 || Math.abs(b.spin) > 0.5) busy = true
        if (b.t > 0 && b.hot) {
          b.t += dt
          if (b.t > 0.16) {
            b.hot = false
            e.style.color = "var(--rest)"
          }
          busy = true
        }
      } else {
        busy = true
        if (b.delay > 0) {
          b.delay -= dt
          continue
        }
        b.t = Math.min(1, b.t + dt / (b.mode === "rise" ? 0.34 : 0.46))
        const t = b.t
        if (b.mode === "rise") {
          // Straight up into the box, and out of sight at its edge.
          b.y = b.fromY + (under - 8 - b.fromY) * t * t * (3 - 2 * t)
          scale = 1 - 0.45 * t * t
          e.style.opacity = clamp((1 - t) * 3).toFixed(3)
          if (t >= 1) {
            e.remove()
            b.el = null
            b.char = ""
            gone = true
          }
        } else {
          const to = b as Letter & { toX: number; toY: number }
          const ease = 1 - (1 - t) ** 3
          b.x = b.fromX + (to.toX - b.fromX) * ease + Math.sin(Math.PI * t) * 14
          b.y = b.fromY + (to.toY - b.fromY) * (t * t * (3 - 2 * t)) - Math.sin(Math.PI * t) * 10
          b.angle = b.fromA * (1 - ease)
          if (t >= 1) {
            e.remove()
            b.el = null
            gone = true
          }
        }
      }
      e.style.transform = `translate(${(b.x - b.gx).toFixed(2)}px, ${(b.y - b.gy).toFixed(2)}px) rotate(${b.angle.toFixed(3)}rad) scale(${scale.toFixed(3)})`
    }

    // The box gives a little under each letter that leaves it.
    l.nudgeV += (-420 * l.nudge - 22 * l.nudgeV) * dt
    l.nudge += l.nudgeV * dt
    if (Math.abs(l.nudge) > 0.02 || Math.abs(l.nudgeV) > 0.5) busy = true
    else l.nudge = l.nudgeV = 0
    box.style.transform = l.nudge ? `translateY(${l.nudge.toFixed(2)}px)` : "none"
    if (counter.current) counter.current.style.scale = (1 - clamp(l.nudge / 6, -0.1, 0.22)).toFixed(3)

    if (gone) {
      // Letters that arrived join the text in their order.
      let next = now.current.text
      for (const b of all) if (b.mode === "fly" && !b.el && b.char) next += b.char
      letters.current = all.filter((b) => (b.mode === "fly" ? b.el : b.char))
      setFallen(letters.current.length)
      if (next !== now.current.text) set(next)
    }
    l.calm = busy ? 0 : l.calm + 1
    return l.calm < 12
  }, [set])

  const wake = useCallback(() => {
    const l = loop.current
    l.calm = 0
    if (l.frame) return
    l.last = performance.now()
    const tick = (at: number) => {
      const dt = clamp((at - l.last) / 1000, 0.001, 0.034)
      l.last = at
      l.frame = step(dt) ? requestAnimationFrame(tick) : 0
    }
    l.frame = requestAnimationFrame(tick)
  }, [step])

  /** Letters from index `from` of `chars` leave the text. */
  const drop = useCallback(
    (chars: string[], from: number) => {
      const holder = layer.current
      const field = area.current
      if (!holder || !field) return
      const style = getComputedStyle(field)
      const pen = document.createElement("canvas").getContext("2d")
      if (pen) pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const size = parseFloat(style.fontSize)
      let alive = letters.current.filter((b) => b.el).length
      measure(chars, from).forEach((at, i) => {
        const blank = !at.char.trim()
        const base: Letter = {
          char: at.char, el: null, mode: "wait", x: 0, y: 0, px: 0, py: 0, gx: 0, gy: 0, r: 5, thin: false,
          angle: 0, spin: 0, t: 0, delay: 0, fromX: 0, fromY: 0, fromA: 0, hot: true,
        }
        letters.current.push(base)
        if (blank || !pen || alive >= LIVE) return
        alive++
        const m = pen.measureText(at.char)
        const top = m.actualBoundingBoxAscent
        const low = m.actualBoundingBoxDescent
        const left = -m.actualBoundingBoxLeft
        const w = Math.max(2, m.actualBoundingBoxRight - left)
        const h = Math.max(2, top + low)
        const el = document.createElement("span")
        el.textContent = at.char
        el.className = "absolute top-0 left-0 whitespace-pre transition-colors duration-500 will-change-transform"
        el.style.lineHeight = `${at.h}px`
        el.style.color = "var(--over)"
        // The middle of the ink, not of the line: that is what turns and touches.
        const line = at.h / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
        base.gx = left + w / 2
        base.gy = line + (low - top) / 2
        el.style.transformOrigin = `${base.gx}px ${base.gy}px`
        base.r = clamp((w + h) / 4, size * 0.13, size * 0.62) * 0.94
        base.thin = h > w * 1.7
        base.el = el
        base.mode = "fall"
        base.x = at.x + base.gx
        base.y = at.y + base.gy
        base.delay = Math.min(i * 0.022, 0.9)
        // A hop to the left, off the end of the line. Speeds are per physics step.
        const pace = 0.006
        base.px = base.x - (-46 + Math.random() * 74) * pace
        base.py = base.y + (105 + Math.random() * 45) * pace
        base.spin = (Math.random() - 0.62) * 6
        if (now.current.reduce) {
          // Without motion a letter is simply on the pile.
          base.y = base.py = holder.offsetHeight - PIT + 10
          base.px = base.x += (Math.random() - 0.5) * 60
          base.delay = base.spin = 0
          el.style.color = "var(--rest)"
        }
        holder.append(el)
      })
      setFallen(letters.current.length)
      now.current.onOverflow?.(chars.slice(from).join(""))
      if (now.current.reduce) {
        for (let i = 0; i < 70; i++) step(0.03)
        return
      }
      loop.current.nudgeV = Math.min(loop.current.nudgeV + 46, 90)
      wake()
    },
    [measure, step, wake],
  )

  /** Takes any text and lets what does not fit fall. */
  const commit = useCallback(
    (next: string) => {
      const chars = split(next)
      const { limit } = now.current
      if (chars.length > limit) drop(chars, limit)
      set(chars.length > limit ? chars.slice(0, limit).join("") : next)
    },
    [drop, set],
  )

  const putBack = useCallback(() => {
    const n = now.current
    const flying = letters.current.filter((b) => b.mode === "fly").length
    const have = split(n.text)
    const free = n.limit - have.length - flying
    const waiting = letters.current.filter((b) => b.mode === "fall" || b.mode === "wait")
    const go = waiting.slice(0, Math.max(0, free))
    if (!go.length) {
      if (n.reduce) return
      // No room: the pile only jumps.
      waiting.forEach((b) => (b.py = b.y + (0.5 + Math.random() * 0.7)))
      loop.current.nudgeV = 40
      return wake()
    }
    if (n.reduce) {
      go.forEach((b) => b.el?.remove())
      letters.current = letters.current.filter((b) => !go.includes(b))
      setFallen(letters.current.length)
      set(n.text + go.map((b) => b.char).join(""))
      return
    }
    const places = measure([...have, ...go.map((b) => b.char)], have.length)
    go.forEach((b, i) => {
      if (!b.el) {
        // Blanks and letters that were never drawn travel unseen, so the order holds.
        b.el = document.createElement("span")
        layer.current?.append(b.el)
      }
      b.mode = "fly"
      b.t = 0
      b.delay = i * 0.035
      b.fromX = b.x
      b.fromY = b.y
      b.fromA = Math.atan2(Math.sin(b.angle), Math.cos(b.angle))
      b.el.style.color = "var(--ink)"
      Object.assign(b, { toX: places[i].x + b.gx, toY: places[i].y + b.gy })
    })
    wake()
  }, [measure, set, wake])

  useImperativeHandle(
    ref,
    () => ({
      type: (more) => commit(now.current.text + more),
      erase: (count = 1) => set(split(now.current.text).slice(0, -count).join("")),
      putBack,
    }),
    [commit, set, putBack],
  )

  useLayoutEffect(() => {
    now.current = { text, limit, keepFallen, controlled: value !== undefined, onValueChange, onOverflow, reduce: !!reduce }
    if (caret.current !== null) {
      const at = Math.min(caret.current, text.length)
      area.current?.setSelectionRange(at, at)
      caret.current = null
    }
    // Fewer characters than before: the pile gives up as many, from the top.
    const less = split(shown.current).length - split(text).length
    shown.current = text
    if (less <= 0 || keepFallen) return
    const pile = letters.current.filter((b) => b.mode === "fall" && b.el)
    pile.sort((a, b) => a.y - b.y)
    if (reduce) {
      const off = pile.slice(0, less)
      off.forEach((b) => b.el?.remove())
      letters.current = letters.current.filter((b) => !off.includes(b) && (b.mode !== "wait" || pile.length > less))
      setFallen(letters.current.length)
      return
    }
    pile.slice(0, less).forEach((b, i) => {
      b.mode = "rise"
      b.t = 0
      b.delay = i * 0.03
      b.fromY = b.y
      b.el!.style.color = "var(--rest)"
    })
    // Once nothing visible is left, the blanks go too.
    if (pile.length <= less) letters.current = letters.current.filter((b) => b.mode !== "wait")
    wake()
  }, [text, limit, keepFallen, value, onValueChange, onOverflow, reduce, wake])

  useEffect(() => {
    const l = loop.current
    return () => {
      cancelAnimationFrame(l.frame)
      l.frame = 0
      letters.current.forEach((b) => b.el?.remove())
      letters.current = []
    }
  }, [])

  // At the end of a full text the letter never enters, so the browser's undo keeps working.
  useEffect(() => {
    const field = area.current
    if (!field) return
    const before = (e: InputEvent) => {
      const n = now.current
      if (e.inputType !== "insertText" || !e.data || e.isComposing) return
      if (field.selectionStart !== field.selectionEnd || field.selectionEnd !== n.text.length) return
      const chars = split(n.text)
      if (chars.length < n.limit) return
      e.preventDefault()
      drop([...chars, ...split(e.data)], chars.length)
    }
    field.addEventListener("beforeinput", before)
    return () => field.removeEventListener("beforeinput", before)
  }, [drop])

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value
    // While an accent or a word is being composed, the browser owns the text.
    if (composing.current) return set(next)
    if (split(next).length > limit) caret.current = e.target.selectionStart
    commit(next)
  }

  const submit = () => {
    if (text.trim()) onSubmit?.(text)
  }

  const tone = room === 0 ? overColor : room <= warnAt ? warnColor : undefined
  const R = 8
  const around = 2 * Math.PI * R
  const type = "w-full px-6 pt-5 text-[19px] leading-[1.45] tracking-[-0.012em] break-words whitespace-pre-wrap"

  return (
    <div
      ref={root}
      className={cn("relative w-full text-foreground [--ink:var(--foreground)]", className)}
      style={
        {
          paddingBottom: PIT,
          "--over": overColor,
          "--rest": "color-mix(in oklab, var(--foreground) 62%, var(--background))",
        } as React.CSSProperties
      }
    >
      <div ref={card} className="relative rounded-[28px] bg-muted">
        <div className="relative overflow-hidden rounded-t-[28px]">
          <textarea
            ref={area}
            value={text}
            rows={rows}
            placeholder={placeholder}
            aria-label={label}
            aria-describedby={`${id}c`}
            onChange={onChange}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={(e) => {
              composing.current = false
              commit(e.currentTarget.value)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                submit()
              }
            }}
            className={cn(type, "block resize-none bg-transparent outline-hidden [scrollbar-width:none] placeholder:text-muted-foreground")}
          />
          {/* Same text, same box: it only says where a letter would have stood. */}
          <div ref={mirror} aria-hidden className={cn(type, "invisible absolute inset-x-0 top-0")} />
        </div>
        <div
          className="flex cursor-text items-center justify-between pt-2 pr-4 pb-4 pl-6"
          onPointerDown={(e) => {
            if (e.target instanceof Element && e.target.closest("button")) return
            e.preventDefault()
            area.current?.focus()
          }}
        >
          <span
            className="flex items-center gap-2.5 text-muted-foreground transition-colors duration-300"
            style={{ color: tone }}
          >
            <svg aria-hidden viewBox="0 0 20 20" className="size-5 -rotate-90">
              <circle cx="10" cy="10" r={R} fill="none" stroke="currentColor" strokeWidth="2.25" opacity={0.25} />
              <circle
                cx="10"
                cy="10"
                r={R}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                className={cn("transition-[stroke-dashoffset] duration-200 ease-out motion-reduce:transition-none", !tone && "text-foreground")}
                style={{ strokeDasharray: around.toFixed(3), strokeDashoffset: (around * (1 - clamp(length / limit))).toFixed(3), opacity: length ? 1 : 0 }}
              />
            </svg>
            <span ref={counter} aria-hidden className="block min-w-5 origin-left text-[15px] leading-none font-medium tabular-nums">
              {room}
            </span>
          </span>
          <button
            type="button"
            onClick={submit}
            className="h-10 cursor-pointer rounded-full bg-foreground px-5 text-[15px] font-semibold tracking-[-0.01em] text-background transition-[scale] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80 active:scale-[.97] motion-reduce:active:scale-100"
            style={{ backgroundColor: buttonColor, color: buttonTextColor }}
          >
            {submitLabel}
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={!fallen}
        onClick={putBack}
        aria-label={room ? `Put back ${Math.min(room, fallen)} of ${fallen} fallen characters` : `${fallen} fallen characters, no room to put them back`}
        className="absolute inset-x-0 bottom-0 cursor-pointer rounded-[20px] -outline-offset-2 focus-visible:outline-2 focus-visible:outline-foreground/70 disabled:cursor-default"
        style={{ height: PIT - 4 }}
      />
      <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 text-[19px] tracking-[-0.012em]" />

      <span id={`${id}c`} className="sr-only">{`${room} of ${limit} characters left`}</span>
      <span className="sr-only" aria-live="polite">
        {room === 0 ? `Limit of ${limit} characters reached` : room <= warnAt ? `${room} characters left` : ""}
      </span>
    </div>
  )
}
