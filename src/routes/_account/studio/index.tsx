import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useMe } from '#/components/account/useMe'
import { ArtworkCard } from '#/components/ArtworkCard'
import { formatPrice, onSale } from '#/lib/gallery'
import { Box, ButtonLink, Cards, Empty, Link, Notice, PageTitle } from '#/ui'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/studio/')({ component: YourWork })

function YourWork() {
  const me = useMe()
  const works = useQuery(api.studio.myWork)
  if (!works) return null

  const payouts = me?.artist?.payouts
  const cannotSell =
    (payouts === 'notStarted' || payouts === 'unfinished') &&
    works.some((work) => work.availability === 'available')

  const add = <ButtonLink to="/studio/new">Add an artwork</ButtonLink>
  return (
    <>
      <PageTitle title="Your work" action={works.length > 0 && add} />
      {cannotSell && (
        <Box sx={{ mb: 5 }}>
          <Notice>
            Nobody can buy your work until the gallery can pay you.{' '}
            <Link to="/studio/payouts">Set that up</Link>
          </Notice>
        </Box>
      )}
      {works.length === 0 ? (
        <Empty action={add}>
          Nothing here yet. Your page appears under Artists once your first
          artwork is up.
        </Empty>
      ) : (
        <Cards most={4}>
          {works.map((work) => (
            <ArtworkCard
              key={work.id}
              link={{ to: '/studio/$id', params: { id: work.id } }}
              picture={work.imageUrl ? { url: work.imageUrl, alt: work.alt } : null}
              title={work.title}
            >
              {work.hidden
                ? 'Taken down by the gallery'
                : work.published
                  ? onSale[work.availability]
                  : 'Draft'}
              {work.priceCents !== undefined &&
                `, ${formatPrice(work.priceCents)}`}
            </ArtworkCard>
          ))}
        </Cards>
      )}
    </>
  )
}
