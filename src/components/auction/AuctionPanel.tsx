import { Link } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useState } from 'react'
import { useMe } from '#/components/account/useMe'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Field, Problem } from '#/components/Field'
import { formatMoment, formatPrice } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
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
      <p className="mt-8">
        To auction it, first{' '}
        <Link to="/studio/payouts" className="text-link">
          set up how you get paid
        </Link>
        .
      </p>
    )
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-link mt-8 cursor-pointer"
      >
        Auction it instead
      </button>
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
  const { busy, problem, submit } = useSubmit()
  return (
    <section className="mt-8 grid gap-3 text-lg">
      <p className="text-2xl">
        {topCents === undefined
          ? `No bids yet, starting at ${formatPrice(startCents)}`
          : `${formatPrice(topCents)} after ${bidCount === 1 ? '1 bid' : `${bidCount} bids`}`}
      </p>
      <p>It ends {formatMoment(endsAt)}.</p>
      {reserveCents !== undefined && (
        <p>
          Your lowest price is {formatPrice(reserveCents)}
          {topCents !== undefined &&
            (topCents >= reserveCents ? ', and it’s been reached' : ', not reached yet')}
          .
        </p>
      )}
      {topCents === undefined && (
        <div>
          <ConfirmButton
            label="Stop the auction"
            question="It goes back to how it was before."
            confirm="Stop it"
            keep="Keep going"
            disabled={busy}
            onConfirm={() => submit(() => stop({ artworkId: work.id }))}
          />
        </div>
      )}
      <Problem>{problem}</Problem>
    </section>
  )
}

const cents = (dollars: string) => Math.round(Number(dollars) * 100)

function Start({
  artworkId,
  onClose,
}: {
  artworkId: Work['id']
  onClose: () => void
}) {
  const start = useMutation(api.auctions.start)
  const { busy, problem, submit } = useSubmit()
  return (
    <form
      className="mt-8 grid max-w-xl gap-8 border border-black p-5 sm:p-8"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const text = (name: string) => String(form.get(name) ?? '')
        void submit(() =>
          start({
            artworkId,
            startCents: cents(text('start')),
            reserveCents: text('reserve') ? cents(text('reserve')) : undefined,
            // The browser reads this in the artist's own time zone.
            endsAt: new Date(text('ends')).getTime(),
          }),
        )
      }}
    >
      <h2 className="text-2xl">Auction it</h2>
      <Field
        label="Starting price in Australian dollars"
        name="start"
        type="number"
        required
        min="1"
        step="0.01"
        hint="The first bid has to be at least this. Include delivery within Australia."
      />
      <Field
        label="Lowest price you’ll take (optional)"
        name="reserve"
        type="number"
        min="1"
        step="0.01"
        hint="Bidders see that there is one, and whether it’s been reached, but not what it is."
      />
      <Field
        label="Ends"
        name="ends"
        type="datetime-local"
        required
        hint="In your own time zone, up to 30 days away. A bid in the last five minutes adds five more."
      />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap items-center gap-6">
        <button disabled={busy} className="button">
          {busy ? 'Starting…' : 'Start the auction'}
        </button>
        <button type="button" onClick={onClose} className="text-link cursor-pointer">
          Not now
        </button>
      </div>
      <p className="text-sm text-grey">
        Once somebody has bid, only the gallery can stop it.
      </p>
    </form>
  )
}
