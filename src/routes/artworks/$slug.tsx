import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { ArtworkImage } from '#/components/ArtworkImage'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { ToScale } from '#/components/ToScale'
import { formatSize, pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const artworkCalled = (slug: string) =>
  convexQuery(api.artworks.bySlug, { slug })

export const Route = createFileRoute('/artworks/$slug')({
  loader: async ({ context, params }) => {
    const page = await context.queryClient.ensureQueryData(
      artworkCalled(params.slug),
    )
    if (!page) throw notFound()
    return page
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { artwork, description } = loaderData
    const title = `${artwork.title} by ${artwork.artist.name}`
    return {
      meta: [
        { title: pageTitle(title) },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:image', content: artwork.image.url },
      ],
    }
  },
  component: ArtworkPage,
})

function ArtworkPage() {
  const { slug } = Route.useParams()
  const { data } = useSuspenseQuery(artworkCalled(slug))
  // It can be taken down while someone is looking at it.
  if (!data) return <NotFound />

  const { artwork, description, materials, moreByArtist } = data
  return (
    <main>
      <div className="bg-plaster px-5 py-8 sm:px-8 sm:py-14">
        <ArtworkImage
          image={artwork.image}
          eager
          className="mx-auto h-auto max-h-[80svh] w-auto max-w-full shadow-hung"
        />
      </div>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="text-4xl leading-[1.05] font-bold text-balance sm:text-5xl">
            {artwork.title}
          </h1>
          <p className="mt-3 text-xl">
            <Link
              to="/artists/$slug"
              params={{ slug: artwork.artist.slug }}
              className="font-semibold underline underline-offset-4"
            >
              {artwork.artist.name}
            </Link>
            , {artwork.year}
          </p>
          <p className="mt-6 max-w-prose text-lg">{description}</p>
          <p className="mt-6 text-quiet">
            {materials}
            <br />
            {formatSize(artwork)}
          </p>
          <div className="mt-8 border-t border-line pt-6">
            <p className="text-3xl font-semibold">
              <SaleStatus artwork={artwork} />
            </p>
            {artwork.availability === 'available' && (
              <p className="mt-2 text-quiet">Online checkout isn’t open yet.</p>
            )}
          </div>
        </div>
        <ToScale artwork={artwork} />
      </div>

      {moreByArtist.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-28">
          <h2 className="mb-8 text-3xl font-bold">
            More by {artwork.artist.name}
          </h2>
          <ArtworkGrid artworks={moreByArtist} showArtist={false} />
        </section>
      )}
    </main>
  )
}
