import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import { DetailsForm } from '#/components/account/DetailsForm'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import type { Artwork } from '#/lib/gallery'
import { bids, formatMoment, formatPrice } from '#/lib/gallery'
import {
  Button,
  ConfirmButton,
  Field,
  Muted,
  Notice,
  Stack,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'
import { CardForm } from './CardForm'
import { Countdown } from '../Countdown'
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
    <Stack sx={{ gap: 1 }}>
      <Muted>
        {bidCount === 0 ? 'No bids yet' : bids(bidCount)}
        {bidCount > 0 &&
          standing?.hasReserve &&
          (standing.reserveMet
            ? '. It has reached the artist’s lowest price.'
            : '. It hasn’t reached the artist’s lowest price yet.')}
      </Muted>
      <Typography>The auction ends {formatMoment(endsAt)}.</Typography>
      <Muted>
        A bid in the last five minutes adds five more.
      </Muted>
      <Countdown until={endsAt} over="Ending now…" />
      {standing && (
        <Stack sx={{ mt: 2, gap: 3, alignItems: 'flex-start' }}>
          <JoinIn artwork={artwork} standing={standing} cardSaved={cardSaved} />
        </Stack>
      )}
    </Stack>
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
      <Button variant="contained" size="large" onClick={() => setOpen(true)}>
        Bid on it
      </Button>
    )
  }
  if (me === null) {
    return (
      <>
        <Typography>Sign in as a patron to bid on this.</Typography>
        <GoogleButton returnTo={`/artworks/${encodeURIComponent(slug)}`} />
        <GoogleProblem />
      </>
    )
  }
  if (!me.patron) {
    return (
      <>
        <Typography variant="h3">Register as a patron to bid</Typography>
        <DetailsForm details={{ email: me.email }} />
      </>
    )
  }
  return (
    <>
      <Typography variant="h3">Before your first bid</Typography>
      <CardForm patron={me.patron} slug={slug} />
    </>
  )
}

function BidForm({ slug, standing }: { slug: string; standing: Standing }) {
  const bid = useMutation(api.auctions.bid)
  const { lowestNextCents: lowest, leading, outbid, reserveMet } = standing
  const [typed, setTyped] = useState('')

  if (leading && reserveMet) {
    return (
      <Notice>
        You’re the highest bidder. If nobody bids more, your card is charged
        when the auction ends.
      </Notice>
    )
  }

  // Anyone else's bid moves this along, so only what's typed is kept.
  const amountCents = typed ? Math.round(Number(typed) * 100) : lowest
  return (
    <>
      {leading && (
        <Notice>
          You’re the highest bidder, but it only sells if the bidding reaches
          the artist’s lowest price.
        </Notice>
      )}
      {outbid && <Notice>Someone has bid more than you.</Notice>}
      <Field
        label="Your bid in Australian dollars"
        type="number"
        min={lowest / 100}
        step={0.01}
        placeholder={String(lowest / 100)}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        hint={`${formatPrice(lowest)} or more, delivery within Australia included.`}
      />
      <ConfirmButton
        key={amountCents}
        variant="contained"
        size="large"
        label={`Bid ${formatPrice(amountCents)}`}
        question={`If you win, your card is charged ${formatPrice(amountCents)}. You can’t take a bid back.`}
        confirm={`Bid ${formatPrice(amountCents)}`}
        keep="Not yet"
        disabled={!(amountCents >= lowest)}
        onConfirm={async () => {
          await bid({ slug, amountCents })
          setTyped('')
        }}
      />
    </>
  )
}
