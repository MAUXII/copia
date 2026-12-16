"use client"

// Based on Command button by DesignBookmark (https://designbookmark.com/motion/command-button), MIT.

import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react"
import { Loader2, Search } from "lucide-react"
import { cn } from "@/lib/utils"

export type CommandButtonProps = {
  /** Label of the closed button. */
  children?: ReactNode
  /** `+`-joined: `mod` (⌘ on Mac, Ctrl elsewhere), `ctrl`, `alt`, `shift`, and one key. */
  shortcut?: string
  placeholder?: string
  /** Called with the text when Enter is pressed. Return a promise to show a spinner until it settles. */
  onSearch?: (query: string) => void | Promise<unknown>
  /** Width of the open field, in px. */
  width?: number
  /** How springy the open is, 0 to 100. */
  bounce?: number
  /** Controlled open state. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Fold back by itself after this many ms with nothing typed (demos). */
  autoClose?: number
  className?: string
  style?: CSSProperties
}

// The press: settles in about 200 ms with no overshoot.
const PRESS = { stiffness: 520, damping: 34, mass: 0.6 }
// The open: bounce 0 = no overshoot, 100 = clearly springy.
const openSpring = (bounce: number) => ({ type: "spring" as const, stiffness: 300, damping: 34 - (Math.min(100, Math.max(0, bounce)) / 100) * 20 })
const SWAP = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const
const FADE = {
  initial: { opacity: 0, filter: "blur(4px)" },
  animate: { opacity: 1, filter: "blur(0px)", transition: { ...SWAP, delay: 0.06 } },
  exit: { opacity: 0, filter: "blur(4px)", transition: SWAP },
}

type Modifier = "mod" | "ctrl" | "alt" | "shift"
const MODIFIERS: Modifier[] = ["mod", "ctrl", "alt", "shift"]
const MAC: Record<Modifier, string> = { mod: "⌘", ctrl: "⌃", alt: "⌥", shift: "⇧" }
const PC: Record<Modifier, string> = { mod: "Ctrl", ctrl: "Ctrl", alt: "Alt", shift: "Shift" }

function parse(shortcut: string) {
  const parts = shortcut.toLowerCase().split("+").map((p) => p.trim()).filter(Boolean)
  const modifiers = parts.filter((p): p is Modifier => MODIFIERS.includes(p as Modifier))
  const key = parts.find((p) => !MODIFIERS.includes(p as Modifier)) ?? "k"
  return { modifiers, key }
}

// Match the physical key too: Option on a Mac changes event.key (Option+K types "˚").
const isKey = (e: KeyboardEvent, key: string) => e.key.toLowerCase() === key || e.code === `Key${key.toUpperCase()}` || e.code === `Digit${key}`

const noSubscribe = () => () => {}
function readIsMac() {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform ?? navigator.platform)
}

