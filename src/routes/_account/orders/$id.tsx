import { createFileRoute } from '@tanstack/react-router'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { Address } from '#/components/Address'
import { Countdown } from '#/components/Countdown'
import { NotFound } from '#/components/NotFound'
import {
  formatDate,
  formatMoment,
  formatPrice,
  pageTitle,
} from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import {
  ActionButton,
  Button,
  ConfirmButton,
  Field,
  Form,
  Link,
  Notice,
  Page,
  PageTitle,
  Problem,
  READABLE,
  Stack,
  Typography,
} from '#/ui'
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
      <Page title="Your order">
        <GoogleButton returnTo={`/orders/${encodeURIComponent(id)}`} />
        <GoogleProblem />
      </Page>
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
        <Standing order={order} heading="It’s held for you">
          <Pay order={order} />
        </Standing>
      )
    case 'paid':
      return (
        <Standing order={order} heading="It’s yours">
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
        </Standing>
      )
    case 'sent':
      return (
        <Standing order={order} heading="It’s on its way">
          <p>
            {artist} has sent it.
            {order.tracking && ` The tracking number is ${order.tracking}.`}
          </p>
          <Arrival order={order} />
          <Trouble order={order} />
        </Standing>
      )
    case 'arrived':
      return (
        <Standing order={order} heading="It’s yours">
          <p>It has arrived, so {artist} gets paid. Enjoy it.</p>
        </Standing>
      )
    case 'expired':
    case 'cancelled':
      return (
        <Standing
          order={order}
          heading={
            order.status === 'expired' ? 'The time ran out' : 'Order cancelled'
          }
        >
          <p>You haven’t been charged, and the artwork is back on sale.</p>
        </Standing>
      )
    case 'refundDue':
    case 'refunded':
      return (
        <Standing order={order} heading="You’re getting a refund">
          <p>
            {order.status === 'refunded'
              ? 'All of your money is on its way back to the card you paid with. Your bank can take a week or two to show it.'
              : 'All of your money will go back to the card you paid with.'}
          </p>
        </Standing>
      )
  }
}

/** Where the order is up to, and what there is to do about it. */
function Standing({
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
      <PageTitle
        title={heading}
        lead={
          <>
            {artwork && (
              <>
                <Link to="/artworks/$slug" params={{ slug: artwork.slug }}>
                  {artwork.title}
                </Link>
                {', '}
              </>
            )}
            {formatPrice(amountCents)}
          </>
        }
      />
      <Stack
        sx={{
          gap: 3,
          alignItems: 'flex-start',
          maxWidth: READABLE,
          fontSize: '1.125rem',
          '& > p': { m: 0 },
        }}
      >
        {children}
        {deliverTo && (
          <Stack sx={{ mt: 3, color: 'text.secondary' }}>
            <Typography variant="subtitle2">Delivery address</Typography>
            <Address to={deliverTo} />
          </Stack>
        )}
      </Stack>
    </>
  )
}

function Pay({ order: { id: orderId, payAt, payBy } }: { order: OrderDetails }) {
  const cancel = useAction(api.payments.cancel)
  return (
    <>
      <Countdown until={payBy} to=" to pay" over="The time is up" />
      {payAt && (
        <Button href={payAt} variant="contained" size="large">
          Pay now
        </Button>
      )}
      <ActionButton variant="outlined" onAction={() => cancel({ orderId })}>
        Cancel and let it go
      </ActionButton>
    </>
  )
}

/** Their card is normally charged within seconds, and then the page changes. */
function Won({ order }: { order: OrderDetails }) {
  const payForWin = useAction(api.payments.payForWin)
  if (order.won === 'charging') {
    return (
      <Standing order={order} heading="You won it">
        <p>The gallery is charging your card. This usually takes a few seconds.</p>
      </Standing>
    )
  }
  return (
    <Standing order={order} heading="You won it">
      <p>
        Your bank refused the card you saved, so you haven’t been charged. Pay
        by {formatMoment(order.payBy)}, or it goes back to the artist.
      </p>
      <ActionButton
        size="large"
        onAction={async () =>
          window.location.assign(await payForWin({ orderId: order.id }))
        }
      >
        Pay now
      </ActionButton>
    </Standing>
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
    <Standing order={order} heading="Confirming your payment">
      <p>This usually takes a few seconds.</p>
      <Problem>{problem}</Problem>
    </Standing>
  )
}

function Arrival({ order: { id: orderId, settlesAt } }: { order: OrderDetails }) {
  const confirmArrival = useMutation(api.orders.confirmArrival)
  return (
    <>
      <p>
        Tell us when you have it, so the artist gets paid.
        {settlesAt &&
          ` If you don’t say anything by ${formatDate(settlesAt)}, it counts as arrived.`}
      </p>
      <ConfirmButton
        variant="contained"
        size="large"
        label="It arrived"
        question="This pays the artist, and can’t be undone."
        confirm="Pay them"
        keep="Not yet"
        onConfirm={() => confirmArrival({ orderId })}
      />
    </>
  )
}

function Trouble({ order: { id: orderId, ...order } }: { order: OrderDetails }) {
  const reportProblem = useMutation(api.orders.reportProblem)
  const [open, setOpen] = useState(false)

  if (order.problem) {
    return (
      <Notice>
        You told the gallery: “{order.problem}” It’s keeping your money until
        this is settled.
      </Notice>
    )
  }
  if (!open) {
    return (
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Something’s wrong
      </Button>
    )
  }
  return (
    <Form
      submit="Tell the gallery"
      onSubmit={({ text }) => reportProblem({ orderId, problem: text('problem') })}
    >
      <Field
        label="What’s wrong?"
        name="problem"
        required
        multiline
        minRows={3}
        maxLength={1000}
        hint="The gallery and the artist can both read this. Nobody is paid until it’s settled."
      />
    </Form>
  )
}
