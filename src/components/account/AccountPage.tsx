import { useAuthActions } from '@convex-dev/auth/react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Me } from './useMe'

const link =
  'py-2 underline-offset-[0.4em] hover:underline aria-[current=page]:underline'

/** The frame around every signed-in page, with the links that side has. */
export function AccountPage({ me, children }: { me: Me; children: ReactNode }) {
  const { signOut } = useAuthActions()
  return (
    <main className="page pt-6 sm:pt-10">
      <nav
        aria-label="Your account"
        className="flex flex-wrap gap-x-6 text-grey"
      >
        {me.artist && (
          <>
            <Link to="/studio" activeOptions={{ exact: true }} className={link}>
              Your work
            </Link>
            <Link to="/studio/profile" className={link}>
              Your page
            </Link>
          </>
        )}
        {me.patron && (
          <>
            <Link
              to="/collection"
              activeOptions={{ exact: true }}
              className={link}
            >
              Your collection
            </Link>
            <Link to="/collection/details" className={link}>
              Your details
            </Link>
          </>
        )}
        {me.isAdmin && (
          <Link to="/manage" className={link}>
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
      <div className="mt-8 sm:mt-12">{children}</div>
    </main>
  )
}
