import type { Artwork } from '#/lib/gallery'

export function ArtworkImage({
  image,
  className,
  eager,
}: {
  image: Artwork['image']
  className?: string
  eager?: boolean
}) {
  return (
    <img
      src={image.url}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      className={className}
    />
  )
}
