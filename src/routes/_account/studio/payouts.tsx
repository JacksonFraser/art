import { createFileRoute } from '@tanstack/react-router'
import { useAction } from 'convex/react'
import { useEffect } from 'react'
import { useMe } from '#/components/account/useMe'
import { Problem } from '#/components/Field'
import { useSubmit } from '#/lib/submit'
import { api } from '#convex/_generated/api'

export const Route = createFileRoute('/_account/studio/payouts')({
  component: GettingPaid,
})

const words = {
  notStarted: {
    standing:
      'Before anyone can buy your work, Stripe needs to know who you are and where to send your money. It asks for ID and your bank details on its own site. The gallery never sees them.',
    button: 'Set it up with Stripe',
  },
  unfinished: {
    standing:
      'Stripe can’t pay you yet. It may still need something from you, or be checking what you sent.',
    button: 'Carry on with Stripe',
  },
  ready: {
    standing: 'You’re set up. Stripe can pay you when your work sells.',
    button: 'Change your details with Stripe',
  },
}

function GettingPaid() {
  const me = useMe()
  const check = useAction(api.payouts.check)
  const setUp = useAction(api.payouts.setUp)
  const { busy, problem, submit } = useSubmit()

  const payouts = me?.artist?.payouts
  // Stripe sends people back here, so see what has changed.
  const started = payouts === 'unfinished' || payouts === 'ready'
  useEffect(() => {
    if (started) void check().catch(() => {})
  }, [started, check])

  if (!me?.artist) return null
  if (!payouts) return <p className="text-lg">Payments aren’t connected yet.</p>

  const { standing, button } = words[payouts]
  return (
    <>
      <h1 className="text-4xl leading-none sm:text-6xl">Getting paid</h1>
      <p className="mt-6 max-w-prose text-lg">{standing}</p>
      <div className="mt-8 grid gap-6">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            submit(async () => window.location.assign(await setUp()))
          }
          className={
            payouts === 'ready'
              ? 'text-link cursor-pointer justify-self-start'
              : 'button justify-self-start'
          }
        >
          {busy ? 'Opening…' : button}
        </button>
        <Problem>{problem}</Problem>
      </div>
      <h2 className="mt-16 text-2xl">How a sale goes</h2>
      <ol className="mt-6 grid max-w-prose list-decimal gap-3 pl-6">
        <li>
          The buyer pays the gallery. You’ll find their address under Your
          sales.
        </li>
        <li>
          You send the work and mark it as sent. If that hasn’t happened within
          30 days, the buyer gets their money back.
        </li>
        <li>
          Once it arrives, you’re paid the price minus the gallery’s share. If
          the buyer says nothing, it counts as arrived 14 days after you sent
          it.
        </li>
      </ol>
    </>
  )
}
