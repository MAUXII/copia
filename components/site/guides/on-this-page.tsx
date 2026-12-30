"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import type { Heading } from "./markdown"

/** The headings of the page. The one being read is lit. */
export function OnThisPage({ items }: { items: Heading[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.id)
  useEffect(() => {
    const read = () => {
      const passed = items.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 140)
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setActive((atEnd ? items.at(-1) : (passed.at(-1) ?? items[0]))?.id)
    }
    read()
    window.addEventListener("scroll", read, { passive: true })
    return () => window.removeEventListener("scroll", read)
  }, [items])

  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="mb-3 font-medium">On this page</p>
      <ul className="flex flex-col gap-2">
        {items.map(({ id, title, depth }) => (
          <li key={id} className={depth > 2 ? "pl-3" : undefined}>
            <a href={`#${id}`} aria-current={active === id ? "location" : undefined} className={cn("block leading-5 transition-colors", active === id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
