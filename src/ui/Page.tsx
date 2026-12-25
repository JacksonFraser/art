import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** About as wide as anyone wants to read. */
export const READABLE = '40rem'

/** A page's name, a line about it, and the one thing to do there. */
export function PageTitle({
  title,
  lead,
  action,
}: {
  title: ReactNode
  lead?: ReactNode
  action?: ReactNode
}) {
  return (
    <Stack
      component="header"
      direction="row"
      sx={{
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 3,
        mb: { xs: 4, sm: 6 },
      }}
    >
      <Box>
        <Typography variant="h1">{title}</Typography>
        {lead && (
          <Typography
            component="div"
            variant="subtitle1"
            color="textSecondary"
            sx={{ mt: 2.5, maxWidth: READABLE }}
          >
            {lead}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  )
}

/** A whole page, for the ones that don't need a frame of their own. */
export function Page({
  children,
  ...title
}: { children?: ReactNode } & Parameters<typeof PageTitle>[0]) {
  return (
    <Container component="main" sx={{ py: { xs: 5, sm: 9 } }}>
      <PageTitle {...title} />
      {children}
    </Container>
  )
}

/** A part of a page with a name of its own. */
export function Section({
  title,
  lead,
  children,
}: {
  title: ReactNode
  lead?: ReactNode
  children: ReactNode
}) {
  return (
    <Box component="section" sx={{ mt: { xs: 9, sm: 14 } }}>
      <Typography variant="h2">{title}</Typography>
      {lead && (
        <Typography color="textSecondary" sx={{ mt: 1.5, maxWidth: READABLE }}>
          {lead}
        </Typography>
      )}
      <Box sx={{ mt: { xs: 3, sm: 5 } }}>{children}</Box>
    </Box>
  )
}

/** Two columns side by side, or one above the other on a phone. */
export function Split({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        gap: { xs: 5, md: 10 },
        alignItems: 'start',
      }}
    >
      {children}
    </Box>
  )
}
