import type { QueryClient } from '@tanstack/react-query'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import styles from '../styles.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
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
  'py-2 underline-offset-8 decoration-2 hover:underline aria-[current=page]:underline'

function Root() {
  return (
    <html lang="en-AU">
      <head>
        <HeadContent />
      </head>
      <body>
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link
            to="/"
            className="flex items-baseline gap-1 text-3xl leading-none font-bold"
          >
            Art
            <span aria-hidden className="size-2.5 rounded-full bg-dot" />
          </Link>
          <nav aria-label="Main" className="flex gap-6 text-lg font-medium">
            <Link to="/artworks" className={navLink}>
              Artworks
            </Link>
            <Link to="/artists" className={navLink}>
              Artists
            </Link>
          </nav>
        </header>
        <Outlet />
        <footer className="mt-24 border-t border-line">
          <p className="mx-auto max-w-6xl px-5 py-10 text-quiet sm:px-8">
            Every work here is one of a kind. A red dot means it has sold.
          </p>
        </footer>
        <Scripts />
      </body>
    </html>
  )
}
