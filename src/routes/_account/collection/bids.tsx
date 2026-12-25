import { createFileRoute } from '@tanstack/react-router'
import { useAction, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { CardForm } from '#/components/auction/CardForm'
import { useSavedCard } from '#/components/auction/useSavedCard'
import { formatMoment, formatPrice } from '#/lib/gallery'
import {
  Button,
  ButtonLink,
  ConfirmButton,
  Empty,
  Inline,
  Link,
  Muted,
  PageTitle,
  Row,
  Rows,
  Section,
  Typography,
} from '#/ui'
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
      <PageTitle title="Your bids" />
      {bids.length === 0 ? (
        <Empty
          action={
            <ButtonLink to="/artworks" search={{ auction: true }}>
              See the auctions
            </ButtonLink>
          }
        >
          You haven’t bid on anything yet.
        </Empty>
      ) : (
        <Rows>
          {bids.map((bid) => (
            <BidRow key={bid.id} bid={bid} />
          ))}
        </Rows>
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
    <Row
      picture={artwork?.image.url}
      title={
        artwork ? (
          <Link to="/artworks/$slug" params={{ slug: artwork.slug }}>
            {artwork.title}
          </Link>
        ) : (
          'An artwork that’s no longer here'
        )
      }
    >
      <Typography>{standing(bid)}</Typography>
      <Muted>
        Your bid was {formatPrice(bid.bidCents)}
      </Muted>
    </Row>
  )
}

/** The card they bid with, and a way to change or remove it. */
function Card({ patron }: { patron: NonNullable<Me['patron']> }) {
  const remove = useAction(api.cards.remove)
  const [changing, setChanging] = useState(false)
  const { card } = patron

  return (
    <Section
      title="Your card"
      lead={
        card
          ? `When you win something, the card ending in ${card.last4} is charged.`
          : 'Save a card to bid with. It’s only charged when you win something.'
      }
    >
      {changing ? (
        <CardForm patron={patron} />
      ) : (
        <Inline>
          <Button variant="outlined" onClick={() => setChanging(true)}>
            {card ? 'Change it' : 'Save a card'}
          </Button>
          {card && (
            <ConfirmButton
              label="Remove it"
              question="You’ll need a new one to bid again."
              confirm="Remove it"
              onConfirm={() => remove()}
            />
          )}
        </Inline>
      )}
    </Section>
  )
}
