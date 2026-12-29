import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, FileCode2, Plus, Quote, Scale, Shapes, Terminal, UserX } from "lucide-react"
import { ComponentCard } from "@/components/site/component-card"
import { EmberFluid } from "@/components/site/landing/ember-fluid"
import { OFFER } from "@/components/site/original/offer"
import { OfferList } from "@/components/site/original/offer-list"
import { getOriginals } from "@/lib/library"
import { getComponents } from "@/lib/registry"
import { REPO_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Pricing",
  description: "The library is free. Copia Original is one payment for the code of every piece and template we design, now and later.",
}

const card = "relative isolate flex flex-col overflow-hidden rounded-[28px] p-7 sm:p-9"
const action = "mt-auto flex h-12 w-full items-center justify-center rounded-2xl text-[15px] font-semibold"

export default function PricingPage() {
  const originals = getOriginals()
  const templates = originals.filter((p) => p.collection === "templates")
  const pieces = originals.filter((p) => p.collection !== "templates")
  const free = getComponents().length

  const questions = [
    ["Can I try before I pay?", "Yes. Every Original runs in full on its own page, and you can change its colours and settings there. Only the code is closed."],
    ["Do I pay again for new pieces?", "No. You pay once. Each piece and template we add to Copia Original after that is yours too, at no extra cost."],
    ["What do I need to use it?", "A React project with Tailwind CSS. Some pieces also use Motion, Three.js or Lucide icons, and each page lists what its piece needs."],
    ["How do I get the code?", "The same three ways as a free piece: copy the source, give the prompt to your AI agent, or run one install command. They unlock when sales open."],
    ["Can I use it for client work?", "Yes, in as many projects as you like, paid ones too. The payment is for one person. Do not sell or give away the code on its own."],
    ["What is the difference from the free library?", "The free library has credited copies of the best interfaces on the web, and some small pieces of our own. Copia Original is our own design: templates, and the pieces that change how a whole site feels."],
    ["Will a free component become paid?", "No. What is free today stays free, with its MIT licence."],
    ["What if I do not like it?", "Tell us within 14 days and you get all of your money back."],
    ["Who makes Copia?", "MAUXII designs and builds it. The free library is open source, so you can read the work on GitHub before you pay."],
  ]

  return (
    <div className="px-4 pt-32 md:px-8 md:pt-40">
      <header className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h1 className="text-[clamp(3rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em] text-balance">
          The pieces people ask you about.
        </h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed text-pretty text-muted-foreground">Copia Original opens the code of the {originals.length || ""} pieces and templates we design ourselves. Pay once, keep every one. The library stays free.</p>
      </header>

      <div className="mx-auto mt-14 grid max-w-[920px] gap-3 md:mt-20 md:grid-cols-2">
        <section aria-labelledby="free" className={`${card} bg-muted/70`}>
          <h2 id="free" className="text-[17px] font-semibold tracking-tight">Library</h2>
          <p className="mt-3 flex items-baseline gap-2.5">
            <span className="text-[56px] leading-none font-semibold tracking-[-0.055em]">$0</span>
            <span className="text-sm text-muted-foreground">Free for good.</span>
          </p>
          <OfferList
            className="mt-9 mb-12"
            lines={[
              [Shapes, `${free} components, and growing`],
              [FileCode2, "Full source, one file each"],
              [Terminal, "AI prompt and install command"],
              [Quote, "Every copy credits its author"],
              [Scale, "Open source, MIT"],
              [UserX, "No account"],
            ]}
          />
          <Link href="/components" className={`${action} bg-foreground/10 outline-none hover:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring`}>
            Browse the library
          </Link>
        </section>

        <section aria-labelledby="original" className={`${card} dark min-h-[560px] max-md:order-first bg-[#121213] text-neutral-100`}>
          <div aria-hidden className="absolute inset-0 -z-10">
            <EmberFluid level={0.34} foot={0.001} lean={1} ground="#121213" />
          </div>
          <h2 id="original" className="text-[17px] font-semibold tracking-tight">Copia Original</h2>
          <p className="mt-3 flex items-baseline gap-2.5">
            <span className="text-[56px] leading-none font-semibold tracking-[-0.055em]">{OFFER.price}</span>
            <span className="text-sm text-neutral-400">{OFFER.terms}</span>
          </p>
          <p className="mt-3 text-sm text-neutral-400">{OFFER.later}</p>
          <OfferList className="mt-9 mb-12 text-neutral-200" />
          <button type="button" disabled className={`${action} bg-[#eeecea] text-[#141414]`}>
            Opens soon
          </button>
        </section>
      </div>
      {originals.length > 0 && (<p className="mt-6 text-center text-sm">
        <a href="#originals" className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Play with all {originals.length} first <ArrowDown className="size-3.5" aria-hidden />
        </a>
      </p>)}

      <div id="originals" className="scroll-mt-16">
        {[
          { title: "Templates", text: "Whole pages, ready for your words.", pieces: templates, grid: "lg:grid-cols-2" },
          { title: "Pieces", text: "One of them is enough to change a site.", pieces, grid: "sm:grid-cols-2 xl:grid-cols-3" },
        ]
          .filter((group) => group.pieces.length)
          .map((group) => (
            <section key={group.title} className="pt-28">
              <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">
                  {group.title} <span className="text-muted-foreground tabular-nums">{group.pieces.length}</span>
                </h2>
                <p className="text-muted-foreground">{group.text}</p>
              </div>
              <div className={`grid gap-4 ${group.grid}`}>
                {group.pieces.map((piece) => (
                  <ComponentCard key={piece.slug} meta={piece} />
                ))}
              </div>
            </section>
          ))}
      </div>

      <section className="grid gap-x-12 gap-y-8 pt-32 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">Questions</h2>
          <p className="mt-4 text-muted-foreground">
            Something else?{" "}
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="rounded text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring">
              Ask on GitHub
            </a>
          </p>
        </div>
        <div className="border-t">
          {questions.map(([question, answer]) => (
            <details key={question} name="pricing" className="group border-b [interpolate-size:allow-keywords] [&::details-content]:h-0 [&::details-content]:overflow-clip motion-safe:[&::details-content]:[transition:height_300ms_cubic-bezier(0.32,0.72,0,1),content-visibility_300ms_allow-discrete] open:[&::details-content]:h-auto">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                {question}
                <Plus className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-45" aria-hidden />
              </summary>
              <p className="max-w-xl pb-6 leading-relaxed text-pretty text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  )
}
