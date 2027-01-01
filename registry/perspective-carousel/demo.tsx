import { PerspectiveCarousel, type PerspectiveCarouselProps } from "./perspective-carousel"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

const PHOTOS = ["corridor", "flowers", "pink", "eclipse", "joi", "ridge"]

const items = PHOTOS.map((name) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img key={name} src={still(name)} alt="" draggable={false} className="size-full object-cover" />
))

export default function Demo(props: Pick<PerspectiveCarouselProps, "size" | "spacing" | "autoplay">) {
  return (
    <div className="grid flex-1 place-items-center overflow-hidden p-6">
      <PerspectiveCarousel size={200} autoplay={1200} {...props} items={items} pauseOnHover={false} label="Albums" />
    </div>
  )
}
