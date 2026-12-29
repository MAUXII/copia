import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { CopyButton } from "@/components/site/copy-button"
import { ComponentCard } from "@/components/site/component-card"
import { Emoji } from "@/components/site/emoji"
import { EmberFluid } from "@/components/site/landing/ember-fluid"
import { LinkToPiece } from "@/components/site/link-to-piece"
import { RequestForm } from "@/components/site/request-form"
import { buildRequestPrompt } from "@/lib/prompt"
import { getComponents } from "@/lib/registry"
import { getRequests, type Request } from "@/lib/requests"
import { REPO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Requests",
  description: "Components people want copied. Vote for one, or build it with your agent.",
}

// Votes live on GitHub; refresh the page every 10 minutes.
export const revalidate = 600

/** Pieces that started as one post or page, shown as link in, component out. */
const SHOWN = ["glass-orb", "stamp-book", "ios-caret", "retro-monitor", "liquid-metal"]
const MORE = ["holo-badge", "commit-terrain", "boarding-pass", "now-playing", "dynamic-island", "toolbar-tooltip"]

const card = "relative isolate flex flex-col overflow-hidden rounded-[28px] p-7 sm:p-9"

function hostname(url: string) {
  return new URL(url).hostname.replace(/^www\./, "")
}

function Row({ request, slug }: { request: Request; slug?: string }) {
  return (
    <li className={cn("flex gap-4 py-5", request.done && "opacity-60")}>
      <a
        href={request.url}
        target="_blank"
        rel="noreferrer"
        title="Vote with 👍 on GitHub"
        className="flex h-12 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-muted text-xs tabular-nums transition-colors hover:bg-[#ff4d1c]/15 hover:text-[#ff7a45]"
      >
        <Emoji char="👍" label="" className="size-4" />
        {request.votes}
      </a>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium">{request.title}</span>
        {request.description && <p className="line-clamp-2 text-sm text-muted-foreground">{request.description}</p>}
        <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
          {request.reference && (
            <a href={request.reference} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-foreground">
              {hostname(request.reference)}
              <ArrowUpRight className="size-3" aria-hidden />
            </a>
          )}
          <a href={`https://github.com/${request.by}`} target="_blank" rel="noreferrer" className="hover:text-foreground">
            by @{request.by}
          </a>
          <a href={request.url} target="_blank" rel="noreferrer" className="hover:text-foreground">
            #{request.number}
          </a>
        </p>
      </div>
      <div className="flex shrink-0 items-start">
        {request.done ? (
          slug ? (
            <Link href={`/c/${slug}`} className="text-sm text-highlight underline-offset-4 hover:underline">
              Built →
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">Done</span>
          )
        ) : (
          <CopyButton
            value={buildRequestPrompt(request)}
            label="Copy a prompt to build it with your agent"
            className="h-8 w-auto gap-1.5 rounded-lg bg-[#ff4d1c]/10 px-3 text-xs text-[#ff7a45] hover:bg-[#ff4d1c]/20"
          >
            Build it
          </CopyButton>
        )}
      </div>
    </li>
  )
}

export default async function RequestsPage() {
  const requests = await getRequests()
  // Closed requests link to the component that fulfilled them.
  const built = new Map(getComponents().flatMap((meta) => (meta.request ? [[meta.request.issue, meta.slug] as const] : [])))

  const pick = (slugs: string[]) => slugs.flatMap((slug) => getComponents().find((m) => m.slug === slug) ?? [])
  const shown = pick(SHOWN).flatMap((m) => (m.inspiration.url ? [{ slug: m.slug, name: m.name, by: m.inspiration.author.split(/,| \(/)[0], url: m.inspiration.url.replace(/\/$/, "") }] : []))

  return (
    <div className="px-4 pt-32 md:px-8 md:pt-40">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h1 className="text-[clamp(3rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em] text-balance">Seen something worth copying?</h1>
        <p className="mt-7 max-w-md text-lg leading-relaxed text-pretty text-muted-foreground">Send the link. When it gets built, the code is free for everyone, and whoever made it first gets the credit.</p>
      </header>

      <div className="mx-auto mt-14 grid max-w-[1080px] gap-3 md:mt-20 md:grid-cols-2">
        <section aria-labelledby="ask" className={`${card} bg-muted/70`}>
          <h2 id="ask" className="mb-7 text-[17px] font-semibold tracking-tight">Your request</h2>
          <RequestForm />
        </section>
        <section aria-labelledby="became" className={`${card} dark bg-[#121213] text-neutral-100`}>
          <div aria-hidden className="absolute inset-0 -z-10">
            <EmberFluid level={0.5} foot={0.001} lean={0.4} ground="#121213" />
          </div>
          <h2 id="became" className="mb-7 text-[17px] font-semibold tracking-tight">What a link turns into</h2>
          <LinkToPiece pieces={shown} />
        </section>
      </div>

      {requests === null ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Could not reach GitHub right now. See the requests on{" "}
          <a href={`${REPO_URL}/issues?q=label%3Asuggestion`} className="text-foreground underline underline-offset-4">
            GitHub
          </a>
          .
        </p>
      ) : (
        requests.length > 0 && (
          <section className="grid gap-x-12 gap-y-8 pt-32 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">Asked for</h2>
              <p className="mt-4 max-w-xs text-pretty text-muted-foreground">Vote for the ones you want too, or build one with your agent.</p>
            </div>
            <ul className="divide-y border-y">
              {requests.map((request) => (
                <Row key={request.number} request={request} slug={built.get(request.number)} />
              ))}
            </ul>
          </section>
        )
      )}

      <section className="pt-28">
        <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">These were links too</h2>
          <p className="text-muted-foreground">
            Rather build it yourself?{" "}
            <Link href="/publish" className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
              Publish it
            </Link>
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pick(MORE).map((meta) => (
            <ComponentCard key={meta.slug} meta={meta} />
          ))}
        </div>
      </section>
    </div>
  )
}
