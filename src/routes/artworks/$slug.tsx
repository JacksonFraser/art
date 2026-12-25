import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkCard'
import { Auction } from '#/components/auction/Auction'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { ToScale } from '#/components/ToScale'
import { formatSize, pageTitle } from '#/lib/gallery'
import {
  ButtonLink,
  Container,
  Facts,
  Link,
  Mat,
  Muted,
  Section,
  Split,
  Stack,
  Typography,
} from '#/ui'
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
    <Container component="main" sx={{ py: { xs: 3, sm: 5 } }}>
      <Split>
        <Mat picture={artwork.image} eager />
        <Stack sx={{ gap: 4, py: { md: 5 } }}>
          <div>
            <Typography variant="h1">{artwork.title}</Typography>
            <Typography variant="subtitle1" sx={{ mt: 2 }}>
              <Link to="/artists/$slug" params={{ slug: artwork.artist.slug }}>
                {artwork.artist.name}
              </Link>
            </Typography>
          </div>
          <Stack sx={{ gap: 2 }}>
            <Typography component="div" variant="h2">
              <SaleStatus artwork={artwork} />
            </Typography>
            {artwork.auction && (
              <Auction
                artwork={artwork}
                auction={artwork.auction}
                cardSaved={card === 'saved'}
              />
            )}
            {artwork.availability === 'available' &&
              (canBuy ? (
                <ButtonLink
                  to="/buy/$slug"
                  params={{ slug: artwork.slug }}
                  size="large"
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Buy
                </ButtonLink>
              ) : (
                <Muted>
                  {isOpen
                    ? 'It can be bought once the artist has set up payments.'
                    : 'Buying online isn’t open yet.'}
                </Muted>
              ))}
          </Stack>
          <Typography variant="subtitle1">{description}</Typography>
          <Facts
            of={{
              Year: artwork.year,
              'Made of': materials,
              Size: formatSize(artwork),
            }}
          />
        </Stack>
      </Split>
      <Section title="On the wall" lead="Beside someone 170 cm tall.">
        <ToScale artwork={artwork} />
      </Section>
      {moreByArtist.length > 0 && (
        <Section title={`More by ${artwork.artist.name}`}>
          <ArtworkGrid artworks={moreByArtist} showArtist={false} />
        </Section>
      )}
    </Container>
  )
}
