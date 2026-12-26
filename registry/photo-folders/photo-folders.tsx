"use client"

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { Check, X } from "lucide-react"
import { useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type FolderPhoto = { id: string; src: string; alt: string }
export type PhotoFolder = { id: string; name: string }

export type PhotoFoldersProps = {
  photos: FolderPhoto[]
  folders: PhotoFolder[]
  /** Folder of each photo, by its id. A photo without one lies in the grid. */
  value?: Record<string, string>
  defaultValue?: Record<string, string>
  onValueChange?: (places: Record<string, string>) => void
  title?: string
  text?: string
  /** Photos in one row. */
  columns?: number
  /** Colour of the folders. */
  color?: string
  className?: string
}

type Flight = { key: string; src: string; folder: string; from: DOMRect; to: DOMRect; turn: number; order: number }

const SPRING = { type: "spring", stiffness: 380, damping: 34 } as const
const TILT = [-7, 5, -3]

/** Choose photos, press a folder, and they fly into its pocket. */
export function PhotoFolders({ photos, folders, value, defaultValue = {}, onValueChange, title = "Library", text = "Choose photos and move them into a folder.", columns = 4, color = "#1f1f21", className }: PhotoFoldersProps) {
  const calm = useReducedMotion()
  const [own, setOwn] = useState(defaultValue)
  const places = value ?? own
  const [chosen, setChosen] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const root = useRef<HTMLDivElement>(null)
  const count = useRef(0)
  const shown = photos.filter((p) => (open ? places[p.id] === open : !places[p.id]))
  const moved = photos.some((p) => places[p.id])

  const change = (next: Record<string, string>) => {
    setOwn(next)
    onValueChange?.(next)
  }
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const move = (folder: string | null) => {
    const el = root.current
    if (!el || !chosen.length) return
    const next = { ...places }
    for (const id of chosen) {
      if (folder) next[id] = folder
      else delete next[id]
    }
    const mouth = folder ? el.querySelector(`[data-folder="${CSS.escape(folder)}"]`)?.getBoundingClientRect() : null
    if (mouth && !calm) {
      const going = chosen.flatMap((id, order): Flight[] => {
        const from = el.querySelector(`[data-photo="${CSS.escape(id)}"]`)?.getBoundingClientRect()
        const photo = photos.find((p) => p.id === id)
        return from && photo ? [{ key: `${id}-${++count.current}`, src: photo.src, folder: folder!, from, to: mouth, turn: (Math.random() - 0.5) * 34, order }] : []
      })
      setFlights((f) => [...f, ...going])
    }
    change(next)
    setChosen([])
    if (open && !photos.some((p) => next[p.id] === open)) setOpen(null)
  }
  const area = () => root.current?.getBoundingClientRect() ?? new DOMRect()

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div ref={root} className={cn("@container relative w-full text-foreground", className)}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] leading-5 font-semibold">{title}</h2>
            <p className="text-[13px] leading-5 text-muted-foreground">{text}</p>
          </div>
          <AnimatePresence>
            {moved && (
              <motion.button key="reset" type="button" onClick={() => { change({}); setOpen(null); setChosen([]) }} initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(4px)" }} className="h-8 rounded-full px-3 text-[13px] font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Reset</motion.button>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-4 grid gap-4 @[420px]:gap-5" style={{ gridTemplateColumns: `repeat(${folders.length}, minmax(0, 1fr))` }}>
          {folders.map((folder) => {
            const inside = photos.filter((p) => places[p.id] === folder.id)
            const landing = flights.filter((f) => f.folder === folder.id).length
            const peek = inside.slice(-3)
            return (
              <div key={folder.id} className="min-w-0 text-center">
                <motion.button
                  type="button"
                  data-folder={folder.id}
                  aria-label={chosen.length ? `Move ${chosen.length} to ${folder.name}` : `${folder.name}, ${inside.length} photos`}
                  aria-pressed={open === folder.id}
                  onClick={() => (chosen.length && open !== folder.id ? move(folder.id) : inside.length && setOpen(open === folder.id ? null : folder.id))}
                  whileTap={{ scale: 0.97 }}
                  animate={{ y: landing ? 3 : 0 }}
                  className="group relative block aspect-[5/4] w-full rounded-[14px] outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <span className="absolute inset-0 rounded-[14px] shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_8px_20px_rgb(0_0_0/0.16)]" style={{ backgroundColor: color }} />
                  <span className="absolute inset-x-[7%] top-[5%] bottom-[10%]">
                    <AnimatePresence>
                      {peek.map((p, i) => (
                        <motion.img key={p.id} src={p.src} alt="" className={cn("absolute top-[8%] left-1/2 h-[78%] w-[56%] rounded-md object-cover transition-[translate] duration-300 ease-out", open === folder.id ? "translate-y-[-16%]" : "group-hover:translate-y-[-9%]")} initial={{ opacity: 0, x: "-50%", rotate: 0 }} animate={{ opacity: 1, x: `${-50 + (i - (peek.length - 1) / 2) * 34}%`, rotate: TILT[i] }} exit={{ opacity: 0 }} transition={{ ...SPRING, opacity: { delay: landing ? 0.45 : 0, duration: 0.12 } }} />
                      ))}
                    </AnimatePresence>
                  </span>
                  {/* The pocket in front is dark glass, so the photos shine through. */}
                  <span className="absolute inset-x-0 bottom-0 h-[72%] rounded-[14px] shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] backdrop-blur-[7px] transition-transform duration-300 ease-out [transform-origin:50%_100%] group-hover:[transform:perspective(400px)_rotateX(-9deg)]" style={{ backgroundColor: `color-mix(in srgb, ${color} 68%, transparent)`, backgroundImage: "linear-gradient(180deg, rgb(255 255 255 / 0.13), rgb(255 255 255 / 0.03) 60%)" }} />
                </motion.button>
                <p className="mt-2 truncate text-[13px] leading-5 font-medium">
                  {folder.name} <span className="text-muted-foreground tabular-nums">{inside.length || ""}</span>
                </p>
              </div>
            )
          })}
        </div>
        <motion.div layout="position" role="group" aria-label={open ? folders.find((f) => f.id === open)?.name : title} className="mt-4 grid gap-1.5 @[420px]:gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((p) => {
              const on = chosen.includes(p.id)
              return (
                <motion.button key={p.id} layout type="button" data-photo={p.id} role="checkbox" aria-checked={on} aria-label={p.alt} onClick={() => toggle(p.id)} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: flights.length ? 1 : 0.9, transition: { duration: flights.length ? 0 : 0.15 } }} className="relative aspect-square rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <motion.img src={p.src} alt="" draggable={false} className="size-full rounded-lg object-cover" initial={false} animate={{ scale: on ? 0.86 : 1, opacity: on ? 0.8 : 1 }} />
                  <AnimatePresence>
                    {on && (
                      <motion.span key="tick" className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-foreground text-background ring-2 ring-background" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 520, damping: 24 }}>
                        <Check className="size-3" strokeWidth={3.5} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )
            })}
          </AnimatePresence>
        </motion.div>
        <AnimatePresence>
          {chosen.length > 0 && (
            <motion.div key="bar" role="toolbar" aria-label="Move" className="absolute bottom-3 left-1/2 z-10 flex h-10 items-center gap-0.5 rounded-full bg-foreground/90 pr-1.5 pl-3.5 text-[13px] font-medium whitespace-nowrap text-background shadow-[0_8px_24px_rgb(0_0_0/0.2)] backdrop-blur-md" initial={{ opacity: 0, x: "-50%", y: 14, filter: "blur(6px)" }} animate={{ opacity: 1, x: "-50%", y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: "-50%", y: 14, filter: "blur(6px)" }}>
              <span className="mr-1.5 tabular-nums"><span aria-live="polite">{chosen.length}</span> <span className="hidden opacity-60 @[400px]:inline">chosen</span></span>
              {open && <button type="button" onClick={() => move(null)} className="h-7 rounded-full px-2.5 outline-none hover:bg-background/15 focus-visible:bg-background/20">Take out</button>}
              {folders.filter((f) => f.id !== open).map((f) => (
                <button key={f.id} type="button" data-move={f.id} onClick={() => move(f.id)} className="h-7 rounded-full px-2.5 outline-none hover:bg-background/15 focus-visible:bg-background/20">{f.name}</button>
              ))}
              <button type="button" aria-label="Clear" onClick={() => setChosen([])} className="grid size-7 place-items-center rounded-full outline-none hover:bg-background/15 focus-visible:bg-background/20"><X className="size-3.5" /></button>
            </motion.div>
          )}
        </AnimatePresence>
        {flights.map((f) => {
          const box = area()
          const size = f.to.width * 0.5
          const start = { x: f.from.left - box.left, y: f.from.top - box.top }
          const end = { x: f.to.left - box.left + (f.to.width - size) / 2, y: f.to.top - box.top + f.to.height * 0.12 }
          return (
            <motion.img
              key={f.key}
              src={f.src}
              alt=""
              className="pointer-events-none absolute top-0 left-0 z-20 rounded-lg object-cover shadow-[0_10px_24px_rgb(0_0_0/0.24)]"
              initial={{ ...start, width: f.from.width, height: f.from.height, rotate: 0, opacity: 1 }}
              // Up over the folder first, then down behind its glass.
              animate={{ x: [start.x, end.x, end.x], y: [start.y, end.y - f.to.height * 0.45, end.y], width: [f.from.width, size, size], height: [f.from.height, size, size * 0.8], rotate: [0, f.turn, f.turn * 0.2], opacity: [1, 1, 0] }}
              transition={{ duration: 0.72, times: [0, 0.6, 1], ease: ["easeInOut", "easeIn"], delay: f.order * 0.05, opacity: { duration: 0.72, times: [0, 0.88, 1], delay: f.order * 0.05 } }}
              onAnimationComplete={() => setFlights((all) => all.filter((x) => x.key !== f.key))}
            />
          )
        })}
      </div>
    </MotionConfig>
  )
}
