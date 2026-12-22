"use client"

// Rebuilt from Roll Links by DesignBookmark (https://designbookmark.com/motion/roll-links).
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type RollLink = {
  /** The word. */
  label: string
  /** Where it goes. Leave out to render a button. */
  href?: string
}

export type RollLinksProps = {
  /** The words, top to bottom. */
  links: RollLink[]
  /** Called with the index when a link is pressed. */
  onSelect?: (index: number) => void
  /** Where the roll begins: the first letter, or the letter under the cursor, spreading both ways. */
  origin?: "start" | "pointer"
  /** Rolls this link from code (`null` for none) and ignores the pointer while it is set. */
  active?: number | null
  /** Colour of the words. Defaults to the theme's foreground. */
  textColor?: string
  /** Colour of the numbers, and of the other words while one is rolled. */
  dimColor?: string
  /** Name of the menu for screen readers. */
  label?: string
  /** Extra classes for the root. A font size here scales everything. */
  className?: string
}

const ROLL = { type: "spring", stiffness: 380, damping: 24, restDelta: 0.001, restSpeed: 0.005 } as const
const STAGGER = 30 // ms between letters

/**
 * A menu of big words. Point at one and its letters roll over one after another, each on
 * its own spring, while the other words step back. Leave and they roll back the same way.
 */
export function RollLinks({
  links,
  onSelect,
  origin = "start",
  active,
  textColor,
  dimColor = "#828282",
  label = "Menu",
  className,
}: RollLinksProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  // The letter each roll starts from.
  const [from, setFrom] = useState(0)
  const on = active !== undefined ? active : (hovered ?? focused)

  // Counted from the letters' own boxes, so it holds for any font and under any scale.
  const letterAt = (el: Element, x: number) => {
    const boxes = [...el.querySelectorAll("[data-letter]")].map((l) => l.getBoundingClientRect())
    const i = boxes.findIndex((b) => x < b.right)
    return i < 0 ? boxes.length - 1 : i
  }

  return (
    <nav
      aria-label={label}
      className={cn("flex flex-col items-start gap-0.5 text-[44px] font-semibold tracking-[-0.04em] text-foreground", className)}
      style={{ color: textColor, "--roll-dim": dimColor } as CSSProperties}
    >
      {links.map((link, i) => {
        const Tag = link.href ? "a" : "button"
        return (
          <Tag
            key={i}
            {...(link.href ? { href: link.href } : { type: "button" as const })}
            aria-label={link.label}
            onClick={() => onSelect?.(i)}
            onPointerEnter={(e) => {
              // A finger has no hover: a tap would leave the word rolled over.
              if (e.pointerType === "touch") return
              setFrom(letterAt(e.currentTarget, e.clientX))
              setHovered(i)
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "touch") setFrom(letterAt(e.currentTarget, e.clientX))
              setHovered((h) => (h === i ? null : h))
            }}
            onFocus={(e) => {
              if (!e.currentTarget.matches(":focus-visible")) return
              setFrom(0)
              setFocused(i)
            }}
            onBlur={() => setFocused((f) => (f === i ? null : f))}
            className={cn(
              "flex origin-left cursor-pointer items-center gap-[.22em] rounded-[.15em] leading-[1.1] select-none",
              "[transition:color_.22s_ease,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current/60",
              on !== null && on !== i && "text-(--roll-dim)",
            )}
          >
            <span aria-hidden className="flex">
              {[...link.label].map((char, k) => (
                <Letter
                  key={k}
                  char={char}
                  rolled={on === i}
                  delay={(origin === "pointer" && active === undefined ? Math.abs(k - from) : k) * STAGGER}
                />
              ))}
            </span>
            <span aria-hidden className="mt-[.5em] self-start text-[.32em] font-medium tracking-normal text-(--roll-dim) tabular-nums">
              {String(i + 1).padStart(2, "0")}
            </span>
          </Tag>
        )
      })}
    </nav>
  )
}

/** One letter, written twice on a strip that slides by half its height. */
function Letter({ char, rolled, delay }: { char: string; rolled: boolean; delay: number }) {
  const reduce = useReducedMotion()
  const turn = useMotionValue(rolled ? 1 : 0)
  const y = useTransform(turn, (t) => `${-t * 50}%`)
  const wait = useRef(delay)

  useEffect(() => {
    wait.current = delay
  }, [delay])

  useEffect(() => {
    if (reduce) {
      turn.jump(rolled ? 1 : 0)
      return
    }
    // The old spring keeps running until this letter's turn comes, so a quick pass never freezes it.
    const timer = setTimeout(() => animate(turn, rolled ? 1 : 0, ROLL), wait.current)
    return () => clearTimeout(timer)
  }, [rolled, reduce, turn])

  return (
    // Cut above and below only: tight tracking lets some letters lean out of their box.
    <span data-letter className="inline-block h-[1.1em] whitespace-pre [clip-path:inset(0_-.2em)]">
      <motion.span className="flex flex-col will-change-transform" style={{ y }}>
        <span className="h-[1.1em]">{char}</span>
        <span className="h-[1.1em]">{char}</span>
      </motion.span>
    </span>
  )
}
