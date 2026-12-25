import {
  useOauth,
  useSignInWithGoogle,
} from '@convex-dev/auth/methods/google/react'
import type { ReactNode } from 'react'
import { Problem } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

const afterGoogle = {
  ACCESS_DENIED: 'You closed Google before finishing, so you aren’t signed in.',
  EXPIRED: 'That took too long. Try again.',
  INVALID_FLOW: 'That sign-in was started somewhere else. Try again here.',
  OTHER_ERROR: 'Google couldn’t sign you in. Try again.',
}

/** Google brings people back to `returnTo`, which says which door they used. */
export function GoogleButton({
  returnTo,
  children = 'Continue with Google',
}: {
  returnTo: string
  children?: string
}) {
  const { signIn } = useSignInWithGoogle(api.auth)
  const { busy, problem, submit } = useSubmit()

  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="button"
        onClick={() =>
          submit(async () => {
            const result = await signIn({
              redirectTo: window.location.origin + returnTo,
            })
            if (result.status === 'error') throw result.userError.cause
          })
        }
      >
        {children}
      </button>
      <div className="mt-4">
        <Problem>{problem}</Problem>
      </div>
    </>
  )
}

/** What went wrong at Google, on the page it came back to. */
export function GoogleProblem() {
  const { flowError } = useOauth()
  return <Problem>{flowError && afterGoogle[flowError.error]}</Problem>
}

const doors = {
  artist: {
    returnTo: '/studio',
    heading: 'Show and sell your own work',
    pitch:
      'Artists sign in here. Tell people who you are, and hang your first artwork.',
    other: 'Here to buy?',
    note: 'Your email address is only for signing in. It never shows on the site.',
  },
  patron: {
    returnTo: '/collection',
    heading: 'Buy work straight from the artist',
    pitch:
      'Patrons sign in here. Everything you buy is kept together in your collection.',
    other: 'Here to sell?',
    note: 'Your email address is for signing in and for your orders. It never shows on the site.',
  },
}

/** The sign-in page for one side of the gallery. */
export function SignIn({
  as,
  otherDoor,
}: {
  as: keyof typeof doors
  otherDoor: ReactNode
}) {
  const door = doors[as]
  return (
    <main className="page pt-10 sm:pt-16">
      <h1 className="max-w-4xl text-4xl leading-none sm:text-6xl">
        {door.heading}
      </h1>
      <p className="mt-6 mb-10 max-w-prose text-lg">{door.pitch}</p>
      <GoogleButton returnTo={door.returnTo} />
      <GoogleProblem />
      <p className="mt-10 max-w-prose text-sm text-grey">{door.note}</p>
      <p className="mt-2 text-sm text-grey">
        {door.other} {otherDoor}
      </p>
    </main>
  )
}
