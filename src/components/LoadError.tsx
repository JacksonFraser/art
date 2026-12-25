import { useRouter } from '@tanstack/react-router'
import { ActionButton, Page } from '#/ui'

export function LoadError() {
  const router = useRouter()
  return (
    <Page
      title="This page didn’t load"
      lead="The gallery couldn’t reach its records. Try again in a moment."
    >
      <ActionButton onAction={() => router.invalidate()}>Try again</ActionButton>
    </Page>
  )
}
