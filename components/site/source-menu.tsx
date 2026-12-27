"use client"

import { Check, ChevronDown, Lock, Shapes, Users } from "lucide-react"
import { useState } from "react"
import { ORIGINAL, OTHERS, OURS, type Source } from "@/lib/sources"
import { cn } from "@/lib/utils"
import { Avatar } from "./avatar"
import { LiquidMenu, LiquidRows, useCloseMenu } from "./liquid-menu"
import { LogoMark } from "./logo"

/** The mark of a family: its logo, ours, or a coloured sphere when there is none. */
export function SourceLogo({ source, className }: { source: Source | null; className?: string }) {
  const [state, setState] = useState<"waiting" | "ready" | "broken">("waiting")
  const box = cn("grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px]", className)
  if (!source) return <span className={cn(box, "text-muted-foreground")}><Shapes className="size-4" aria-hidden /></span>
  if (source.id === OURS) return <span className={box}><LogoMark className="h-auto w-full" /></span>
  if (source.id === ORIGINAL) return <span className={cn(box, "bg-foreground text-background")}><Lock className="size-1/2" strokeWidth={2.5} aria-hidden /></span>
  if (source.id === OTHERS) return <span className={cn(box, "text-muted-foreground")}><Users className="size-4" aria-hidden /></span>
  if (!source.logo || state === "broken") return <Avatar src={null} name={source.name} seed={source.id} className={cn("size-5", className)} />
  return (
    <span className={cn(box, "relative transition-colors", state === "ready" ? "bg-white ring-1 ring-foreground/10" : "bg-foreground/10")}>
      {/* A remote logo at 20 px: next/image adds nothing. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={(img) => {
          // It can be there before React is, and then no load event comes.
          if (img?.complete && state === "waiting") setState(img.naturalWidth ? "ready" : "broken")
        }}
        src={source.logo}
        alt=""
        referrerPolicy="no-referrer"
        className={cn("size-full object-cover transition-opacity duration-200", state !== "ready" && "opacity-0")}
        onLoad={() => setState("ready")}
        onError={() => setState("broken")}
      />
    </span>
  )
}

function Row({ source, total, chosen, onPick }: { source: Source | null; total: number; chosen: boolean; onPick: () => void }) {
  const close = useCloseMenu()
  return (
    <button
      type="button"
      data-row
      role="option"
      aria-selected={chosen}
      tabIndex={-1}
      onClick={() => {
        onPick()
        close()
      }}
      className="relative flex h-10 w-full items-center gap-3 px-4 text-left text-sm outline-none"
    >
      <SourceLogo source={source} className="size-6" />
      <span className={cn("min-w-0 flex-1 truncate", chosen && "font-medium")}>{source?.name ?? "Everyone"}</span>
      {chosen && <Check className="size-3.5" aria-hidden />}
      <span className="min-w-6 text-right text-xs text-muted-foreground tabular-nums">{source?.count ?? total}</span>
    </button>
  )
}

/** Shows only the components that one person or library inspired. */
export function SourceMenu({ sources, value, total, onChange }: { sources: Source[]; value: string; total: number; onChange: (id: string) => void }) {
  const current = sources.find((s) => s.id === value) ?? null
  return (
    <LiquidMenu
      kind="listbox"
      label={`Inspired by: ${current?.name ?? "everyone"}`}
      width={272}
      align="end"
      trigger={(open) => (
        <span className={cn("flex h-9 items-center gap-2 rounded-full pr-3 pl-2.5 text-xs font-medium transition-colors duration-200", open ? "" : "bg-foreground/[0.05] hover:bg-foreground/[0.09]")}>
          <SourceLogo key={current?.id ?? "all"} source={current} className="animate-in duration-300 fade-in zoom-in-50" />
          <span className="max-w-32 truncate">{current?.name ?? "Inspired by"}</span>
          <ChevronDown aria-hidden className={cn("size-3.5 text-muted-foreground transition-transform duration-300", open && "rotate-180")} />
        </span>
      )}
    >
      <div className="max-h-[min(420px,60dvh)] overflow-y-auto overscroll-contain rounded-[22px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <LiquidRows className="py-1.5">
          <Row source={null} total={total} chosen={!current} onPick={() => onChange("all")} />
          {sources.map((s) => (
            <Row key={s.id} source={s} total={total} chosen={s.id === value} onPick={() => onChange(s.id)} />
          ))}
        </LiquidRows>
      </div>
    </LiquidMenu>
  )
}
