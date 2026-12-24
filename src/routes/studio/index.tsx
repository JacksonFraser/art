import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { ProfileForm } from '#/components/studio/ProfileForm'
import { formatPrice, onSale } from '#/lib/gallery'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/studio/')({ component: YourWork })

function YourWork() {
  const me = useQuery(api.studio.me)
  const works = useQuery(api.studio.myWork)
  if (!me || !works) return null

  if (!me.artist) {
    return (
      <>
        <h1 className="text-4xl leading-none sm:text-6xl">First, who are you?</h1>
        <p className="mt-6 max-w-prose text-lg">
          This becomes your page in the gallery. You can change it later.
        </p>
        <ProfileForm />
      </>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-6">
        <h1 className="text-4xl leading-none sm:text-6xl">Your work</h1>
        <Link to="/studio/new" className="button">
          Add an artwork
        </Link>
      </div>
      {works.length === 0 ? (
        <p className="mt-10 max-w-prose text-lg">
          Nothing here yet. Your page appears under Artists once your first
          artwork is up.
        </p>
      ) : (
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 sm:grid-cols-3 sm:gap-x-10 lg:grid-cols-4">
          {works.map((work) => (
            <li key={work.id}>
              <Link
                to="/studio/$id"
                params={{ id: work.id }}
                className="group block"
              >
                <img
                  src={work.imageUrl ?? undefined}
                  alt={work.alt}
                  className="aspect-square w-full object-contain object-bottom"
                />
                <span className="mt-4 block font-medium underline-offset-4 group-hover:underline">
                  {work.title}
                </span>
              </Link>
              <p className="text-grey">
                {work.hidden
                  ? 'Taken down by the gallery'
                  : work.published
                    ? onSale[work.availability]
                    : 'Draft'}
                {work.priceCents !== undefined &&
                  `, ${formatPrice(work.priceCents)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
