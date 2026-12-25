import { Link, createFileRoute } from '@tanstack/react-router'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { Address } from '#/components/Address'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Problem, TextArea } from '#/components/Field'
import { NotFound } from '#/components/NotFound'
import {
  formatDate,
  formatMoment,
  formatPrice,
  pageTitle,
} from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

type OrderDetails = NonNullable<FunctionReturnType<typeof api.orders.get>>

/** Only the patron who made the order can open it. */
export const Route = createFileRoute('/_account/orders/$id')({
  /** Stripe sends people back with `paid` once they've paid. */
  validateSearch: ({ paid }: Record<string, unknown>): { paid?: true } =>
    paid ? { paid: true } : {},
  head: () => ({ meta: [{ title: pageTitle('Your order') }] }),
  component: OrderPage,
})

function OrderPage() {
  const { id } = Route.useParams()
  const me = useMe()
  const order = useQuery(api.orders.get, me ? { orderId: id } : 'skip')
  if (me === null) {
    return (
      <main className="page pt-10 sm:pt-16">
        <h1 className="mb-10 text-4xl leading-none sm:text-6xl">Your order</h1>
        <GoogleButton returnTo={`/orders/${encodeURIComponent(id)}`} />
        <GoogleProblem />
      </main>
    )
  }
  if (!me || order === undefined) return <Opening />
  if (!order) return <NotFound />
  return (
    <AccountPage me={me} side="patron">
      <Order order={order} />
    </AccountPage>
  )
}

function Order({ order }: { order: OrderDetails }) {
  const { paid } = Route.useSearch()
  const artist = order.artist ?? 'The artist'
  switch (order.status) {
    case 'awaitingPayment':
      if (order.won && !paid) return <Won order={order} />
      return paid ? (
        <Confirming order={order} />
      ) : (
        <Page order={order} heading="It’s held for you">
          <Pay order={order} />
        </Page>
      )
    case 'paid':
      return (
        <Page order={order} heading="It’s yours">
          <p>
            Your payment came through, and {artist} can see where to send it.
            The gallery keeps your money until it arrives.
          </p>
          {order.sendBy && (
            <p>
              If it hasn’t been sent by {formatDate(order.sendBy)}, you’ll get
              all of it back.
            </p>
          )}
          <Trouble order={order} />
        </Page>
      )
    case 'sent':
      return (
        <Page order={order} heading="It’s on its way">
          <p>
            {artist} has sent it.
            {order.tracking && ` The tracking number is ${order.tracking}.`}
          </p>
          <Arrival order={order} />
          <Trouble order={order} />
        </Page>
      )
    case 'arrived':
      return (
        <Page order={order} heading="It’s yours">
          <p>It has arrived, so {artist} gets paid. Enjoy it.</p>
        </Page>
      )
    case 'expired':
    case 'cancelled':
      return (
        <Page
          order={order}
          heading={
            order.status === 'expired' ? 'The time ran out' : 'Order cancelled'
          }
        >
          <p>You haven’t been charged, and the artwork is back on sale.</p>
        </Page>
      )
    case 'refundDue':
    case 'refunded':
      return (
        <Page order={order} heading="You’re getting a refund">
          <p>
            {order.status === 'refunded'
              ? 'All of your money is on its way back to the card you paid with. Your bank can take a week or two to show it.'
              : 'All of your money will go back to the card you paid with.'}
          </p>
        </Page>
      )
  }
}

function Page({
  order: { artwork, amountCents, deliverTo },
  heading,
  children,
}: {
  order: OrderDetails
  heading: string
  children: ReactNode
}) {
  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">{heading}</h1>
      <p className="mt-6 text-lg">
        {artwork && (
          <Link
            to="/artworks/$slug"
            params={{ slug: artwork.slug }}
            className="text-link"
          >
            {artwork.title}
          </Link>
        )}
        {artwork && ', '}
        {formatPrice(amountCents)}
      </p>
      <div className="mt-6 grid max-w-prose gap-6 text-lg">{children}</div>
      {deliverTo && (
        <div className="mt-12 text-grey">
          <Address to={deliverTo} />
        </div>
      )}
    </>
  )
}