function isDown(m: Modifier, e: KeyboardEvent, mac: boolean) {
  if (m === "mod") return mac ? e.metaKey : e.ctrlKey
  if (m === "ctrl") return e.ctrlKey
  if (m === "alt") return e.altKey
  return e.shiftKey
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

function Key({ label, on = false }: { label: string; on?: boolean }) {
  return (
    <kbd
      data-on={on || undefined}
      className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-foreground/[0.07] px-1.5 font-sans text-[11px] leading-none font-medium text-muted-foreground transition-colors duration-150 data-[on]:bg-foreground/[0.18] data-[on]:text-foreground data-[on]:duration-75"
    >
      {label}
    </kbd>
  )
}

/**
 * A quiet button that carries its own keyboard shortcut. Click it or press the
 * keys anywhere on the page and the pill stretches open into a search field,
 * the key caps lighting as they go down. Esc, a click outside or leaving the
 * field empty folds it back.
 */
export function CommandButton({
  children = "Search",
  shortcut = "mod+k",
  placeholder = "Search tools...",
  onSearch,
  width = 300,
  bounce = 30,
  open: openProp,
  onOpenChange,
  autoClose,
  className,
  style,
}: CommandButtonProps) {
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const reduce = useReducedMotion()
  // null on the server and in the first client render, so the markup matches.
  const mac = useSyncExternalStore(noSubscribe, readIsMac, () => null)
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  // Which keys are down: the caps re-render, so this one is state.
  const [held, setHeld] = useState<{ mods: Modifier[]; key: boolean }>({ mods: [], key: false })

  // The press is a motion value with a spring on it: no re-render per frame.
  const pressTarget = useMotionValue(1)
  const scale = useSpring(pressTarget, PRESS)
  const press = (down: boolean) => pressTarget.set(down && !reduce ? 0.97 : 1)

  const { modifiers, key } = parse(shortcut)
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next)
    onOpenChange?.(next)
  }
  const live = useRef({ modifiers, key, open, setOpen, press })
  useLayoutEffect(() => {
    live.current = { modifiers, key, open, setOpen, press }
  })
  // Only a real person's press takes the focus; a scripted one (a demo) must not.
  const takeFocus = useRef(false)

  const openWith = (trusted: boolean) => {
    takeFocus.current = trusted
    live.current.setOpen(true)
  }
  const close = () => {
    if (!live.current.open) return
    live.current.setOpen(false)
    setQuery("")
    input.current?.blur()
  }
  const closeRef = useRef(close)
  useLayoutEffect(() => {
    closeRef.current = close
  })

  useEffect(() => {
    if (mac === null) return
    const sync = (e: KeyboardEvent, down: boolean) => {
      const { modifiers, key, press } = live.current
      const next = { mods: modifiers.filter((m) => isDown(m, e, mac)), key: down && isKey(e, key) }
      setHeld((cur) => (cur.key === next.key && cur.mods.join() === next.mods.join() ? cur : next))
      press(next.key || next.mods.length > 0)
    }
    const onDown = (e: KeyboardEvent) => {
      const { modifiers, key, open } = live.current
      if (open) return
      if (!modifiers.some((m) => m !== "shift") && typing(e.target)) return
      sync(e, true)
      if (!e.repeat && modifiers.every((m) => isDown(m, e, mac)) && isKey(e, key)) {
        e.preventDefault()
        openWith(e.isTrusted)
      }
    }
    const onUp = (e: KeyboardEvent) => sync(e, false)
    const release = () => {
      setHeld({ mods: [], key: false })
      live.current.press(false)
    }
    window.addEventListener("keydown", onDown)
    window.addEventListener("keyup", onUp)
    window.addEventListener("blur", release)
    return () => {
      window.removeEventListener("keydown", onDown)
      window.removeEventListener("keyup", onUp)
      window.removeEventListener("blur", release)
    }
  }, [mac])

  // A click outside folds it back.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) closeRef.current()
    }
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [open])

  useEffect(() => {
    if (!open || !autoClose || query) return
    const t = setTimeout(() => closeRef.current(), autoClose)
    return () => clearTimeout(t)
  }, [open, autoClose, query])

  // Focus once the field exists, when a person opened it.
  useEffect(() => {
    if (open && takeFocus.current) input.current?.focus({ preventScroll: true })
  }, [open])

  const submit = async () => {
    const q = query.trim()
    if (!q || busy || !onSearch) return
    const result = onSearch(q)
    if (result && typeof (result as Promise<unknown>).then === "function") {
      setBusy(true)
      try {
        await result
      } finally {
        setBusy(false)
      }
    }
  }

  const labels = mac === false ? PC : MAC

  return (
    <motion.div
      ref={root}
      layout
      transition={{ layout: reduce ? { duration: 0 } : openSpring(bounce) }}
      style={{ ...style, scale, borderRadius: 20, width: open ? width : "auto" }}
      onPointerDown={() => !open && press(true)}
      onPointerUp={() => press(false)}
      onPointerLeave={() => press(false)}
      className={cn(
        "relative flex h-10 items-center overflow-hidden bg-muted text-sm font-medium text-foreground/85 transition-colors duration-150",
        !open && "hover:bg-accent",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.div key="field" className="flex w-full items-center gap-2.5 pr-2.5 pl-3.5" {...FADE}>
            <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") close()
                if (e.key === "Enter") submit()
              }}
              onBlur={() => !query && close()}
              placeholder={placeholder}
              aria-label={placeholder}
              aria-busy={busy || undefined}
              className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            <AnimatePresence mode="popLayout" initial={false}>
              {busy ? (
                <motion.span key="busy" {...FADE} className="grid size-5 place-items-center text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-label="Searching" />
                </motion.span>
              ) : (
                <motion.span key="esc" {...FADE} className="flex">
                  <Key label="Esc" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.button
            key="button"
            type="button"
            aria-keyshortcuts={[...modifiers.map((m) => (m === "mod" ? (mac ? "Meta" : "Control") : m[0].toUpperCase() + m.slice(1))), key.toUpperCase()].join("+")}
            aria-expanded={false}
            onClick={(e) => openWith(e.isTrusted)}
            className="flex h-10 cursor-pointer items-center gap-3 pr-2.5 pl-4 whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            style={{ borderRadius: 20 }}
            {...FADE}
          >
            {children}
            <span aria-hidden="true" className={cn("flex items-center gap-1 transition-opacity duration-200", mac === null && "opacity-0")}>
              {modifiers.map((m) => (
                <Key key={m} label={labels[m]} on={held.mods.includes(m)} />
              ))}
              <Key label={key.length === 1 ? key.toUpperCase() : key} on={held.key} />
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
