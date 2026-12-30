import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { ComponentCard } from "@/components/site/component-card"
import { CopyButton } from "@/components/site/copy-button"
import { type Guide, type GuideLink, sourceUrl } from "@/lib/guides"
import type { Meta } from "@/lib/schema"
import { headings, Markdown } from "./markdown"
import { OnThisPage } from "./on-this-page"

/** The column every guide shares: what it is, its title, the text, and the headings at the side. */
export function GuideShell({ kind, title, description, actions, aside, children }: { kind: string; title: string; description?: string; actions?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-12 pt-10 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <article className="mx-auto w-full max-w-[46rem] min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{kind}</p>
        <h1 className="mt-2 text-4xl font-medium tracking-[-0.035em] text-balance md:text-5xl">{title}</h1>
        {description && <p className="mt-4 text-lg leading-relaxed text-pretty text-muted-foreground">{description}</p>}
        {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
        <div className="mt-10">{children}</div>
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-24">{aside}</div>
      </aside>
    </div>
  )
}

const pill = "inline-flex h-9 w-auto items-center gap-2 rounded-full bg-foreground/[0.07] px-4 text-sm font-medium text-foreground transition-colors hover:bg-foreground/[0.12]"

export function GuideArticle({ kind, guide, pieces = [], previous, next }: { kind: string; guide: Guide; pieces?: Meta[]; previous?: GuideLink; next?: GuideLink }) {
  const list = headings(guide.body)
  return (
    <GuideShell
      kind={kind}
      title={guide.title}
      description={guide.description}
      aside={list.length > 1 && <OnThisPage items={list} />}
      actions={
        <>
          <CopyButton value={`# ${guide.title}\n\n${guide.body}\n`} label="Copy this page as Markdown" className={pill}>
            Copy page
          </CopyButton>
          <a href={sourceUrl(guide.file)} target="_blank" rel="noreferrer" className={pill}>
            Edit on GitHub
          </a>
        </>
      }
    >
      {pieces.length > 0 && (
        <div className={`mb-10 grid gap-4 ${pieces.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {pieces.map((meta) => (
            <ComponentCard key={meta.slug} meta={meta} />
          ))}
        </div>
      )}
      <Markdown text={guide.body} file={guide.file} />
      {(previous || next) && (
        <nav aria-label="More guides" className="mt-16 grid gap-3 sm:grid-cols-2">
          {previous && (
            <Link href={previous.href} className="group flex items-center gap-4 rounded-2xl bg-muted/70 p-5 transition-colors hover:bg-muted">
              <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" aria-hidden />
              <span className="min-w-0"><span className="block text-sm text-muted-foreground">Previous</span><span className="block truncate font-medium">{previous.title}</span></span>
            </Link>
          )}
          {next && (
            <Link href={next.href} className="group flex items-center justify-end gap-4 rounded-2xl bg-muted/70 p-5 text-right transition-colors hover:bg-muted sm:col-start-2">
              <span className="min-w-0"><span className="block text-sm text-muted-foreground">Next</span><span className="block truncate font-medium">{next.title}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          )}
        </nav>
      )}
    </GuideShell>
  )
}
