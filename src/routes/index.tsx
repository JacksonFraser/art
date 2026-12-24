import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { ArtworkImage } from '#/components/ArtworkImage'
import { SaleStatus } from '#/components/SaleStatus'
import type { Artwork } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const latest = convexQuery(api.artworks.list, { limit: 7 })

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(latest),
  component: Home,
})

function Home() {
  const { data } = useSuspenseQuery(latest)
  const [lead, ...rest] = data.artworks

  if (!lead) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
        <h1 className="text-4xl font-bold sm:text-6xl">
          The walls are bare for now
        </h1>
        <p className="mt-4 text-lg">The first artworks will hang here.</p>
      </main>
    )
  }

  return (
    <main>
      <LeadArtwork artwork={lead} />
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-24">
        <div className="mb-8 flex items-baseline justify-between gap-4">
          <h2 className="text-3xl font-bold sm:text-4xl">New on the walls</h2>
          <Link
            to="/artworks"
            className="shrink-0 text-lg font-semibold underline underline-offset-4"
          >
            All artworks
          </Link>
        </div>
        <ArtworkGrid artworks={rest} />
      </section>
    </main>
  )
}

function LeadArtwork({ artwork }: { artwork: Artwork }) {
  return (
    <section className="bg-wall text-paper">
      <div className="mx-auto grid max-w-6xl items-end gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14">
        <Link to="/artworks/$slug" params={{ slug: artwork.slug }}>
          <ArtworkImage
            image={artwork.image}
            eager
            className="mx-auto h-auto max-h-[70svh] w-auto max-w-full shadow-hung"
          />
        </Link>
        <div>
          <h1 className="text-4xl leading-[1.05] font-bold text-balance sm:text-5xl lg:text-[2.75rem]">
            Original work, straight from the artist
          </h1>
          <div className="mt-8 bg-paper p-5 text-ink shadow-md">
            <Link
              to="/artworks/$slug"
              params={{ slug: artwork.slug }}
              className="text-xl leading-snug font-semibold underline-offset-4 hover:underline"
            >
              {artwork.title}
            </Link>
            <p>
              {artwork.artist.name}, {artwork.year}
            </p>
            <p className="mt-3">
              <SaleStatus artwork={artwork} />
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
