"use client"

import { AppWindow, Bot, Copy, LayoutGrid, Sparkles } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { SegmentedControl } from "@/registry/segmented-control/segmented-control"

type Collection = "all" | "craft" | "copies" | "agents" | "templates"

const HREF: Record<Collection, string> = { all: "/components", craft: "/components/craft", copies: "/components/copies", agents: "/components/agents", templates: "/components/templates" }

/** All / Craft / Copies / Agents, and Templates while there are some, on Copia's own Segmented Control; picking one navigates. */
export function CollectionSwitch({ active, counts }: { active: Collection; counts?: Record<Collection, number> }) {
  const router = useRouter()
  // Move the pill at once; the route catches up.
  const [value, setValue] = useState(active)
  useEffect(() => setValue(active), [active])
  const options = [
    { value: "all", label: "All", icon: <LayoutGrid /> },
    { value: "craft", label: "Craft", icon: <Sparkles /> },
    { value: "copies", label: "Copies", icon: <Copy /> },
    { value: "agents", label: "Agents", icon: <Bot /> },
    ...(counts?.templates ? [{ value: "templates", label: "Templates", icon: <AppWindow /> }] : []),
  ]
  return (
    <SegmentedControl
      label="Collection"
      labels="active"
      size="sm"
      options={options}
      value={value}
      onValueChange={(next) => {
        setValue(next as Collection)
        router.push(HREF[next as Collection])
      }}
      className={cn("self-start bg-foreground/[0.05]", counts?.templates ? "[&>button]:px-2" : "[&>button]:px-2.5")}
    />
  )
}
