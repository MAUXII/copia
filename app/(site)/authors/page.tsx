import type { Metadata } from "next"
import Link from "next/link"
import { AuthorWall } from "@/components/site/author-wall"
import { Avatar } from "@/components/site/avatar"
import { splitPeople } from "@/lib/author-wall"
import { avatarUrl, getPeople } from "@/lib/authors"

export const metadata: Metadata = {
  title: "Authors",
  description: "The people and studios behind the interfaces Copia recreates, each with a page of their own to claim.",
}

export default function AuthorsPage() {
  const { sources, makers } = splitPeople(getPeople(), avatarUrl)
  return (
    <div className="px-4 pt-32 md:px-5 md:pt-40">
      <header className="mb-14 md:mb-20">
        <h1 className="text-[clamp(2.75rem,8.5vw,7rem)] leading-[0.9] font-medium tracking-[-0.055em] text-balance">Someone made it first.</h1>
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
          These {sources.length} people and studios made the originals, or led us to them. Each one has a page here. <span className="text-foreground">Is one of them you?</span> Find your name, open the page and claim it.
        </p>
      </header>

      <AuthorWall people={sources} />

      <section className="pt-28 md:pt-36">
        <h2 className="text-4xl font-medium tracking-[-0.04em] md:text-5xl">Rebuilt for Copia by</h2>
        <ul className="mt-8 flex flex-wrap gap-x-12 gap-y-6">
          {makers.map((maker) => (
            <li key={maker.handle}>
              <Link href={`/@${maker.handle}`} className="group flex items-center gap-4 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar src={maker.avatar} name={maker.name} seed={maker.handle} verified={maker.claimed} className="size-16" />
                <span>
                  <span className="block text-2xl font-medium tracking-[-0.04em] decoration-1 underline-offset-4 group-hover:underline">{maker.name}</span>
                  <span className="text-[15px] text-muted-foreground">
                    {maker.pieces.length} {maker.pieces.length === 1 ? "piece" : "pieces"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-muted-foreground">
          <Link href="/publish" className="rounded text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring">
            Publish a piece
          </Link>{" "}
          and your name goes next.
        </p>
      </section>
    </div>
  )
}
