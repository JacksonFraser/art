import { useAction } from 'convex/react'
import type { Me } from '#/components/account/useMe'
import { Field, Problem, Select } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

const states = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA']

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
  const { busy, problem, submit } = useSubmit()
  const { deliverTo } = patron

  return (
    <form
      className="mt-8 grid max-w-xl gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const text = (name: string) => String(form.get(name) ?? '')
        void submit(async () =>
          window.location.assign(
            await save({
              slug,
              agreed: form.has('agreed'),
              deliverTo: {
                name: text('name'),
                line1: text('line1'),
                line2: text('line2') || undefined,
                city: text('city'),
                state: text('state'),
                postcode: text('postcode'),
              },
            }),
          ),
        )
      }}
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
      <div className="grid gap-8 sm:grid-cols-[2fr_1fr_1fr]">
        <Field
          label="Suburb or town"
          name="city"
          required
          maxLength={100}
          autoComplete="address-level2"
          defaultValue={deliverTo?.city}
        />
        <Select
          label="State"
          name="state"
          required
          autoComplete="address-level1"
          defaultValue={deliverTo?.state ?? ''}
        >
          <option value="" disabled>
            Choose
          </option>
          {states.map((state) => (
            <option key={state}>{state}</option>
          ))}
        </Select>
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
      </div>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="agreed"
          required
          className="mt-1 size-5 shrink-0 accent-black"
        />
        <span>
          When I win an auction, the gallery can charge this card the amount I
          bid, as soon as the auction ends. I can’t take a bid back.
        </span>
      </label>
      <Problem>{problem}</Problem>
      <button disabled={busy} className="button justify-self-start">
        {busy ? 'Opening…' : 'Save a card with Stripe'}
      </button>
      <p className="text-sm text-grey">
        Stripe keeps the card. The gallery only sees its last four digits, and
        nothing is charged now.
      </p>
    </form>
  )
}
