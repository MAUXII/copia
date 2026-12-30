import type { MetadataRoute } from "next"
import { getPeople } from "@/lib/authors"
import { getPages, getStudies, getTechniques } from "@/lib/guides"
import { getLibrary } from "@/lib/library"
import { SITE_URL } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/components", "/components/craft", "/components/copies", "/components/agents", "/guides", "/requests", "/publish", "/authors", "/pricing", ...(getLibrary().some((m) => m.collection === "templates") ? ["/components/templates"] : [])]
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}` })),
    ...[...getPages(), ...getTechniques(), { href: "/guides/case-studies" }, ...getStudies()].map((g) => ({ url: `${SITE_URL}${g.href}` })),
    ...getLibrary().map((m) => ({ url: `${SITE_URL}/c/${m.slug}`, lastModified: m.createdAt })),
    ...getPeople().map((p) => ({ url: `${SITE_URL}/@${p.handle}` })),
  ]
}
