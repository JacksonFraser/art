import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { SignIn } from '#/components/account/SignIn'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { ProfileForm } from '#/components/studio/ProfileForm'
import { pageTitle } from '#/lib/gallery'
import { Link, PageTitle } from '#/ui'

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
        otherDoor={<Link to="/collection">Sign in as a patron</Link>}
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
      <PageTitle
        title="Register as an artist"
        lead={
          <>
            This becomes your page in the gallery. You can change it{' '}
            later.{' '}
            {me.patron ? (
              'You’re already a patron. This is a separate registration, on the same Google account.'
            ) : (
              <>
                Here to buy?{' '}
                <Link to="/collection">Register as a patron</Link>
              </>
            )}
          </>
        }
      />
      <ProfileForm />
    </>
  )
}
