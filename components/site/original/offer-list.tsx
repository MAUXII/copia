import { CalendarPlus, Infinity as Forever, ListStart, PanelsTopLeft, Shapes, Terminal, Undo2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { OFFER } from "./offer"

/** One icon for each line of OFFER.includes. */
const ICONS = [PanelsTopLeft, Shapes, CalendarPlus, Terminal, ListStart, Forever, Undo2]
const ORIGINAL = OFFER.includes.map((line, i): [LucideIcon, string] => [ICONS[i], line])

/** What you get, line by line. Without `lines` it is the list of Copia Original. */
export function OfferList({ lines = ORIGINAL, className }: { lines?: [LucideIcon, string][]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3.5 text-[15px] font-medium tracking-[-0.01em]", className)}>
      {lines.map(([Icon, line]) => (
        <li key={line} className="flex items-center gap-2.5">
          <Icon className="size-4 shrink-0" aria-hidden />
          {line}
        </li>
      ))}
    </ul>
  )
}
