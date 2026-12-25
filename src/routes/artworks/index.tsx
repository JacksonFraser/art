import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import { ShowMore } from '#/components/ShowMore'
import type { Medium } from '#/lib/gallery'
import { mediums, pageTitle } from '#/lib/gallery'
import { startOf, usePages } from '#/lib/pages'
import { api } from '#convex/_generated/api'

const PAGE = 24

interface Filters {
  medium?: Medium
  available?: boolean
  auction?: boolean
  /** How far down the list they'd got, so coming back opens it that long. */
  show?: number
}

const isMedium = (value: unknown): value is Medium =>
  typeof value === 'string' && Object.hasOwn(mediums, value)

const matching = ({ medium, available, auction }: Filters) => ({
  medium,
  only: auction
    ? ('auctions' as const)
    : available
      ? ('forSale' as const)
      : undefined,
})

const buyingIsOpen = convexQuery(api.orders.buyingIsOpen, {})

export const Route = createFileRoute('/artworks/')({
  validateSearch: (search: Record<string, unknown>): Filters => ({
    medium: isMedium(search.medium) ? search.medium : undefined,
    available: search.available === true ? true : undefined,
    auction: search.auction === true ? true : undefined,
    show:
      Number.isInteger(search.show) && Number(search.show) > PAGE
        ? Number(search.show)
        : undefined,
  }),
  loaderDeps: ({ search: { medium, available, auction } }) => ({
    medium,
    available,
    auction,
  }),
  // Showing more changes the address too, and the page already has the rest.
  shouldReload: false,
  gcTime: 0,
  loader: ({ context, deps, location }) =>
    Promise.all([
      context.queryClient.ensureQueryData(
        convexQuery(api.artworks.list, {
          ...matching(deps),
          ...startOf((location.search as Filters).show ?? PAGE),
        }),
      ),
      context.queryClient.ensureQueryData(buyingIsOpen),
    ]),
  head: () => ({ meta: [{ title: pageTitle('Artworks') }] }),
  component: Artworks,
})

function FilterLink({
  search,
  on,
  children,
}: {
  search: Filters
  on: boolean
  children: ReactNode
}) {
  return (
    <Link
      to="/artworks"
      search={search}
      // Without `exact`, a link also counts as current on any narrower filter.
      activeOptions={{ exact: true }}
      aria-current={on || undefined}
      className={`inline-flex min-h-11 items-center underline-offset-[0.4em] ${
        on ? 'underline' : 'text-grey hover:text-black'
      }`}
    >
      {children}
    </Link>
  )
}

function Artworks() {
  const filters = Route.useSearch()
  const { medium, available, auction, show } = filters
  const navigate = Route.useNavigate()
  const { items, hasMore, isLoading, loadMore } = usePages(
    api.artworks.list,
    matching(filters),
    show ?? PAGE,
  )
  const { data: isOpen } = useQuery(buyingIsOpen)

  return (
    <main className="page pt-10 sm:pt-16">
      <h1 className="text-4xl leading-none sm:text-6xl">
        {medium ? mediums[medium] : 'Artworks'}
      </h1>
      <nav aria-label="Filter artworks" className="mt-6 mb-12 flex flex-wrap gap-x-6 sm:mb-20">
        <FilterLink search={{ available, auction }} on={!medium}>
          Everything
        </FilterLink>
        {Object.entries(mediums).map(([key, label]) => (
          <FilterLink
            key={key}
            search={{ medium: key as Medium, available, auction }}
            on={medium === key}
          >
            {label}
          </FilterLink>
        ))}
        <span className="flex flex-wrap gap-x-6 sm:ml-auto">
          {isOpen && (
            <FilterLink
              search={{ medium, auction: auction ? undefined : true }}
              on={auction === true}
            >
              Auctions
            </FilterLink>
          )}
          <FilterLink
            search={{ medium, available: available ? undefined : true }}
            on={available === true}
          >
            Only what’s for sale
          </FilterLink>
        </span>
      </nav>

      {items && items.length > 0 && <ArtworkGrid artworks={items} />}
      {items?.length === 0 && !hasMore && (
        <p className="py-10 text-lg">
          {medium || available || auction ? (
            <>
              Nothing like that is on the walls right now.{' '}
              <Link to="/artworks" className="text-link">
                See everything
              </Link>
            </>
          ) : (
            <>
              The walls are empty for now.{' '}
              <Link to="/studio" className="text-link">
                Hang the first artwork
              </Link>
            </>
          )}
        </p>
      )}
      {hasMore && (
        <ShowMore
          disabled={isLoading}
          onClick={() => {
            loadMore(PAGE)
            void navigate({
              search: { ...filters, show: (items?.length ?? 0) + PAGE },
              replace: true,
              resetScroll: false,
            })
          }}
        />
      )}
    </main>
  )
}
