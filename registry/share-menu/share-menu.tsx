"use client"

import { ArrowUp, Check, ChevronDown, Link2, Pencil, Eye, Users } from "lucide-react"
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { type FormEvent, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SharePerson = { id: string; name: string; image?: string; access: "full" | "view" }

export type ShareMenuProps = {
  people: SharePerson[]
  onPeopleChange?: (people: SharePerson[]) => void
  /** Address that Copy puts on the clipboard. */
  link: string
  /** Gets an address and its access. Return the new person, or false when it is refused. */
  onInvite?: (email: string, access: "full" | "view") => SharePerson | false | void | Promise<SharePerson | false | void>
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Side of the button the panel hangs from. */
  align?: "start" | "end"
  /** How dark the page gets, 0 to 1. */
  dim?: number
  /** Colour of the glass. */
  color?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const
type Start = { x: number; y: number }

function Face({ person, className }: { person: SharePerson; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-neutral-500 text-[10px] font-bold text-white", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {person.image ? <img src={person.image} alt="" draggable={false} className="size-full object-cover" /> : person.name[0]?.toUpperCase()}
    </span>
  )
}

/** The faces of the team are the button. Press them, the page goes grey, and each face flies to its row in the panel. */
export function ShareMenu({ people, onPeopleChange, link, onInvite, open, defaultOpen = false, onOpenChange, align = "end", dim = 0.34, color = "#5c6466", className }: ShareMenuProps) {
  const id = useId()
  const calm = useReducedMotion()
  const [own, setOwn] = useState(defaultOpen)
  const shown = open ?? own
  const [access, setAccess] = useState<"full" | "view">("full")
  const [mail, setMail] = useState("")
  const [wrong, setWrong] = useState(0)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [starts, setStarts] = useState<Record<string, Start>>({})
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const set = (next: boolean, back = true) => {
    if (next && !calm) {
      // Where each face is now, seen from the corner the panel hangs from.
      const box = root.current!.getBoundingClientRect()
      const found: Record<string, Start> = {}
      root.current!.querySelectorAll<HTMLElement>("[data-face]").forEach((el) => {
        const at = el.getBoundingClientRect()
        found[el.dataset.face!] = { x: at.left - box.left, y: at.top - box.top }
      })
      setStarts(found)
    }
    setOwn(next)
    onOpenChange?.(next)
    if (!next && back) button.current?.focus({ preventScroll: true })
  }
  const close = useRef(set)
  useEffect(() => {
    close.current = set
  })
  useEffect(() => {
    if (!shown) return
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close.current(false)
    const press = (e: globalThis.PointerEvent) => !root.current?.contains(e.target as Node) && close.current(false, false)
    addEventListener("keydown", key)
    addEventListener("pointerdown", press)
    return () => {
      removeEventListener("keydown", key)
      removeEventListener("pointerdown", press)
    }
  }, [shown])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const to = mail.trim()
    if (busy) return
    if (!/^\S+@\S+\.\S+$/.test(to)) return setWrong((n) => n + 1)
    setBusy(true)
    const answer = await onInvite?.(to, access)
    setBusy(false)
    if (answer === false) return setWrong((n) => n + 1)
    setMail("")
    if (answer) onPeopleChange?.([...people, answer])
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1600)
  }
  const stack = people.slice(0, 3)
  const row = "flex items-center gap-2.5 px-1"

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <AnimatePresence>
        {shown && dim > 0 && <motion.div key="dim" aria-hidden className="fixed inset-0 z-40 bg-black" initial={{ opacity: 0 }} animate={{ opacity: dim }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }} />}
      </AnimatePresence>
      <div ref={root} className={cn("relative z-50 w-fit text-[13px]", className)}>
        <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={shown} aria-controls={`${id}-panel`} aria-label={`Share, ${people.length} people`} onClick={() => set(!shown)} className="flex h-8 items-center gap-1.5 rounded-lg bg-muted pr-2 pl-1.5 text-foreground outline-none transition-[scale] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97]">
          <span className="flex">
            {stack.map((p, i) => (
              <span key={p.id} data-face={p.id} className={cn("rounded-full ring-2 ring-muted", i > 0 && "-ml-2")}><Face person={p} className="size-5 rounded-full" /></span>
            ))}
          </span>
          {people.length > 3 && <span className="text-[11px] font-medium text-muted-foreground tabular-nums">+{people.length - 3}</span>}
          <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform duration-300", shown && "rotate-180")} />
        </button>
        <AnimatePresence>
          {shown && (
            <motion.div
              key="panel"
              id={`${id}-panel`}
              role="dialog"
              aria-label="Share"
              className={cn("absolute top-[calc(100%+8px)] w-[min(280px,calc(100vw-24px))] rounded-[14px] p-1.5 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08),0_18px_44px_rgb(0_0_0/0.28)] backdrop-blur-xl", align === "end" ? "right-0" : "left-0")}
              style={{ backgroundColor: `color-mix(in srgb, ${color} 86%, transparent)`, transformOrigin: align === "end" ? "85% 0%" : "15% 0%" }}
              initial={{ opacity: 0, scale: 0.94, y: -8, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.96, y: -6, filter: "blur(6px)", transition: { duration: 0.18 } }}
            >
              <div role="radiogroup" aria-label="Access" className="grid grid-cols-2">
                {(["full", "view"] as const).map((kind) => (
                  <button key={kind} type="button" role="radio" aria-checked={access === kind} onClick={() => setAccess(kind)} className={cn("relative h-7 rounded-lg text-[12px] font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white", access !== kind && "text-white/55 hover:text-white/80")}>
                    {access === kind && <motion.span layoutId={`${id}-access`} className="absolute inset-0 rounded-lg bg-white/14" />}
                    <span className="relative">{kind === "full" ? "Full access" : "View only"}</span>
                  </button>
                ))}
              </div>
              <motion.form key={wrong} noValidate onSubmit={send} animate={wrong ? { x: [0, -5, 4, -3, 2, 0] } : undefined} transition={{ duration: 0.32 }} className="mt-1 flex h-8 items-center rounded-lg bg-white/12 pr-1 pl-3 focus-within:bg-white/18">
                <input type="email" aria-label="E-mail" aria-invalid={wrong > 0} value={mail} autoFocus={wrong > 0} onChange={(e) => setMail(e.target.value)} placeholder="name@example.com" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-white/50" />
                <button type="submit" aria-label="Invite" disabled={busy} className="grid size-6 place-items-center rounded-md outline-none hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"><ArrowUp className={cn("size-3.5", busy && "animate-pulse")} strokeWidth={2.6} /></button>
              </motion.form>
              <div className={cn(row, "mt-2 pr-0")}>
                <span className="grid size-7 place-items-center rounded-lg bg-white/14"><Link2 className="size-3.5" /></span>
                <span className="min-w-0 flex-1"><b className="block text-[12px] leading-4 font-semibold">Project link</b><span className="block text-[11px] leading-[15px] text-white/60">Anyone can view</span></span>
                <button type="button" onClick={copy} className="grid h-7 min-w-[58px] place-items-center rounded-lg bg-white/16 text-[12px] font-medium outline-none hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span key={String(copied)} className="flex items-center gap-1" initial={{ opacity: 0, filter: "blur(4px)", scale: 0.8 }} animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }} exit={{ opacity: 0, filter: "blur(4px)", scale: 0.8 }}>{copied ? <><Check className="size-3" strokeWidth={3} />Copied</> : "Copy"}</motion.span>
                  </AnimatePresence>
                </button>
              </div>
              <div className="mx-1 mt-2 h-px bg-white/10" />
              <div className={cn(row, "mt-2")}>
                <span className="grid size-7 place-items-center rounded-lg bg-white/14"><Users className="size-3.5" /></span>
                <span><b className="block text-[12px] leading-4 font-semibold">Team</b><span className="block text-[11px] leading-[15px] text-white/60">{people.length} people</span></span>
              </div>
              <ul className="mt-1 grid max-h-[132px] gap-px overflow-y-auto [scrollbar-width:none]" style={{ overflow: people.length > 4 ? undefined : "visible" }}>
                <AnimatePresence initial={false}>
                  {people.map((p, i) => (
                    <PersonRow key={p.id} person={p} start={starts[p.id]} order={i} align={align} root={root} onToggle={() => onPeopleChange?.(people.map((x) => (x.id === p.id ? { ...x, access: x.access === "full" ? "view" : "full" } : x)))} />
                  ))}
                </AnimatePresence>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

function PersonRow({ person, start, order, root, onToggle }: { person: SharePerson; start?: Start; order: number; align: string; root: React.RefObject<HTMLDivElement | null>; onToggle: () => void }) {
  const face = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = face.current
    const box = root.current?.getBoundingClientRect()
    if (!el || !box || !start) return
    // The panel is still small when this runs, so the way is read from the layout and not from the screen.
    let [x, y] = [0, 0]
    for (let at: HTMLElement | null = el; at && at !== root.current; at = at.offsetParent as HTMLElement | null) {
      x += at.offsetLeft - at.scrollLeft
      y += at.offsetTop - at.scrollTop
    }
    const fly = el.animate([{ transform: `translate(${start.x - x}px, ${start.y - y}px) scale(${20 / el.offsetWidth})`, borderRadius: "50%", transformOrigin: "0 0" }, { transform: "none", borderRadius: "8px", transformOrigin: "0 0" }], { duration: 460 + order * 40, delay: order * 35, easing: "cubic-bezier(.25,1.25,.4,1)", fill: "backwards" })
    return () => fly.cancel()
    // Only when the row comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <motion.li layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="group/row flex items-center gap-2.5 rounded-lg px-1 py-0.5 hover:bg-white/8">
      <span ref={face} className="z-10 block size-7 overflow-hidden rounded-lg"><Face person={person} className="size-7" /></span>
      <motion.span className="min-w-0 flex-1 truncate text-[12px] font-medium" initial={start ? { opacity: 0, x: -6 } : false} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + order * 0.04 }}>{person.name}</motion.span>
      <button type="button" aria-label={`${person.name}: ${person.access === "full" ? "can edit" : "can view"}. Change`} onClick={onToggle} className="grid size-7 place-items-center rounded-md text-white/75 outline-none hover:bg-white/14 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={person.access} initial={{ opacity: 0, scale: 0.5, filter: "blur(3px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.5, filter: "blur(3px)" }}>
            {person.access === "full" ? <Pencil className="size-3.5" /> : <Eye className="size-3.5" />}
          </motion.span>
        </AnimatePresence>
      </button>
    </motion.li>
  )
}
