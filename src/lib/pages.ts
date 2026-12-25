import { convexQuery } from '@convex-dev/react-query'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { usePaginatedQuery } from 'convex/react'
import type {
  PaginatedQueryArgs,
  PaginatedQueryItem,
  PaginatedQueryReference,
} from 'convex/react'
import type { PaginationResult } from 'convex/server'
import { useState } from 'react'

/** What to ask Convex for to get the first page of a list. */
export const startOf = (size: number) => ({
  paginationOpts: { numItems: size, cursor: null },
})

/**
 * A long list that grows a page at a time and stays live. Convex's own hook
 * can't run on the server, so what the route's loader fetched with `startOf`
 * fills in until it has started.
 */
export function usePages<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query>,
  size: number,
) {
  // The size only counts when a list opens. After that it grows by pages.
  const list = JSON.stringify(args)
  const [opened, setOpened] = useState({ list, size })
  if (opened.list !== list) setOpened({ list, size })

  const first = useQuery({
    ...convexQuery(query as PaginatedQueryReference, {
      ...args,
      ...startOf(opened.size),
    }),
    placeholderData: keepPreviousData,
  }).data as PaginationResult<PaginatedQueryItem<Query>> | undefined
  const { results, status, loadMore } = usePaginatedQuery(query, args, {
    initialNumItems: opened.size,
  })

  const isStarting = status === 'LoadingFirstPage'
  return {
    items: isStarting ? first?.page : results,
    hasMore: isStarting ? first?.isDone === false : status !== 'Exhausted',
    isLoading: isStarting || status === 'LoadingMore',
    loadMore,
  }
}
