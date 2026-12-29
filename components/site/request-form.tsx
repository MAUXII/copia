"use client"

import { ArrowRight, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { buildIssueUrl } from "@/lib/issues"
import { PREVIEW_THEMES } from "@/lib/previews"
import { guessName, linkKey, parseLink } from "@/lib/source-link"
import { cn } from "@/lib/utils"

/** The pieces we already have, by the link they came from. */
export type Made = Record<string, { slug: string; name: string }>

type Note = "bad" | "nameless" | "blocked" | "sent" | null

const NOTES = {
  bad: "That is not a link. Copy the page address and paste it here.",
  nameless: "Give it a name first.",
  blocked: "Press Ctrl+V, or type the link.",
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

/** One big field for a link. It opens the piece if we have it, or a prefilled GitHub issue if we do not. */
export function RequestForm({ made }: { made: Made }) {
  const router = useRouter()
  const field = useRef<HTMLInputElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const [link, setLink] = useState("")
  // Null until the person types a name: then the link no longer changes it.
  const [ownName, setOwnName] = useState<string | null>(null)
  const [note, setNote] = useState<Note>(null)
  const [sent, setSent] = useState("")

  const url = parseLink(link)
  const key = url && linkKey(url)
  const hit = key && Object.hasOwn(made, key) ? made[key] : null
  const name = ownName ?? (url ? guessName(url) : "")

  // The link shrinks to stay in view, down to a size that is still easy to read.
  const fit = useCallback(() => {
    const el = field.current
    if (!el) return
    el.style.fontSize = ""
    const full = parseFloat(getComputedStyle(el).fontSize)
    if (el.value && el.scrollWidth > el.clientWidth) el.style.fontSize = `${Math.max(20, (full * el.clientWidth) / el.scrollWidth - 1)}px`
  }, [])
  useIsoLayoutEffect(fit, [fit, link])
  useEffect(() => {
    window.addEventListener("resize", fit)
    document.fonts?.ready.then(fit)
    return () => window.removeEventListener("resize", fit)
  }, [fit])

  function change(value: string) {
    setLink(value.trimStart().replace(/^https?:\/\/(www\.)?/i, "").slice(0, 2000))
    setNote(null)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!link.trim()) {
      field.current?.focus()
      try {
        const text = (await navigator.clipboard.readText()).trim()
        change(text)
        if (!parseLink(text)) setNote("bad")
      } catch {
        setNote("blocked")
      }
      return
    }
    if (!url) return setNote("bad")
    if (hit) return router.push(`/c/${hit.slug}`)
    const title = name.trim()
    if (!title) {
      nameField.current?.focus()
      return setNote("nameless")
    }
    window.open(buildIssueUrl("suggestion", { title: `[Request] ${title}`, name: title, reference: url.href }), "_blank", "noopener")
    setSent(title)
    setLink("")
    setOwnName(null)
    setNote("sent")
  }

  const Arrow = hit ? ArrowRight : ArrowUpRight
  const warning = note && note !== "sent" ? NOTES[note] : null
  const hint = url && !hit ? "Opens on GitHub, already filled in." : link ? (hit ? "" : "Keep going, it needs to be a full link.") : "A site, an app, a video, a post. Anything with a link."

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="text-(length:--big) leading-[0.98] font-medium tracking-[-0.06em]">
        <label htmlFor="request-link">Saw something good?</label>
      </h1>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 md:flex-nowrap md:border-b-2 md:transition-colors md:focus-within:border-highlight">
        <input
          ref={field}
          id="request-link"
          value={link}
          onChange={(e) => change(e.target.value)}
          inputMode="url"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Paste its link"
          aria-describedby="request-note"
          aria-invalid={note === "bad"}
          className="h-[calc(var(--big)*1.32)] min-w-0 flex-[1_0_100%] text-ellipsis border-b-2 bg-transparent pb-[0.06em] text-(length:--big) font-medium tracking-[-0.06em] caret-highlight outline-none placeholder:text-foreground/35 focus:border-highlight md:flex-1 md:border-b-0"
        />
        <button type="submit" className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-foreground px-6 text-[15px] font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-transform motion-safe:active:scale-[0.97] md:w-auto">
          {link ? (hit ? "See it" : "Ask for it") : "Paste"}
          {link && <Arrow className="size-4" aria-hidden />}
        </button>
      </div>

      <div className="min-h-36 pt-5 text-[15px] text-muted-foreground">
        {hit && (
          <Link href={`/c/${hit.slug}`} className="flex w-fit items-center gap-4 rounded-xl text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {PREVIEW_THEMES.map(({ theme, suffix }) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={theme} src={`/previews/${hit.slug}${suffix}.webp`} alt="" loading="lazy" className={cn("aspect-[16/10] w-36 rounded-xl bg-muted object-cover", theme === "dark" ? "hidden dark:block" : "dark:hidden")} />
            ))}
            <span className="text-[clamp(1.25rem,2.4vw,2.25rem)] leading-tight font-medium tracking-[-0.04em]">{hit.name}</span>
          </Link>
        )}
        {url && !hit && (
          <div className="mb-2 flex items-baseline gap-[0.35em] text-[clamp(1.25rem,2.4vw,2.25rem)] font-medium tracking-[-0.04em]">
            <label htmlFor="request-name" className="shrink-0">Call it</label>
            <input
              ref={nameField}
              id="request-name"
              value={name}
              onChange={(e) => {
                setOwnName(e.target.value)
                setNote(null)
              }}
              maxLength={48}
              autoComplete="off"
              placeholder="something short"
              aria-invalid={note === "nameless"}
              aria-describedby="request-note"
              className="min-w-0 flex-[0_1_13em] border-b-2 bg-transparent text-foreground caret-highlight outline-none placeholder:text-foreground/35 focus:border-highlight"
            />
          </div>
        )}
        <p id="request-note" role="status" className={cn(warning && "text-highlight", hit && "mt-2")}>
          {note === "sent" ? (
            <>
              <span className="font-medium text-foreground">{sent}</span> is filled in on GitHub. Submit it there to send your request.
            </>
          ) : hit ? (
            "We already copied this one. It is free to take."
          ) : (
            warning ?? hint
          )}
        </p>
      </div>
    </form>
  )
}
