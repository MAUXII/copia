"use client"

import { Component, lazy, type ComponentType, type ReactNode } from "react"
import { demos } from "@/lib/demos"

const RELOAD_KEY = "copia:chunk-reload"

/** A demo's code is split into its own file; after a deploy an open tab can ask for a file that no longer exists. */
export function isChunkError(error: unknown) {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed|error loading dynamically/i.test(text)
}

/** Reloads the page once per minute at most, so a stale tab picks up the new build without looping. */
export function reloadForNewBuild() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 60_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/** The demo as a lazy component whose import is retried once before it fails. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyDemo(slug: string): ComponentType<any> | null {
  const load = demos[slug]
  if (!load) return null
  return lazy(() => load().catch(() => new Promise<Awaited<ReturnType<typeof load>>>((resolve, reject) => setTimeout(() => load().then(resolve, reject), 600))))
}

type Props = { children: ReactNode; className?: string }

/** Keeps a demo that fails to load or render from taking the whole page down. */
export class DemoBoundary extends Component<Props, { error: unknown }> {
  state = { error: null as unknown }

  static getDerivedStateFromError(error: unknown) {
    return { error }
  }

  componentDidCatch(error: unknown) {
    if (isChunkError(error)) reloadForNewBuild()
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className={this.props.className ?? "flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground"}>
        <p>This preview could not load.</p>
        <button type="button" onClick={() => window.location.reload()} className="rounded-full bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-muted/70">
          Reload
        </button>
      </div>
    )
  }
}
