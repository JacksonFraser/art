import { Link, Navigate, createFileRoute } from '@tanstack/react-router'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { pageTitle } from '#/lib/gallery'

export const Route = createFileRoute('/_account/account')({
  head: () => ({ meta: [{ title: pageTitle('Sign in') }] }),
  component: Account,
})

/** Two doors for a newcomer, and straight through for everyone else. */
function Account() {
  const me = useMe()
  if (me === undefined) return <Opening />
  if (me?.artist) return <Navigate to="/studio" replace />
  if (me?.patron) return <Navigate to="/collection" replace />

  const doors = (
    <>
      <GoogleProblem />
      <div className="mt-10 grid gap-14 border-t border-hairline pt-10 sm:mt-16 sm:pt-14 lg:grid-cols-2 lg:gap-24">
        <section>
          <h2 className="text-3xl sm:text-4xl">Artists</h2>
          <p className="mt-4 mb-8 max-w-prose text-lg">
            Hang your own work, set your prices and sell it.
          </p>
          {me ? (
            <Link to="/studio" className="button inline-block">
              I’m an artist
            </Link>
          ) : (
            <GoogleButton returnTo="/studio">Sign in as an artist</GoogleButton>
          )}
        </section>
        <section>
          <h2 className="text-3xl sm:text-4xl">Patrons</h2>
          <p className="mt-4 mb-8 max-w-prose text-lg">
            Buy straight from the artist, and keep it all in your collection.
          </p>
          {me ? (
            <Link to="/collection" className="button inline-block">
              I’m a patron
            </Link>
          ) : (
            <GoogleButton returnTo="/collection">
              Sign in as a patron
            </GoogleButton>
          )}
        </section>
      </div>
      <p className="mt-10 max-w-prose text-sm text-grey">
        You sign in with Google either way. An artist only sells and a patron
        only buys, so doing both takes two Google accounts.
      </p>
    </>
  )

  const heading = (
    <h1 className="text-4xl leading-none sm:text-6xl">
      {me ? 'Which one are you?' : 'Sign in'}
    </h1>
  )
  return me ? (
    <AccountPage me={me}>
      {heading}
      {doors}
    </AccountPage>
  ) : (
    <main className="page pt-10 sm:pt-16">
      {heading}
      {doors}
    </main>
  )
}
