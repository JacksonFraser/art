import { useAuthActions } from '@convex-dev/auth/react'

/** Signs out, which leaves this page showing its own way back in. */
export function SwitchAccount() {
  const { signOut } = useAuthActions()
  return (
    <button type="button" className="button" onClick={() => void signOut()}>
      Use another Google account
    </button>
  )
}
