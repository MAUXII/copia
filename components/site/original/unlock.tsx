"use client"

import Link from "next/link"
import { Check, Lock, X } from "lucide-react"
import { createContext, useContext, useRef } from "react"
import { cn } from "@/lib/utils"
import { OFFER } from "./offer"

const Unlock = createContext<() => void>(() => {})

/** Holds the one dialog that every lock on the page opens. */
export function UnlockProvider({ name, children }: { name: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()
  return (
    <Unlock.Provider value={() => dialog.current?.showModal()}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="unlock-title"
        onClick={(e) => e.target === e.currentTarget && close()}
        // Escape closes this dialog only, not the details behind it.
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
        className="dark m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-[#141415] text-neutral-100 opacity-0 transition-[opacity,scale] duration-200 ease-out backdrop:bg-black/60 open:opacity-100 motion-safe:scale-95 motion-safe:open:scale-100 starting:open:opacity-0 motion-safe:starting:open:scale-95"
      >
        <div className="relative p-7">
          <button type="button" aria-label="Close" onClick={close} className="absolute top-4 right-4 grid size-8 place-items-center rounded-full text-neutral-500 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40">
            <X className="size-4" />
          </button>
          <Lock className="size-5 text-[#ff7a45]" aria-hidden />
          <h2 id="unlock-title" className="mt-5 pr-8 text-2xl leading-tight font-medium tracking-tight">
            {name} is a Copia Original
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-400">Play with the demo as long as you like. The code comes with Copia Original.</p>
          <p className="mt-6 flex items-baseline gap-2.5">
            <span className="text-4xl font-medium tracking-tight">{OFFER.price}</span>
            <span className="text-sm text-neutral-400">{OFFER.terms}</span>
          </p>
          <ul className="mt-5 flex flex-col gap-2.5 text-[15px] text-neutral-300">
            {OFFER.includes.map((line) => (
              <li key={line} className="flex gap-2.5">
                <Check className="mt-1 size-3.5 shrink-0 text-[#ff7a45]" strokeWidth={3} aria-hidden />
                {line}
              </li>
            ))}
          </ul>
          <button type="button" disabled className="mt-7 h-11 w-full rounded-full bg-white/10 text-[15px] font-medium text-neutral-300">
            Opens soon
          </button>
          <Link href="/original" className="mt-3 flex h-10 items-center justify-center rounded-full text-sm text-neutral-400 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/40">
            See every Original
          </Link>
        </div>
      </dialog>
    </Unlock.Provider>
  )
}

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-white/40"

export function LockedPrompt() {
  const unlock = useContext(Unlock)
  return (
    <button type="button" onClick={unlock} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#ff4d1c]/15 px-3 text-xs font-medium text-[#ffc48a] hover:bg-[#ff4d1c]/25 hover:text-[#ffd9b3]", FOCUS)}>
      <Lock className="size-3.5" aria-hidden />
      Copy prompt
    </button>
  )
}

export function LockedInstall({ className }: { className?: string }) {
  const unlock = useContext(Unlock)
  return (
    <button type="button" onClick={unlock} className={cn("flex h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-left text-[13px] text-neutral-300 hover:text-white", FOCUS, className)}>
      <Lock className="size-3.5 shrink-0 text-[#ff7a45]" aria-hidden />
      <span className="min-w-0 flex-1 truncate">Install with Copia Original</span>
      <span className="text-neutral-500">{OFFER.price}</span>
    </button>
  )
}

/** Bars in the shape of code. They are only shapes: the code itself is never sent to this page. */
const BARS = [[0, 34], [0, 52], [0, 0], [0, 46], [1, 62], [1, 38], [2, 54], [2, 30], [1, 12], [1, 58]]

export function LockedCode({ label }: { label: string }) {
  const unlock = useContext(Unlock)
  return (
    <button type="button" onClick={unlock} className={cn("group relative block w-full overflow-hidden rounded-xl bg-white/[0.04] text-left", FOCUS)}>
      <span className="block px-3 pt-2.5 pb-2 font-mono text-xs text-neutral-500">{label}</span>
      <span aria-hidden className="flex flex-col gap-2.5 px-3 pt-1 pb-5 [mask-image:linear-gradient(#000,transparent)]">
        {BARS.map(([indent, width], i) => (
          <span key={i} className="h-2.5 rounded-full bg-white/[0.07]" style={{ width: `${width}%`, marginLeft: indent * 18 }} />
        ))}
      </span>
      <span className="absolute inset-x-0 top-1/2 flex justify-center">
        <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-black transition-transform group-hover:scale-[1.03]">
          <Lock className="size-3.5" aria-hidden />
          Unlock the code
        </span>
      </span>
    </button>
  )
}
