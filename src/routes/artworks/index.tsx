import { convexQuery } from '@convex-dev/react-query'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import type { Medium } from '#/lib/gallery'
import { mediums, pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const PAGE = 24

interface Filters {
  medium?: Medium
  available?: boolean
  auction?: boolean
  show?: number
}

const isMedium = (value: unknown): value is Medium =>
  typeof value === 'string' && Object.hasOwn(mediums, value)

const artworksFor = ({ medium, available, auction, show }: Filters) =>
  convexQuery(api.artworks.list, {
    medium,
    only: auction ? 'auctions' : available ? 'forSale' : undefined,
    limit: show ?? PAGE,
  })

const buyingIsOpen = convexQuery(api.orders.buyingIsOpen, {})

export const Route = createFileRoute('/artworks/')({
  validateSearch: (search: Record<string, unknown>): Filters => ({
    medium: isMedium(search.medium) ? search.medium : undefined,
    available: search.available === true ? true : undefined,
    auction: search.auction === true ? true : undefined,
    show:
      typeof search.show === 'number' && search.show > PAGE
        ? search.show
        : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(artworksFor(deps)),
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
  const { data } = useQuery({
    ...artworksFor(filters),
    placeholderData: keepPreviousData,
  })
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

      {data && data.artworks.length > 0 && (
        <ArtworkGrid artworks={data.artworks} />
      )}
      {data?.artworks.length === 0 && (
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
      {data?.hasMore && (
        <Link
          to="/artworks"
          search={{ medium, available, auction, show: (show ?? PAGE) + PAGE }}
          resetScroll={false}
          className="text-link mt-20 inline-block py-2 text-lg"
        >
          Show more
        </Link>
      )}
    </main>
  )
}
