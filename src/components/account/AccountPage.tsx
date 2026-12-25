import { useAuthActions } from '@convex-dev/auth/react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Me } from './useMe'

const link =
  'py-2 underline-offset-[0.4em] hover:underline aria-[current=page]:underline'

/**
 * The frame around every signed-in page. Each side has its own links, and a way
 * across to the other one.
 */
export function AccountPage({
  me,
  side,
  children,
}: {
  me: Me
  side?: 'artist' | 'patron'
  children: ReactNode
}) {
  const { signOut } = useAuthActions()
  return (
    <main className="page pt-6 sm:pt-10">
      <nav
        aria-label="Your account"
        className="flex flex-wrap gap-x-6 text-grey"
      >
        {side === 'artist' && me.artist && (
          <>
            <Link to="/studio" activeOptions={{ exact: true }} className={link}>
              Your work
            </Link>
            <Link to="/studio/profile" className={link}>
              Your page
            </Link>
            {me.artist.payouts && (
              <>
                <Link to="/studio/sales" className={link}>
                  Your sales
                </Link>
                <Link to="/studio/payouts" className={link}>
                  Getting paid
                </Link>
              </>
            )}
          </>
        )}
        {side === 'patron' && me.patron && (
          <>
            <Link
              to="/collection"
              activeOptions={{ exact: true }}
              className={link}
            >
              Your collection
            </Link>
            {me.canTrade && (
              <Link to="/collection/bids" className={link}>
                Your bids
              </Link>
            )}
            <Link to="/collection/details" className={link}>
              Your details
            </Link>
          </>
        )}
        {side !== 'artist' && me.artist && (
          <Link to="/studio" className={link}>
            Your studio
          </Link>
        )}
        {side !== 'patron' && me.patron && (
          <Link to="/collection" className={link}>
            Your collection
          </Link>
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
      {side === 'artist' && me.artist?.hidden && (
        <p className="mt-6 border border-black p-4">
          The gallery has taken your page down, so none of your work shows.
        </p>
      )}
      <div className="mt-8 sm:mt-12">{children}</div>
    </main>
  )
}
