import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { AccountPage } from '#/components/account/AccountPage'
import { Opening } from '#/components/account/Opening'
import { GoogleButton, GoogleProblem } from '#/components/account/SignIn'
import { useMe } from '#/components/account/useMe'
import { pageTitle } from '#/lib/gallery'
import { ButtonLink, Page, PageTitle, Split, Stack, Typography } from '#/ui'

export const Route = createFileRoute('/_account/account')({
  head: () => ({ meta: [{ title: pageTitle('Account') }] }),
  component: Account,
})

/** A door for each side. One account can go through both. */
function Account() {
  const me = useMe()
  if (me === undefined) return <Opening />

  if (me === null) {
    return (
      <Page
        title="Sign in"
        lead="You sign in with Google either way. One Google account can be both, and you register for each separately."
      >
        <GoogleProblem />
        <Split>
          <Door {...artists}>
            <GoogleButton returnTo="/studio">Sign in as an artist</GoogleButton>
          </Door>
          <Door {...patrons}>
            <GoogleButton returnTo="/collection">
              Sign in as a patron
            </GoogleButton>
          </Door>
        </Split>
      </Page>
    )
  }

  return (
    <AccountPage me={me}>
      <PageTitle title="Your account" />
      <Split>
        <Door {...artists}>
          <ButtonLink to="/studio" size="large">
            {me.artist ? 'Open your studio' : 'Register as an artist'}
          </ButtonLink>
        </Door>
        <Door {...patrons}>
          <ButtonLink to="/collection" size="large">
            {me.patron ? 'Open your collection' : 'Register as a patron'}
          </ButtonLink>
        </Door>
      </Split>
    </AccountPage>
  )
}

const artists = {
  name: 'Artists',
  about: 'Hang your own work, set your prices and sell it.',
}
const patrons = {
  name: 'Patrons',
  about: 'Buy straight from the artist, and keep it all in your collection.',
}

function Door({
  name,
  about,
  children,
}: {
  name: string
  about: string
  children: ReactNode
}) {
  return (
    <Stack
      component="section"
      sx={{
        height: 1,
        alignItems: 'flex-start',
        gap: 2,
        p: { xs: 3, sm: 5 },
        borderRadius: 2,
        bgcolor: 'action.hover',
      }}
    >
      <Typography variant="h2">{name}</Typography>
      <Typography variant="subtitle1" sx={{ mb: 3, flex: 1 }}>
        {about}
      </Typography>
      {children}
    </Stack>
  )
}
