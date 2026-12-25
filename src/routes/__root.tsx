import geist from '@fontsource-variable/geist/index.css?url'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import type { QueryClient } from '@tanstack/react-query'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type { ConvexReactClient } from 'convex/react'
import { PolicyLinks } from '#/components/Policy'
import {
  ButtonLink,
  Container,
  Dark,
  Link,
  Look,
  Muted,
  NavLink,
  Stack,
  Typography,
} from '#/ui'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
  convex: ConvexReactClient
}>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Art | Original work, straight from the artist' },
      {
        name: 'description',
        content: 'An online gallery where artists show and sell original work.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: geist },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  component: Root,
})

function Root() {
  return (
    <html lang="en-AU">
      <head>
        <HeadContent />
      </head>
      <body>
        <Look>
          <Header />
          <Outlet />
          <Footer />
        </Look>
        <Scripts />
      </body>
    </html>
  )
}

function Header() {
  return (
    <AppBar
      position="sticky"
      color="transparent"
      elevation={0}
      sx={{
        bgcolor: 'rgb(255 255 255 / 0.86)',
        backdropFilter: 'blur(14px)',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Container>
        <Toolbar disableGutters sx={{ justifyContent: 'space-between' }}>
          <Link
            to="/"
            underline="none"
            sx={{ fontSize: '1.375rem', fontWeight: 700, letterSpacing: '-0.05em' }}
          >
            Art
          </Link>
          <Stack
            component="nav"
            aria-label="Main"
            direction="row"
            sx={{ gap: 0.5, mr: { xs: -1.25, sm: -1.75 } }}
          >
            <NavLink to="/artworks">Artworks</NavLink>
            <NavLink to="/artists">Artists</NavLink>
            <NavLink to="/account">Account</NavLink>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  )
}

function Footer() {
  return (
    <Dark component="footer" sx={{ mt: { xs: 10, sm: 16 } }}>
      <Container
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 5,
          py: { xs: 7, sm: 10 },
        }}
      >
        <div>
          <Typography component="p" variant="h1">
            Art
          </Typography>
          <Muted sx={{ mt: 2, mb: 5 }}>
            Every work here is one of a kind.
          </Muted>
          <PolicyLinks />
        </div>
        <ButtonLink to="/studio" variant="outlined">
          Sell your work here
        </ButtonLink>
      </Container>
    </Dark>
  )
}
