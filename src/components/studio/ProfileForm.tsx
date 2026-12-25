import { useMutation } from 'convex/react'
import { Field, Form } from '#/ui'
import { api } from '#convex/_generated/api'

/** An artist's page. The first save registers them. */
export function ProfileForm({
  profile,
  onSaved,
}: {
  profile?: { name: string; location?: string; bio: string }
  onSaved?: () => void
}) {
  const save = useMutation(api.studio.saveProfile)
  return (
    <Form
      submit={profile ? 'Save' : 'Register'}
      onSubmit={async ({ text }) => {
        await save({
          name: text('name'),
          location: text('location') || undefined,
          bio: text('bio'),
        })
        onSaved?.()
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
      <Field
        label="About you and your work"
        name="bio"
        required
        multiline
        minRows={4}
        maxLength={1000}
        defaultValue={profile?.bio}
      />
    </Form>
  )
}
