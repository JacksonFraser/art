import { useAuthActions } from '@convex-dev/auth/react'
import type { ReactNode } from 'react'
import { Box, Button, Container, Inline, NavLink, Notice } from '#/ui'
import type { Me } from './useMe'

/**
 * The frame around every signed-in page. Each side has its own links, and a way
 * across to the other one.
 */
export function AccountPage({
  me,
  side,
  children,
}: {
  me: Me
  side?: 'artist' | 'patron'
  children: ReactNode
}) {
  const { signOut } = useAuthActions()
  const exact = { exact: true }
  return (
    <Container component="main" sx={{ pt: { xs: 2, sm: 3 } }}>
      <Inline
        component="nav"
        aria-label="Your account"
        sx={{ gap: 0.5, mx: { xs: -1.25, sm: -1.75 } }}
      >
        {side === 'artist' && me.artist && (
          <>
            <NavLink to="/studio" activeOptions={exact}>
              Your work
            </NavLink>
            <NavLink to="/studio/profile">Your page</NavLink>
            {me.artist.payouts && (
              <>
                <NavLink to="/studio/sales">Your sales</NavLink>
                <NavLink to="/studio/payouts">Getting paid</NavLink>
              </>
            )}
          </>
        )}
        {side === 'patron' && me.patron && (
          <>
            <NavLink to="/collection" activeOptions={exact}>
              Your collection
            </NavLink>
            {me.canTrade && <NavLink to="/collection/bids">Your bids</NavLink>}
            <NavLink to="/collection/details">Your details</NavLink>
          </>
        )}
        {side !== 'artist' && me.artist && (
          <NavLink to="/studio">Your studio</NavLink>
        )}
        {side !== 'patron' && me.patron && (
          <NavLink to="/collection">Your collection</NavLink>
        )}
        {me.isAdmin && <NavLink to="/manage">Manage the gallery</NavLink>}
        <Button
          color="inherit"
          onClick={() => void signOut()}
          sx={{ ml: 'auto', color: 'text.secondary' }}
        >
          Sign out
        </Button>
      </Inline>
      <Box sx={{ py: { xs: 4, sm: 6 } }}>
        {side === 'artist' && me.artist?.hidden && (
          <Box sx={{ mb: 5 }}>
            <Notice>
              The gallery has taken your page down, so none of your work shows.
            </Notice>
          </Box>
        )}
        {children}
      </Box>
    </Container>
  )
}
