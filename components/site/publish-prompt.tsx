"use client"

import { Check, Copy } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { buildPublishPrompt } from "@/lib/prompt"

/** The one thing to do on /publish: add a link, copy the prompt. */
export function PublishPrompt() {
  const [link, setLink] = useState("")
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const prompt = buildPublishPrompt(link)

  async function copy(event: React.FormEvent) {
    event.preventDefault()
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(prompt)
      setState("copied")
      timer.current = setTimeout(() => setState("idle"), 2000)
    } catch {
      setState("failed")
    }
  }

  return (
    <form onSubmit={copy}>
      <label htmlFor="publish-link" className="text-[15px] text-muted-foreground">
        What do you want to copy?
      </label>
      <input
        id="publish-link"
        value={link}
        onChange={(e) => {
          setLink(e.target.value.replace(/\s+/g, " ").slice(0, 500))
          setState("idle")
        }}
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder="Paste its link"
        className="mt-1 h-14 w-full text-ellipsis border-b-2 bg-transparent text-2xl font-medium tracking-[-0.04em] caret-highlight outline-none transition-colors placeholder:text-foreground/35 focus:border-highlight md:text-3xl"
      />
      <button type="submit" className="mt-6 inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-foreground px-7 text-[15px] font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-transform motion-safe:active:scale-[0.97] sm:w-auto">
        {state === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {state === "copied" ? "Copied" : "Copy the prompt"}
      </button>
      <p role="status" className="mt-4 text-[15px] text-pretty text-muted-foreground">
        {state === "copied" ? "Now paste it into your agent." : state === "failed" ? "The browser blocked the copy. Open the prompt below and copy it by hand." : "For Claude Code, Codex or Cursor. It does the work and asks you before it opens the pull request."}
      </p>
      <details className="group mt-6" open={state === "failed" || undefined}>
        <summary className="w-fit cursor-pointer list-none rounded text-[15px] underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Read the prompt</span>
          <span className="hidden group-open:inline">Hide the prompt</span>
        </summary>
        <pre className="mt-4 rounded-2xl bg-muted/70 p-5 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">{prompt}</pre>
      </details>
    </form>
  )
}
