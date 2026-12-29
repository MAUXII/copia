import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, GitPullRequest } from "lucide-react"
import { CommandLine, CopyButton } from "@/components/site/copy-button"
import { EmberFluid } from "@/components/site/landing/ember-fluid"
import { REPO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Publish",
  description: "Publish a component on Copia: copy it with your agent, check it, open a pull request. It lands on your page at /@you.",
}

const AGENT_PROMPT = `Copy this component into Copia with the copy-component skill (.agents/skills/copy-component/SKILL.md): <paste the link>`

const RULES = [
  ["Credit whoever made it first", "Their name goes in meta.json, and they get a page on Copia too."],
  ["One file, one extra idea", "The whole component is one file, with at least one feature the reference does not have."],
  ["Your component stays yours", "You are its author. Only you change its code; maintainers may edit its details."],
  ["Show it for real", "The preview is a recording of the piece running: 1280×800, 3 to 8 seconds, no audio."],
]

const STATES = [
  ["In review", "Checks run on your pull request."],
  ["Published", "Merged, on the site and on your page."],
  ["Featured", "Picked for the home page."],
]

const command = "h-12 rounded-2xl border-0 bg-foreground/[0.06] pr-2.5"

function Step({ n, title, text, className, children }: { n: number; title: string; text: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <li className={cn("relative isolate flex flex-col overflow-hidden rounded-[28px] bg-muted/70 p-7 sm:p-9", className)}>
      <h2 className="text-2xl font-semibold tracking-[-0.035em]">
        <span className="mr-2.5 font-medium text-muted-foreground tabular-nums">{n}</span>
        {title}
      </h2>
      <div className="mt-3 max-w-sm text-[15px] leading-relaxed text-pretty text-muted-foreground">{text}</div>
      <div className="flex flex-1 flex-col justify-end gap-2 pt-10">{children}</div>
    </li>
  )
}

export default function PublishPage() {
  return (
    <div className="px-4 pt-32 md:px-8 md:pt-40">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h1 className="text-[clamp(3rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em] text-balance">Put your name on a piece.</h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed text-pretty text-muted-foreground">
          Your agent does most of the building. You get the credit and a page at <span className="text-foreground">/@your-github</span>, and so does whoever made the original.
        </p>
      </header>

      <ol className="mx-auto mt-14 grid max-w-[1080px] gap-3 md:mt-20 md:grid-cols-12">
        <Step
          n={1}
          title="Fork and install"
          className="md:col-span-5"
          text={
            <>
              Fork{" "}
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
                MAUXII/copia
              </a>
              , or let the GitHub CLI do it for you.
            </>
          }
        >
          <CommandLine command="gh repo fork MAUXII/copia --clone" className={command} />
          <CommandLine command="npm install" className={command} />
          <p className="mt-6 mb-1 text-[15px] text-muted-foreground">Building by hand? Start from an empty piece.</p>
          <CommandLine command="npm run new my-component effects" className={command} />
        </Step>

        <Step n={2} title="Hand your agent the link" className="dark min-h-[440px] bg-[#121213] text-neutral-100 md:col-span-7" text="Open the folder in Claude Code, Codex or Cursor and paste this. It finds the best versions, rebuilds the piece as one file and adds a feature.">
          <div aria-hidden className="absolute inset-0 -z-10">
            <EmberFluid level={0.4} foot={0.001} lean={0.7} ground="#121213" />
          </div>
          <div className="rounded-[20px] bg-black/50 p-5 backdrop-blur-xl">
            <p className="font-mono text-[13px] leading-relaxed text-neutral-200">
              Copy this component into Copia with the copy-component skill: <span className="text-[#ff9d68]">&lt;paste the link&gt;</span>
            </p>
          </div>
          <CopyButton value={AGENT_PROMPT} label="Copy the prompt" className="h-12 w-full gap-2 rounded-2xl bg-[#eeecea] text-[15px] font-semibold text-[#141414] hover:bg-white hover:text-[#141414]">
            Copy the prompt
          </CopyButton>
        </Step>

        <Step n={3} title="Record it, check it" className="md:col-span-7" text="One command films your demo in both themes. The other says what is missing before anyone reviews it.">
          <div className="relative mb-1 aspect-[16/9] overflow-hidden rounded-[20px] bg-[#0b0b0c]">
            <video src="/previews/retro-monitor.mp4" poster="/previews/retro-monitor.webp" autoPlay muted loop playsInline aria-hidden className="absolute inset-0 size-full object-cover" />
            <span aria-hidden className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
              <span className="size-2 rounded-full bg-[#ff3b30] motion-safe:animate-pulse" />
              Recording
            </span>
          </div>
          <CommandLine command="npm run preview my-component" className={command} />
          <CommandLine command="npm run check && npm run lint" className={command} />
        </Step>

        <Step
          n={4}
          title="Open the pull request"
          className="md:col-span-5"
          text={
            <>
              Send it to <span className="text-foreground">main</span>. If it answers a{" "}
              <Link href="/requests" className="text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
                request
              </Link>
              , write &quot;Closes #number&quot;.
            </>
          }
        >
          <ol className="mb-8 flex flex-1 flex-col">
            {STATES.map(([state, text], i) => (
              <li key={state} className="relative flex min-h-20 gap-4 not-last:flex-1 last:min-h-0">
                {i < STATES.length - 1 && <span aria-hidden className="absolute top-8 bottom-1 left-[11px] w-0.5 bg-foreground/10" />}
                <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", i ? "bg-foreground/10" : "bg-[#ff4d1c] text-white")}>
                  {i ? <span className="size-1.5 rounded-full bg-foreground/40" /> : <GitPullRequest className="size-3.5" />}
                </span>
                <span className="flex flex-col gap-0.5 text-[15px]">
                  <span className="font-medium">{state}</span>
                  <span className="text-sm text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <a href={`${REPO_URL}/compare`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-foreground text-[15px] font-semibold text-background outline-none hover:bg-foreground/90 focus-visible:ring-2 focus-visible:ring-ring">
            Open on GitHub
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </Step>
      </ol>

      <section className="grid gap-x-12 gap-y-8 pt-32 lg:grid-cols-[1fr_1.4fr]">
        <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">House rules</h2>
        <dl className="border-t">
          {RULES.map(([rule, text]) => (
            <div key={rule} className="grid gap-x-8 gap-y-1.5 border-b py-6 sm:grid-cols-2">
              <dt className="text-lg font-medium tracking-tight">{rule}</dt>
              <dd className="leading-relaxed text-pretty text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
