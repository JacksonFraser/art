import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Problem } from '#/components/Field'
import { ShowMore } from '#/components/ShowMore'
import { formatDate, formatPrice, onSale, pageTitle } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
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
      <main className="page pt-10 sm:pt-16">
        <h1 className="mb-10 text-4xl leading-none sm:text-6xl">
          Manage the gallery
        </h1>
        <GoogleButton returnTo="/manage" />
      </main>
    )
  }
  return (
    <AccountPage me={me}>
      {me.isAdmin ? (
        <>
          <h1 className="text-4xl leading-none sm:text-6xl">
            Manage the gallery
          </h1>
          <Orders />
          <Artists />
        </>
      ) : (
        <p>Only the gallery can open this page.</p>
      )}
    </AccountPage>
  )
}

function Orders() {
  const orders = useQuery(api.moderation.openOrders)
  if (!orders?.length) return null
  const held = orders.reduce((sum, order) => sum + order.amountCents, 0)

  return (
    <section className="mt-12">
      <h2 className="text-3xl">Orders</h2>
      <p className="mt-4 max-w-prose text-lg">
        The gallery holds the money for each of these until it arrives. Leave at
        least {formatPrice(held)} in Stripe to pay the artists or refund the
        buyers.
      </p>
      <ul className="mt-8">
        {orders.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </ul>
    </section>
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
  const { busy, problem, submit } = useSubmit()
  const { id, status, buyer } = order
  const canRefund = (status === 'paid' || status === 'sent') && !order.disputed

  return (
    <li className="grid gap-2 border-t border-hairline py-6">
      <h3 className="text-xl font-medium">
        {order.title} by {order.artist}
      </h3>
      <p>
        {standing[status]}, {formatPrice(order.amountCents)}
        {order.paidAt && `, paid on ${formatDate(order.paidAt)}`}
      </p>
      <p className="text-grey">
        {buyer.name},{' '}
        <a href={`mailto:${buyer.email}`} className="text-link">
          {buyer.email}
        </a>
      </p>
      {order.disputed && (
        <p className="border border-black p-4">
          The buyer’s bank has questioned this payment. Answer it in Stripe.
          Nobody is paid until it’s decided.
        </p>
      )}
      {order.problem && (
        <p className="border border-black p-4">
          The buyer says: “{order.problem}”
        </p>
      )}
      <div className="flex flex-wrap gap-x-6">
        {order.problem && canRefund && (
          <ConfirmButton
            label="It’s settled"
            question="The order carries on, and the artist gets paid once it has arrived."
            confirm="Carry on"
            keep="Not yet"
            disabled={busy}
            onConfirm={() => submit(() => clearProblem({ id }))}
          />
        )}
        {canRefund && (
          <ConfirmButton
            label="Refund"
            question={`Give ${buyer.name} back ${formatPrice(order.amountCents)}? This can’t be undone.`}
            confirm="Refund it"
            disabled={busy}
            onConfirm={() => submit(() => refund({ id }))}
          />
        )}
      </div>
      <Problem>{problem}</Problem>
    </li>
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
    <section className="mt-12">
      <h2 className="text-3xl">Artists</h2>
      <p className="mt-4 max-w-prose text-lg">
        Hiding can be undone, and a hidden artist can’t put anything back up.
        Removing is for good, though the same person could join again.
      </p>
      <ul className="mt-12">
        {results.map((artist) => (
          <ArtistRow key={artist.id} artist={artist} />
        ))}
      </ul>
      {status !== 'Exhausted' && (
        <ShowMore
          disabled={status === 'LoadingMore'}
          onClick={() => loadMore(PAGE)}
        />
      )}
    </section>
  )
}

function ArtistRow({ artist }: { artist: Artist }) {
  const setHidden = useMutation(api.moderation.setArtistHidden)
  const remove = useMutation(api.moderation.removeArtist)
  const { busy, problem, submit } = useSubmit()
  const { id, hidden } = artist

  return (
    <li className="border-t border-hairline py-10">
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <h3 className="text-2xl font-medium">
          {hidden ? (
            <span className="text-grey">{artist.name} (hidden)</span>
          ) : (
            <Link
              to="/artists/$slug"
              params={{ slug: artist.slug }}
              className="underline-offset-4 hover:underline"
            >
              {artist.name}
            </Link>
          )}
        </h3>
        {artist.email && <span className="text-grey">{artist.email}</span>}
        <span className="flex flex-wrap gap-x-6 sm:ml-auto">
          <button
            type="button"
            disabled={busy}
            onClick={() => submit(() => setHidden({ id, hidden: !hidden }))}
            className="text-link cursor-pointer"
          >
            {hidden ? 'Show again' : 'Hide'}
          </button>
          <ConfirmButton
            label="Remove"
            question={`Delete ${artist.name} and all of their work for good?`}
            confirm="Delete everything"
            disabled={busy}
            onConfirm={() => submit(() => remove({ id }))}
          />
        </span>
      </div>
      <Problem>{problem}</Problem>
      {artist.artworks.length > 0 && (
        <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-4 lg:grid-cols-6">
          {artist.artworks.map((artwork) => (
            <WorkTile key={artwork.id} artwork={artwork} />
          ))}
        </ul>
      )}
    </li>
  )
}

function WorkTile({ artwork }: { artwork: Artist['artworks'][number] }) {
  const setHidden = useMutation(api.moderation.setWorkHidden)
  const stopAuction = useMutation(api.moderation.stopAuction)
  const remove = useMutation(api.moderation.removeWork)
  const { busy, problem, submit } = useSubmit()
  const { id, hidden } = artwork

  return (
    <li className="text-sm">
      <img
        src={artwork.imageUrl ?? undefined}
        alt=""
        className={`aspect-square w-full object-contain object-bottom ${hidden ? 'opacity-30' : ''}`}
      />
      <p className="mt-3 font-medium">{artwork.title}</p>
      <p className="text-grey">
        {hidden
          ? 'Hidden'
          : artwork.published
            ? onSale[artwork.availability]
            : 'Draft'}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => submit(() => setHidden({ id, hidden: !hidden }))}
          className="text-link cursor-pointer"
        >
          {hidden ? 'Show again' : 'Hide'}
        </button>
        {artwork.availability === 'auction' && (
          <ConfirmButton
            label="Stop the auction"
            question="Every bid is dropped, and nobody is charged."
            confirm="Stop it"
            disabled={busy}
            onConfirm={() => submit(() => stopAuction({ artworkId: id }))}
          />
        )}
        <ConfirmButton
          label="Remove"
          question="Delete it for good?"
          confirm="Delete it"
          disabled={busy}
          onConfirm={() => submit(() => remove({ id }))}
        />
      </p>
      <Problem>{problem}</Problem>
    </li>
  )
}
