import { createFileRoute } from '@tanstack/react-router'
import { useMe } from '#/components/account/useMe'
import { ProfileForm } from '#/components/studio/ProfileForm'
import { ButtonLink, PageTitle, useSaved } from '#/ui'

export const Route = createFileRoute('/_account/studio/profile')({
  component: YourPage,
})

function YourPage() {
  const me = useMe()
  const [saved, setSaved] = useSaved()
  if (!me?.artist) return null

  return (
    <>
      <PageTitle
        title="Your page"
        action={
          <ButtonLink
            to="/artists/$slug"
            params={{ slug: me.artist.slug }}
            variant="outlined"
          >
            See your page
          </ButtonLink>
        }
      />
      <ProfileForm profile={me.artist} onSaved={setSaved} />
      {saved('Saved.')}
    </>
  )
}
