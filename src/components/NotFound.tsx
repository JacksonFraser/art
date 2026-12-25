import { ButtonLink, Page } from '#/ui'

export function NotFound() {
  return (
    <Page
      title="Nothing hangs here"
      lead="The page may have moved, or the artwork may have been taken down."
    >
      <ButtonLink to="/artworks">See all artworks</ButtonLink>
    </Page>
  )
}
