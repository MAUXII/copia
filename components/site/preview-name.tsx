// Each layer blurs twice as much as the one before it, in a band nearer the bottom. The last one stays full to the edge.
const LAYERS = [
  { blur: 1, mask: "transparent 0%, #000 25%, #000 50%, transparent 75%" },
  { blur: 2, mask: "transparent 20%, #000 45%, #000 70%, transparent 95%" },
  { blur: 4, mask: "transparent 40%, #000 65%, #000 100%" },
  { blur: 8, mask: "transparent 60%, #000 85%, #000 100%" },
]

// Every part fades on its own: opacity on a shared parent would switch the blur off until the fade ends.
const FADE = "opacity-0 transition-[opacity,translate] duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"

/**
 * The name of a piece, over the bottom of its preview while the card is hovered or focused.
 * The picture melts into a blur under it, so the name reads on any preview, light or dark.
 * Place it inside a `relative overflow-hidden` frame whose link is the `group` and carries the label.
 */
export function PreviewName({ name }: { name: string }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 flex h-14 items-end">
      {LAYERS.map(({ blur, mask }) => {
        const image = `linear-gradient(to bottom, ${mask})`
        return (
          <span
            key={blur}
            className={`absolute inset-0 ${FADE}`}
            style={{ backdropFilter: `blur(${blur}px)`, WebkitBackdropFilter: `blur(${blur}px)`, maskImage: image, WebkitMaskImage: image }}
          />
        )
      })}
      <span className={`absolute inset-0 bg-linear-to-t from-background/75 via-background/40 via-50% to-transparent ${FADE}`} />
      <span
        className={`relative min-w-0 translate-y-1.5 truncate px-5 pb-3.5 text-[15px] font-medium tracking-tight text-foreground group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:translate-y-0 ${FADE}`}
      >
        {name}
      </span>
    </span>
  )
}
