import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkCard'
import type { Medium } from '#/lib/gallery'
import { mediums, pageTitle } from '#/lib/gallery'
import { startOf, usePages } from '#/lib/pages'
import { ButtonLink, Empty, FilterLink, Inline, Page, ShowMore } from '#/ui'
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

  const narrowed = medium || available || auction

  /** Black while it's on, and it says so to people who can't see that. */
  const filter = (label: string, on: boolean, search: Filters) => (
    <FilterLink
      key={label}
      to="/artworks"
      search={search}
      label={label}
      aria-current={on || undefined}
      color={on ? 'primary' : 'default'}
      variant={on ? 'filled' : 'outlined'}
    />
  )

  return (
    <Page title={medium ? mediums[medium] : 'Artworks'}>
      <Inline
        component="nav"
        aria-label="Filter artworks"
        sx={{ mb: { xs: 5, sm: 7 } }}
      >
        {filter('Everything', !medium, { available, auction })}
        {Object.entries(mediums).map(([key, label]) =>
          filter(label, medium === key, {
            medium: key as Medium,
            available,
            auction,
          }),
        )}
        <Inline sx={{ ml: { md: 'auto' } }}>
          {isOpen &&
            filter('Auctions', auction === true, {
              medium,
              auction: auction ? undefined : true,
            })}
          {filter('Only what’s for sale', available === true, {
            medium,
            available: available ? undefined : true,
          })}
        </Inline>
      </Inline>

      {items && <ArtworkGrid artworks={items} />}
      {items?.length === 0 &&
        !hasMore &&
        (narrowed ? (
          <Empty
            action={<ButtonLink to="/artworks">See everything</ButtonLink>}
          >
            Nothing like that is on the walls right now.
          </Empty>
        ) : (
          <Empty
            action={<ButtonLink to="/studio">Hang the first artwork</ButtonLink>}
          >
            The walls are empty for now.
          </Empty>
        ))}
      {hasMore && (
        <ShowMore
          loading={isLoading}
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
    </Page>
  )
}
