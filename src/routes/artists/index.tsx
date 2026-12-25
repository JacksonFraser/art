import { convexQuery } from '@convex-dev/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { pageTitle } from '#/lib/gallery'
import { startOf, usePages } from '#/lib/pages'
import {
  Box,
  ButtonLink,
  Empty,
  Link,
  Mat,
  Muted,
  Page,
  Rows,
  ShowMore,
  Split,
  Stack,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'

const PAGE = 20
const first = convexQuery(api.artists.list, startOf(PAGE))

export const Route = createFileRoute('/artists/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(first),
  head: () => ({ meta: [{ title: pageTitle('Artists') }] }),
  component: Artists,
})

function Artists() {
  const artists = usePages(api.artists.list, {}, PAGE)
  return (
    <Page title="Artists">
      {artists.items?.length === 0 && (
        <Empty action={<ButtonLink to="/studio">Be the first</ButtonLink>}>
          Nobody is on show yet.
        </Empty>
      )}
      <Rows>
        {artists.items?.map(({ slug, name, location, bio, latest }) => (
          <li key={slug}>
            <Split>
              <Stack sx={{ gap: 1 }}>
                <Typography variant="h2">
                  <Link to="/artists/$slug" params={{ slug }} underline="hover">
                    {name}
                  </Link>
                </Typography>
                {location && (
                  <Muted>{location}</Muted>
                )}
                <Typography sx={{ mt: 1 }}>{bio}</Typography>
              </Stack>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: { xs: 1, sm: 2 },
                }}
              >
                {latest.map((artwork) => (
                  <Link
                    key={artwork.slug}
                    to="/artworks/$slug"
                    params={{ slug: artwork.slug }}
                  >
                    <Mat picture={artwork.image} />
                  </Link>
                ))}
              </Box>
            </Split>
          </li>
        ))}
      </Rows>
      {artists.hasMore && (
        <ShowMore
          loading={artists.isLoading}
          onClick={() => artists.loadMore(PAGE)}
        />
      )}
    </Page>
  )
}
