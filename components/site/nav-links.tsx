"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen, Bot, ChevronDown, LayoutGrid, Lightbulb, Lock, Upload, Users } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { LiquidMenu, LiquidRows } from "./liquid-menu"

const LINKS = [
  { href: "/components", label: "Components", icon: LayoutGrid, active: (p: string) => (p.startsWith("/components") && !p.endsWith("/agents")) || p.startsWith("/c/") },
  { href: "/components/agents", label: "Agents", icon: Bot, active: (p: string) => p.endsWith("/components/agents") },
  { href: "/guides", label: "Guides", icon: BookOpen, active: (p: string) => p.startsWith("/guides") },
]

/** Only shown while the library has Copia Original pieces. */
const ORIGINAL = { href: "/original", label: "Original", icon: Lock, active: (p: string) => p === "/original" }

// One line each, so every row has the same height.
const COMMUNITY = [
  { href: "/requests", label: "Requests", hint: "Ask for one, or vote", icon: Lightbulb },
  { href: "/publish", label: "Publish", hint: "Send yours, credited", icon: Upload },
  { href: "/authors", label: "Authors", hint: "Everyone we credit", icon: Users },
]

const linkClass = (active: boolean) => cn("relative flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors", active ? "text-foreground" : "text-foreground/50 hover:text-foreground")

/** Community: a small liquid menu, opened by hover or click, closed by Escape, a click outside or navigating. */
function CommunityMenu({ onOpen }: { onOpen: () => void }) {
  const pathname = usePathname()
  const active = COMMUNITY.some((c) => pathname === c.href) || pathname.startsWith("/@") || pathname.startsWith("/u/")
  return (
    <LiquidMenu
      key={pathname}
      kind="menu"
      hover
      width={256}
      onOpenChange={(open) => open && onOpen()}
      trigger={(open) => (
        <span className={linkClass(active || open)}>
          <Users className="size-4" aria-hidden />
          Community
          <ChevronDown className={cn("size-3.5 transition-transform duration-300", open && "rotate-180")} aria-hidden />
        </span>
      )}
    >
      <LiquidRows className="py-1.5">
        {COMMUNITY.map(({ href, label, hint, icon: Icon }) => (
          <Link key={href} data-row role="menuitem" tabIndex={-1} href={href} aria-current={pathname === href ? "page" : undefined} className="group relative flex h-14 items-center gap-3 px-4 outline-none">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-foreground/[0.06] text-muted-foreground transition-[color,scale] duration-300 group-hover:scale-105 group-hover:text-foreground group-focus-visible:text-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">{label}</span>
              <span className="truncate text-xs text-muted-foreground">{hint}</span>
            </span>
          </Link>
        ))}
      </LiquidRows>
    </LiquidMenu>
  )
}

/** Text links: small icon + label, dim until active or hovered. One pill follows the pointer between them. */
export function NavLinks({ original = false }: { original?: boolean }) {
  const pathname = usePathname()
  const [over, setOver] = useState<string | null>(null)
  const calm = useReducedMotion()
  return (
    <div className="hidden items-center sm:flex" onPointerLeave={() => setOver(null)}>
      {(original ? [...LINKS, ORIGINAL] : LINKS).map(({ href, label, icon: Icon, active }) => (
        <Link key={label} href={href} aria-current={active(pathname) ? "page" : undefined} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(label)} className={linkClass(active(pathname))}>
          <AnimatePresence>
            {over === label && (
              <motion.span
                aria-hidden
                layoutId="nav-pill"
                className="absolute inset-0 rounded-full bg-foreground/[0.07]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={calm ? { duration: 0 } : { type: "spring", bounce: 0.2, duration: 0.4, opacity: { duration: 0.15 } }}
              />
            )}
          </AnimatePresence>
          <Icon className="relative size-4" aria-hidden />
          <span className="relative">{label}</span>
        </Link>
      ))}
      <CommunityMenu onOpen={() => setOver(null)} />
    </div>
  )
}

/** Local time with the time zone ("18:26 BRT"). Rendered after mount to avoid a hydration mismatch. */
export function LocalTime() {
  const [time, setTime] = useState("")
  useEffect(() => {
    const format = () =>
      new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date())
    setTime(format())
    const id = setInterval(() => setTime(format()), 30_000)
    return () => clearInterval(id)
  }, [])
  return (
    <time className="hidden text-sm font-medium text-foreground/50 tabular-nums md:block" suppressHydrationWarning>
      {time}
    </time>
  )
}
