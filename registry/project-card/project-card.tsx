"use client"

import { ArrowRight, Check, Circle, CircleCheck, Contrast, Eye } from "lucide-react"
import { AnimatePresence, motion, MotionConfig } from "motion/react"
import { type ComponentType, useId, useState } from "react"
import { cn } from "@/lib/utils"

export type ProjectPerson = { id: string; name: string; color?: string; image?: string }
export type ProjectTask = { id: string; title: string; done: boolean; person?: string }
export type ProjectStatus = "todo" | "progress" | "review" | "done"

export type ProjectCardProps = {
  title: string
  tasks: ProjectTask[]
  people: ProjectPerson[]
  status: ProjectStatus
  due?: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onTasksChange?: (tasks: ProjectTask[]) => void
  onStatusChange?: (status: ProjectStatus) => void
  /** Shows "Open" at the foot. */
  onOpenProject?: () => void
  /** Colours of the four states. */
  colors?: Partial<Record<ProjectStatus, string>>
  className?: string
}

const SPRING = { type: "spring", stiffness: 420, damping: 38 } as const
const STATES: { id: ProjectStatus; name: string; icon: ComponentType<{ className?: string; strokeWidth?: number }>; color: string }[] = [
  { id: "todo", name: "To do", icon: Circle, color: "#8b5cf6" },
  { id: "progress", name: "In progress", icon: Contrast, color: "#e08a1c" },
  { id: "review", name: "In review", icon: Eye, color: "#3b82f6" },
  { id: "done", name: "Done", icon: CircleCheck, color: "#22a45a" },
]

