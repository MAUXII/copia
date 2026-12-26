"use client"

import Link from "next/link"
import { Code2, Expand, Home, Info, Lock, Moon, RotateCcw, Shrink, SlidersHorizontal, Sun } from "lucide-react"
import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { DemoBoundary, lazyDemo } from "../demo-boundary"
import { defaultValues, type ControlValues } from "@/lib/jsx"
import type { Control } from "@/lib/schema"
import { Customizer } from "./customizer"
import { AnimatePresence, motion } from "motion/react"
import { cn } from "@/lib/utils"
import { CurvedScrollbar } from "./curved-scrollbar"
import { InstallCommand } from "./install-command"
import { LockedInstall } from "../original/unlock"
import { OriginalStage } from "../original/original-stage"

type Props = {
  name: string
  installTarget: string
  slug: string
  /** Name used in the generated JSX. */
  componentName: string
  /** Props the customizer can change live. */
  controls: Control[]
  /** The specification panel content. */
  info: React.ReactNode
  /** Set on Copia Original pieces: where the demo runs. Its code is not here. */
  original?: string
  /** The collection the breadcrumb leads back to. */
  section?: { label: string; href: string }
}

const PANEL_EASE = [0.22, 1, 0.36, 1] as const

/** Rounded square with the left pane highlighted: the sidebar toggle. */
function SidebarIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" fill="currentColor" opacity={0.35} />
      <rect x="5" y="5" width="5.5" height="14" rx="2.5" fill="currentColor" opacity={open ? 1 : 0.9} />
    </svg>
  )
}

function DockButton({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative grid size-8 place-items-center rounded-full bg-white/[0.06] text-neutral-300 transition-colors outline-none hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 [&_svg]:size-4",
        active && "bg-white/20 text-white",
      )}
    >
      {children}
    </button>
  )
}

