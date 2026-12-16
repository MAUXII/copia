import { ImageResponse } from "next/og"

export const alt = "Copia — free, open-source UI components"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/** The logo mark from components/site/logo.tsx, as an image the renderer can draw. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 56"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFC48A"/><stop offset="1" stop-color="#FF4D1C"/></linearGradient><mask id="m1"><rect width="68" height="56" fill="#fff"/><circle cx="4" cy="28" r="29.2" fill="#000"/></mask><mask id="m2"><rect width="68" height="56" fill="#fff"/><circle cx="21" cy="28" r="29.2" fill="#000"/></mask></defs><g fill="url(#g)"><path d="M4 2 A26 26 0 0 1 4 54 Z"/><circle cx="21" cy="28" r="26" mask="url(#m1)"/><circle cx="38" cy="28" r="26" mask="url(#m2)"/></g></svg>`

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0b0b0c", color: "#fafafa" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml,${encodeURIComponent(MARK)}`} width={109} height={90} alt="" />
          <span style={{ fontSize: 64, letterSpacing: -2 }}>copia</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 60, lineHeight: 1.1, letterSpacing: -2, maxWidth: 900 }}>A copying machine for UI components.</span>
          <span style={{ fontSize: 30, color: "#a3a3a3" }}>Free, open source and credited. Install with the shadcn CLI.</span>
        </div>
      </div>
    ),
    size,
  )
}
