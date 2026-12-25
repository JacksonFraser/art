import { convexQuery } from '@convex-dev/react-query'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArtworkGrid } from '#/components/ArtworkCard'
import { SaleStatus } from '#/components/SaleStatus'
import type { Artwork } from '#/lib/gallery'
import { startOf } from '#/lib/pages'
import {
  ButtonLink,
  Container,
  Dark,
  Inline,
  Link,
  Mat,
  Muted,
  Section,
  Split,
  Stack,
  Typography,
} from '#/ui'
import { api } from '#convex/_generated/api'

const latest = convexQuery(api.artworks.list, startOf(7))

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(latest),
  component: Home,
})

function Home() {
  const { data } = useSuspenseQuery(latest)
  const [lead, ...rest] = data.page

  return (
    <main>
      <Dark>
        <Container sx={{ py: { xs: 6, md: 10 } }}>
          <Split>
            <Stack sx={{ gap: 4, py: { md: 8 } }}>
              <Typography variant="h1">
                Original work, straight from the artist
              </Typography>
              <Typography variant="subtitle1" color="textSecondary">
                {lead
                  ? 'Every piece is one of a kind, and the person who made it sends it to you.'
                  : 'The first artworks will hang here soon.'}
              </Typography>
              <Inline>
                <ButtonLink to="/artworks" size="large">
                  See the artworks
                </ButtonLink>
                <ButtonLink to="/studio" size="large" variant="outlined">
                  Sell your work
                </ButtonLink>
              </Inline>
            </Stack>
            {lead && <Lead artwork={lead} />}
          </Split>
        </Container>
      </Dark>
      {rest.length > 0 && (
        <Container>
          <Section title="New">
            <ArtworkGrid artworks={rest} />
          </Section>
        </Container>
      )}
    </main>
  )
}

function Lead({ artwork }: { artwork: Artwork }) {
  return (
    <Link
      to="/artworks/$slug"
      params={{ slug: artwork.slug }}
      underline="none"
      sx={{ display: 'block' }}
    >
      <Mat picture={artwork.image} eager />
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', gap: 3, mt: 2 }}
      >
        <div>
          <Typography component="h2" variant="subtitle2">
            {artwork.title}
          </Typography>
          <Muted variant="body2">
            {artwork.artist.name}
          </Muted>
        </div>
        <SaleStatus artwork={artwork} />
      </Stack>
    </Link>
  )
}
