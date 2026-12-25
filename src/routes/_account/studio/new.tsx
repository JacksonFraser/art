import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { WorkForm } from '#/components/studio/WorkForm'
import { preparePicture } from '#/lib/picture'
import { PictureError } from '#/lib/submit'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/studio/new')({ component: NewWork })

function NewWork() {
  const startUpload = useMutation(api.studio.startUpload)
  const addWork = useMutation(api.studio.addWork)
  const navigate = useNavigate()

  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Add an artwork</h1>
      <WorkForm
        onSave={async (work, picture) => {
          if (!picture) throw new PictureError('Choose a picture first.')
          const { blob, width, height } = await preparePicture(picture)
          const response = await fetch(await startUpload(), {
            method: 'POST',
            headers: { 'Content-Type': blob.type },
            body: blob,
          })
          if (!response.ok) throw new Error(`Upload failed: ${response.status}`)
          const { storageId } = await response.json()
          await addWork({ work, image: { storageId, width, height } })
          await navigate({ to: '/studio' })
        }}
      />
    </>
  )
}
