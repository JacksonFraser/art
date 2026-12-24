import { Link } from '@tanstack/react-router'
import type { Artwork } from '#/lib/gallery'
import { ArtworkImage } from './ArtworkImage'
import { SaleStatus } from './SaleStatus'

/**
 * Rows of equal height that fill the width without cropping anything: each
 * artwork grows in proportion to its own shape.
 */
export function ArtworkGrid({
  artworks,
  showArtist = true,
}: {
  artworks: Artwork[]
  showArtist?: boolean
}) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-10 [--row:9.5rem] sm:gap-x-8 sm:gap-y-14 sm:[--row:17rem]">
      {artworks.map((artwork) => {
        const shape = artwork.image.width / artwork.image.height
        return (
          <li
            key={artwork.slug}
            style={{ flexGrow: shape, flexBasis: `calc(${shape} * var(--row))` }}
          >
            <Link
              to="/artworks/$slug"
              params={{ slug: artwork.slug }}
              className="group block"
            >
              <ArtworkImage
                image={artwork.image}
                className="h-auto w-full transition-opacity group-hover:opacity-90"
              />
              <span className="mt-3 block text-lg leading-snug font-semibold underline-offset-4 group-hover:underline">
                {artwork.title}
              </span>
            </Link>
            {showArtist && <p>{artwork.artist.name}</p>}
            <p className="mt-1">
              <SaleStatus artwork={artwork} />
            </p>
          </li>
        )
      })}
      {/* Takes up the slack so a short last row isn't blown up. */}
      <li aria-hidden className="h-0 grow-[4] basis-0" />
    </ul>
  )
}
