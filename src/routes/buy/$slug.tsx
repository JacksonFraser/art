import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
} from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { ArtworkImage } from '#/components/ArtworkImage'
import { Field, Problem } from '#/components/Field'
import { NotFound } from '#/components/NotFound'
import { SaleStatus } from '#/components/SaleStatus'
import { pageTitle } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

const buyingIsOpen = convexQuery(api.orders.buyingIsOpen, {})
const artworkCalled = (slug: string) =>
  convexQuery(api.artworks.bySlug, { slug })

export const Route = createFileRoute('/buy/$slug')({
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
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: Buy,
})

function Buy() {
  const { slug } = Route.useParams()
  const { data: page } = useSuspenseQuery(artworkCalled(slug))
  const { data: canBuy } = useSuspenseQuery(buyingIsOpen)
  const start = useMutation(api.orders.start)
  const navigate = useNavigate()
  const { busy, problem, submit } = useSubmit()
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
          <form
            className="mt-10 grid max-w-xl gap-8"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              void submit(async () => {
                const id = await start({
                  slug,
                  buyerName: String(form.get('name')),
                  buyerEmail: String(form.get('email')),
                })
                await navigate({ to: '/orders/$id', params: { id } })
              })
            }}
          >
            <Field label="Name" name="name" required autoComplete="name" />
            <Field
              label="Email"
              name="email"
              type="email"
              required
              autoComplete="email"
              hint="For your receipt, and so the artist can arrange delivery."
            />
            <Problem>{problem}</Problem>
            <button disabled={busy} className="button justify-self-start">
              Continue to payment
            </button>
            <p className="text-sm text-grey">
              It’s held for you for 30 minutes while you pay.
            </p>
          </form>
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
