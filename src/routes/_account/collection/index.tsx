import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { ArtworkImage } from '#/components/ArtworkImage'
import { formatPrice } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/collection/')({
  component: YourCollection,
})

const standing = {
  awaitingPayment: 'Held for you, not paid yet',
  paid: 'Yours, not sent yet',
  sent: 'On its way to you',
  arrived: 'Yours',
  refundDue: 'Refund on its way',
  refunded: 'Refunded',
  expired: '',
  cancelled: '',
}

function YourCollection() {
  const orders = useQuery(api.collection.mine)
  if (!orders) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your collection</h1>
      {orders.length === 0 ? (
        <p className="mt-10 max-w-prose text-lg">
          Nothing here yet. Work you buy hangs here.{' '}
          <Link to="/artworks" className="text-link">
            Look around
          </Link>
        </p>
      ) : (
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-10 sm:gap-y-20 lg:grid-cols-3">
          {orders.map(({ id, status, amountCents, artwork }) => (
            <li key={id}>
              <Link to="/orders/$id" params={{ id }} className="group block">
                {artwork && (
                  <ArtworkImage
                    image={artwork.image}
                    className="aspect-square w-full object-contain object-bottom"
                  />
                )}
                <span className="mt-4 block leading-snug font-medium underline-offset-4 group-hover:underline">
                  {artwork?.title ?? 'An artwork that’s no longer here'}
                </span>
              </Link>
              {artwork && (
                <p className="leading-snug text-grey">{artwork.artist.name}</p>
              )}
              <p className="mt-1 leading-snug">
                {standing[status]}, {formatPrice(amountCents)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
