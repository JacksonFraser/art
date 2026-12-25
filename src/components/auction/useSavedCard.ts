import { useAction } from 'convex/react'
import { useEffect } from 'react'
import { api } from '#convex/_generated/api'

/** Back from saving a card, so find out about it before Stripe says so. */
export function useSavedCard(justSaved: boolean) {
  const check = useAction(api.cards.check)
  useEffect(() => {
    if (justSaved) void check().catch(() => {})
  }, [justSaved, check])
}
