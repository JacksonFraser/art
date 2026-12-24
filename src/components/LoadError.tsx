import { useRouter } from '@tanstack/react-router'

export function LoadError() {
  const router = useRouter()
  return (
    <main className="page py-24">
      <h1 className="text-4xl sm:text-6xl">This page didn’t load</h1>
      <p className="mt-6 max-w-prose text-lg">
        The gallery couldn’t reach its records. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={() => router.invalidate()}
        className="text-link mt-6 cursor-pointer text-lg"
      >
        Try again
      </button>
    </main>
  )
}
