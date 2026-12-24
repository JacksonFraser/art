import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <h1 className="text-4xl font-bold sm:text-5xl">Nothing hangs here</h1>
      <p className="mt-4 max-w-prose text-lg">
        The page may have moved, or the artwork may have been taken down.
      </p>
      <Link
        to="/artworks"
        className="mt-6 inline-block text-lg font-semibold underline underline-offset-4"
      >
        See all artworks
      </Link>
    </main>
  )
}
