import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { AccountPage } from '#/components/account/AccountPage'
import { DetailsForm } from '#/components/account/DetailsForm'
import { Opening } from '#/components/account/Opening'
import { SignIn } from '#/components/account/SignIn'
import type { Me } from '#/components/account/useMe'
import { useMe } from '#/components/account/useMe'
import { pageTitle } from '#/lib/gallery'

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
        otherDoor={
          <Link to="/studio" className="text-link">
            Sign in as an artist
          </Link>
        }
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
      <h1 className="text-4xl leading-none sm:text-6xl">
        Register as a patron
      </h1>
      <p className="mt-6 max-w-prose text-lg">
        This is for your orders and never shows on the site. You can change it
        later.
      </p>
      <p className="mt-4 max-w-prose text-grey">
        {me.artist ? (
          'You’re already an artist. This is a separate registration, on the same Google account.'
        ) : (
          <>
            Here to sell?{' '}
            <Link to="/studio" className="text-link">
              Register as an artist
            </Link>
          </>
        )}
      </p>
      <DetailsForm details={{ email: me.email }} />
    </>
  )
}
