import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkCard'
import { NotFound } from '#/components/NotFound'
import { pageTitle } from '#/lib/gallery'
import { Box, Page } from '#/ui'
import { api } from '#convex/_generated/api'

const artistCalled = (slug: string) => convexQuery(api.artists.bySlug, { slug })

export const Route = createFileRoute('/artists/$slug')({
  loader: async ({ context, params }) => {
    const artist = await context.queryClient.ensureQueryData(
      artistCalled(params.slug),
    )
    if (!artist) throw notFound()
    return artist
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: pageTitle(loaderData.name) },
            { name: 'description', content: loaderData.bio },
          ],
        }
      : {},
  component: ArtistPage,
})

function ArtistPage() {
  const { slug } = Route.useParams()
  const { data: artist } = useSuspenseQuery(artistCalled(slug))
  if (!artist) return <NotFound />

  return (
    <Page
      title={artist.name}
      lead={
        <>
          {artist.location && <div>{artist.location}</div>}
          <Box sx={{ mt: 2, color: 'text.primary' }}>{artist.bio}</Box>
        </>
      }
    >
      <ArtworkGrid artworks={artist.artworks} showArtist={false} />
    </Page>
  )
}
