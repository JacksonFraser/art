import type { QueryClient } from '@tanstack/react-query'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type { ConvexReactClient } from 'convex/react'
import styles from '../styles.css?url'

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
      { rel: 'stylesheet', href: styles },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  component: Root,
})

const navLink =
  'py-2 underline-offset-[0.4em] hover:underline aria-[current=page]:underline'

function Root() {
  return (
    <html lang="en-AU">
      <head>
        <HeadContent />
      </head>
      <body>
        <header className="page flex items-center justify-between py-5">
          <Link to="/" className="py-2 text-xl font-medium tracking-tight">
            Art
          </Link>
          <nav aria-label="Main" className="flex gap-5 sm:gap-7">
            <Link to="/artworks" className={navLink}>
              Artworks
            </Link>
            <Link to="/artists" className={navLink}>
              Artists
            </Link>
            <Link to="/account" className={navLink}>
              Account
            </Link>
          </nav>
        </header>
        <Outlet />
        <footer className="page mt-28 sm:mt-40">
          <p className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-hairline py-8 text-sm text-grey">
            <span>Every work here is one of a kind. A dot means it has sold.</span>
            <Link to="/studio" className="text-link">
              Sell your work here
            </Link>
          </p>
        </footer>
        <Scripts />
      </body>
    </html>
  )
}
