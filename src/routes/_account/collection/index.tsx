import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { ArtworkCard } from '#/components/ArtworkCard'
import { formatPrice } from '#/lib/gallery'
import { ButtonLink, Cards, Empty, PageTitle } from '#/ui'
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
      <PageTitle title="Your collection" />
      {orders.length === 0 ? (
        <Empty action={<ButtonLink to="/artworks">Look around</ButtonLink>}>
          Nothing here yet. Work you buy hangs here.
        </Empty>
      ) : (
        <Cards>
          {orders.map(({ id, status, amountCents, artwork }) => (
            <ArtworkCard
              key={id}
              link={{ to: '/orders/$id', params: { id } }}
              picture={artwork?.image}
              title={artwork?.title ?? 'An artwork that’s no longer here'}
            >
              <div>{artwork?.artist.name}</div>
              {standing[status]}, {formatPrice(amountCents)}
            </ArtworkCard>
          ))}
        </Cards>
      )}
    </>
  )
}
