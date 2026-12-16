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

export default function Demo({ tooltipVariant = "dark", ...props }: Pick<ToolbarTooltipProps, "delay" | "side" | "tooltipVariant">) {
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="flex flex-col items-center gap-16">
        <ToolbarTooltip delay={150} {...props} tooltipVariant={tooltipVariant} items={items} className="scale-[1.6]" />
        <ToolbarTooltip delay={150} {...props} tooltipVariant="light" items={tools} selectable defaultValue="Pen" className="scale-[1.6]" />
      </div>
    </div>
  )
}
