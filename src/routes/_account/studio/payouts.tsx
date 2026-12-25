import { createFileRoute } from '@tanstack/react-router'
import { useAction } from 'convex/react'
import { useEffect } from 'react'
import { useMe } from '#/components/account/useMe'
import { ActionButton, Box, PageTitle, READABLE, Section } from '#/ui'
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

  const payouts = me?.artist?.payouts
  // Stripe sends people back here, so see what has changed.
  const started = payouts === 'unfinished' || payouts === 'ready'
  useEffect(() => {
    if (started) void check().catch(() => {})
  }, [started, check])

  if (!me?.artist) return null
  if (!payouts) {
    return <PageTitle title="Getting paid" lead="Payments aren’t connected yet." />
  }

  const { standing, button } = words[payouts]
  return (
    <>
      <PageTitle title="Getting paid" lead={standing} />
      <ActionButton
        size="large"
        variant={payouts === 'ready' ? 'outlined' : 'contained'}
        onAction={async () => window.location.assign(await setUp())}
      >
        {button}
      </ActionButton>
      <Section title="How a sale goes">
        <Box
          component="ol"
          sx={{ m: 0, pl: 3, maxWidth: READABLE, '& > li': { mb: 1.5, pl: 1 } }}
        >
          <li>
            The buyer pays the gallery. You’ll find their address under Your
            sales.
          </li>
          <li>
            You send the work and mark it as sent. If that hasn’t happened
            within 30 days, the buyer gets their money back.
          </li>
          <li>
            Once it arrives, you’re paid the price minus the gallery’s share. If
            the buyer says nothing, it counts as arrived 14 days after you sent
            it.
          </li>
        </Box>
      </Section>
    </>
  )
}
