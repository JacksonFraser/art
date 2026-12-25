import { useMutation } from 'convex/react'
import { Field, Problem } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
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
  const { busy, problem, submit } = useSubmit()

  return (
    <form
      className="mt-10 grid max-w-xl gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        void submit(async () => {
          await save({
            name: String(form.get('name')),
            email: String(form.get('email')),
          })
          onSaved?.()
        })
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
      <Problem>{problem}</Problem>
      <button disabled={busy} className="button justify-self-start">
        {busy ? 'Saving…' : details.name ? 'Save' : 'Register'}
      </button>
    </form>
  )
}
