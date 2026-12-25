import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { DetailsForm } from '#/components/account/DetailsForm'
import { useMe } from '#/components/account/useMe'

export const Route = createFileRoute('/_account/collection/details')({
  component: YourDetails,
})

function YourDetails() {
  const me = useMe()
  const [saved, setSaved] = useState(false)
  if (!me?.patron) return null

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Your details</h1>
      <DetailsForm details={me.patron} onSaved={() => setSaved(true)} />
      <p role="status" className="mt-6">
        {saved && 'Saved. Orders you’ve already made keep the old details.'}
      </p>
    </>
  )
}
