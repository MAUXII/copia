/** Added by apps when a link is shared. They do not change where it goes. */
const TRACKING = /^(utm_.*|fbclid|gclid|igsh|igshid|si|ref|ref_src|ref_url)$/i

/** Reads what a person typed or pasted. The "https://" may be missing. */
export function parseLink(value: string): URL | null {
  const text = value.trim()
  if (!text || /\s/.test(text)) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
    return /^https?:$/.test(url.protocol) && /\.[a-z]{2,}$/i.test(url.hostname) ? url : null
  } catch {
    return null
  }
}

/**
 * The same text for every way to write one link, to find a piece by its source.
 * Null for a bare home page: a whole site is not one piece.
 */
export function linkKey(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^(www|mobile|m)\./, "").replace(/^twitter\.com$/, "x.com")
  const path = url.pathname.replace(/\/+$/, "")
  const post = host === "x.com" && path.match(/\/status\/(\d+)/)
  if (post) return `x.com/status/${post[1]}`
  const query = [...url.searchParams].filter(([name]) => !TRACKING.test(name)).map((pair) => pair.join("=")).sort().join("&")
  const rest = `${path}${query && `?${query}`}${url.hash}`.toLowerCase()
  return rest ? host + rest : null
}

const PLAIN = /^(status|components?|docs|blog|posts?|index)$/i

/** A first name for the piece, read from the link. Empty when the link says nothing about it. */
export function guessName(url: URL): string {
  if (/(^|\.)(x|twitter|youtube|youtu|instagram|tiktok|linkedin)\.[a-z]+$/i.test(url.hostname)) return ""
  let path = url.pathname
  try {
    path = decodeURIComponent(path)
  } catch {
    // A broken escape in the link: use it as it is.
  }
  const last = path.split("/").filter((part) => /[a-z]{3}/i.test(part) && !PLAIN.test(part)).pop()
  const words = last?.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").trim()
  return words ? (words[0].toUpperCase() + words.slice(1)).slice(0, 48) : ""
}

/** Where a piece came from, in a few characters: "x.com/name", "family.co". */
export function shortSource(link: string): string {
  const url = new URL(link)
  const host = url.hostname.replace(/^www\./, "")
  return host === "x.com" ? `${host}/${url.pathname.split("/")[1]}` : host
}
