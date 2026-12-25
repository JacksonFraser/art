import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { AuctionPanel } from '#/components/auction/AuctionPanel'
import { ConfirmButton } from '#/components/ConfirmButton'
import { Problem } from '#/components/Field'
import { WorkForm } from '#/components/studio/WorkForm'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/studio/$id')({ component: EditWork })

function EditWork() {
  const { id } = Route.useParams()
  const works = useQuery(api.studio.myWork)
  const updateWork = useMutation(api.studio.updateWork)
  const removeWork = useMutation(api.studio.removeWork)
  const navigate = useNavigate()
  const { busy, problem, submit } = useSubmit()

  if (!works) return null
  const work = works.find((candidate) => candidate.id === id)
  if (!work) {
    return (
      <p className="text-lg">
        That artwork isn’t in your studio.{' '}
        <Link to="/studio" className="text-link">
          See your work
        </Link>
      </p>
    )
  }

  const toStudio = () => navigate({ to: '/studio' })
  const inUse =
    work.availability !== 'available' && work.availability !== 'notForSale'
  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-24">
      <div>
        <h1 className="text-4xl leading-none sm:text-6xl">{work.title}</h1>
        <AuctionPanel work={work} />
        {work.availability === 'auction' ? (
          <p className="mt-10 max-w-prose text-grey">
            Nothing else can change while it’s in an auction.
          </p>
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
          <div className="mt-12 grid gap-4">
            <ConfirmButton
              label="Delete this artwork"
              question="This can’t be undone."
              confirm="Delete it"
              disabled={busy}
              onConfirm={() =>
                submit(async () => {
                  await removeWork({ id: work.id })
                  await toStudio()
                })
              }
            />
            <Problem>{problem}</Problem>
          </div>
        )}
      </div>
      <img
        src={work.imageUrl ?? undefined}
        alt={work.alt}
        className="order-first max-h-[70svh] lg:order-none"
      />
    </div>
  )
}
