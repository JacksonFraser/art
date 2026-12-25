import type { LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Artwork } from '#/lib/gallery'
import { Cards, Link, Mat, Typography } from '#/ui'
import type { Picture } from '#/ui'
import { SaleStatus } from './SaleStatus'

/** One artwork in a grid, whoever's looking at it and wherever it leads. */
export function ArtworkCard({
  link,
  picture,
  title,
  children,
}: {
  link: Pick<LinkProps, 'to' | 'params'>
  picture: Picture | null | undefined
  title: string
  /** What's worth saying about it here. */
  children: ReactNode
}) {
  return (
    <li>
      <Link
        {...link}
        underline="none"
        sx={{ display: 'block', borderRadius: 1, '&:hover h3': { textDecoration: 'underline' } }}
      >
        <Mat picture={picture} />
        <Typography
          component="h3"
          variant="subtitle2"
          sx={{ mt: 1.75, textUnderlineOffset: 4 }}
        >
          {title}
        </Typography>
      </Link>
      <Typography component="div" variant="body2" color="textSecondary">
        {children}
      </Typography>
    </li>
  )
}

/** Artworks on show. */
export function ArtworkGrid({
  artworks,
  showArtist = true,
}: {
  artworks: Artwork[]
  showArtist?: boolean
}) {
  return (
    <Cards>
      {artworks.map((artwork) => (
        <ArtworkCard
          key={artwork.slug}
          link={{ to: '/artworks/$slug', params: { slug: artwork.slug } }}
          picture={artwork.image}
          title={artwork.title}
        >
          {showArtist && artwork.artist.name}
          <SaleStatus artwork={artwork} />
        </ArtworkCard>
      ))}
    </Cards>
  )
}
