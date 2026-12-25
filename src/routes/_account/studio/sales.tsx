import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Address } from '#/components/Address'
import { formatDate, formatPrice } from '#/lib/gallery'
import {
  ConfirmButton,
  EmailLink,
  Empty,
  Field,
  Form,
  Muted,
  Notice,
  PageTitle,
  Row,
  Rows,
  Typography,
} from '#/ui'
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
      <PageTitle title="Your sales" />
      {sales.length === 0 ? (
        <Empty>
          Nothing sold yet. When something does, this says where to send it.
        </Empty>
      ) : (
        <Rows>
          {sales.map((sale) => (
            <SaleRow key={sale.id} sale={sale} />
          ))}
        </Rows>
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
    <Row
      picture={sale.imageUrl}
      title={sale.title}
      aside={
        buyer && (
          <>
            <div>
              {buyer.deliverTo && <Address to={buyer.deliverTo} />}
              <EmailLink to={buyer.email} />
            </div>
            {sale.status === 'paid' && <Send sale={sale} />}
          </>
        )
      }
    >
      <Typography>{standing(sale)}</Typography>
      <Muted>
        Your share is {formatPrice(sale.shareCents)}
      </Muted>
      {sale.tracking && (
        <Muted>Tracking: {sale.tracking}</Muted>
      )}
      {sale.problem && buyer && (
        <Notice>
          The buyer reported a problem: “{sale.problem}” Your share waits until
          it’s settled.
        </Notice>
      )}
    </Row>
  )
}

function Send({ sale: { id: orderId } }: { sale: Sale }) {
  const markSent = useMutation(api.sales.markSent)
  const callOff = useMutation(api.sales.callOff)
  return (
    <Form
      submit="I’ve sent it"
      onSubmit={({ text }) => markSent({ orderId, tracking: text('tracking') })}
      action={
        <ConfirmButton
          size="large"
          label="I can’t send it"
          question="The buyer gets all of their money back."
          confirm="Refund them"
          keep="Keep the sale"
          onConfirm={() => callOff({ orderId })}
        />
      }
    >
      <Field label="Tracking number (optional)" name="tracking" maxLength={200} />
    </Form>
  )
}
