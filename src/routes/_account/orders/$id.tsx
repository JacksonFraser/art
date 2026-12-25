import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useState } from 'react'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { Problem } from '#/components/Field'
import { NotFound } from '#/components/NotFound'
import { formatPrice, pageTitle } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

type OrderDetails = NonNullable<FunctionReturnType<typeof api.orders.get>>

/** Only the patron who made the order can open it. */
export const Route = createFileRoute('/_account/orders/$id')({
  head: () => ({ meta: [{ title: pageTitle('Your order') }] }),
  component: OrderPage,
})

const headings = {
  awaitingPayment: 'It’s held for you',
  paid: 'It’s yours',
  expired: 'The time ran out',
  cancelled: 'Order cancelled',
  refundDue: 'We owe you a refund',
}

const explanations = {
  paid: 'Your payment came through. The artist will write to you about delivery.',
  expired: 'You haven’t been charged, and the artwork is back on sale.',
  cancelled: 'You haven’t been charged, and the artwork is back on sale.',
  refundDue:
    'Your payment arrived after the time ran out, and the artwork had already gone. You’ll get all of it back.',
}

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
  const cancel = useMutation(api.orders.cancel)
  const { busy, problem, submit } = useSubmit()

  const { status, artwork } = order
  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">{headings[status]}</h1>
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
        {formatPrice(order.amountCents)}
      </p>
      {status === 'awaitingPayment' ? (
        <>
          <TimeLeft until={order.holdEndsAt} />
          {/* The payment provider's page opens from here. */}
          <p className="mt-8 max-w-prose border border-black p-4">
            Payment isn’t connected yet, so this is as far as an order goes.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => submit(() => cancel({ orderId: order.id }))}
            className="text-link mt-8 cursor-pointer"
          >
            Cancel and let it go
          </button>
          <Problem>{problem}</Problem>
        </>
      ) : (
        <p className="mt-6 max-w-prose text-lg">{explanations[status]}</p>
      )}
    </>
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
  return <p className="mt-6 text-2xl tabular-nums">{clock} left to pay</p>
}
