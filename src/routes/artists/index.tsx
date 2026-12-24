import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArtworkImage } from '#/components/ArtworkImage'
import { pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const artists = convexQuery(api.artists.list, {})

export const Route = createFileRoute('/artists/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(artists),
  head: () => ({ meta: [{ title: pageTitle('Artists') }] }),
  component: Artists,
})

function Artists() {
  const { data } = useSuspenseQuery(artists)
  return (
    <main className="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">
      <h1 className="text-4xl font-bold sm:text-5xl">Artists</h1>
      <ul className="mt-8">
        {data.map((artist) => (
          <li
            key={artist.slug}
            className="grid gap-6 border-t border-line py-8 sm:py-10 lg:grid-cols-2 lg:gap-12"
          >
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">
                <Link
                  to="/artists/$slug"
                  params={{ slug: artist.slug }}
                  className="underline-offset-4 hover:underline"
                >
                  {artist.name}
                </Link>
              </h2>
              {artist.location && (
                <p className="mt-1 text-quiet">{artist.location}</p>
              )}
              <p className="mt-3 max-w-prose text-lg">{artist.bio}</p>
            </div>
            <div className="flex h-32 items-end gap-4 sm:h-44">
              {artist.latest.map((artwork) => (
                <Link
                  key={artwork.slug}
                  to="/artworks/$slug"
                  params={{ slug: artwork.slug }}
                  className="h-full min-w-0"
                >
                  <ArtworkImage
                    image={artwork.image}
                    className="size-full object-contain object-bottom"
                  />
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
