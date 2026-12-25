import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { useAction } from 'convex/react'
import { DetailsForm } from '#/components/account/DetailsForm'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { pageTitle } from '#/lib/gallery'
import {
  ActionButton,
  Box,
  ButtonLink,
  Link,
  Mat,
  Page,
  Split,
  Stack,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'

const buyingIsOpen = convexQuery(api.orders.buyingIsOpen, {})
const artworkCalled = (slug: string) =>
  convexQuery(api.artworks.bySlug, { slug })

export const Route = createFileRoute('/_account/buy/$slug')({
  loader: async ({ context, params }) => {
    const [page] = await Promise.all([
      context.queryClient.ensureQueryData(artworkCalled(params.slug)),
      context.queryClient.ensureQueryData(buyingIsOpen),
    ])
    if (!page) throw notFound()
    return page
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: pageTitle(`Buy ${loaderData?.artwork.title ?? 'an artwork'}`) },
    ],
  }),
  component: Buy,
})

function Buy() {
  const { slug } = Route.useParams()
  const { data: page } = useSuspenseQuery(artworkCalled(slug))
  const { data: isOpen } = useSuspenseQuery(buyingIsOpen)
  if (!page) return <NotFound />

  const { artwork, canBuy } = page
  return (
    <Page
      title={`Buy ${artwork.title}`}
      lead={
        <Link to="/artists/$slug" params={{ slug: artwork.artist.slug }}>
          {artwork.artist.name}
        </Link>
      }
    >
      <Split>
        <Mat picture={artwork.image} eager />
        <Stack sx={{ gap: 3, alignItems: 'flex-start' }}>
          <Typography component="div" variant="h2">
            <SaleStatus artwork={artwork} />
          </Typography>
          {canBuy ? (
            <Checkout slug={slug} artistSlug={artwork.artist.slug} />
          ) : (
            <>
              <Typography>
                {isOpen
                  ? 'It can’t be bought right now.'
                  : 'Buying online isn’t open yet.'}
              </Typography>
              <ButtonLink to="/artworks">See other artworks</ButtonLink>
            </>
          )}
        </Stack>
      </Split>
    </Page>
  )
}

/** Buying takes a patron, so this first gets whoever is here to be one. */
function Checkout({ slug, artistSlug }: { slug: string; artistSlug: string }) {
  const me = useMe()
  const checkout = useAction(api.payments.checkout)

  if (me === undefined) return null
  if (me === null) {
    return (
      <>
        <Typography>Sign in as a patron to buy this.</Typography>
        <GoogleButton returnTo={`/buy/${encodeURIComponent(slug)}`} />
        <GoogleProblem />
      </>
    )
  }
  if (me.artist?.slug === artistSlug) {
    return <Typography>This one is your own work.</Typography>
  }
  if (!me.patron) {
    return (
      <>
        <Typography variant="h3">Register as a patron to buy this</Typography>
        <DetailsForm details={{ email: me.email }} />
      </>
    )
  }

  return (
    <>
      <Typography>
        Buying as {me.patron.name}, {me.patron.email}.{' '}
        <Link to="/collection/details">Change</Link>
      </Typography>
      <ActionButton
        size="large"
        onAction={async () => window.location.assign(await checkout({ slug }))}
      >
        Continue to payment
      </ActionButton>
      <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary', '& > li': { mt: 0.75 } }}>
        <li>It’s held for you for 30 minutes while you pay.</li>
        <li>The price includes delivery to an address in Australia.</li>
        <li>The gallery only pays the artist once it has arrived.</li>
      </Box>
    </>
  )
}
