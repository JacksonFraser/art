import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Address } from '#/components/Address'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Field, Problem } from '#/components/Field'
import { formatDate, formatPrice } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

type Sale = FunctionReturnType<typeof api.sales.mine>[number]

export const Route = createFileRoute('/_account/studio/sales')({
  component: YourSales,
})

function YourSales() {
  const sales = useQuery(api.sales.mine)
  if (!sales) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your sales</h1>
      {sales.length === 0 ? (
        <p className="mt-10 max-w-prose text-lg">
          Nothing sold yet. When something does, this says where to send it.
        </p>
      ) : (
        <ul className="mt-12">
          {sales.map((sale) => (
            <SaleRow key={sale.id} sale={sale} />
          ))}
        </ul>
      )}
    </>
  )
}

function standing({ status, paidOutAt, sendBy }: Sale) {
  switch (status) {
    case 'paid':
      return `Sold. Send it by ${formatDate(sendBy)}.`
    case 'sent':
      return 'Sent. You’re paid once it arrives.'
    case 'arrived':
      return paidOutAt
        ? `Arrived. Your share went to Stripe on ${formatDate(paidOutAt)}.`
        : 'Arrived. Your share is on its way to Stripe.'
    default:
      return 'The buyer got their money back.'
  }
}

function SaleRow({ sale }: { sale: Sale }) {
  const { buyer } = sale
  return (
    <li className="grid gap-8 border-t border-hairline py-10 sm:grid-cols-[10rem_1fr_1fr]">
      <img
        src={sale.imageUrl ?? undefined}
        alt=""
        className="max-h-40 max-w-40 object-contain object-left-top"
      />
      <div>
        <h2 className="text-2xl">{sale.title}</h2>
        <p className="mt-2">{standing(sale)}</p>
        <p className="mt-2 text-grey">
          Your share is {formatPrice(sale.shareCents)}
          {sale.tracking && (
            <span className="block">Tracking: {sale.tracking}</span>
          )}
        </p>
        {sale.problem && buyer && (
          <p className="mt-4 border border-black p-4">
            The buyer reported a problem: “{sale.problem}” Your share waits
            until it’s settled.
          </p>
        )}
      </div>
      {buyer && (
        <div className="grid content-start gap-6">
          <div>
            {buyer.deliverTo && <Address to={buyer.deliverTo} />}
            <a href={`mailto:${buyer.email}`} className="text-link">
              {buyer.email}
            </a>
          </div>
          {sale.status === 'paid' && <Send sale={sale} />}
        </div>
      )}
    </li>
  )
}

function Send({ sale: { id: orderId } }: { sale: Sale }) {
  const markSent = useMutation(api.sales.markSent)
  const callOff = useMutation(api.sales.callOff)
  const { busy, problem, submit } = useSubmit()

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        const tracking = String(new FormData(event.currentTarget).get('tracking'))
        void submit(() => markSent({ orderId, tracking }))
      }}
    >
      <Field label="Tracking number (optional)" name="tracking" maxLength={200} />
      <button disabled={busy} className="button justify-self-start">
        I’ve sent it
      </button>
      <div>
        <ConfirmButton
          label="I can’t send it"
          question="The buyer gets all of their money back."
          confirm="Refund them"
          keep="Keep the sale"
          disabled={busy}
          onConfirm={() => submit(() => callOff({ orderId }))}
        />
      </div>
      <Problem>{problem}</Problem>
    </form>
  )
}
