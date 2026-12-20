"use client"

import { useEffect, useRef } from "react"
import { Eye, Hash, Inbox, Menu, MessageCircle, MousePointer2, PenTool, Share, ToggleRight, Type } from "lucide-react"
import { ToolbarTooltip, type ToolbarTooltipProps } from "./toolbar-tooltip"

const items = [
  { label: "Comment", icon: <MessageCircle />, shortcut: ["C"] },
  { label: "Inbox", icon: <Inbox />, shortcut: ["I"] },
  { label: "Draft mode", icon: <ToggleRight /> },
  { label: "Preview", icon: <Eye />, shortcut: ["P"] },
  { label: "Share", icon: <Share /> },
  { label: "Menu", icon: <Menu />, shortcut: ["⌘", "K"] },
]

const tools = [
  { label: "Move", icon: <MousePointer2 />, shortcut: ["V"] },
  { label: "Frame", icon: <Hash />, shortcut: ["F"] },
  { label: "Pen", icon: <PenTool />, shortcut: ["P"] },
  { label: "Text", icon: <Type />, shortcut: ["T"] },
  { label: "Comment", icon: <MessageCircle />, shortcut: ["C"] },
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Hovers along both toolbars and picks a few tools by itself, until a real pointer moves in. */
export default function Demo({ tooltipVariant = "dark", side = "top", ...props }: Pick<ToolbarTooltipProps, "delay" | "side" | "tooltipVariant">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    let stop = false
    let last: Element | null = null
    // React builds enter/leave from pointerout (and pointerover from outside).
    const move = (to: Element | null) => {
      if (last) last.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: to ?? document.body }))
      else if (to) to.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, relatedTarget: null }))
      last = to
    }
    const touch = (e: PointerEvent) => {
      if (!e.isTrusted || stop) return
      stop = true
      // Hand over to the real pointer: drop the hover the tour left behind.
      if (last) last.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: e.target as Element }))
      last = null
    }
    el.addEventListener("pointermove", touch)
    ;(async () => {
      const [bar, picker] = el.querySelectorAll('[role="toolbar"]')
      const b = [...(bar?.querySelectorAll("button") ?? [])]
      const p = [...(picker?.querySelectorAll("button") ?? [])]
      const steps: [number, () => void][] = [
        [500, () => move(b[0])],
        ...b.slice(1).map((btn) => [380, () => move(btn)] as [number, () => void]),
        [700, () => move(null)],
        [400, () => move(p[0])],
        [450, () => p[0]?.click()],
        [600, () => move(p[3])],
        [450, () => p[3]?.click()],
        [600, () => move(p[2])],
        [450, () => p[2]?.click()],
        [700, () => move(null)],
      ]
      while (!stop) {
        for (const [ms, step] of steps) {
          await wait(ms)
          if (stop) return
          step()
        }
      }
    })()
    return () => {
      stop = true
      el.removeEventListener("pointermove", touch)
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="flex flex-col items-center gap-10">
        <ToolbarTooltip delay={150} size="lg" {...props} side={side} tooltipVariant={tooltipVariant} items={items} />
        {/* The tool picker opens its tooltip below, so the two never cover each other. */}
        <ToolbarTooltip delay={150} size="lg" {...props} side="bottom" tooltipVariant="light" items={tools} selectable defaultValue="Pen" />
      </div>
    </div>
  )
}
