import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { AuctionPanel } from '#/components/auction/AuctionPanel'
import { WorkForm } from '#/components/studio/WorkForm'
import {
  ButtonLink,
  ConfirmButton,
  Empty,
  Mat,
  Muted,
  PageTitle,
  Split,
  Stack,
} from '#/ui'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/studio/$id')({ component: EditWork })

function EditWork() {
  const { id } = Route.useParams()
  const works = useQuery(api.studio.myWork)
  const updateWork = useMutation(api.studio.updateWork)
  const removeWork = useMutation(api.studio.removeWork)
  const navigate = useNavigate()

  if (!works) return null
  const work = works.find((candidate) => candidate.id === id)
  if (!work) {
    return (
      <Empty action={<ButtonLink to="/studio">See your work</ButtonLink>}>
        That artwork isn’t in your studio.
      </Empty>
    )
  }

  const toStudio = () => navigate({ to: '/studio' })
  const inUse =
    work.availability !== 'available' && work.availability !== 'notForSale'
  return (
    <>
      <PageTitle title={work.title} />
      <Split>
        <Mat
          picture={work.imageUrl ? { url: work.imageUrl, alt: work.alt } : null}
        />
        <Stack sx={{ gap: 5, alignItems: 'flex-start' }}>
          <AuctionPanel work={work} />
          {work.availability === 'auction' ? (
            <Muted>
              Nothing else can change while it’s in an auction.
            </Muted>
          ) : (
            <WorkForm
              key={work.id}
              work={work}
              availability={work.availability}
              onSave={async (details) => {
                await updateWork({ id: work.id, work: details })
                await toStudio()
              }}
            />
          )}
          {!inUse && (
            <ConfirmButton
              variant="outlined"
              label="Delete this artwork"
              question="This can’t be undone."
              confirm="Delete it"
              onConfirm={async () => {
                await removeWork({ id: work.id })
                await toStudio()
              }}
            />
          )}
        </Stack>
      </Split>
    </>
  )
}
