import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { ArtworkImage } from '#/components/ArtworkImage'
import { Auction } from '#/components/auction/Auction'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { ToScale } from '#/components/ToScale'
import { formatSize, pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const buyingIsOpen = convexQuery(api.orders.buyingIsOpen, {})
const artworkCalled = (slug: string) =>
  convexQuery(api.artworks.bySlug, { slug })

export const Route = createFileRoute('/artworks/$slug')({
  /** Stripe sends bidders back with `card` once they've saved one. */
  validateSearch: ({ card }: Record<string, unknown>): { card?: 'saved' } =>
    card === 'saved' ? { card } : {},
  loader: async ({ context, params }) => {
    const [page] = await Promise.all([
      context.queryClient.ensureQueryData(artworkCalled(params.slug)),
      context.queryClient.ensureQueryData(buyingIsOpen),
    ])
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
  const { card } = Route.useSearch()
  const { data } = useSuspenseQuery(artworkCalled(slug))
  const { data: isOpen } = useSuspenseQuery(buyingIsOpen)
  // It can be taken down while someone is looking at it.
  if (!data) return <NotFound />

  const { artwork, description, materials, canBuy, moreByArtist } = data
  return (
    <main className="page">
      <ArtworkImage
        image={artwork.image}
        eager
        className="mx-auto mt-4 h-auto max-h-[82svh] w-auto max-w-full sm:mt-8"
      />

      <div className="grid gap-16 pt-14 sm:pt-24 lg:grid-cols-2 lg:gap-24">
        <div>
          <h1 className="text-4xl leading-none sm:text-6xl">
            {artwork.title}
          </h1>
          <p className="mt-4 text-lg">
            <Link
              to="/artists/$slug"
              params={{ slug: artwork.artist.slug }}
              className="text-link"
            >
              {artwork.artist.name}
            </Link>
            , {artwork.year}
          </p>
          <p className="mt-8 max-w-prose text-lg">{description}</p>
          <p className="mt-8 text-grey">
            {materials}
            <br />
            {formatSize(artwork)}
          </p>
          <div className="mt-10">
            <p className="text-2xl">
              <SaleStatus artwork={artwork} />
            </p>
            {artwork.auction && (
              <Auction
                artwork={artwork}
                auction={artwork.auction}
                cardSaved={card === 'saved'}
              />
            )}
            {artwork.availability === 'available' &&
              (canBuy ? (
                <Link
                  to="/buy/$slug"
                  params={{ slug: artwork.slug }}
                  className="button mt-5 inline-block"
                >
                  Buy
                </Link>
              ) : (
                <p className="mt-1 text-grey">
                  {isOpen
                    ? 'It can be bought once the artist has set up payments.'
                    : 'Buying online isn’t open yet.'}
                </p>
              ))}
          </div>
        </div>
        <ToScale artwork={artwork} />
      </div>

      {moreByArtist.length > 0 && (
        <section className="pt-24 sm:pt-40">
          <h2 className="mb-10 text-3xl sm:mb-14 sm:text-4xl">
            More by {artwork.artist.name}
          </h2>
          <ArtworkGrid artworks={moreByArtist} showArtist={false} />
        </section>
      )}
    </main>
  )
}
