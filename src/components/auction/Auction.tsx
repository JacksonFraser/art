import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import { DetailsForm } from '#/components/account/DetailsForm'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Field, Problem } from '#/components/Field'
import type { Artwork } from '#/lib/gallery'
import { formatMoment, formatPrice } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'
import { CardForm } from './CardForm'
import { Countdown } from './Countdown'
import { useSavedCard } from './useSavedCard'

type Standing = NonNullable<FunctionReturnType<typeof api.auctions.bySlug>>

/** Where the bidding is up to, and a way to join in. */
export function Auction({
  artwork,
  auction: { endsAt, bidCount },
  cardSaved,
}: {
  artwork: Artwork
  auction: NonNullable<Artwork['auction']>
  cardSaved: boolean
}) {
  const standing = useQuery(api.auctions.bySlug, { slug: artwork.slug })
  return (
    <div className="mt-2 grid max-w-xl gap-2">
      <p className="text-grey">
        {bidCount === 0
          ? 'No bids yet'
          : bidCount === 1
            ? '1 bid'
            : `${bidCount} bids`}
        {bidCount > 0 &&
          standing?.hasReserve &&
          (standing.reserveMet
            ? '. It has reached the artist’s lowest price.'
            : '. It hasn’t reached the artist’s lowest price yet.')}
      </p>
      <p>The auction ends {formatMoment(endsAt)}.</p>
      <p className="text-grey">
        A bid in the last five minutes adds five more.
      </p>
      <Countdown until={endsAt} />
      {standing && (
        <div className="mt-6">
          <JoinIn artwork={artwork} standing={standing} cardSaved={cardSaved} />
        </div>
      )}
    </div>
  )
}

/** Bidding takes a patron with a card, so this gets whoever is here to be one. */
function JoinIn({
  artwork: { slug, artist },
  standing,
  cardSaved,
}: {
  artwork: Artwork
  standing: Standing
  cardSaved: boolean
}) {
  const me = useMe()
  const [open, setOpen] = useState(false)
  useSavedCard(cardSaved && me?.patron?.card === undefined && me !== undefined)

  if (me === undefined) return null
  if (me?.artist?.slug === artist.slug) return <p>This one is your own work.</p>
  if (me?.patron?.card) return <BidForm slug={slug} standing={standing} />
  if (!open) {
    return (
      <button type="button" className="button" onClick={() => setOpen(true)}>
        Bid on it
      </button>
    )
  }
  if (me === null) {
    return (
      <>
        <p className="mb-6 text-lg">Sign in as a patron to bid on this.</p>
        <GoogleButton returnTo={`/artworks/${encodeURIComponent(slug)}`} />
        <GoogleProblem />
      </>
    )
  }
  if (!me.patron) {
    return (
      <>
        <h2 className="text-2xl">Register as a patron to bid</h2>
        <DetailsForm details={{ email: me.email }} />
      </>
    )
  }
  return (
    <>
      <h2 className="text-2xl">Before your first bid</h2>
      <CardForm patron={me.patron} slug={slug} />
    </>
  )
}

function BidForm({ slug, standing }: { slug: string; standing: Standing }) {
  const bid = useMutation(api.auctions.bid)
  const { busy, problem, submit } = useSubmit()
  const { lowestNextCents: lowest, leading, outbid, reserveMet } = standing
  const [typed, setTyped] = useState('')

  if (leading && reserveMet) {
    return (
      <p className="border border-black p-4">
        You’re the highest bidder. If nobody bids more, your card is charged
        when the auction ends.
      </p>
    )
  }

  // Anyone else's bid moves this along, so only what's typed is kept.
  const amountCents = typed ? Math.round(Number(typed) * 100) : lowest
  return (
    <div className="grid gap-6">
      {leading && (
        <p className="border border-black p-4">
          You’re the highest bidder, but it only sells if the bidding reaches
          the artist’s lowest price.
        </p>
      )}
      {outbid && (
        <p className="border border-black p-4">Someone has bid more than you.</p>
      )}
      <Field
        label="Your bid in Australian dollars"
        type="number"
        min={lowest / 100}
        step="0.01"
        placeholder={String(lowest / 100)}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        hint={`${formatPrice(lowest)} or more, delivery within Australia included.`}
      />
      <div>
        <ConfirmButton
          key={amountCents}
          label={`Bid ${formatPrice(amountCents)}`}
          question={`If you win, your card is charged ${formatPrice(amountCents)}. You can’t take a bid back.`}
          confirm={`Bid ${formatPrice(amountCents)}`}
          keep="Not yet"
          prominent
          disabled={busy || !(amountCents >= lowest)}
          onConfirm={() =>
            submit(async () => {
              await bid({ slug, amountCents })
              setTyped('')
            })
          }
        />
      </div>
      <Problem>{problem}</Problem>
    </div>
  )
}
