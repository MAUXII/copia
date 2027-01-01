"use client"

/* eslint-disable @next/next/no-img-element */
import { ImagePlus } from "lucide-react"
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/** Loads a picture whose pixels can be read. A plain <img> may have cached a copy without the CORS header, so a failure asks the server once more. */
function loadReadable(img: HTMLImageElement, src: string) {
  const { onerror } = img
  img.crossOrigin = "anonymous"
  img.onerror = () => {
    img.onerror = onerror
    fetch(src, { cache: "reload" })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject()))
      .then((blob) => {
        img.src = URL.createObjectURL(blob)
      })
      .catch(() => onerror?.call(img, "error"))
  }
  img.src = src
}

export type Cover = { id: string; src: string; alt: string }

export type CoverTintProps = {
  covers: Cover[]
  /** Id of the cover that is on. */
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Your form or page, next to the cover. */
  children: ReactNode
  /** How much of the cover's colour the page takes, 0 to 1. */
  strength?: number
  /** Lets people bring a photo of their own. */
  upload?: boolean
  className?: string
}

/** Colour that runs out of the cover and fills the page. */
function Wash({ src, from, strength, onDone }: { src: string; from: { x: number; y: number } | null; strength: number; onDone: () => void }) {
  const sheet = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  useEffect(() => {
    let run: { stop: () => void } | undefined
    let on = true
    const img = new Image()
    void new Promise((done) => {
      img.onload = img.onerror = done
      loadReadable(img, src)
    }).then(() => {
      const pen = sheet.current?.getContext("2d")
      if (!on || !pen || !layer.current) return
      if (img.naturalWidth) {
        pen.filter = "saturate(1.5)"
        pen.drawImage(img, 0, 0, 10, 10)
      }
      const el = layer.current
      el.style.visibility = "visible"
      if (!from) return done.current()
      run = animate(0, 150, {
        duration: 0.95,
        ease: [0.35, 0, 0.25, 1],
        onUpdate: (r) => {
          el.style.maskImage = `radial-gradient(circle farthest-corner at ${from.x}px ${from.y}px, #000 ${Math.max(0, r - 45)}%, transparent ${r}%)`
        },
        onComplete: () => {
          el.style.maskImage = ""
          done.current()
        },
      })
    })
    return () => {
      on = false
      run?.stop()
    }
  }, [src, from])
  return (
    <div ref={layer} className="invisible absolute inset-0 overflow-hidden bg-background">
      <canvas ref={sheet} width={10} height={10} className="absolute inset-0 size-full scale-150 blur-[44px]" style={{ opacity: strength }} />
    </div>
  )
}

/** Change the cover and the whole page takes its colour. The new colour starts at the picture. */
export function CoverTint({ covers, value, defaultValue, onValueChange, children, strength = 0.62, upload = true, className }: CoverTintProps) {
  const [own, setOwn] = useState(defaultValue ?? covers[0]?.id)
  const [mine, setMine] = useState<Cover[]>([])
  const calm = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const count = useRef(0)
  const all = [...mine, ...covers]
  const current = value ?? own
  const cover = all.find((c) => c.id === current) ?? all[0]
  const [layers, setLayers] = useState<{ key: number; src: string; from: { x: number; y: number } | null }[]>([{ key: 0, src: cover?.src, from: null }])
  const top = layers[layers.length - 1]

  useEffect(() => {
    if (!cover || top.src === cover.src) return
    const page = root.current!.getBoundingClientRect()
    const box = frame.current!.getBoundingClientRect()
    const from = calm ? null : { x: box.left - page.left + box.width / 2, y: box.top - page.top + box.height / 2 }
    const next = requestAnimationFrame(() => setLayers((was) => [...was, { key: ++count.current, src: cover.src, from }]))
    return () => cancelAnimationFrame(next)
  }, [cover, top.src, calm])
  useEffect(() => () => mine.forEach((c) => URL.revokeObjectURL(c.src)), [mine])

  const choose = (id: string) => {
    setOwn(id)
    onValueChange?.(id)
  }
  return (
    <div ref={root} className={cn("relative isolate overflow-hidden bg-background text-foreground [container-type:inline-size]", className)}>
      <div aria-hidden className="absolute inset-0 -z-1">
        {layers.map((layer) => (
          // A layer that covers the page takes the ones under it away.
          <Wash key={layer.key} src={layer.src} from={layer.from} strength={strength} onDone={() => setLayers((was) => was.filter((l) => l.key >= layer.key))} />
        ))}
      </div>
      <div className="flex h-full flex-col gap-5 p-5 @min-[440px]:flex-row @min-[440px]:items-center @min-[440px]:gap-6 @min-[440px]:p-7">
        <div className="mx-auto flex w-[min(100%,220px)] shrink-0 flex-col gap-3 @min-[440px]:mx-0 @min-[440px]:w-[40%]">
          <div ref={frame} className="relative aspect-square w-full">
            <AnimatePresence initial={false}>
              {cover && (
                <motion.img key={cover.id} src={cover.src} alt={cover.alt} draggable={false} initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.86, filter: "blur(10px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={calm ? { opacity: 0 } : { opacity: 0, scale: 1.05, filter: "blur(8px)" }} transition={{ type: "spring", bounce: 0.2, duration: 0.55 }} className="absolute inset-0 size-full rounded-2xl object-cover shadow-[0_14px_34px_-12px_rgb(0_0_0/0.45)]" />
              )}
            </AnimatePresence>
          </div>
          <div role="radiogroup" aria-label="Cover" className="flex gap-1.5">
            {all.slice(0, upload ? 4 : 5).map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={c.id === cover?.id} aria-label={c.alt} onClick={() => choose(c.id)} className={cn("aspect-square min-w-0 flex-1 cursor-pointer overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95", c.id === cover?.id && "ring-2 ring-foreground")}>
                <img src={c.src} alt="" draggable={false} className="size-full object-cover" />
              </button>
            ))}
            {upload && (
              <label title="Use your photo" className="grid aspect-square min-w-0 flex-1 cursor-pointer place-items-center rounded-lg bg-foreground/10 has-focus-visible:ring-2 has-focus-visible:ring-ring">
                <ImagePlus className="size-4" />
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Use your photo"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const id = `own-${Date.now()}`
                    setMine([{ id, src: URL.createObjectURL(file), alt: file.name }])
                    choose(id)
                    e.target.value = ""
                  }}
                />
              </label>
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  )
}
