import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { Outlet, createFileRoute } from '@tanstack/react-router'
import { Opening } from '#/components/account/Opening'
import { api } from '#convex/_generated/api'

/**
 * Every page that depends on who is signed in. The session lives in the
 * browser, so none of them are drawn on the server.
 */
export const Route = createFileRoute('/_account')({
  ssr: false,
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  pendingComponent: Opening,
  component: Account,
})

function Account() {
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
      <Outlet />
    </ConvexAuthProvider>
  )
}
