import { useConvexAuth, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '#convex/_generated/api'

export type Me = NonNullable<FunctionReturnType<typeof api.account.me>>

/** Whoever is signed in, null for nobody, undefined until that's known. */
export function useMe(): Me | null | undefined {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const me = useQuery(api.account.me, isAuthenticated ? {} : 'skip')
  if (!isLoading && !isAuthenticated) return null
  return me ?? undefined
}