/** Full-screen component page: the demo fills the viewport, specs slide in from the left. */
export function ComponentViewer({ name, installTarget, slug, componentName, controls, info, original, section = { label: "Copies", href: "/components/copies" } }: Props) {
  // The demo renders on the client so customizer values can flow into it as props.
  const Demo = useMemo(() => lazyDemo(slug), [slug])
  const [values, setValues] = useState<ControlValues>(() => defaultValues(controls))
  const [customize, setCustomize] = useState(false)
  // Docs column open by default on desktop; closed on small screens.
  const [panel, setPanel] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  const docs = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const [focus, setFocus] = useState(false)
  const [light, setLight] = useState(false)
  const [run, setRun] = useState(0)
  const [hint, setHint] = useState(false)
  // On phones the props become a bottom sheet under the preview instead of a side column.
  const [mobile, setMobile] = useState(false)

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767px)")
    if (phone.matches) setPanel(false)
    setMobile(phone.matches)
    const onPhone = (e: MediaQueryListEvent) => setMobile(e.matches)
    phone.addEventListener("change", onPhone)
    try {
      setHint(localStorage.getItem("copia:hint-seen") !== "1")
    } catch {
      setHint(true)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel(false)
        setFocus(false)
        setCustomize(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      phone.removeEventListener("change", onPhone)
    }
  }, [])

  const dismissHint = () => {
    if (!hint) return
    setHint(false)
    try {
      localStorage.setItem("copia:hint-seen", "1")
    } catch {}
  }

  const openPanel = (next: boolean) => {
    setPanel(next)
    if (next) {
      setFocus(false)
      setCustomize(false)
    }
    if (hint) {
      setHint(false)
      try {
        localStorage.setItem("copia:hint-seen", "1")
      } catch {}
    }
  }

  return (
    <div ref={root} className="dark relative flex h-dvh overflow-hidden max-md:flex-col bg-[#070707] text-neutral-100">
      <AnimatePresence initial={false}>
        {panel && !focus && (
          <motion.aside
            key="panel"
            aria-label={`${name} details`}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "min(46vw, 640px)", opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: PANEL_EASE }}
            className="h-full shrink-0 overflow-hidden max-md:absolute max-md:inset-0 max-md:z-30 max-md:!w-full max-md:bg-[#070707]"
          >
            <div ref={docs} className="h-full w-[min(46vw,640px)] overflow-y-auto [scrollbar-width:none] max-md:w-full [&::-webkit-scrollbar]:hidden">
              {/* Breadcrumb lives in the docs column only; content blurs as it scrolls under it. */}
              <header className="sticky top-0 z-10 flex h-14 items-center bg-[#070707]/70 px-3 backdrop-blur-md">
                <nav aria-label="Breadcrumb" className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Hide details"
                    aria-expanded
                    onClick={() => openPanel(false)}
                    className="grid size-8 place-items-center rounded text-white/50 transition-colors hover:text-white"
                  >
                    <SidebarIcon open />
                  </button>
                  <span className="flex items-center gap-2 text-[15px]">
                    <Link href={section.href} className="text-white/45 transition-colors hover:text-white/80">
                      {section.label}
                    </Link>
                    <span aria-hidden className="text-white/45">
                      ›
                    </span>
                    <span className="font-medium text-white/60">{name}</span>
                  </span>
                </nav>
              </header>
              <div className="px-8 pt-8 pb-16 max-md:px-5">{info}</div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <motion.main
          ref={card}
          layout
          transition={{ duration: 0.5, ease: PANEL_EASE }}
          className={cn("relative min-w-0 flex-1 overflow-hidden", !focus && "m-3 rounded-2xl", !focus && panel && "ml-0 max-md:hidden", !focus && customize && "mr-0 max-md:mr-3 max-md:mb-0")}
        >
          {/* The demo owns the whole area; if it is taller, this area scrolls (never a box inside). */}
          {original ? (
            <OriginalStage origin={original} slug={slug} name={name} values={values} light={light} run={run} className="h-full" />
          ) : (
            <div
              data-copia-scroll
              className={cn("h-full overflow-x-hidden overflow-y-auto transition-colors", light ? "bg-[#f2f2f0] text-neutral-900" : "bg-[#0b0b0c]")}
            >
              <div key={run} className={cn("flex min-h-full w-full flex-col bg-background text-foreground", light ? "light" : "dark")}>
                <DemoBoundary>
                  <Suspense fallback={<div className="flex-1" />}>{Demo && <Demo {...values} />}</Suspense>
                </DemoBoundary>
              </div>
            </div>
          )}

          {/* Dock */}
          <div className={cn("absolute top-3 right-3 z-40 flex items-center gap-1 rounded-full bg-neutral-800/85 p-1 transition-opacity", focus && "opacity-40 hover:opacity-100")}>
            <Link href="/" aria-label="Home" title="Home" className="grid size-8 place-items-center rounded-full bg-white/[0.06] text-neutral-300 hover:bg-white/15 hover:text-white">
              <Home className="size-4" />
            </Link>
            <DockButton label="Replay" onClick={() => setRun((n) => n + 1)}>
              <RotateCcw />
            </DockButton>
            <DockButton label={focus ? "Exit full screen" : "Full screen preview"} onClick={() => { setFocus((f) => !f); setPanel(false); setCustomize(false) }} active={focus}>
              {focus ? <Shrink /> : <Expand />}
            </DockButton>
            <DockButton label="Code and details" onClick={() => openPanel(!panel)} active={panel}>
              {panel ? <Code2 /> : <Info />}
              {original && <Lock aria-hidden strokeWidth={3} className="absolute -top-1 -right-1 !size-4 rounded-full bg-[#ff7a45] p-[3px] text-black" />}
            </DockButton>
            {controls.length > 0 && (
              <DockButton
                label={customize ? "Back to preview" : "Customize the preview"}
                onClick={() => {
                  // Props sidebar and docs column take turns, so the preview keeps most of the screen.
                  setCustomize((c) => !c)
                  setPanel(false)
                  setFocus(false)
                  dismissHint()
                }}
                active={customize}
              >
                <SlidersHorizontal />
              </DockButton>
            )}
            <DockButton label={light ? "Dark preview" : "Light preview"} onClick={() => setLight((l) => !l)} active={light}>
              {light ? <Moon /> : <Sun />}
            </DockButton>
          </div>

          {/* Handwritten hint */}
          <AnimatePresence>
            {hint && !focus && !customize && (
              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0, transition: { delay: 0.6 } }}
                exit={{ opacity: 0 }}
                className={cn("pointer-events-none absolute top-14 right-20 z-30 hidden items-start gap-1 font-hand text-xl leading-tight md:flex", light ? "text-neutral-500" : "text-neutral-400")}
              >
                <span className="mt-4 rotate-[-4deg] text-right">
                  {controls.length > 0 ? "Click here to customize the preview" : "Click here to see the code,"}
                  <br />
                  {controls.length > 0 ? "or see the code and credits!" : "props and credits!"}
                </span>
                <svg width="54" height="46" viewBox="0 0 54 46" fill="none" className="-mt-1" aria-hidden>
                  <path d="M4 42 C 20 40, 38 30, 44 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M36 14 L44 6 L49 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Install pill */}
          <AnimatePresence>
            {!focus && !panel && !customize && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute inset-x-0 bottom-4 z-30 flex justify-center px-4"
              >
                {original ? <LockedInstall className="w-full max-w-xl bg-neutral-900/95" /> : <InstallCommand target={installTarget} className="w-full max-w-xl bg-neutral-900/95" />}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.main>

      {/* Props sidebar on the right; the preview keeps the rest of the screen. */}
      <AnimatePresence initial={false}>
        {customize && !focus && (
          <motion.aside
            key="props"
            aria-label={`${name} props`}
            initial={mobile ? { height: 0, opacity: 0 } : { width: 0, opacity: 0 }}
            animate={mobile ? { height: "46dvh", opacity: 1 } : { width: 300, opacity: 1 }}
            exit={mobile ? { height: 0, opacity: 0 } : { width: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: PANEL_EASE }}
            className="h-full shrink-0 overflow-hidden max-md:h-auto max-md:w-full"
          >
            <div className="h-full w-[300px] overflow-y-auto max-md:w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <Customizer
                name={componentName}
                controls={controls}
                values={values}
                onChange={(prop, value) => setValues((v) => ({ ...v, [prop]: value }))}
                onReset={() => setValues(defaultValues(controls))}
                onClose={() => setCustomize(false)}
              />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {panel && !focus && <CurvedScrollbar scroller={docs} card={card} container={root} radius={16} />}
    </div>
  )
}
