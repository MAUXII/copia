"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowRight, Link2 } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

export type LinkedPiece = { slug: string; name: string; by: string; url: string }

const HOLD = 5200

/** What a request turns into: the address somebody sent types itself in, then the piece it became plays under it. */
export function LinkToPiece({ pieces }: { pieces: LinkedPiece[] }) {
  const [at, setAt] = useState(0)
  const [typed, setTyped] = useState(pieces[0]?.url.length ?? 0)
  const paused = useRef(false)
  const calm = useReducedMotion()
  const piece = pieces[at]

  useEffect(() => {
    if (calm || pieces.length < 2) return
    const timer = setInterval(() => {
      if (paused.current || document.hidden) return
      setTyped(0)
      setAt((n) => (n + 1) % pieces.length)
    }, HOLD)
    return () => clearInterval(timer)
  }, [calm, pieces.length])

  useEffect(() => {
    if (typed >= piece.url.length) return
    const timer = setTimeout(() => setTyped((n) => n + 1), 16)
    return () => clearTimeout(timer)
  }, [typed, piece.url])

  return (
    <div className="flex flex-1 flex-col gap-3" onPointerEnter={() => (paused.current = true)} onPointerLeave={() => (paused.current = false)}>
      <a
        href={piece.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Where ${piece.name} came from`}
        className="flex h-12 items-center gap-2.5 rounded-2xl bg-black/45 px-4 text-[15px] text-neutral-300 backdrop-blur-xl outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <Link2 className="size-4 shrink-0 text-neutral-500" aria-hidden />
        <span className="truncate">{piece.url.slice(0, typed)}</span>
      </a>
      <Link href={`/c/${piece.slug}`} className="group mt-auto block rounded-[20px] bg-black/45 p-2 backdrop-blur-xl outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        <span className="relative block aspect-[16/10] overflow-hidden rounded-[13px] bg-[#0b0b0c]">
          <AnimatePresence initial={false}>
            <motion.video
              key={piece.slug}
              src={`/previews/${piece.slug}.mp4`}
              poster={`/previews/${piece.slug}.webp`}
              autoPlay={!calm}
              muted
              loop
              playsInline
              aria-hidden
              className="absolute inset-0 size-full object-cover"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: calm ? 0 : 0.6, delay: calm ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </AnimatePresence>
        </span>
        <span className="flex items-center justify-between gap-3 px-2.5 pt-3 pb-1.5 text-[15px]">
          <span className="truncate font-medium">
            {piece.name} <span className="font-normal text-neutral-400">after {piece.by}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </div>
  )
}
