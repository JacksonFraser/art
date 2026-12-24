import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <main className="page py-24">
      <h1 className="text-4xl sm:text-6xl">Nothing hangs here</h1>
      <p className="mt-6 max-w-prose text-lg">
        The page may have moved, or the artwork may have been taken down.
      </p>
      <Link to="/artworks" className="text-link mt-6 inline-block text-lg">
        See all artworks
      </Link>
    </main>
  )
}
