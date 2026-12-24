import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { NotFound } from '#/components/NotFound'
import { pageTitle } from '#/lib/gallery'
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
    <main className="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">
      <h1 className="text-4xl leading-[1.05] font-bold sm:text-6xl">
        {artist.name}
      </h1>
      {artist.location && <p className="mt-2 text-quiet">{artist.location}</p>}
      <p className="mt-5 mb-12 max-w-prose text-xl">{artist.bio}</p>
      <ArtworkGrid artworks={artist.artworks} showArtist={false} />
    </main>
  )
}
