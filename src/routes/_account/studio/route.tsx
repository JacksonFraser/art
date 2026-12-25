import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { SignIn } from '#/components/account/SignIn'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { ProfileForm } from '#/components/studio/ProfileForm'
import { pageTitle } from '#/lib/gallery'

/** The artists' side. */
export const Route = createFileRoute('/_account/studio')({
  head: () => ({ meta: [{ title: pageTitle('Studio') }] }),
  component: Studio,
})

function Studio() {
  const me = useMe()
  if (me === undefined) return <Opening />
  if (me === null) {
    return (
      <SignIn
        as="artist"
        otherDoor={
          <Link to="/collection" className="text-link">
            Sign in as a patron
          </Link>
        }
      />
    )
  }
  return (
    <AccountPage me={me} side="artist">
      {me.artist ? <Outlet /> : <Register me={me} />}
    </AccountPage>
  )
}

function Register({ me }: { me: Me }) {
  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">
        Register as an artist
      </h1>
      <p className="mt-6 max-w-prose text-lg">
        This becomes your page in the gallery. You can change it later.
      </p>
      <p className="mt-4 max-w-prose text-grey">
        {me.patron ? (
          'You’re already a patron. This is a separate registration, on the same Google account.'
        ) : (
          <>
            Here to buy?{' '}
            <Link to="/collection" className="text-link">
              Register as a patron
            </Link>
          </>
        )}
      </p>
      <ProfileForm />
    </>
  )
}
