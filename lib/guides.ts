import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { cache } from "react"
import { getComponents } from "./registry"
import type { Meta } from "./schema"
import { REPO_URL } from "./site"

/** One page under /guides. `file` is where its text lives in the repository. */
export type Guide = { href: string; title: string; description?: string; file: string; body: string }
export type GuideLink = { href: string; title: string }
export type GuideGroup = { title: string; links: GuideLink[] }

const TECHNIQUES = ".agents/skills/copy-component/references/techniques.md"
const STUDIES = "knowledge/case-studies"

const PAGES = [
  { group: "Get started", slug: "installation", title: "Installation", description: "Add a component with the shadcn CLI, by hand or through your AI editor.", file: "docs/installation.md" },
  { group: "Make a component", slug: "copy-a-component", title: "Copy a component", description: "The steps your agent follows to recreate any interface, from finding it to the pull request.", file: ".agents/skills/copy-component/SKILL.md" },
  { group: "Make a component", slug: "craft-a-component", title: "Craft a component", description: "How Copia designs its own pieces, with the style and the feel they all share.", file: ".agents/skills/craft-component/SKILL.md" },
  { group: "Make a component", slug: "find-a-component", title: "Find a component", description: "Look for the best versions of an idea before you build one.", file: ".agents/skills/find-component/SKILL.md" },
  { group: "Make a component", slug: "using-rea", title: "Reverse engineer with REA", description: "Let your agent inspect a live page and keep the evidence.", file: "docs/using-rea.md" },
  { group: "Make a component", slug: "previews", title: "Record the previews", description: "Record the dark and the light loop that every component ships with.", file: "docs/previews.md" },
  { group: "Contribute", slug: "contributing", title: "Send a component", description: "What a pull request needs to be merged.", file: "docs/contributing.md" },
  { group: "Contribute", slug: "agent-guide", title: "Agent guide", description: "The rules, the commands and the definition of done, written for AI agents.", file: "AGENTS.md" },
  { group: "Contribute", slug: "credits-and-removal", title: "Credits and removal", description: "How we credit the original authors, and how to ask for a change.", file: "docs/credits-and-removal.md" },
]

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8").replace(/\r\n/g, "\n")

/** The text without its front matter and its title, which the page shows itself. */
const withoutTitle = (text: string) => text.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/^\s*# .+\n/, "").trim()

/** GitHub's anchor for a markdown heading. */
export const anchor = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")

export const sourceUrl = (file: string) => `${REPO_URL}/blob/main/${file}`

export function getPages(): Guide[] {
  return PAGES.map(({ slug, title, description, file }) => ({ href: `/guides/${slug}`, title, description, file, body: withoutTitle(read(file)) }))
}

export const getTechniques = cache((): Guide[] => {
  // The template at the end shows a heading inside a code block, so blocks are left out before looking for headings.
  const sections = read(TECHNIQUES)
    .replace(/^## Template for new entries\n[\s\S]*?^```\n[\s\S]*?^```\n/m, "")
    .split(/^## /m)
    .slice(1)
  return sections.map((section) => {
    const [title, ...lines] = section.split("\n")
    // "**Numbers.** Blur 6px" reads as a heading and its text on a page of its own.
    const body = lines.join("\n").replace(/^\*\*([^*\n]{2,48})[.:]\*\*[ \n]+(.)/gm, (_, name: string, first: string) => `\n\n## ${name}\n\n${first.toUpperCase()}`)
    return { href: `/guides/techniques/${anchor(title)}`, title: title.trim(), file: TECHNIQUES, body: body.trim() }
  })
})

export const getStudies = cache((): (Guide & { slug: string })[] => {
  const names = new Map(getComponents().map((m) => [m.slug, m.name]))
  return readdirSync(path.join(process.cwd(), STUDIES))
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""))
    .map((slug) => ({ slug, href: `/guides/case-studies/${slug}`, title: names.get(slug) ?? slug, file: `${STUDIES}/${slug}.md` }))
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((study) => ({ ...study, body: withoutTitle(read(study.file)) }))
})

const link = ({ href, title }: Guide): GuideLink => ({ href, title })

/** The sidebar, top to bottom. */
export function getGuideGroups(): GuideGroup[] {
  const groups = new Map<string, GuideLink[]>([["Get started", [{ href: "/guides", title: "Introduction" }]]])
  PAGES.forEach(({ group, slug, title }) => groups.set(group, [...(groups.get(group) ?? []), { href: `/guides/${slug}`, title }]))
  groups.set("Learn", [{ href: "/guides/case-studies", title: "Case studies" }])
  groups.set("Techniques", getTechniques().map(link))
  return [...groups].map(([title, links]) => ({ title, links }))
}

/** The pages before and after one, in a list. */
export function around(list: GuideLink[], href: string): { previous?: GuideLink; next?: GuideLink } {
  const at = list.findIndex((g) => g.href === href)
  const pick = (g?: GuideLink) => g && { href: g.href, title: g.title }
  return { previous: pick(list[at - 1]), next: pick(list[at + 1]) }
}

/** Free components that a text names, by slug or by name, in the order it names them. */
export function piecesIn(text: string): Meta[] {
  const words = text.toLowerCase()
  return getComponents()
    .map((meta) => ({ meta, at: Math.min(...[`\`${meta.slug}\``, `/${meta.slug}.md`, ...(meta.name.includes(" ") ? [meta.name.toLowerCase()] : [])].map((s) => words.indexOf(s)).filter((i) => i >= 0)) }))
    .filter(({ at }) => at !== Infinity)
    .sort((a, b) => a.at - b.at)
    .map(({ meta }) => meta)
}

/** Where a link inside a repository file leads on the site; files without a page open on GitHub. */
export function resolveLink(href: string, file: string): string {
  if (/^([a-z]+:|#)/i.test(href)) return href
  const [target, hash] = href.split("#")
  const full = path.posix.normalize(path.posix.join(path.posix.dirname(file), target)).replace(/\/$/, "")
  const page = PAGES.find((p) => p.file === full)
  if (page) return `/guides/${page.slug}${hash ? `#${hash}` : ""}`
  if (full === TECHNIQUES) return `/guides/techniques/${hash ?? anchor(getTechniques()[0].title)}`
  const study = full.match(/^knowledge\/case-studies(?:\/(.+)\.md)?$/)
  if (study) return `/guides/case-studies${study[1] ? `/${study[1]}` : ""}`
  const isFolder = existsSync(path.join(process.cwd(), full)) && !path.posix.extname(full)
  return `${REPO_URL}/${isFolder ? "tree" : "blob"}/main/${full}${hash ? `#${hash}` : ""}`
}
