import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useState } from 'react'
import { ProfileForm } from '#/components/studio/ProfileForm'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/studio/profile')({
  component: YourPage,
})

function YourPage() {
  const me = useQuery(api.studio.me)
  const [saved, setSaved] = useState(false)
  if (!me) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your page</h1>
      <ProfileForm
        profile={me.artist ?? undefined}
        onSaved={() => setSaved(true)}
      />
      <p role="status" className="mt-6">
        {saved && me.artist && (
          <>
            Saved.{' '}
            <Link
              to="/artists/$slug"
              params={{ slug: me.artist.slug }}
              className="text-link"
            >
              See your page
            </Link>
          </>
        )}
      </p>
    </>
  )
}
