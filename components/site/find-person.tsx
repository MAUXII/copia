"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Search } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Avatar } from "./avatar"

export type Listed = { handle: string; name: string; src: string | null }

const ROW = 52
const PAD = 6

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")

/** Type a name or a handle and get the page. The list opens over the page and is as tall as its results. */
export function FindPerson({ people }: { people: Listed[] }) {
  const [text, setText] = useState("")
  const calm = useReducedMotion()
  const query = plain(text)
  const rows = query ? people.filter((p) => plain(p.name).includes(query) || plain(p.handle).includes(query)).slice(0, 4) : []
  const height = (rows.length || 1.4) * ROW + PAD * 2

  return (
    <search className="relative z-20 mt-8 w-full max-w-sm text-left" onKeyDown={(e) => e.key === "Escape" && setText("")}>
      <label className="flex h-12 items-center gap-3 rounded-2xl bg-foreground/[0.07] px-4 text-[15px] focus-within:ring-2 focus-within:ring-highlight hover:bg-foreground/[0.1]">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Find your name or handle</span>
        <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Are you in here?" className="h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:text-muted-foreground" />
      </label>
      <div aria-live="polite">
        <AnimatePresence>
          {query && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={calm ? { duration: 0 } : { type: "spring", bounce: 0.16, duration: 0.42 }}
              className="absolute inset-x-0 top-full mt-2 overflow-hidden rounded-[20px] bg-popover text-popover-foreground shadow-[0_24px_60px_-16px_rgb(0_0_0/0.5)] ring-1 ring-foreground/10"
            >
              <div className="p-1.5">
                {rows.map((person) => (
                  <Link key={person.handle} href={`/@${person.handle}`} className="group/row flex h-[52px] items-center gap-3 rounded-[14px] px-2.5 outline-none hover:bg-foreground/[0.07] focus-visible:bg-foreground/[0.07]">
                    <Avatar src={person.src} name={person.name} seed={person.handle} className="size-8" />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                      {person.name} <span className="font-normal text-muted-foreground">@{person.handle}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/row:translate-x-0.5" aria-hidden />
                  </Link>
                ))}
                {!rows.length && <p className="grid h-[73px] place-items-center px-6 text-center text-[15px] text-pretty text-muted-foreground">Not here yet. Publish a piece and you get a page.</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </search>
  )
}