function Face({ person, className }: { person: ProjectPerson; className?: string }) {
  return (
    <span className={cn("grid size-[18px] shrink-0 place-items-center overflow-hidden rounded-full text-[8px] font-bold", className)} style={{ backgroundColor: `color-mix(in srgb, ${person.color ?? "#8b5cf6"} 34%, var(--background))`, color: `color-mix(in srgb, ${person.color ?? "#8b5cf6"} 60%, var(--foreground))` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {person.image ? <img src={person.image} alt="" className="size-full object-cover" /> : person.name[0]}
    </span>
  )
}

function Ring({ part, total }: { part: number; total: number }) {
  const gap = total > 1 ? 0.045 : 0
  return (
    <span className="pointer-events-none relative grid size-9 shrink-0 place-items-center text-[12px] font-semibold tabular-nums">
      <svg viewBox="0 0 36 36" aria-hidden className="absolute inset-0 -rotate-90">
        {Array.from({ length: total }, (_, i) => (
          <circle key={i} cx="18" cy="18" r="14.5" fill="none" stroke="currentColor" strokeWidth="3" pathLength="1" strokeDasharray={`${1 / total - gap} 1`} strokeDashoffset={-(i / total + gap / 2)} className={cn("transition-opacity duration-300", i < part ? "opacity-100" : "opacity-15")} style={{ transitionDelay: `${i * 25}ms` }} />
        ))}
      </svg>
      <span className="grid overflow-hidden *:[grid-area:1/1]">
        <AnimatePresence initial={false}>
          <motion.span key={part} initial={{ opacity: 0, y: 8, filter: "blur(2px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8, filter: "blur(2px)" }} transition={SPRING}>{part}</motion.span>
        </AnimatePresence>
      </span>
    </span>
  )
}

/** A project in one line. Press it for the tasks, tick them, change the state, and point at a face to see who does what. */
export function ProjectCard({ title, tasks, people, status, due, open, defaultOpen = false, onOpenChange, onTasksChange, onStatusChange, onOpenProject, colors, className }: ProjectCardProps) {
  const id = useId()
  const [own, setOwn] = useState(defaultOpen)
  const shown = open ?? own
  const [choosing, setChoosing] = useState(false)
  const [task, setTask] = useState<string | null>(null)
  const [face, setFace] = useState<string | null>(null)
  const ready = tasks.filter((t) => t.done).length
  const tint = (s: ProjectStatus) => colors?.[s] ?? STATES.find((x) => x.id === s)!.color
  const state = STATES.find((s) => s.id === status) ?? STATES[0]
  const person = (key?: string) => people.find((p) => p.id === key)

  const show = (next: boolean) => {
    setOwn(next)
    if (!next) setChoosing(false)
    onOpenChange?.(next)
  }
  const pill = (s: (typeof STATES)[number], quiet?: boolean) => ({ backgroundColor: `color-mix(in srgb, ${tint(s.id)} ${quiet ? 13 : 20}%, transparent)`, color: `color-mix(in srgb, ${tint(s.id)} 82%, var(--foreground))` })

  const over = tasks.find((t) => t.id === task)
  const looked = person(face ?? undefined)
  const theirs = tasks.filter((t) => t.person === face)
  const foot = looked
    ? { key: `face-${looked.id}`, text: <><b className="font-semibold text-foreground">{looked.name}</b> · {theirs.filter((t) => t.done).length} of {theirs.length} done</> }
    : over && person(over.person)
      ? { key: `task-${over.done}-${over.person}`, text: <>{over.done ? "Done by" : "Assigned to"} <b className="font-semibold text-foreground">{person(over.person)!.name}</b></> }
      : { key: `left-${tasks.length - ready}`, text: ready === tasks.length ? "All done" : `${tasks.length - ready} left` }

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className={cn("w-full max-w-[340px] rounded-[20px] bg-muted p-1 text-[13px] text-foreground", className)}>
        <div className="overflow-hidden rounded-2xl bg-background shadow-[0_1px_3px_rgb(0_0_0/0.08)] dark:bg-foreground/[0.04]">
          <div className="relative flex items-center gap-3 p-3">
            <button type="button" aria-expanded={shown} aria-controls={`${id}-body`} aria-label={`${title}, ${ready} of ${tasks.length} done`} onClick={() => show(!shown)} className="absolute inset-0 rounded-2xl outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />
            <Ring part={ready} total={tasks.length} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] leading-[18px] font-semibold">{title}</p>
              <div className="mt-1 flex items-center gap-2 text-[12px] leading-4 whitespace-nowrap">
                <button type="button" aria-expanded={choosing} onClick={() => { if (!shown) show(true); setChoosing(!choosing || !shown) }} className="relative flex h-5 items-center gap-1 rounded-md px-1.5 font-medium outline-none transition-[background-color,color,scale] duration-300 focus-visible:outline-2 focus-visible:outline-ring active:scale-95" style={pill(state)}>
                  <state.icon className="size-3" strokeWidth={2.6} />
                  {state.name}
                </button>
                {due && <span className="truncate text-muted-foreground">{due}</span>}
              </div>
            </div>
            <div className="relative flex self-start pt-1" onPointerLeave={() => setFace(null)}>
              {people.map((p) => (
                <button key={p.id} type="button" aria-label={`${p.name}: show tasks`} aria-pressed={face === p.id} onPointerEnter={(e) => e.pointerType === "mouse" && setFace(p.id)} onFocus={() => setFace(p.id)} onBlur={() => setFace(null)} onClick={() => !shown && show(true)} className={cn("-ml-1.5 rounded-full ring-2 ring-background transition-[opacity,translate] duration-200 outline-none focus-visible:ring-ring dark:ring-[color-mix(in_srgb,var(--foreground)_4%,var(--muted))]", face === p.id && "-translate-y-0.5", face && face !== p.id && "opacity-35")}>
                  <Face person={p} className="size-5" />
                </button>
              ))}
            </div>
          </div>
          <motion.div id={`${id}-body`} inert={!shown} initial={false} animate={{ height: shown ? "auto" : 0, opacity: shown ? 1 : 0 }} className="overflow-hidden">
            <motion.div inert={!choosing} initial={false} animate={{ height: choosing ? "auto" : 0, opacity: choosing ? 1 : 0, filter: choosing ? "blur(0px)" : "blur(4px)" }} className="overflow-hidden">
              <div role="radiogroup" aria-label="State" className="flex flex-wrap gap-1 px-3 pb-3">
                {STATES.map((s) => (
                  <button key={s.id} type="button" role="radio" aria-checked={s.id === status} onClick={() => { onStatusChange?.(s.id); setChoosing(false) }} className="flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium outline-none transition-[box-shadow,scale] focus-visible:outline-2 focus-visible:outline-ring active:scale-95" style={{ ...pill(s, true), boxShadow: s.id === status ? `inset 0 0 0 1px color-mix(in srgb, ${tint(s.id)} 60%, transparent)` : undefined }}>
                    <s.icon className="size-3" strokeWidth={2.6} />
                    {s.name}
                  </button>
                ))}
              </div>
            </motion.div>
            <ul className="mx-1 border-t border-dashed border-border py-1" onPointerLeave={() => setTask(null)}>
              {tasks.map((t) => {
                const who = person(t.person)
                const dim = face && t.person !== face
                return (
                  <li key={t.id} className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && setTask(t.id)}>
                    {task === t.id && <motion.span layoutId={`${id}-over`} className="absolute inset-0 rounded-lg bg-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ type: "spring", stiffness: 620, damping: 44 }} />}
                    <button type="button" role="checkbox" aria-checked={t.done} onFocus={() => setTask(t.id)} onBlur={() => setTask(null)} onClick={() => onTasksChange?.(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} className={cn("relative flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left outline-none transition-opacity duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", dim && "opacity-30")}>
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-200", t.done ? "border-foreground bg-foreground text-background" : "border-muted-foreground/45")}>
                        <motion.span initial={false} animate={{ scale: t.done ? 1 : 0 }} transition={{ type: "spring", stiffness: 620, damping: 26 }}><Check className="size-2.5" strokeWidth={4} /></motion.span>
                      </span>
                      <span className={cn("min-w-0 flex-1 truncate font-medium transition-colors duration-200", t.done && !(face && !dim) && "text-muted-foreground")}>{t.title}</span>
                      <AnimatePresence>
                        {who && task === t.id && <motion.span key="who" initial={{ opacity: 0, scale: 0.6, filter: "blur(3px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.6, filter: "blur(3px)" }}><Face person={who} /></motion.span>}
                      </AnimatePresence>
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </div>
        <motion.div inert={!shown} initial={false} animate={{ height: shown ? "auto" : 0, opacity: shown ? 1 : 0 }} className="overflow-hidden">
          <div className="flex h-9 items-center justify-between px-3 text-[12px] text-muted-foreground">
            <span aria-live="polite" className="grid *:[grid-area:1/1]">
              <AnimatePresence initial={false}>
                <motion.span key={foot.key} className="whitespace-nowrap" initial={{ opacity: 0, y: 5, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -5, filter: "blur(3px)" }} transition={{ duration: 0.2 }}>{foot.text}</motion.span>
              </AnimatePresence>
            </span>
            {onOpenProject && (
              <button type="button" onClick={onOpenProject} className="group -mr-1 flex h-7 items-center gap-1 rounded-md px-1.5 font-medium text-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring">
                Open <ArrowRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.6} />
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  )
}
