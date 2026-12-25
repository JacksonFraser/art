import { Link, createFileRoute } from '@tanstack/react-router'
import { useAction, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { ArtworkImage } from '#/components/ArtworkImage'
import { CardForm } from '#/components/auction/CardForm'
import { useSavedCard } from '#/components/auction/useSavedCard'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Problem } from '#/components/Field'
import { formatMoment, formatPrice } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

type Bid = FunctionReturnType<typeof api.auctions.mine>[number]

export const Route = createFileRoute('/_account/collection/bids')({
  validateSearch: ({ card }: Record<string, unknown>): { card?: 'saved' } =>
    card === 'saved' ? { card } : {},
  component: YourBids,
})

function YourBids() {
  const me = useMe()
  const bids = useQuery(api.auctions.mine)
  const { card } = Route.useSearch()
  useSavedCard(card === 'saved')
  if (!me?.patron || !bids) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your bids</h1>
      {bids.length === 0 ? (
        <p className="mt-10 max-w-prose text-lg">
          You haven’t bid on anything yet.{' '}
          <Link to="/artworks" search={{ auction: true }} className="text-link">
            See the auctions
          </Link>
        </p>
      ) : (
        <ul className="mt-12">
          {bids.map((bid) => (
            <BidRow key={bid.id} bid={bid} />
          ))}
        </ul>
      )}
      <Card patron={me.patron} />
    </>
  )
}

function standing({ status, leading, endsAt, topCents }: Bid) {
  if (status === 'running') {
    return leading
      ? `You’re the highest bidder. It ends ${formatMoment(endsAt)}.`
      : `Someone has bid ${formatPrice(topCents)}. It ends ${formatMoment(endsAt)}.`
  }
  if (status === 'won' && leading) return 'You won it. It’s in your collection.'
  if (status === 'won') return `It went for ${formatPrice(topCents)}.`
  if (status === 'unpaid' && leading) return 'You won it, but it wasn’t paid for.'
  if (status === 'stopped') return 'The auction was stopped, so nobody bought it.'
  return 'It didn’t sell.'
}

function BidRow({ bid }: { bid: Bid }) {
  const { artwork } = bid
  return (
    <li className="grid gap-6 border-t border-hairline py-8 sm:grid-cols-[10rem_1fr]">
      {artwork && (
        <ArtworkImage
          image={artwork.image}
          className="max-h-40 max-w-40 object-contain object-left-top"
        />
      )}
      <div>
        <h2 className="text-2xl">
          {artwork ? (
            <Link
              to="/artworks/$slug"
              params={{ slug: artwork.slug }}
              className="text-link"
            >
              {artwork.title}
            </Link>
          ) : (
            'An artwork that’s no longer here'
          )}
        </h2>
        <p className="mt-2">{standing(bid)}</p>
        <p className="mt-1 text-grey">Your bid was {formatPrice(bid.bidCents)}</p>
      </div>
    </li>
  )
}

/** The card they bid with, and a way to change or remove it. */
function Card({ patron }: { patron: NonNullable<Me['patron']> }) {
  const remove = useAction(api.cards.remove)
  const { busy, problem, submit } = useSubmit()
  const [changing, setChanging] = useState(false)
  const { card } = patron

  return (
    <section className="mt-16">
      <h2 className="text-2xl">Your card</h2>
      <p className="mt-4 max-w-prose">
        {card
          ? `When you win something, the card ending in ${card.last4} is charged.`
          : 'Save a card to bid with. It’s only charged when you win something.'}
      </p>
      {changing ? (
        <CardForm patron={patron} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-x-6">
          <button
            type="button"
            onClick={() => setChanging(true)}
            className="text-link cursor-pointer"
          >
            {card ? 'Change it' : 'Save a card'}
          </button>
          {card && (
            <ConfirmButton
              label="Remove it"
              question="You’ll need a new one to bid again."
              confirm="Remove it"
              disabled={busy}
              onConfirm={() => submit(() => remove())}
            />
          )}
        </div>
      )}
      <Problem>{problem}</Problem>
    </section>
  )
}
