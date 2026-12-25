import { Link } from '@tanstack/react-router'
import type { Me } from './useMe'

/** For an artist at the patrons' door, or a patron at the artists'. */
export function WrongSide({ me }: { me: Me }) {
  return me.artist ? (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Artists only sell</h1>
      <p className="mt-6 max-w-prose text-lg">
        You’re signed in as an artist. To buy, sign out and use another Google
        account.
      </p>
      <Link to="/studio" className="text-link mt-6 inline-block text-lg">
        Go to your work
      </Link>
    </>
  ) : (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Patrons only buy</h1>
      <p className="mt-6 max-w-prose text-lg">
        You’re signed in as a patron. To sell, sign out and use another Google
        account.
      </p>
      <Link to="/collection" className="text-link mt-6 inline-block text-lg">
        Go to your collection
      </Link>
    </>
  )
}
