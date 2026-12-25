import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useAction } from 'convex/react'
import { DetailsForm } from '#/components/account/DetailsForm'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { ArtworkImage } from '#/components/ArtworkImage'
import { Problem } from '#/components/Field'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { pageTitle } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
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
    <main className="page grid gap-12 pt-10 sm:pt-16 lg:grid-cols-2 lg:gap-24">
      <div>
        <h1 className="text-4xl leading-none sm:text-6xl">
          Buy {artwork.title}
        </h1>
        <p className="mt-4 text-lg">
          <Link
            to="/artists/$slug"
            params={{ slug: artwork.artist.slug }}
            className="text-link"
          >
            {artwork.artist.name}
          </Link>
        </p>
        <p className="mt-8 text-2xl">
          <SaleStatus artwork={artwork} />
        </p>

        {canBuy ? (
          <div className="mt-10">
            <Checkout slug={slug} artistSlug={artwork.artist.slug} />
          </div>
        ) : (
          <p className="mt-6">
            {isOpen
              ? 'It can’t be bought right now.'
              : 'Buying online isn’t open yet.'}{' '}
            <Link to="/artworks" className="text-link">
              See other artworks
            </Link>
          </p>
        )}
      </div>
      <ArtworkImage
        image={artwork.image}
        eager
        className="order-first h-auto max-h-[70svh] w-auto max-w-full lg:order-none"
      />
    </main>
  )
}

/** Buying takes a patron, so this first gets whoever is here to be one. */
function Checkout({ slug, artistSlug }: { slug: string; artistSlug: string }) {
  const me = useMe()
  const checkout = useAction(api.payments.checkout)
  const { busy, problem, submit } = useSubmit()

  if (me === undefined) return <p className="text-grey">Opening…</p>
  if (me === null) {
    return (
      <>
        <p className="mb-6 max-w-prose text-lg">
          Sign in as a patron to buy this.
        </p>
        <GoogleButton returnTo={`/buy/${encodeURIComponent(slug)}`} />
        <GoogleProblem />
      </>
    )
  }
  if (me.artist?.slug === artistSlug) {
    return <p className="text-lg">This one is your own work.</p>
  }
  if (!me.patron) {
    return (
      <>
        <h2 className="text-2xl">Register as a patron to buy this</h2>
        <DetailsForm details={{ email: me.email }} />
      </>
    )
  }

  return (
    <div className="grid max-w-xl gap-6">
      <p>
        Buying as {me.patron.name}, {me.patron.email}.{' '}
        <Link to="/collection/details" className="text-link">
          Change
        </Link>
      </p>
      <Problem>{problem}</Problem>
      <button
        type="button"
        disabled={busy}
        className="button justify-self-start"
        onClick={() =>
          submit(async () => {
            window.location.assign(await checkout({ slug }))
          })
        }
      >
        {busy ? 'Opening…' : 'Continue to payment'}
      </button>
      <ul className="grid gap-2 text-grey">
        <li>It’s held for you for 30 minutes while you pay.</li>
        <li>The price includes delivery to an address in Australia.</li>
        <li>The gallery only pays the artist once it has arrived.</li>
      </ul>
    </div>
  )
}
