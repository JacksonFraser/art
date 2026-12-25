import { ConvexError } from 'convex/values'
import { useState } from 'react'

/**
 * Run something that can fail, and keep what to tell the person if it does.
 * `submit` answers whether it worked.
 */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(work: () => Promise<unknown>) {
    setBusy(true)
    setProblem(null)
    try {
      await work()
      return true
    } catch (error) {
      setProblem(explain(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, submit }
}

function explain(error: unknown) {
  if (error instanceof ConvexError) return String(error.data)
  if (error instanceof PictureError) return error.message
  console.error(error)
  return 'That didn’t work. Check your connection and try again.'
}

export class PictureError extends Error {}
