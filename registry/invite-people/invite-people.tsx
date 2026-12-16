"use client"

import { type FormEvent, useId, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type Invitee = { email: string; name?: string }

export type InvitePeopleProps = {
  title?: string
  /** People already on the project. */
  people?: Invitee[]
  /** Called with a valid email. Resolve to false to refuse it (shown as an error). */
  onInvite?: (email: string) => boolean | void | Promise<boolean | void>
  /** Avatars shown before the rest fold into a +N bubble. */
  maxAvatars?: number
  placeholder?: string
  buttonLabel?: string
  /** Avatar fills, picked per email. Each is [light spot, main colour, deep spot]. */
  palette?: [string, string, string][]
  /** Colour of the error hint and the field's shake highlight. */
  errorColor?: string
  className?: string
}

const PALETTE: [string, string, string][] = [
  ["#7fe3ff", "#2b8cff", "#5a35ff"],
  ["#ffb866", "#ff4a5e", "#c31f86"],
  ["#7dffea", "#1fa8ff", "#3a3cff"],
  ["#ffe3b5", "#ff8a6a", "#ff3f86"],
  ["#ff8fd0", "#ff3fa6", "#6a35ff"],
  ["#d6ff5a", "#22d39a", "#0a8a8f"],
  ["#fff27a", "#ffa51f", "#ff4a2e"],
  ["#bfa0ff", "#5a3cff", "#1a1ab0"],
]
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const POP = { type: "spring", stiffness: 520, damping: 16 } as const
const SHIFT = { type: "spring", stiffness: 380, damping: 30 } as const

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const fill = ([l, a, b]: [string, string, string]) =>
  `radial-gradient(70% 70% at 15% 12%, ${l} 0, transparent 70%), radial-gradient(75% 75% at 88% 92%, ${b} 0, transparent 72%), ${a}`

/**
 * A share card: type an email, press Invite, and the person pops into the row
 * of stacked avatars while the count rolls up. Bad addresses shake the field;
 * hover a face to see who it is; past the limit the rest fold into +N.
 */
export function InvitePeople({
  title = "Share project",
  people: initial = [],
  onInvite,
  maxAvatars = 6,
  placeholder = "name@company.com",
  buttonLabel = "Invite",
  palette = PALETTE,
  errorColor = "#ff5a5f",
  className,
}: InvitePeopleProps) {
  const reduce = useReducedMotion()
  const [people, setPeople] = useState(initial)
  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const shake = useAnimationControls()
  const input = useRef<HTMLInputElement>(null)
  const errorId = useId()

  const fail = (message: string) => {
    setError(message)
    if (!reduce) shake.start({ x: [0, -8, 7, -5, 3, 0], transition: { duration: 0.4 } })
    input.current?.focus()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim().toLowerCase()
    if (busy) return
    if (!EMAIL.test(value)) return fail("Enter a valid email")
    if (people.some((p) => p.email === value)) return fail("Already invited")
    setBusy(true)
    try {
      if ((await onInvite?.(value)) === false) return fail("Could not invite")
      setPeople((p) => [...p, { email: value }])
      setEmail("")
      setError("")
    } finally {
      setBusy(false)
    }
  }

  const shown = people.slice(-maxAvatars)
  const extra = people.length - shown.length
  const t = (x: object) => (reduce ? { duration: 0 } : x)
  const count = `${people.length} ${people.length === 1 ? "person" : "people"}`

  return (
    <div className={cn("w-full max-w-[276px] rounded-[22px] bg-muted p-3.5 text-foreground", className)}>
      <div className="flex items-baseline justify-between">
        <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
        <span className="relative overflow-hidden text-xs text-muted-foreground tabular-nums">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={count}
              className="block"
              initial={{ y: 10, opacity: 0, filter: "blur(3px)" }}
              animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
              exit={{ y: -10, opacity: 0, filter: "blur(3px)" }}
              transition={t(SHIFT)}
            >
              {count}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      <ul className="relative mt-3 flex h-8 items-center" aria-label={`${count} on ${title}`}>
        <AnimatePresence initial={false} mode="popLayout">
          {extra > 0 && (
            <motion.li
              key="extra"
              layout
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={t(POP)}
              className="relative -mr-2 grid size-8 place-items-center rounded-full bg-foreground/[0.14] text-[11px] font-semibold ring-[3px] ring-muted"
              style={{ zIndex: 0 }}
            >
              +{extra}
            </motion.li>
          )}
          {shown.map((p, i) => (
            <motion.li
              key={p.email}
              layout
              initial={{ scale: 0, opacity: 0, y: 8 }}
              animate={{ scale: hover === p.email ? 1.12 : 1, opacity: 1, y: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={t({ layout: SHIFT, default: POP })}
              onPointerEnter={() => setHover(p.email)}
              onPointerLeave={() => setHover(null)}
              className="relative -mr-2 size-8 rounded-full ring-[3px] ring-muted"
              style={{ background: fill(palette[hash(p.email) % palette.length]), zIndex: hover === p.email ? 50 : i + 1 }}
            >
              <span className="sr-only">{p.name ?? p.email}</span>
              <AnimatePresence>
                {hover === p.email && (
                  <motion.span
                    aria-hidden
                    initial={{ opacity: 0, y: 4, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.95, transition: { duration: 0.1 } }}
                    transition={t(SHIFT)}
                    className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-lg bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background"
                  >
                    {p.name ?? p.email}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <form onSubmit={submit} className="mt-3 flex gap-2" noValidate>
        <motion.div animate={shake} className="relative min-w-0 flex-1">
          <input
            ref={input}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (error) setError("")
            }}
            placeholder={placeholder}
            aria-label="Email to invite"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-10 w-full rounded-full bg-foreground/[0.06] px-3.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-ring"
            style={error ? { boxShadow: `inset 0 0 0 1.5px ${errorColor}` } : undefined}
          />
        </motion.div>
        <motion.button
          type="submit"
          whileTap={reduce ? undefined : { scale: 0.95 }}
          disabled={busy}
          className="h-10 shrink-0 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {buttonLabel}
        </motion.button>
      </form>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={errorId}
            role="alert"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={t(SHIFT)}
            className="overflow-hidden pl-3.5 text-xs"
            style={{ color: errorColor }}
          >
            <span className="block pt-2">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
