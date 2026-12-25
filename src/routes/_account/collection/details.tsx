import { createFileRoute } from '@tanstack/react-router'
import { DetailsForm } from '#/components/account/DetailsForm'
import { useMe } from '#/components/account/useMe'
import { PageTitle, useSaved } from '#/ui'

export const Route = createFileRoute('/_account/collection/details')({
  component: YourDetails,
})

function YourDetails() {
  const me = useMe()
  const [saved, setSaved] = useSaved()
  if (!me?.patron) return null

  return (
    <>
      <PageTitle title="Your details" />
      <DetailsForm details={me.patron} onSaved={setSaved} />
      {saved('Saved. Orders you’ve already made keep the old details.')}
    </>
  )
}
