import Link from "next/link"
import { lexer, type Token, type Tokens } from "marked"
import { Fragment } from "react"
import { CopyButton } from "@/components/site/copy-button"
import { anchor, resolveLink } from "@/lib/guides"
import { highlightCode } from "@/lib/highlight"
import { getComponents } from "@/lib/registry"

const LANGS = { tsx: "tsx", ts: "tsx", jsx: "tsx", js: "tsx", bash: "bash", sh: "bash", json: "json" } as const

export type Heading = { id: string; title: string; depth: number }

const plainText = (tokens: Token[]): string => tokens.map((t) => ("tokens" in t && t.tokens ? plainText(t.tokens) : "text" in t ? t.text : "")).join("")

/** The headings of a text, for the list at the side of the page. */
export function headings(text: string): Heading[] {
  return lexer(text)
    .filter((t): t is Tokens.Heading => t.type === "heading" && t.depth <= 3)
    .map((t) => ({ id: anchor(plainText(t.tokens)), title: plainText(t.tokens), depth: t.depth }))
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className = "font-medium text-foreground underline decoration-foreground/25 underline-offset-4 transition-colors hover:decoration-foreground"
  if (href.startsWith("/") || href.startsWith("#")) return <Link href={href} className={className}>{children}</Link>
  return <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>
}

export async function CodeBox({ code, lang }: { code: string; lang?: string }) {
  const known = LANGS[lang as keyof typeof LANGS]
  const box = "overflow-x-auto px-5 py-4 pr-14 font-mono text-[13px] leading-6"
  return (
    <div className="relative my-6 rounded-2xl bg-neutral-950 text-neutral-300 ring-1 ring-foreground/10 dark:bg-white/[0.045]">
      {known ? <div className={box} dangerouslySetInnerHTML={{ __html: await highlightCode(code, known) }} /> : <pre className={box}>{code}</pre>}
      <CopyButton value={code} label="Copy code" className="absolute top-2.5 right-2.5 size-8 text-neutral-400 hover:bg-white/10 hover:text-white" />
    </div>
  )
}

/** Repository markdown as page content. Built from tokens, so nothing in a text runs as HTML. */
export function Markdown({ text, file }: { text: string; file: string }) {
  const slugs = new Set(getComponents().map((m) => m.slug))

  const inline = (tokens: Token[] = [], inLink = false): React.ReactNode =>
    tokens.map((t, i) => {
      switch (t.type) {
        case "strong":
          return <strong key={i} className="font-semibold text-foreground">{inline(t.tokens, inLink)}</strong>
        case "em":
          return <em key={i}>{inline(t.tokens, inLink)}</em>
        case "del":
          return <del key={i}>{inline(t.tokens, inLink)}</del>
        case "br":
          return <br key={i} />
        case "codespan": {
          const code = <code key={i} className="rounded-md bg-foreground/[0.07] px-1.5 py-0.5 font-mono text-[0.86em] break-words text-foreground">{t.text}</code>
          return !inLink && slugs.has(t.text) ? <Link key={i} href={`/c/${t.text}`} className="transition-opacity hover:opacity-70">{code}</Link> : code
        }
        case "link":
          return <TextLink key={i} href={resolveLink(t.href, file)}>{inline(t.tokens, true)}</TextLink>
        default:
          return <Fragment key={i}>{"tokens" in t && t.tokens ? inline(t.tokens, inLink) : "text" in t ? t.text : t.raw}</Fragment>
      }
    })

  const blocks = (tokens: Token[]): React.ReactNode =>
    tokens.map((t, i) => {
      switch (t.type) {
        case "space":
        case "def":
          return null
        case "heading": {
          const id = anchor(plainText(t.tokens ?? []))
          const Tag = t.depth <= 2 ? "h2" : "h3"
          return (
            <Tag key={i} id={id} className={`scroll-mt-24 font-medium text-foreground ${t.depth <= 2 ? "mt-12 mb-4 text-2xl tracking-[-0.02em]" : "mt-8 mb-3 text-lg tracking-[-0.01em]"}`}>
              <a href={`#${id}`} className="group/heading">
                {inline(t.tokens, true)}
                <span aria-hidden className="ml-2 text-muted-foreground opacity-0 transition-opacity group-hover/heading:opacity-100">#</span>
              </a>
            </Tag>
          )
        }
        case "paragraph":
          return <p key={i} className="my-4">{inline(t.tokens)}</p>
        case "text":
          return <Fragment key={i}>{t.tokens ? inline(t.tokens) : t.text}</Fragment>
        case "code":
          return <CodeBox key={i} code={t.text} lang={t.lang} />
        case "list": {
          const Tag = t.ordered ? "ol" : "ul"
          return (
            <Tag key={i} start={t.ordered && t.start !== 1 ? Number(t.start) : undefined} className={`my-4 flex flex-col gap-2 pl-5 marker:text-foreground/35 ${t.ordered ? "list-decimal" : "list-disc"}`}>
              {(t as Tokens.List).items.map((item, l) => (
                <li key={l} className="pl-1.5">{blocks(item.tokens)}</li>
              ))}
            </Tag>
          )
        }
        case "blockquote":
          return <blockquote key={i} className="my-6 rounded-2xl bg-muted/70 px-5 py-1.5">{blocks(t.tokens ?? [])}</blockquote>
        case "table": {
          const { header, rows } = t as Tokens.Table
          return (
            <div key={i} className="my-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-foreground">
                  <tr>{header.map((cell, c) => <th key={c} className="border-b py-2.5 pr-6 font-medium">{inline(cell.tokens)}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((row, r) => (
                    <tr key={r}>{row.map((cell, c) => <td key={c} className="border-b py-2.5 pr-6 align-top">{inline(cell.tokens)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        case "hr":
          return <hr key={i} className="my-10" />
        default:
          return t.raw.startsWith("<!--") ? null : <p key={i} className="my-4">{t.raw}</p>
      }
    })

  return <div className="text-[15px] leading-7 text-pretty text-foreground/75 [overflow-wrap:anywhere] [&>:first-child]:mt-0">{blocks(lexer(text))}</div>
}
