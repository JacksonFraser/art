import { useRouter } from '@tanstack/react-router'

export function LoadError() {
  const router = useRouter()
  return (
    <main className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
      <h1 className="text-4xl font-bold sm:text-5xl">This page didn’t load</h1>
      <p className="mt-4 max-w-prose text-lg">
        The gallery couldn’t reach its records. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={() => router.invalidate()}
        className="mt-6 cursor-pointer bg-ink px-5 py-3 text-lg font-semibold text-paper"
      >
        Try again
      </button>
    </main>
  )
}
