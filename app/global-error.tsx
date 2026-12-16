"use client"

import { useEffect } from "react"
import { isChunkError, reloadForNewBuild } from "@/components/site/demo-boundary"

/** Last resort for an error outside any boundary: a tab left open across a deploy reloads onto the new build. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (isChunkError(error)) reloadForNewBuild()
  }, [error])

  return (
    <html lang="en" className="dark">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0a0a0b", color: "#a3a3a3", fontFamily: "system-ui, sans-serif", fontSize: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <p style={{ margin: 0 }}>Something went wrong loading this page.</p>
          <button type="button" onClick={() => (isChunkError(error) ? window.location.reload() : reset())} style={{ border: 0, borderRadius: 999, padding: "6px 14px", background: "#262626", color: "#fafafa", cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
