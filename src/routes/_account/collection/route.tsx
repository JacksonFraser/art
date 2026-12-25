import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AccountPage } from '#/components/account/AccountPage'
import { DetailsForm } from '#/components/account/DetailsForm'
import { Opening } from '#/components/account/Opening'
import { SignIn } from '#/components/account/SignIn'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { pageTitle } from '#/lib/gallery'
import { Link, PageTitle } from '#/ui'

/** The patrons' side. */
export const Route = createFileRoute('/_account/collection')({
  head: () => ({ meta: [{ title: pageTitle('Your collection') }] }),
  component: Collection,
})

function Collection() {
  const me = useMe()
  if (me === undefined) return <Opening />
  if (me === null) {
    return (
      <SignIn
        as="patron"
        otherDoor={<Link to="/studio">Sign in as an artist</Link>}
      />
    )
  }
  return (
    <AccountPage me={me} side="patron">
      {me.patron ? <Outlet /> : <Register me={me} />}
    </AccountPage>
  )
}

function Register({ me }: { me: Me }) {
  return (
    <>
      <PageTitle
        title="Register as a patron"
        lead={
          <>
            This is for your orders and never shows on the site. You can change it{' '}
            later.{' '}
            {me.artist ? (
              'You’re already an artist. This is a separate registration, on the same Google account.'
            ) : (
              <>
                Here to sell?{' '}
                <Link to="/studio">Register as an artist</Link>
              </>
            )}
          </>
        }
      />
      <DetailsForm details={{ email: me.email }} />
    </>
  )
}
