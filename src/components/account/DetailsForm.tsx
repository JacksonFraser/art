import { useMutation } from 'convex/react'
import { Field, Form } from '#/ui'
import { api } from '#convex/_generated/api'

/** Who a patron is. The first save registers them. */
export function DetailsForm({
  details,
  onSaved,
}: {
  details: { name?: string; email?: string }
  onSaved?: () => void
}) {
  const save = useMutation(api.collection.saveDetails)
  return (
    <Form
      submit={details.name ? 'Save' : 'Register'}
      onSubmit={async ({ text }) => {
        await save({ name: text('name'), email: text('email') })
        onSaved?.()
      }}
    >
      <Field
        label="Name"
        name="name"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={details.name}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="email"
        defaultValue={details.email}
        hint="For receipts, and so an artist can arrange delivery."
      />
    </Form>
  )
}
