"use client"

/* eslint-disable @next/next/no-img-element */
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type LoadingCoverPhoto = { src: string; alt: string }

export type LoadingCoverProps = {
  /** Five work best. The middle one becomes the cover. */
  photos: LoadingCoverPhoto[]
  title: string
  /** Runs once the cover stands. */
  onReady?: () => void
  /** Shortest time that the line takes, in seconds, even when all photos are there. */
  hold?: number
  /** Dark veil on the cover, 0 to 1, so the title can be read. */
  veil?: number
  /** Under the title. */
  children?: ReactNode
  className?: string
}

/** The photos load in a line, one seat for each. When the last one is there, the middle one opens and is the page. */
export function LoadingCover({ photos, title, onReady, hold = 1.5, veil = 0.28, children, className }: LoadingCoverProps) {
  const middle = Math.floor(photos.length / 2)
  const [stage, setStage] = useState<"load" | "open" | "done">("load")
  const [here, setHere] = useState<boolean[]>([])
  const [cover, setCover] = useState(middle)
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()
  const ready = useRef(onReady)
  useEffect(() => {
    ready.current = onReady
  }, [onReady])

  const open = useCallback(() => {
    const page = root.current
    const row = line.current
    if (!page || !row) return
    if (calm) {
      setStage("done")
      ready.current?.()
      return
    }
    setStage("open")
    const seats = [...row.children] as HTMLElement[]
    const box = page.getBoundingClientRect()
    const from = seats[middle].getBoundingClientRect()
    const w = seats[middle].offsetWidth
    const [cx, cy] = [from.left - box.left + w / 2, from.top - box.top + w / 2]
    return animate(0, 1, {
      duration: 1.35,
      ease: [0.72, 0, 0.12, 1],
      onUpdate: (t) => {
        // The middle one takes the page, and the neighbours are pushed out by its edges.
        const nw = w + (box.width - w) * t
        const nh = w + (box.height - w) * t
        seats.forEach((seat, i) => {
          const card = seat.firstElementChild as HTMLElement
          if (i === middle) {
            Object.assign(card.style, { width: `${nw}px`, height: `${nh}px`, transform: `translate(${((box.width / 2 - cx) * t - (nw - w) / 2).toFixed(2)}px, ${((box.height / 2 - cy) * t - (nh - w) / 2).toFixed(2)}px)`, borderRadius: `${10 * (1 - t)}px` })
          } else {
            const side = i < middle ? -1 : 1
            const grow = 1 + t * 1.6
            card.style.transform = `translateX(${(side * ((nw - w) / 2 + (grow - 1) * w * Math.abs(i - middle))).toFixed(2)}px) scale(${grow.toFixed(3)})`
          }
        })
      },
      onComplete: () => {
        setStage("done")
        ready.current?.()
      },
    })
  }, [calm, middle])

  // Photos count when they can be drawn. A broken one does not stop the page.
  useEffect(() => {
    let on = true
    const start = performance.now()
    let run: { stop: () => void } | undefined
    let late: ReturnType<typeof setTimeout>
    void Promise.all(
      photos.map(async (p, i) => {
        const img = new Image()
        img.src = p.src
        await img.decode().catch(() => {})
        // They take their seats one after the other, never all at once.
        await new Promise((ok) => setTimeout(ok, Math.max(0, 180 + i * 110 - (performance.now() - start))))
        if (on) setHere((was) => Object.assign([...was], { [i]: true }))
      }),
    ).then(() => {
      late = setTimeout(() => {
        if (on) run = open()
      }, Math.max(250, hold * 1000 - (performance.now() - start)))
    })
    return () => {
      on = false
      clearTimeout(late)
      run?.stop()
    }
  }, [photos, hold, open])

  const words = title.split(" ")
  return (
    <div ref={root} aria-busy={stage !== "done"} className={cn("relative isolate h-full w-full overflow-hidden bg-background text-foreground [container-type:size]", className)}>
      {stage !== "done" && (
        <div role="progressbar" aria-label="Loading" aria-valuenow={Math.round((here.filter(Boolean).length / photos.length) * 100)} className="absolute inset-0 grid place-items-center">
          <div ref={line} className="flex gap-[1.6cqmin] [--seat:min(15cqw,17cqh)]" style={{ height: "var(--seat)" }}>
            {photos.map((p, i) => (
              <div key={p.src} className={cn("relative size-(--seat) shrink-0", i === middle && "z-10")}>
                <div className="absolute top-0 left-0 size-full overflow-hidden rounded-[10px]">
                  <span className={cn("absolute inset-0 bg-muted transition-opacity duration-300", here[i] && "opacity-0")} />
                  <motion.img src={p.src} alt="" initial={false} animate={here[i] ? { clipPath: "inset(0% 0% 0% 0%)", scale: 1 } : { clipPath: "inset(100% 0% 0% 0%)", scale: 1.25 }} transition={{ duration: calm ? 0 : 0.7, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 size-full object-cover" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {stage === "done" && (
        <>
          <AnimatePresence initial={false}>
            <motion.img key={cover} src={photos[cover].src} alt={photos[cover].alt} initial={calm ? { opacity: 0 } : { clipPath: "inset(100% 0% 0% 0%)", scale: 1.15 }} animate={calm ? { opacity: 1 } : { clipPath: "inset(0% 0% 0% 0%)", scale: 1 }} exit={{ opacity: 0.999 }} transition={{ duration: 0.8, ease: [0.7, 0, 0.15, 1] }} className="absolute inset-0 -z-1 size-full object-cover" />
          </AnimatePresence>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white" style={{ background: `rgb(0 0 0 / ${veil})` }}>
            <h1 aria-label={title} className="text-[clamp(30px,9cqw,92px)] leading-[1.02] font-medium tracking-[-0.05em] text-balance">
              {words.map((word, i) => (
                <span key={i} aria-hidden className="-mb-[0.18em] inline-block overflow-hidden pb-[0.18em] align-top whitespace-pre">
                  <motion.span className="inline-block" initial={calm ? false : { y: "115%" }} animate={{ y: "0%" }} transition={{ duration: 0.8, delay: 0.05 + i * 0.07, ease: [0.2, 0.9, 0.2, 1] }}>{word}{i < words.length - 1 && " "}</motion.span>
                </span>
              ))}
            </h1>
            {children}
            <div role="radiogroup" aria-label="Cover" className="absolute inset-x-0 bottom-[max(20px,6cqh)] flex justify-center gap-1.5">
              {photos.map((p, i) => (
                <motion.button key={p.src} type="button" role="radio" aria-checked={i === cover} aria-label={p.alt} onClick={() => setCover(i)} initial={calm ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", bounce: 0.3, duration: 0.6, delay: 0.25 + i * 0.05 }} className={cn("size-[clamp(34px,8cqmin,52px)] cursor-pointer overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95", i === cover && "ring-2 ring-white")}>
                  <img src={p.src} alt="" draggable={false} className="size-full object-cover" />
                </motion.button>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </div>
  )
}
