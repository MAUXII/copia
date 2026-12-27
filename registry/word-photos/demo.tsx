"use client"

import { WordPhotos, type WordPhotosProps } from "./word-photos"

const photos = ["red-silhouette", "artistic-orchid", "kyoto", "two-palms", "lake-braies", "orange-dune", "red-umbrella", "northern-lights", "floating-cloud"].map((name) => `/demo/word-photos/${name}.webp`)

export default function WordPhotosDemo(props: Partial<WordPhotosProps>) {
  return (
    <div className="grid flex-1 place-items-center overflow-hidden p-6">
      <WordPhotos text="Celebrations" photos={photos} {...props} className="text-[clamp(38px,10.5vw,104px)] font-medium tracking-[-0.05em]" />
    </div>
  )
}
