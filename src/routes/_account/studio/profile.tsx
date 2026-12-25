import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useMe } from '#/components/account/useMe'
import { ProfileForm } from '#/components/studio/ProfileForm'

export const Route = createFileRoute('/_account/studio/profile')({
  component: YourPage,
})

function YourPage() {
  const me = useMe()
  const [saved, setSaved] = useState(false)
  if (!me?.artist) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your page</h1>
      <ProfileForm
        profile={me.artist}
        onSaved={() => setSaved(true)}
      />
      <p role="status" className="mt-6">
        {saved && (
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
