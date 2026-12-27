"use client"

import Link from "next/link"
import { FileCode2, Infinity as Forever, Lock, Shapes, Terminal, Undo2, X } from "lucide-react"
import { createContext, useContext, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { EmberFluid } from "../landing/ember-fluid"
import { OFFER } from "./offer"

const Unlock = createContext<() => void>(() => {})

/** One for each line of OFFER.includes. */
const ICONS = [Shapes, FileCode2, Terminal, Forever, Undo2]

/** Holds the one dialog that every lock on the page opens. */
export function UnlockProvider({ name, children }: { name: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  // The fire only burns while someone looks at it.
  const [open, setOpen] = useState(false)
  const close = () => dialog.current?.close()
  const show = () => {
    dialog.current?.showModal()
    setOpen(true)
  }
  return (
    <Unlock.Provider value={show}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="unlock-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && close()}
        // Escape closes this dialog only, not the details behind it.
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
        className="dark m-auto w-[min(24rem,calc(100vw-2rem))] rounded-[28px] bg-[#121213] text-neutral-100 opacity-0 transition-[opacity,scale] duration-200 ease-out backdrop:bg-black/60 open:opacity-100 motion-safe:scale-95 motion-safe:open:scale-100 starting:open:opacity-0 motion-safe:starting:open:scale-95"
      >
        <div className="relative isolate overflow-hidden rounded-[inherit] p-6 sm:p-8">
          {open && (
            <div className="absolute inset-0 -z-10 transition-[opacity,translate] duration-1000 ease-out motion-reduce:transition-none starting:translate-y-1/4 starting:opacity-0">
              <EmberFluid level={0.3} foot={0.001} lean={1} ground="#121213" />
            </div>
          )}
          <button type="button" aria-label="Close" onClick={close} className="absolute top-5 right-5 grid size-8 place-items-center rounded-full text-neutral-500 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40">
            <X className="size-4" />
          </button>
          <h2 id="unlock-title" className="pr-8 text-[17px] font-semibold tracking-tight">
            Copia Original
          </h2>
          <p className="mt-2 flex items-baseline gap-2.5">
            <span className="text-[44px] leading-none font-semibold tracking-[-0.05em]">{OFFER.price}</span>
            <span className="text-sm text-neutral-400">{OFFER.terms}</span>
          </p>
          <ul className="mt-8 flex flex-col gap-3.5 text-[15px] font-medium tracking-[-0.01em] text-neutral-200">
            {OFFER.includes.map((line, i) => {
              const Icon = ICONS[i]
              return (
                <li key={line} className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0 text-white" aria-hidden />
                  {line}
                </li>
              )
            })}
          </ul>
          <p className="mt-8 text-sm leading-relaxed text-neutral-200">
            {name} is one of them.{" "}
            <Link href="/original" className="rounded text-white underline decoration-white/40 underline-offset-4 outline-none hover:decoration-white focus-visible:ring-2 focus-visible:ring-white/40">
              See every Original
            </Link>
          </p>
          <button type="button" disabled className="mt-16 h-12 w-full rounded-2xl bg-[#eeecea] text-[15px] font-semibold text-[#141414]">
            Opens soon
          </button>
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
