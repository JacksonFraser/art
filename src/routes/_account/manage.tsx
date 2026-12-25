import { createFileRoute } from '@tanstack/react-router'
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { formatDate, formatPrice, onSale, pageTitle } from '#/lib/gallery'
import {
  ActionButton,
  Cards,
  ConfirmButton,
  EmailLink,
  Empty,
  Inline,
  Link,
  Mat,
  Muted,
  Notice,
  Page,
  PageTitle,
  Row,
  Rows,
  Section,
  ShowMore,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'

type Artist = FunctionReturnType<typeof api.moderation.everyone>['page'][number]
type OpenOrder = FunctionReturnType<typeof api.moderation.openOrders>[number]

const PAGE = 10

export const Route = createFileRoute('/_account/manage')({
  head: () => ({ meta: [{ title: pageTitle('Manage the gallery') }] }),
  component: Manage,
})

/** Open to the gallery's own addresses, whatever they've registered as. */
function Manage() {
  const me = useMe()
  if (me === undefined) return <Opening />
  if (me === null) {
    return (
      <Page title="Manage the gallery">
        <GoogleButton returnTo="/manage" />
      </Page>
    )
  }
  return (
    <AccountPage me={me}>
      {me.isAdmin ? (
        <>
          <PageTitle title="Manage the gallery" />
          <Orders />
          <Artists />
        </>
      ) : (
        <Empty>Only the gallery can open this page.</Empty>
      )}
    </AccountPage>
  )
}

function Orders() {
  const orders = useQuery(api.moderation.openOrders)
  if (!orders?.length) return null
  const held = orders.reduce((sum, order) => sum + order.amountCents, 0)

  return (
    <Section
      title="Orders"
      lead={`The gallery holds the money for each of these until it arrives. Leave at least ${formatPrice(held)} in Stripe to pay the artists or refund the buyers.`}
    >
      <Rows>
        {orders.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </Rows>
    </Section>
  )
}

const standing: Partial<Record<OpenOrder['status'], string>> = {
  paid: 'Not sent yet',
  sent: 'On its way',
  arrived: 'Arrived, artist not paid yet',
  refundDue: 'Refund on its way',
}

function OrderRow({ order }: { order: OpenOrder }) {
  const refund = useMutation(api.moderation.refundOrder)
  const clearProblem = useMutation(api.moderation.clearProblem)
  const { id, status, buyer } = order
  const canRefund = (status === 'paid' || status === 'sent') && !order.disputed

  return (
    <Row title={`${order.title} by ${order.artist}`}>
      <Typography>
        {standing[status]}, {formatPrice(order.amountCents)}
        {order.paidAt && `, paid on ${formatDate(order.paidAt)}`}
      </Typography>
      <Muted>
        {buyer.name}, <EmailLink to={buyer.email} />
      </Muted>
      {order.disputed && (
        <Notice>
          The buyer’s bank has questioned this payment. Answer it in Stripe.
          Nobody is paid until it’s decided.
        </Notice>
      )}
      {order.problem && <Notice>The buyer says: “{order.problem}”</Notice>}
      {canRefund && (
        <Inline sx={{ mt: 1 }}>
          {order.problem && (
            <ConfirmButton
              variant="outlined"
              label="It’s settled"
              question="The order carries on, and the artist gets paid once it has arrived."
              confirm="Carry on"
              keep="Not yet"
              onConfirm={() => clearProblem({ id })}
            />
          )}
          <ConfirmButton
            variant="outlined"
            label="Refund"
            question={`Give ${buyer.name} back ${formatPrice(order.amountCents)}? This can’t be undone.`}
            confirm="Refund it"
            onConfirm={() => refund({ id })}
          />
        </Inline>
      )}
    </Row>
  )
}

function Artists() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.moderation.everyone,
    {},
    { initialNumItems: PAGE },
  )
  if (status === 'LoadingFirstPage') return null

  return (
    <Section
      title="Artists"
      lead="Hiding can be undone, and a hidden artist can’t put anything back up. Removing is for good, though the same person could join again."
    >
      <Rows>
        {results.map((artist) => (
          <ArtistRow key={artist.id} artist={artist} />
        ))}
      </Rows>
      {status !== 'Exhausted' && (
        <ShowMore
          loading={status === 'LoadingMore'}
          onClick={() => loadMore(PAGE)}
        />
      )}
    </Section>
  )
}

function ArtistRow({ artist }: { artist: Artist }) {
  const setHidden = useMutation(api.moderation.setArtistHidden)
  const remove = useMutation(api.moderation.removeArtist)
  const { id, name, slug, hidden, email, artworks } = artist

  return (
    <Row
      title={
        hidden ? (
          `${name} (hidden)`
        ) : (
          <Link to="/artists/$slug" params={{ slug }}>
            {name}
          </Link>
        )
      }
      actions={
        <>
          <HideButton
            hidden={hidden}
            onToggle={() => setHidden({ id, hidden: !hidden })}
          />
          <ConfirmButton
            size="small"
            label="Remove"
            question={`Delete ${name} and all of their work for good?`}
            confirm="Delete everything"
            onConfirm={() => remove({ id })}
          />
        </>
      }
    >
      {email && <Muted>{email}</Muted>}
      {artworks.length > 0 && (
        <Cards most={6}>
          {artworks.map((artwork) => (
            <WorkTile key={artwork.id} artwork={artwork} />
          ))}
        </Cards>
      )}
    </Row>
  )
}

function WorkTile({ artwork }: { artwork: Artist['artworks'][number] }) {
  const setHidden = useMutation(api.moderation.setWorkHidden)
  const stopAuction = useMutation(api.moderation.stopAuction)
  const remove = useMutation(api.moderation.removeWork)
  const { id, title, hidden, published, availability, imageUrl } = artwork

  return (
    <li>
      <Mat picture={imageUrl ? { url: imageUrl, alt: '' } : null} faded={hidden} />
      <Typography variant="subtitle2" sx={{ mt: 1.5 }}>
        {title}
      </Typography>
      <Muted variant="body2">
        {hidden ? 'Hidden' : published ? onSale[availability] : 'Draft'}
      </Muted>
      <Inline sx={{ gap: 0, mx: -1.25 }}>
        <HideButton
          hidden={hidden}
          onToggle={() => setHidden({ id, hidden: !hidden })}
        />
        {availability === 'auction' && (
          <ConfirmButton
            size="small"
            label="Stop the auction"
            question="Every bid is dropped, and nobody is charged."
            confirm="Stop it"
            onConfirm={() => stopAuction({ artworkId: id })}
          />
        )}
        <ConfirmButton
          size="small"
          label="Remove"
          question={`Delete “${title}” for good?`}
          confirm="Delete it"
          onConfirm={() => remove({ id })}
        />
      </Inline>
    </li>
  )
}

const HideButton = ({
  hidden,
  onToggle,
}: {
  hidden: boolean
  onToggle: () => Promise<unknown>
}) => (
  <ActionButton size="small" variant="text" onAction={onToggle}>
    {hidden ? 'Show again' : 'Hide'}
  </ActionButton>
)
