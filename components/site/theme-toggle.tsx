"use client"

import { Moon, Sun } from "lucide-react"
import { flushSync } from "react-dom"

function flip() {
  const dark = document.documentElement.classList.toggle("dark")
  try {
    localStorage.setItem("theme", dark ? "dark" : "light")
  } catch {
    // storage blocked: the toggle still works for this visit
  }
}

/** Turns the page light or dark: the new theme opens as a circle from the button. */
export function ThemeToggle() {
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return flip()
    const at = e.currentTarget.getBoundingClientRect()
    const x = at.left + at.width / 2
    const y = at.top + at.height / 2
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.classList.add("theme-wipe")
    const wipe = document.startViewTransition(() => flushSync(flip))
    wipe.ready
      .then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 560, easing: "cubic-bezier(.65,0,.25,1)", pseudoElement: "::view-transition-new(root)" }))
      .catch(() => {})
    wipe.finished.finally(() => root.classList.remove("theme-wipe"))
  }
  return (
    <button
      type="button"
      aria-label="Toggle theme"
      onClick={toggle}
      className="group inline-grid size-8 place-items-center rounded-full text-foreground/50 transition-[color,background-color,scale] hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:outline-highlight active:scale-90"
    >
      <Sun className="col-start-1 row-start-1 size-4 scale-50 -rotate-90 opacity-0 transition-[rotate,scale,opacity] duration-500 group-hover:rotate-45 dark:scale-100 dark:rotate-0 dark:opacity-100 dark:group-hover:rotate-45" />
      <Moon className="col-start-1 row-start-1 size-4 transition-[rotate,scale,opacity] duration-500 group-hover:-rotate-12 dark:scale-50 dark:rotate-90 dark:opacity-0 dark:group-hover:rotate-90" />
    </button>
  )
}
