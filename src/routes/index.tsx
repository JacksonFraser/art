import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { ArtworkImage } from '#/components/ArtworkImage'
import { SaleStatus } from '#/components/SaleStatus'
import { startOf } from '#/lib/pages'
import { api } from '#convex/_generated/api'

const latest = convexQuery(api.artworks.list, startOf(7))

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(latest),
  component: Home,
})

function Home() {
  const { data } = useSuspenseQuery(latest)
  const [lead, ...rest] = data.page

  return (
    <main className="page">
      <h1 className="pt-10 pb-8 text-[clamp(2.25rem,6.2vw,5.5rem)] leading-none sm:pt-16 sm:pb-14">
        Original work, straight from the artist
      </h1>
      {lead ? (
        <>
          <figure>
            <Link to="/artworks/$slug" params={{ slug: lead.slug }}>
              <ArtworkImage
                image={lead.image}
                eager
                className="h-auto max-h-[85svh] w-full object-contain object-left"
              />
            </Link>
            <figcaption className="mt-4 flex flex-wrap gap-x-6">
              <Link
                to="/artworks/$slug"
                params={{ slug: lead.slug }}
                className="font-medium underline-offset-4 hover:underline"
              >
                {lead.title}
              </Link>
              <span className="text-grey">{lead.artist.name}</span>
              <SaleStatus artwork={lead} />
            </figcaption>
          </figure>

          <div className="mt-24 mb-10 flex items-baseline justify-between gap-4 sm:mt-40 sm:mb-14">
            <h2 className="text-3xl sm:text-4xl">New</h2>
            <Link to="/artworks" className="text-link">
              All artworks
            </Link>
          </div>
          <ArtworkGrid artworks={rest} />
        </>
      ) : (
        <p className="text-lg">The first artworks will hang here soon.</p>
      )}
    </main>
  )
}
