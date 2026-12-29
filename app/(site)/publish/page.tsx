import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Avatar } from "@/components/site/avatar"
import { CommandLine } from "@/components/site/copy-button"
import { PieceShot } from "@/components/site/piece-shot"
import { PublishPrompt } from "@/components/site/publish-prompt"
import { avatarUrl, getPerson, type Person } from "@/lib/authors"
import { getComponents } from "@/lib/registry"
import { REPO_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Publish",
  description: "Publish a component on Copia with your name on it. Paste a link, give the prompt to your agent, and it opens the pull request.",
}

/** The piece that shows how a credit looks. */
const EXAMPLE = "retro-monitor"

const link = "rounded text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"

function Credit({ role, person }: { role: string; person: Person }) {
  return (
    <Link href={`/@${person.handle}`} className="group flex min-w-0 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Avatar src={avatarUrl(person)} name={person.name} seed={person.handle} verified={person.claimed} className="size-12" />
      <span className="min-w-0">
        <span className="block text-sm text-muted-foreground">{role}</span>
        <span className="block truncate text-lg leading-snug font-medium tracking-[-0.025em] decoration-1 underline-offset-4 group-hover:underline">{person.name}</span>
      </span>
    </Link>
  )
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="grid gap-x-8 gap-y-3 md:grid-cols-[14rem_minmax(0,1fr)]">
      <h3 className="font-medium">{title}</h3>
      <div className="flex min-w-0 max-w-xl flex-col gap-3 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </li>
  )
}

const RULES = [
  ["Credit comes first.", "Whoever made the original is named, and gets a page too."],
  ["One file, one new idea.", "Add at least one thing the original did not have."],
  ["It stays yours.", "Only you change its code. We may edit its details."],
] as const

export default function PublishPage() {
  const example = getComponents().find((meta) => meta.slug === EXAMPLE)
  const maker = example && getPerson(example.author.github.toLowerCase())
  const source = example?.inspiration.handle && getPerson(example.inspiration.handle)

  return (
    <div className="px-4 pt-32 md:px-5 md:pt-40">
      <h1 className="text-[clamp(3rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em]">Your name on it.</h1>
      <p className="mt-7 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
        Saw an interface worth copying? Your agent rebuilds it, and you get the credit and a page at <span className="text-foreground">/@your-github</span>.
      </p>

      <div className="mt-16 grid items-start gap-x-16 gap-y-16 md:mt-20 lg:grid-cols-2">
        <PublishPrompt />
        {example && maker && source && (
          <figure>
            <Link href={`/c/${example.slug}`} aria-label={`Open ${example.name}`} className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <PieceShot slug={example.slug} play className="rounded-2xl" />
            </Link>
            <figcaption className="mt-6 grid gap-4 sm:grid-cols-2">
              <Credit role="Rebuilt by" person={maker} />
              <Credit role="After" person={source} />
            </figcaption>
          </figure>
        )}
      </div>

      <section className="pt-28 md:pt-36">
        <h2 className="sr-only">The rules</h2>
        <ul className="grid gap-x-8 gap-y-8 md:grid-cols-3">
          {RULES.map(([rule, text]) => (
            <li key={rule} className="border-t pt-5">
              <p className="text-2xl font-medium tracking-[-0.04em]">{rule}</p>
              <p className="mt-2 max-w-sm text-pretty text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-12 max-w-xl text-pretty text-muted-foreground">
          The checks run on your pull request and we review it. Once it is merged, the piece is on the site and on your page. Not ready to build?{" "}
          <Link href="/requests" className={link}>
            Ask for a piece
          </Link>{" "}
          instead.
        </p>
      </section>

      <details className="group mt-20 border-y">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded py-6 text-2xl font-medium tracking-[-0.04em] outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          Do it by hand
          <Plus className="size-6 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-45" aria-hidden />
        </summary>
        <ol className="flex flex-col gap-10 pt-4 pb-12">
          <Step title="Fork and install">
            <p>
              Fork{" "}
              <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>
                MAUXII/copia
              </a>
              , clone your fork, then install.
            </p>
            <CommandLine command="npm install" />
          </Step>
          <Step title="Build it">
            <p>
              Make the folder, then follow the{" "}
              <a href={`${REPO_URL}/blob/main/.agents/skills/copy-component/SKILL.md`} target="_blank" rel="noreferrer" className={link}>
                copy-component skill
              </a>
              . Put your name and GitHub username in meta.json, under author.
            </p>
            <CommandLine command="npm run new my-component effects" />
          </Step>
          <Step title="Record and check">
            <p>The recorder needs ffmpeg and Playwright&apos;s Chromium. It makes a dark and a light preview.</p>
            <CommandLine command="npx playwright install chromium" />
            <CommandLine command="npm run preview my-component" />
            <CommandLine command="npm run check && npm run lint" />
          </Step>
          <Step title="Open the pull request">
            <p>
              Push and open it to <span className="text-foreground">main</span>. If it builds a{" "}
              <Link href="/requests" className={link}>
                request
              </Link>
              , write &quot;Closes #number&quot;.
            </p>
          </Step>
        </ol>
      </details>
    </div>
  )
}
