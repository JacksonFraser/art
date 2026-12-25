import { ConvexAuthProvider, useAuthActions } from '@convex-dev/auth/react'
import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { useConvexAuth, useQuery } from 'convex/react'
import { SignIn } from '#/components/studio/SignIn'
import { pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

/**
 * Everything under /studio needs a signed-in person, whose session lives in
 * the browser, so none of it is drawn on the server.
 */
export const Route = createFileRoute('/studio')({
  ssr: false,
  head: () => ({
    meta: [
      { title: pageTitle('Studio') },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  pendingComponent: Opening,
  component: Studio,
})

function Opening() {
  return <main className="page pt-10 text-grey sm:pt-16">Opening…</main>
}

function Studio() {
  const { convex } = Route.useRouteContext()
  return (
    <ConvexAuthProvider
      client={convex}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <Door />
    </ConvexAuthProvider>
  )
}

function Door() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const { signOut } = useAuthActions()
  const me = useQuery(api.studio.me, isAuthenticated ? {} : 'skip')

  if (!isLoading && !isAuthenticated) return <SignIn />
  if (!me) return <Opening />

  const link =
    'py-2 underline-offset-[0.4em] hover:underline aria-[current=page]:underline'
  return (
    <main className="page pt-6 sm:pt-10">
      <nav aria-label="Studio" className="flex flex-wrap gap-x-6 text-grey">
        <Link to="/studio" activeOptions={{ exact: true }} className={link}>
          Your work
        </Link>
        <Link to="/studio/profile" className={link}>
          Your page
        </Link>
        {me.isAdmin && (
          <Link to="/studio/manage" className={link}>
            Manage the gallery
          </Link>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          className="ml-auto cursor-pointer py-2 hover:underline"
        >
          Sign out
        </button>
      </nav>
      {me.artist?.hidden && (
        <p className="mt-6 border border-black p-4">
          The gallery has taken your page down, so none of your work shows.
        </p>
      )}
      <div className="mt-8 sm:mt-12">
        <Outlet />
      </div>
    </main>
  )
}
