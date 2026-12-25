import { ClothCarousel, type ClothCarouselProps, type ClothPoster } from "./cloth-carousel"

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** A poster drawn on a 70 x 100 sheet. */
const poster = (name: string, paper: string, art: string): ClothPoster => ({
  name,
  image: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1000" viewBox="0 0 70 100"><path fill="${paper}" d="M0 0h70v100H0z"/>${art}</svg>`)}`,
})

const posters: ClothPoster[] = [
  poster("Wave", "#0d0b3b", `<g fill="none" stroke="#3ff0cf" stroke-width="3.6">${range(7).map((i) => `<path d="M-4 ${14 + i * 12}q6.5-11 13 0t13 0 13 0 13 0 13 0 13 0"/>`).join("")}</g>`),
  poster("Sun", "#ef2a12", `<circle cx="35" cy="46" r="15.5" fill="none" stroke="#fff" stroke-width="13"/>`),
  poster("Fold", "#0a0a0a", `<g fill="#fff" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="17.5">${range(5).map((i) => `<text x="10" y="${24 + i * 15}" textLength="50" lengthAdjust="spacingAndGlyphs">FOLD</text>`).join("")}</g>`),
  poster("Dots", "#b79af5", `<g fill="#23105e">${range(54).map((i) => `<circle cx="${6 + (i % 6) * 11.6 + ((i * 7) % 5) - 2}" cy="${6 + Math.floor(i / 6) * 11 + ((i * 11) % 5) - 2}" r="${1.2 + ((i * 13) % 7) * 0.42}"/>`).join("")}</g>`),
  poster("Blob", "#9dfc55", `<g fill="#0a0a0a"><ellipse cx="27" cy="33" rx="15" ry="13"/><path d="M12 84c0-16 10-25 24-25s22 9 22 25Z"/></g>`),
  poster("Rings", "#f4f5ec", `<g fill="none" stroke="#0a0a0a" stroke-width="2.5">${range(8).map((i) => `<circle cx="35" cy="50" r="${2.5 + i * 4.7}"/>`).join("")}</g>`),
  poster("Stripe", "#f5ce08", `<g stroke="#0a0a0a" stroke-width="7.5">${range(11).map((i) => `<path d="M-5 ${4 + i * 17}L75 ${-46 + i * 17}"/>`).join("")}</g>`),
  poster("Moon", "#0b5236", `<g fill="#f4a8d8">${range(3).map((i) => `<path d="M10 ${30 + i * 23}a12.5 12.5 0 0 1 25 0ZM35 ${30 + i * 23}a12.5 12.5 0 0 0 25 0Z"/>`).join("")}</g>`),
  poster("Plus", "#1a2df0", `<g fill="#fff">${range(15).map((i) => `<path transform="translate(${11 + (i % 3) * 21 + (Math.floor(i / 3) % 2) * 6} ${12 + Math.floor(i / 3) * 19})" d="M-1.9-6h3.800v4.100H6v3.800H1.900V6h-3.800V1.900H-6v-3.800h4.100Z"/>`).join("")}</g>`),
  poster("Check", "#f1ebe4", `<g fill="#d8201d">${range(35).filter((i) => i % 2).map((i) => `<path d="M${(i % 5) * 14} ${Math.floor(i / 5) * 14.3}h14v14.300h-14z"/>`).join("")}</g>`),
]

export default function Demo(props: Pick<ClothCarouselProps, "tilt" | "softness" | "interval" | "showNames" | "shadowColor">) {
  return (
    <div className="relative min-h-svh flex-1">
      <ClothCarousel interval={1700} {...props} posters={posters} className="absolute inset-0" />
    </div>
  )
}
