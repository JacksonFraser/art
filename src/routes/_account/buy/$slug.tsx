import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
} from '@tanstack/react-router'
import { useMutation } from 'convex/react'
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
  const { data: canBuy } = useSuspenseQuery(buyingIsOpen)
  if (!page) return <NotFound />

  const { artwork } = page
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

        {canBuy && artwork.availability === 'available' ? (
          <div className="mt-10">
            <Checkout slug={slug} />
          </div>
        ) : (
          <p className="mt-6">
            {canBuy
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
function Checkout({ slug }: { slug: string }) {
  const me = useMe()
  const start = useMutation(api.orders.start)
  const navigate = useNavigate()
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
  if (me.artist) {
    return (
      <p className="max-w-prose border border-black p-4">
        You’re signed in as an artist, and artists only sell. To buy, sign out
        in{' '}
        <Link to="/studio" className="text-link">
          your studio
        </Link>{' '}
        and use another Google account.
      </p>
    )
  }
  if (!me.patron) {
    return (
      <>
        <h2 className="text-2xl">First, who’s buying?</h2>
        <p className="mt-3 max-w-prose text-grey">
          Saving makes this a patron’s account, which buys and can’t sell.
        </p>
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
            const id = await start({ slug })
            await navigate({ to: '/orders/$id', params: { id } })
          })
        }
      >
        Continue to payment
      </button>
      <p className="text-sm text-grey">
        It’s held for you for 30 minutes while you pay.
      </p>
    </div>
  )
}
