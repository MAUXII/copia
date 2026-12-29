import type { Metadata } from "next"
import Link from "next/link"
import { CopyButton } from "@/components/site/copy-button"
import { PieceTile } from "@/components/site/piece-tile"
import { type Made, RequestForm } from "@/components/site/request-form"
import { buildRequestPrompt } from "@/lib/prompt"
import { getComponents } from "@/lib/registry"
import { getRequests } from "@/lib/requests"
import { linkKey, shortSource } from "@/lib/source-link"

export const metadata: Metadata = {
  title: "Requests",
  description: "Saw a good interface? Paste its link. If Copia has it, take it. If not, ask for it.",
}

// Requests live on GitHub; refresh the page every 10 minutes.
export const revalidate = 600

/** Pieces that show what they are in one second, at a small size. */
const SHOWN = ["holo-badge", "type-frame", "heartbeat-fire", "glow-chart", "glass-orb", "swipe-to-send", "voice-glow", "bot-avatar"]

const line = "text-[clamp(1.25rem,2.4vw,2.25rem)] leading-tight font-medium tracking-[-0.04em]"

export default async function RequestsPage() {
  const open = ((await getRequests()) ?? []).filter((request) => !request.done)
  const copied = getComponents().flatMap(({ slug, name, inspiration }) => (inspiration.url ? [{ slug, name, url: inspiration.url }] : []))
  const made: Made = {}
  for (const { slug, name, url } of copied) {
    const key = linkKey(new URL(url))
    if (key) made[key] ??= { slug, name }
  }
  const links = new Set(copied.map((piece) => piece.url)).size
  const shown = SHOWN.flatMap((slug) => copied.find((piece) => piece.slug === slug) ?? [])

  return (
    <div className="[--big:clamp(2.125rem,7.2vw,8.25rem)]">
      <section className="px-4 pt-[20vh] md:px-5">
        <RequestForm made={made} />
      </section>

      {/* Only when there is one: an empty list tells nothing. */}
      {open.length > 0 && (
        <section className="px-4 pt-24 md:px-5">
          <h2 className="text-muted-foreground">Asked for. Build one with your agent.</h2>
          <ul className="mt-4 divide-y border-y">
            {open.map((request) => (
              <li key={request.number} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
                <a href={request.url} target="_blank" rel="noreferrer" className="min-w-0 rounded outline-none hover:underline hover:decoration-1 hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
                  <span className={`block break-words ${line}`}>{request.title}</span>
                  <span className="text-[15px] text-muted-foreground">
                    {request.reference && `from ${shortSource(request.reference)}, `}asked by @{request.by}
                  </span>
                </a>
                <CopyButton value={buildRequestPrompt(request)} label={`Copy a prompt to build ${request.title} with your agent`} className="h-11 w-auto gap-2 rounded-full bg-muted px-5 text-[15px] font-medium text-foreground">
                  Copy the prompt
                </CopyButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="pt-[14vh]">
        <h2 className="px-4 text-(length:--big) leading-[0.98] font-medium tracking-[-0.06em] md:px-5">
          {links} links in. <br />
          <span className="text-foreground/35">{copied.length} pieces out.</span>
        </h2>
        <div className="group/tiles mt-[7vh] grid grid-cols-2 md:grid-cols-4">
          {shown.map(({ slug, name, url }) => (
            <PieceTile key={slug} slug={slug} name={name} source={shortSource(url)} />
          ))}
        </div>
        <p className={`flex flex-wrap gap-x-[0.4em] px-4 pt-10 text-muted-foreground md:px-5 ${line}`}>
          Yours could be next.
          <Link href="/components" className="rounded text-foreground underline-offset-4 outline-none hover:underline hover:decoration-1 focus-visible:ring-2 focus-visible:ring-ring">
            See all of them
          </Link>
          or
          <Link href="/publish" className="rounded text-foreground underline-offset-4 outline-none hover:underline hover:decoration-1 focus-visible:ring-2 focus-visible:ring-ring">
            publish your own
          </Link>
        </p>
      </section>
    </div>
  )
}
