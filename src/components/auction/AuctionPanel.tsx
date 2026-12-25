import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import { useMe } from '#/components/account/useMe'
import { bids, formatMoment, formatPrice } from '#/lib/gallery'
import {
  Button,
  ConfirmButton,
  Field,
  Form,
  Link,
  Stack,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'

type Work = FunctionReturnType<typeof api.studio.myWork>[number]

/** Where an artist starts an auction, and sees how one is going. */
export function AuctionPanel({ work }: { work: Work }) {
  const me = useMe()
  const [open, setOpen] = useState(false)
  if (work.auction) return <Running work={work} auction={work.auction} />

  const resting =
    work.availability === 'available' || work.availability === 'notForSale'
  if (!me?.canTrade || !resting || !work.published || work.hidden) return null
  if (me.artist?.payouts !== 'ready') {
    return (
      <p>
        To auction it, first{' '}
        <Link to="/studio/payouts">set up how you get paid</Link>.
      </p>
    )
  }
  if (!open) {
    return (
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Auction it instead
      </Button>
    )
  }
  return <Start artworkId={work.id} onClose={() => setOpen(false)} />
}

function Running({
  work,
  auction: { endsAt, startCents, reserveCents, topCents, bidCount },
}: {
  work: Work
  auction: NonNullable<Work['auction']>
}) {
  const stop = useMutation(api.auctions.stop)
  return (
    <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
      <Typography variant="h3" component="p">
        {topCents === undefined
          ? `No bids yet, starting at ${formatPrice(startCents)}`
          : `${formatPrice(topCents)} after ${bids(bidCount)}`}
      </Typography>
      <Typography>It ends {formatMoment(endsAt)}.</Typography>
      {reserveCents !== undefined && (
        <Typography>
          Your lowest price is {formatPrice(reserveCents)}
          {topCents !== undefined &&
            (topCents >= reserveCents
              ? ', and it’s been reached'
              : ', not reached yet')}
          .
        </Typography>
      )}
      {topCents === undefined && (
        <ConfirmButton
          variant="outlined"
          sx={{ mt: 1 }}
          label="Stop the auction"
          question="It goes back to how it was before."
          confirm="Stop it"
          keep="Keep going"
          onConfirm={() => stop({ artworkId: work.id })}
        />
      )}
    </Stack>
  )
}

function Start({
  artworkId,
  onClose,
}: {
  artworkId: Work['id']
  onClose: () => void
}) {
  const start = useMutation(api.auctions.start)
  return (
    <Stack sx={{ gap: 3, p: { xs: 2.5, sm: 4 }, borderRadius: 2, bgcolor: 'action.hover' }}>
      <Typography variant="h2">Auction it</Typography>
      <Form
        submit="Start the auction"
        action={
          <Button size="large" onClick={onClose}>
            Not now
          </Button>
        }
        note="Once somebody has bid, only the gallery can stop it."
        onSubmit={({ text, cents }) =>
          start({
            artworkId,
            startCents: cents('start') ?? 0,
            reserveCents: cents('reserve'),
            // The browser reads this in the artist's own time zone.
            endsAt: new Date(text('ends')).getTime(),
          })
        }
      >
        <Field
          label="Starting price in Australian dollars"
          name="start"
          type="number"
          required
          min={1}
          step={0.01}
          hint="The first bid has to be at least this. Include delivery within Australia."
        />
        <Field
          label="Lowest price you’ll take (optional)"
          name="reserve"
          type="number"
          min={1}
          step={0.01}
          hint="Bidders see that there is one, and whether it’s been reached, but not what it is."
        />
        <Field
          label="Ends"
          name="ends"
          type="datetime-local"
          required
          hint="In your own time zone, up to 30 days away. A bid in the last five minutes adds five more."
        />
      </Form>
    </Stack>
  )
}
