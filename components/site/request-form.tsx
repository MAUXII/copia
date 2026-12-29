"use client"

import { ArrowUpRight } from "lucide-react"
import { useState } from "react"
import { buildIssueUrl } from "@/lib/issues"

const field = "w-full rounded-2xl bg-foreground/[0.06] px-4 text-[15px] outline-none placeholder:text-muted-foreground/70 hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-highlight"
const label = "flex flex-col gap-2 text-sm font-medium"

/** "New request": opens a prefilled GitHub issue that shows up on /requests. */
export function RequestForm() {
  const [error, setError] = useState<string | null>(null)

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    if (!data.title?.trim()) return setError("Give the component a name.")
    const url = buildIssueUrl("suggestion", { title: `[Request] ${data.title.trim()}`, name: data.title.trim(), description: data.description ?? "", reference: data.reference ?? "" })
    setError(null)
    window.open(url, "_blank", "noopener")
  }

  return (
    <form onSubmit={submit} onInput={() => setError(null)} className="flex flex-1 flex-col gap-5">
      <label className={label}>
        Where did you see it?
        <input name="reference" type="url" inputMode="url" className={`${field} h-12`} placeholder="Paste a link" />
      </label>
      <label className={label}>
        What should we call it?
        <input name="title" className={`${field} h-12`} placeholder="Elastic slider" />
      </label>
      <label className={`${label} flex-1`}>
        What does it do?
        <textarea name="description" rows={3} className={`${field} min-h-24 flex-1 resize-none py-3`} placeholder="It stretches when you drag past the end" />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-3">
        <button type="submit" className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-foreground text-[15px] font-semibold text-background outline-none hover:bg-foreground/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          Send it on GitHub
          <ArrowUpRight className="size-4" aria-hidden />
        </button>
      </div>
    </form>
  )
}
