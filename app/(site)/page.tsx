import { Shantell_Sans } from "next/font/google"
import { Landing, type Person, type Piece } from "@/components/site/landing/landing"
import { getComponents } from "@/lib/registry"
import type { Meta } from "@/lib/schema"

// Named in the hero one after the other, each with whoever made it first.
const FEATURED = ["holo-badge", "dynamic-island", "effort-slider", "hover-reel", "ios-caret", "token-swap", "type-frame", "toolbar-tooltip", "stamp-book", "boarding-pass"]

// Two screens of pieces. The first of each is shown large.
const GRIDS = [
  ["tracking-hud", "holo-badge", "voice-glow", "type-frame", "spin-reward", "liquid-metal", "dot-field-image", "ios-caret", "light-route"],
  ["commit-terrain", "glow-chart", "passport-book", "fan-cards", "heartbeat-fire", "swipe-to-send", "glass-orb", "bot-avatar", "text-helix"],
]

const hand = Shantell_Sans({ subsets: ["latin"], axes: ["BNCE", "INFM"], variable: "--font-hand" })

const shortName = (name: string) => name.split(/,| \(|\s\|/)[0].trim()

export default function Home() {
  const items = getComponents()
  const bySlug = new Map(items.map((m) => [m.slug, m]))
  const piece = (m: Meta): Piece => ({ slug: m.slug, name: m.name, by: m.inspiration.url ? shortName(m.inspiration.author) : null })
  const pick = (slugs: string[]) => slugs.flatMap((s) => bySlug.get(s) ?? []).map(piece)

  // Everyone whose work was recreated, once each, with one of their pieces.
  const people = new Map<string, Person>()
  for (const m of items) {
    const name = shortName(m.inspiration.author)
    if (!m.inspiration.url || name.length < 3 || people.has(name)) continue
    people.set(name, { name, slug: m.slug, piece: m.name, href: m.inspiration.handle ? `/@${m.inspiration.handle}` : `/c/${m.slug}` })
  }
  const featured = FEATURED.flatMap((s) => bySlug.get(s) ?? []).map((m) => ({ slug: m.slug, name: m.name, by: shortName(m.inspiration.author) }))
  return (
    <div className={hand.variable}>
      <Landing total={items.length} featured={featured} grids={GRIDS.map(pick)} people={[...people.values()]} />
    </div>
  )
}
