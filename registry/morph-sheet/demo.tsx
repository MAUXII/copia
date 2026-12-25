"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, ScanFace, ShieldCheck, Trash2, TriangleAlert, X, type LucideIcon } from "lucide-react"
import { MorphSheet, MorphSheetTraveller, type MorphSheetProps } from "./morph-sheet"

type StepName = "menu" | "key" | "remove" | "face" | "done"
const TINTS: Record<string, string> = { key: "#3b82f6", remove: "#ef4444", face: "#14a06f" }
const WORDS = ["harbour", "velvet", "ladder", "ember", "crane", "tidal", "marble", "onion", "saddle", "north", "ripple", "quartz"]

const Sign = ({ name, icon: Icon, big = false }: { name: string; icon: LucideIcon; big?: boolean }) => (
  <MorphSheetTraveller name={name} className="shrink-0">
    <span className={`grid place-items-center ${big ? "size-[3.4em] rounded-[1.15em]" : "size-[2.4em] rounded-[.8em]"}`} style={{ background: `color-mix(in oklab, ${TINTS[name]} 16%, transparent)`, color: TINTS[name] }}>
      <Icon className={big ? "size-[1.6em]" : "size-[1.15em]"} strokeWidth={2} />
    </span>
  </MorphSheetTraveller>
)
const Round = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} onClick={onClick} className="grid size-[2.2em] shrink-0 cursor-pointer place-items-center rounded-full bg-muted text-muted-foreground outline-offset-2 outline-ring transition-[scale,color] hover:text-foreground focus-visible:outline-2 active:scale-90 [&>svg]:size-[1.1em]">
    {children}
  </button>
)
const Wide = ({ onClick, tint, children }: { onClick: () => void; tint?: string; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-[3em] flex-1 cursor-pointer rounded-full font-semibold outline-offset-2 outline-ring transition-transform focus-visible:outline-2 active:scale-97 ${tint ? "text-white" : "bg-muted"}`}
    style={tint ? { background: tint } : undefined}
  >
    {children}
  </button>
)

/** What the demo presses, and how long it waits before. */
const PLAY: [string, number][] = [["Wallet", 700], ["Private key", 1100], ["Show the words", 1500], ["Back", 1700], ["Remove wallet", 1100], ["Keep it", 1700], ["Close", 1200]]

export default function Demo({ sheetColor, ...props }: Pick<MorphSheetProps, "bounce" | "duration" | "sheetColor" | "shadeColor">) {
  const root = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<StepName>("menu")
  const [shown, setShown] = useState(false)
  const back = () => {
    setStep("menu")
    setShown(false)
  }

  useEffect(() => {
    if (own) return
    let timer: ReturnType<typeof setTimeout>
    let i = 0
    const next = () => {
      const [name, wait] = PLAY[i % PLAY.length]
      timer = setTimeout(() => {
        const all = [...(root.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])].filter((b) => !b.closest("[data-leaving]"))
        const hit = all.filter((b) => b.getAttribute("aria-label") === name || b.textContent?.trim().startsWith(name))
        hit[hit.length - 1]?.click()
        i++
        next()
      }, wait)
    }
    next()
    return () => clearTimeout(timer)
  }, [own])

  const row = (name: StepName, icon: LucideIcon, title: string, note: string) => (
    <button type="button" onClick={() => setStep(name)} className="flex w-full cursor-pointer items-center gap-[.85em] rounded-[1.2em] p-[.55em] text-left outline-ring transition-colors hover:bg-muted focus-visible:outline-2">
      <Sign name={name} icon={icon} />
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[.88em] text-muted-foreground">{note}</span>
      </span>
    </button>
  )
  const steps = [
    {
      id: "menu",
      label: "Wallet options",
      content: (
        <div className="p-[1em]">
          <div className="flex items-center justify-between pb-[.5em] pl-[.55em]">
            <h2 className="text-[1.2em] font-semibold tracking-[-.02em]">Options</h2>
            <Round label="Close" onClick={() => setOpen(false)}>
              <X />
            </Round>
          </div>
          {row("key", KeyRound, "Private key", "Twelve words, only for you")}
          {row("face", ScanFace, "Face unlock", "Ask before every payment")}
          {row("remove", Trash2, "Remove wallet", "From this phone")}
        </div>
      ),
    },
    {
      id: "key",
      label: "Private key",
      content: (
        <div className="p-[1.4em]">
          <div className="flex items-start justify-between">
            <Sign name="key" icon={KeyRound} big />
            <Round label="Back" onClick={back}>
              <ArrowLeft />
            </Round>
          </div>
          <h2 className="mt-[.8em] text-[1.35em] font-semibold tracking-[-.025em]">Private key</h2>
          <p className="mt-[.3em] leading-snug text-muted-foreground">Whoever has these words has your wallet. Write them down, and keep them off your phone.</p>
          {shown && (
            <ol className="mt-[1em] grid grid-cols-3 gap-x-[1em] [@media(max-height:519px)]:grid-cols-4 gap-y-[.5em] rounded-[1.2em] bg-muted p-[1em] text-[.92em]">
              {WORDS.map((w, i) => (
                <li key={w}>
                  <span className="mr-[.4em] text-muted-foreground tabular-nums">{i + 1}</span>
                  {w}
                </li>
              ))}
            </ol>
          )}
          <div className="mt-[1.2em] flex">
            <Wide tint={TINTS.key} onClick={() => setShown(!shown)}>
              <span className="inline-flex items-center gap-[.5em]">
                {shown ? <EyeOff className="size-[1.1em]" /> : <Eye className="size-[1.1em]" />}
                {shown ? "Hide the words" : "Show the words"}
              </span>
            </Wide>
          </div>
        </div>
      ),
    },
    {
      id: "face",
      label: "Face unlock",
      content: (
        <div className="p-[1.4em]">
          <div className="flex items-start justify-between">
            <Sign name="face" icon={ScanFace} big />
            <Round label="Back" onClick={back}>
              <ArrowLeft />
            </Round>
          </div>
          <h2 className="mt-[.8em] text-[1.35em] font-semibold tracking-[-.025em]">Face unlock</h2>
          <p className="mt-[.3em] leading-snug text-muted-foreground">Every payment waits until this phone has seen you.</p>
          <div className="mt-[1.2em] flex">
            <Wide tint={TINTS.face} onClick={() => setStep("done")}>
              Turn on
            </Wide>
          </div>
        </div>
      ),
    },
    {
      id: "remove",
      label: "Remove wallet",
      content: (
        <div className="p-[1.4em]">
          <div className="flex items-start justify-between">
            <Sign name="remove" icon={TriangleAlert} big />
            <Round label="Back" onClick={back}>
              <ArrowLeft />
            </Round>
          </div>
          <h2 className="mt-[.8em] text-[1.35em] font-semibold tracking-[-.025em]">Remove this wallet?</h2>
          <p className="mt-[.3em] leading-snug text-muted-foreground">It leaves this phone, and nothing on it is lost. Your twelve words bring it back.</p>
          <div className="mt-[1.2em] flex gap-[.7em]">
            <Wide onClick={back}>Keep it</Wide>
            <Wide tint={TINTS.remove} onClick={() => setOpen(false)}>
              Remove
            </Wide>
          </div>
        </div>
      ),
    },
    {
      id: "done",
      label: "Face unlock is on",
      content: (
        <div className="grid justify-items-center p-[1.8em] text-center">
          <span className="grid size-[3.4em] place-items-center rounded-full text-white" style={{ background: TINTS.face }}>
            <Check className="size-[1.6em]" strokeWidth={2.6} />
          </span>
          <h2 className="mt-[.7em] text-[1.25em] font-semibold tracking-[-.02em]">Face unlock is on</h2>
          <div className="mt-[1.1em] flex w-full">
            <Wide onClick={() => setOpen(false)}>Done</Wide>
          </div>
        </div>
      ),
    },
  ]

  return (
    <div ref={root} className="relative min-h-80 flex-1" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <MorphSheet
        {...props}
        sheetColor={sheetColor === "#ffffff" ? undefined : sheetColor}
        open={open}
        onClose={() => setOpen(false)}
        onBack={back}
        step={step}
        steps={steps}
        className="absolute inset-0 text-[14.5px] min-[1100px]:text-[17px] [@media(max-height:519px)]:text-[10.5px] [@media(min-height:520px)]:[--sheet-foot:6em]"
      >
        <div className="grid h-full place-items-center bg-muted p-[1.5em] dark:bg-muted/45">
          <button
            type="button"
            aria-label="Wallet"
            onClick={() => {
              back()
              setOpen(true)
            }}
            className="w-full max-w-[24em] cursor-pointer rounded-[1.8em] bg-background p-[1.5em] text-left shadow-[0_1px_2px_rgb(0_0_0/.06),0_1.2em_3em_-1.6em_rgb(0_0_0/.3)] outline-offset-4 outline-ring transition-transform focus-visible:outline-2 active:scale-98 dark:shadow-[0_0_0_1px_var(--border)]"
          >
            <span className="flex items-center justify-between text-muted-foreground">
              Everyday
              <ShieldCheck className="size-[1.3em]" strokeWidth={1.8} />
            </span>
            <span className="mt-[1.4em] block text-[2.6em] leading-none font-semibold tracking-[-.05em] tabular-nums">$2,318.40</span>
            <span className="mt-[.6em] block text-muted-foreground">Press for options</span>
          </button>
        </div>
      </MorphSheet>
    </div>
  )
}
