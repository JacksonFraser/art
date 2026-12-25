import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

/** Something the person needs to know before anything else here. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <Alert
      icon={false}
      role="note"
      sx={{
        bgcolor: 'action.hover',
        color: 'text.primary',
        fontSize: '1rem',
        px: 2.5,
        py: 1.25,
      }}
    >
      {children}
    </Alert>
  )
}

/** What went wrong with what they just did. */
export function Problem({ children }: { children: string | null | undefined }) {
  return (
    <Box role="alert">
      {children && (
        <Alert
          icon={false}
          role="presentation"
          sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', px: 2.5 }}
        >
          {children}
        </Alert>
      )}
    </Box>
  )
}

/** Where a list would be, when there's nothing in it. */
export function Empty({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <Stack
      sx={{
        alignItems: 'center',
        gap: 3,
        px: 3,
        py: { xs: 8, sm: 12 },
        borderRadius: 2,
        bgcolor: 'action.hover',
        textAlign: 'center',
      }}
    >
      <Typography variant="subtitle1" sx={{ maxWidth: '32rem' }}>
        {children}
      </Typography>
      {action}
    </Stack>
  )
}
