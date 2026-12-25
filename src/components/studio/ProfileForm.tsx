import { useMutation } from 'convex/react'
import { Field, Problem, TextArea } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

export function ProfileForm({
  profile,
  onSaved,
}: {
  profile?: { name: string; location?: string; bio: string }
  onSaved?: () => void
}) {
  const save = useMutation(api.studio.saveProfile)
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
            location: String(form.get('location')) || undefined,
            bio: String(form.get('bio')),
          })
          onSaved?.()
        })
      }}
    >
      <Field
        label="Name"
        name="name"
        required
        maxLength={80}
        autoComplete="name"
        defaultValue={profile?.name}
        hint="As you’d sign your work."
      />
      <Field
        label="Where you work (optional)"
        name="location"
        maxLength={80}
        defaultValue={profile?.location}
        hint="A town or region is enough."
      />
      <TextArea
        label="About you and your work"
        name="bio"
        required
        maxLength={1000}
        defaultValue={profile?.bio}
      />
      <Problem>{problem}</Problem>
      <button disabled={busy} className="button justify-self-start">
        {busy ? 'Saving…' : profile ? 'Save' : 'Register'}
      </button>
    </form>
  )
}
