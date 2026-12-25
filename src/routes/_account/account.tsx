import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { pageTitle } from '#/lib/gallery'

export const Route = createFileRoute('/_account/account')({
  head: () => ({ meta: [{ title: pageTitle('Account') }] }),
  component: Account,
})

/** A door for each side. One account can go through both. */
function Account() {
  const me = useMe()
  if (me === undefined) return <Opening />

  if (me === null) {
    return (
      <main className="page pt-10 sm:pt-16">
        <Heading>Sign in</Heading>
        <GoogleProblem />
        <Doors
          artist={
            <GoogleButton returnTo="/studio">Sign in as an artist</GoogleButton>
          }
          patron={
            <GoogleButton returnTo="/collection">
              Sign in as a patron
            </GoogleButton>
          }
        />
        <p className="mt-10 max-w-prose text-sm text-grey">
          You sign in with Google either way. One Google account can be both,
          and you register for each separately.
        </p>
      </main>
    )
  }

  return (
    <AccountPage me={me}>
      <Heading>Your account</Heading>
      <Doors
        artist={
          <Link to="/studio" className="button inline-block">
            {me.artist ? 'Open your studio' : 'Register as an artist'}
          </Link>
        }
        patron={
          <Link to="/collection" className="button inline-block">
            {me.patron ? 'Open your collection' : 'Register as a patron'}
          </Link>
        }
      />
    </AccountPage>
  )
}

const Heading = ({ children }: { children: string }) => (
  <h1 className="text-4xl leading-none sm:text-6xl">{children}</h1>
)

function Doors({ artist, patron }: { artist: ReactNode; patron: ReactNode }) {
  return (
    <div className="mt-10 grid gap-14 border-t border-hairline pt-10 sm:mt-16 sm:pt-14 lg:grid-cols-2 lg:gap-24">
      <section>
        <h2 className="text-3xl sm:text-4xl">Artists</h2>
        <p className="mt-4 mb-8 max-w-prose text-lg">
          Hang your own work, set your prices and sell it.
        </p>
        {artist}
      </section>
      <section>
        <h2 className="text-3xl sm:text-4xl">Patrons</h2>
        <p className="mt-4 mb-8 max-w-prose text-lg">
          Buy straight from the artist, and keep it all in your collection.
        </p>
        {patron}
      </section>
    </div>
  )
}
