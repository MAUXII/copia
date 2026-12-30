"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, Search } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { GuideGroup, GuideLink } from "@/lib/guides"
import { cn } from "@/lib/utils"

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
/** "Gooey (liquid shapes)" is "Gooey" in the list; the page has the full title. */
const short = (title: string) => title.replace(/ \(.+\)$/, "")

/** Guides sidebar: a search over every page, then the pages by group. On a phone it folds under one button. */
export function GuideNav({ groups, studies }: { groups: GuideGroup[]; studies: GuideLink[] }) {
  const pathname = usePathname()
  const [text, setText] = useState("")
  const [open, setOpen] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  // A page far down the list is brought into view when it opens, without moving the document.
  useEffect(() => {
    setOpen(false)
    setText("")
    const box = scroller.current
    const row = box?.querySelector<HTMLElement>("[aria-current=page]")
    if (!box || !row) return
    const top = row.offsetTop - box.scrollTop
    if (top < 0 || top > box.clientHeight - 60) box.scrollTop = row.offsetTop - box.clientHeight / 2
  }, [pathname])

  const query = plain(text)
  const found: GuideGroup[] = [...groups, { title: "Case studies", links: studies }]
    .map((g) => ({ ...g, links: g.links.filter((l) => plain(l.title).includes(query)).slice(0, 12) }))
    .filter((g) => g.links.length)
  const shown = query ? found : groups
  const isActive = (href: string) => pathname === href || (href === "/guides/case-studies" && pathname.startsWith(`${href}/`))
  const current = [...groups.flatMap((g) => g.links), ...studies].find((l) => l.href === pathname)

  return (
    <div className="md:w-60">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-4 flex h-12 w-full items-center justify-between rounded-2xl bg-muted/70 px-4 text-[15px] font-medium md:hidden">
        <span className="truncate">{current?.title ?? "Guides"}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div ref={scroller} className={cn("overflow-y-auto [scrollbar-width:none] max-md:mt-2 max-md:max-h-[60dvh] max-md:rounded-2xl max-md:bg-muted/70 max-md:p-3 md:sticky md:top-14 md:block md:h-[calc(100dvh-3.5rem)] md:pr-4 md:pb-10 [&::-webkit-scrollbar]:hidden", !open && "hidden")}>
        <search className="sticky top-0 z-10 block bg-background pb-4 max-md:static max-md:bg-transparent md:pt-6">
          <label className="flex h-9 items-center gap-2 rounded-xl bg-foreground/[0.06] px-3 text-sm focus-within:ring-2 focus-within:ring-highlight">
            <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">Search the guides</span>
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setText("")} autoComplete="off" spellCheck={false} placeholder="Search" className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
        </search>
        <nav aria-label="Guides" className="flex flex-col gap-6">
          {shown.map((group) => (
            <div key={group.title} className="flex flex-col">
              <p className="mb-1.5 px-2.5 text-sm font-medium">{group.title}</p>
              {group.links.map(({ href, title }) => (
                <Link
                  key={href}
                  href={href}
                  title={title}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={cn(
                    "truncate rounded-lg px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    isActive(href) ? "bg-foreground/[0.06] font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {short(title)}
                </Link>
              ))}
            </div>
          ))}
          {!shown.length && <p className="px-2.5 text-sm text-muted-foreground">Nothing with that name.</p>}
        </nav>
      </div>
    </div>
  )
}
