import { useAction } from 'convex/react'
import type { Me } from '#/components/account/useMe'
import { Field, Form, Tick, Together } from '#/ui'
import { api } from '#convex/_generated/api'

const states = Object.fromEntries(
  ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'].map((s) => [s, s]),
)

/**
 * What a patron gives before they can bid: where to send what they win, and a
 * card to charge for it. The card itself is typed on Stripe's page.
 */
export function CardForm({
  patron,
  slug,
}: {
  patron: NonNullable<Me['patron']>
  /** The artwork to come back to. */
  slug?: string
}) {
  const save = useAction(api.cards.save)
  const { deliverTo } = patron

  return (
    <Form
      submit="Save a card with Stripe"
      note="Stripe keeps the card. The gallery only sees its last four digits, and nothing is charged now."
      onSubmit={async ({ text, ticked }) =>
        window.location.assign(
          await save({
            slug,
            agreed: ticked('agreed'),
            deliverTo: {
              name: text('name'),
              line1: text('line1'),
              line2: text('line2') || undefined,
              city: text('city'),
              state: text('state'),
              postcode: text('postcode'),
            },
          }),
        )
      }
    >
      <Field
        label="Send it to"
        name="name"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={deliverTo?.name ?? patron.name}
      />
      <Field
        label="Street address"
        name="line1"
        required
        maxLength={200}
        autoComplete="address-line1"
        defaultValue={deliverTo?.line1}
      />
      <Field
        label="Unit or building (optional)"
        name="line2"
        maxLength={200}
        autoComplete="address-line2"
        defaultValue={deliverTo?.line2}
      />
      <Together widths="2fr 1fr 1fr">
        <Field
          label="Suburb or town"
          name="city"
          required
          maxLength={100}
          autoComplete="address-level2"
          defaultValue={deliverTo?.city}
        />
        <Field
          label="State"
          name="state"
          required
          options={states}
          autoComplete="address-level1"
          defaultValue={deliverTo?.state ?? ''}
        />
        <Field
          label="Postcode"
          name="postcode"
          required
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          autoComplete="postal-code"
          defaultValue={deliverTo?.postcode}
        />
      </Together>
      <Tick
        name="agreed"
        required
        label="When I win an auction, the gallery can charge this card the amount I bid, as soon as the auction ends. I can’t take a bid back."
      />
    </Form>
  )
}
