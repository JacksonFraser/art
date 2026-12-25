import { Link } from '@tanstack/react-router'
import type { Artwork } from '#/lib/gallery'
import { ArtworkImage } from './ArtworkImage'
import { SaleStatus } from './SaleStatus'

/** Even columns, uncropped pictures, and every caption on the same line. */
export function ArtworkGrid({
  artworks,
  showArtist = true,
}: {
  artworks: Artwork[]
  showArtist?: boolean
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-10 sm:gap-y-20 lg:grid-cols-3">
      {artworks.map((artwork) => (
        <li key={artwork.slug}>
          <Link
            to="/artworks/$slug"
            params={{ slug: artwork.slug }}
            className="group block"
          >
            <ArtworkImage
              image={artwork.image}
              className="aspect-square w-full object-contain object-bottom"
            />
            <span className="mt-4 block leading-snug font-medium underline-offset-4 group-hover:underline">
              {artwork.title}
            </span>
          </Link>
          {showArtist && (
            <p className="leading-snug text-grey">{artwork.artist.name}</p>
          )}
          <p className="mt-1 leading-snug">
            <SaleStatus artwork={artwork} />
          </p>
        </li>
      ))}
    </ul>
  )
}
