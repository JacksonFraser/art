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
    <main className="page pt-10 sm:pt-16">
      <h1 className="text-4xl leading-none sm:text-6xl">Artists</h1>
      {data.length === 0 && (
        <p className="py-10 text-lg">
          Nobody is on show yet.{' '}
          <Link to="/studio" className="text-link">
            Be the first
          </Link>
        </p>
      )}
      <ul className="mt-10 sm:mt-16">
        {data.map((artist) => (
          <li
            key={artist.slug}
            className="grid gap-8 border-t border-hairline py-10 sm:py-14 lg:grid-cols-2 lg:gap-24"
          >
            <div>
              <h2 className="text-2xl sm:text-3xl">
                <Link
                  to="/artists/$slug"
                  params={{ slug: artist.slug }}
                  className="underline-offset-4 hover:underline"
                >
                  {artist.name}
                </Link>
              </h2>
              {artist.location && (
                <p className="mt-1 text-grey">{artist.location}</p>
              )}
              <p className="mt-4 max-w-prose">{artist.bio}</p>
            </div>
            <div className="flex h-32 items-end gap-5 sm:h-48">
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
