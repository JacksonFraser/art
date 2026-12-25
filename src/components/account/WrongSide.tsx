import { Link } from '@tanstack/react-router'
import { SwitchAccount } from './SwitchAccount'
import type { Me } from './useMe'

/** For an artist at the patrons' door, or a patron at the artists'. */
export function WrongSide({ me }: { me: Me }) {
  return me.artist ? (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Artists only sell</h1>
      <p className="mt-6 max-w-prose text-lg">
        This Google account is an artist’s, so it can’t buy. Patrons need an
        account of their own.
      </p>
      <p className="mt-10 mb-6">
        <SwitchAccount />
      </p>
      <Link to="/studio" className="text-link">
        Go to your work
      </Link>
    </>
  ) : (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Patrons only buy</h1>
      <p className="mt-6 max-w-prose text-lg">
        This Google account is a patron’s, so it can’t sell. Artists need an
        account of their own.
      </p>
      <p className="mt-10 mb-6">
        <SwitchAccount />
      </p>
      <Link to="/collection" className="text-link">
        Go to your collection
      </Link>
    </>
  )
}