function Pay({ order: { id: orderId, payAt, payBy } }: { order: OrderDetails }) {
  const cancel = useAction(api.payments.cancel)
  const { busy, problem, submit } = useSubmit()
  return (
    <>
      <TimeLeft until={payBy} />
      {payAt && (
        <a href={payAt} className="button justify-self-start">
          Pay now
        </a>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => submit(() => cancel({ orderId }))}
        className="text-link cursor-pointer justify-self-start"
      >
        Cancel and let it go
      </button>
      <Problem>{problem}</Problem>
    </>
  )
}

/** Their card is normally charged within seconds, and then the page changes. */
function Won({ order }: { order: OrderDetails }) {
  const payForWin = useAction(api.payments.payForWin)
  const { busy, problem, submit } = useSubmit()
  if (order.won === 'charging') {
    return (
      <Page order={order} heading="You won it">
        <p>The gallery is charging your card. This usually takes a few seconds.</p>
      </Page>
    )
  }
  return (
    <Page order={order} heading="You won it">
      <p>
        Your bank refused the card you saved, so you haven’t been charged. Pay
        by {formatMoment(order.payBy)}, or it goes back to the artist.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          submit(async () =>
            window.location.assign(await payForWin({ orderId: order.id })),
          )
        }
        className="button justify-self-start"
      >
        {busy ? 'Opening…' : 'Pay now'}
      </button>
      <Problem>{problem}</Problem>
    </Page>
  )
}

/** Back from Stripe. This page changes by itself once the payment is recorded. */
function Confirming({ order }: { order: OrderDetails }) {
  const check = useAction(api.payments.check)
  const { problem, submit } = useSubmit()
  const { id: orderId } = order
  useEffect(() => {
    void submit(() => check({ orderId }))
    // Once is enough: Stripe also tells the gallery itself.
  }, [orderId])
  return (
    <Page order={order} heading="Confirming your payment">
      <p>This usually takes a few seconds.</p>
      <Problem>{problem}</Problem>
    </Page>
  )
}

function Arrival({ order: { id: orderId, settlesAt } }: { order: OrderDetails }) {
  const confirmArrival = useMutation(api.orders.confirmArrival)
  const { busy, problem, submit } = useSubmit()
  return (
    <>
      <p>
        Tell us when you have it, so the artist gets paid.
        {settlesAt &&
          ` If you don’t say anything by ${formatDate(settlesAt)}, it counts as arrived.`}
      </p>
      <div>
        <ConfirmButton
          label="It arrived"
          question="This pays the artist, and can’t be undone."
          confirm="Pay them"
          keep="Not yet"
          prominent
          disabled={busy}
          onConfirm={() => submit(() => confirmArrival({ orderId }))}
        />
      </div>
      <Problem>{problem}</Problem>
    </>
  )
}

function Trouble({ order: { id: orderId, ...order } }: { order: OrderDetails }) {
  const reportProblem = useMutation(api.orders.reportProblem)
  const [open, setOpen] = useState(false)
  const { busy, problem, submit } = useSubmit()

  if (order.problem) {
    return (
      <p className="border border-black p-4">
        You told the gallery: “{order.problem}” It’s keeping your money until
        this is settled.
      </p>
    )
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-link cursor-pointer justify-self-start"
      >
        Something’s wrong
      </button>
    )
  }
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        const said = String(new FormData(event.currentTarget).get('problem'))
        void submit(() => reportProblem({ orderId, problem: said }))
      }}
    >
      <TextArea
        label="What’s wrong?"
        name="problem"
        required
        maxLength={1000}
        hint="The gallery and the artist can both read this. Nobody is paid until it’s settled."
      />
      <button disabled={busy} className="button justify-self-start">
        Tell the gallery
      </button>
      <Problem>{problem}</Problem>
    </form>
  )
}

function TimeLeft({ until }: { until: number }) {
  // Empty on the server, whose clock is not the reader's.
  const [now, setNow] = useState<number>()
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (now === undefined) return null

  const seconds = Math.max(0, Math.round((until - now) / 1000))
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return <p className="text-2xl tabular-nums">{clock} left to pay</p>
}
