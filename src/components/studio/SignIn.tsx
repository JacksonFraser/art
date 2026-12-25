import {
  useOauth,
  useSignInWithGoogle,
} from '@convex-dev/auth/methods/google/react'
import { Problem } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

const afterGoogle = {
  ACCESS_DENIED: 'You closed Google before finishing, so you aren’t signed in.',
  EXPIRED: 'That took too long. Try again.',
  INVALID_FLOW: 'That sign-in was started somewhere else. Try again here.',
  OTHER_ERROR: 'Google couldn’t sign you in. Try again.',
}

export function SignIn() {
  const { signIn } = useSignInWithGoogle(api.auth)
  const { flowError } = useOauth()
  const { busy, problem, submit } = useSubmit()

  return (
    <main className="page pt-10 sm:pt-16">
      <h1 className="max-w-4xl text-4xl leading-none sm:text-6xl">
        Show and sell your own work
      </h1>
      <p className="mt-6 max-w-prose text-lg">
        Anyone can join. Sign in, tell people who you are, and hang your first
        artwork.
      </p>
      <button
        type="button"
        disabled={busy}
        className="button mt-10"
        onClick={() =>
          submit(async () => {
            const result = await signIn({
              redirectTo: `${window.location.origin}/studio`,
            })
            if (result.status === 'error') throw result.userError.cause
          })
        }
      >
        Continue with Google
      </button>
      <div className="mt-4">
        <Problem>
          {problem ?? (flowError && afterGoogle[flowError.error])}
        </Problem>
      </div>
      <p className="mt-10 max-w-prose text-sm text-grey">
        Your email address is only for signing in. It never shows on the site.
      </p>
    </main>
  )
}
