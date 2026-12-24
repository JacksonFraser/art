import { convexQuery } from '@convex-dev/react-query'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkGrid'
import type { Medium } from '#/lib/gallery'
import { mediums, pageTitle } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

const PAGE = 24

interface Filters {
  medium?: Medium
  available?: boolean
  show?: number
}

const isMedium = (value: unknown): value is Medium =>
  typeof value === 'string' && Object.hasOwn(mediums, value)

const artworksFor = ({ medium, available, show }: Filters) =>
  convexQuery(api.artworks.list, {
    medium,
    availableOnly: available,
    limit: show ?? PAGE,
  })

export const Route = createFileRoute('/artworks/')({
  validateSearch: (search: Record<string, unknown>): Filters => ({
    medium: isMedium(search.medium) ? search.medium : undefined,
    available: search.available === true ? true : undefined,
    show:
      typeof search.show === 'number' && search.show > PAGE
        ? search.show
        : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(artworksFor(deps)),
  head: () => ({ meta: [{ title: pageTitle('Artworks') }] }),
  component: Artworks,
})

const filterLink =
  'inline-flex min-h-11 items-center border border-line px-4 font-medium hover:border-ink aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-paper'

function Artworks() {
  const filters = Route.useSearch()
  const { medium, available, show } = filters
  const { data } = useQuery({
    ...artworksFor(filters),
    placeholderData: keepPreviousData,
  })

  return (
    <main className="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">
      <h1 className="text-4xl font-bold sm:text-5xl">
        {medium ? mediums[medium] : 'Artworks'}
      </h1>
      <nav aria-label="Filter artworks" className="mt-6 mb-10 flex flex-wrap gap-2">
        <Link
          to="/artworks"
          search={{ available }}
          aria-current={!medium}
          className={filterLink}
        >
          Everything
        </Link>
        {Object.entries(mediums).map(([key, label]) => (
          <Link
            key={key}
            to="/artworks"
            search={{ medium: key as Medium, available }}
            aria-current={medium === key}
            className={filterLink}
          >
            {label}
          </Link>
        ))}
        <Link
          to="/artworks"
          search={{ medium, available: available ? undefined : true }}
          aria-current={available === true}
          className={`${filterLink} sm:ml-auto`}
        >
          Only what’s for sale
        </Link>
      </nav>

      {data && data.artworks.length > 0 && (
        <ArtworkGrid artworks={data.artworks} />
      )}
      {data?.artworks.length === 0 && (
        <p className="py-10 text-lg">
          Nothing like that is on the walls right now.{' '}
          <Link
            to="/artworks"
            className="font-semibold underline underline-offset-4"
          >
            See everything
          </Link>
        </p>
      )}
      {data?.hasMore && (
        <Link
          to="/artworks"
          search={{ medium, available, show: (show ?? PAGE) + PAGE }}
          resetScroll={false}
          className="mt-14 inline-flex min-h-12 items-center bg-ink px-6 text-lg font-semibold text-paper"
        >
          Show more
        </Link>
      )}
    </main>
  )
}
