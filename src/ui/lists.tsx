import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { Mat } from './Mat'

const plain = { listStyle: 'none', m: 0, p: 0 }

/** Even columns of cards. */
export function Cards({
  most = 3,
  children,
}: {
  /** How many go side by side on a wide screen. */
  most?: 3 | 4 | 6
  children: ReactNode
}) {
  return (
    <Box
      component="ul"
      sx={{
        ...plain,
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          md: `repeat(${Math.min(most, 4)}, minmax(0, 1fr))`,
          lg: `repeat(${most}, minmax(0, 1fr))`,
        },
        columnGap: { xs: 2, sm: 3 },
        rowGap: { xs: 4, sm: 6 },
      }}
    >
      {children}
    </Box>
  )
}

/** One thing under another, with a line between. */
export function Rows({ children }: { children: ReactNode }) {
  return (
    <Box
      component="ul"
      sx={{
        ...plain,
        '& > li': { borderTop: 1, borderColor: 'divider', py: { xs: 3, sm: 4 } },
      }}
    >
      {children}
    </Box>
  )
}

/** A picture if there is one, what it is, and whatever goes with it. */
export function Row({
  picture,
  title,
  actions,
  aside,
  children,
}: {
  picture?: string | null
  title: ReactNode
  /** Small buttons beside the title. */
  actions?: ReactNode
  /** Goes on the right, where there's room. */
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <Stack
      component="li"
      direction={{ xs: 'column', md: 'row' }}
      sx={{ gap: { xs: 3, md: 5 } }}
    >
      {picture && (
        <Box sx={{ width: 140, flexShrink: 0 }}>
          <Mat picture={{ url: picture, alt: '' }} />
        </Box>
      )}
      <Stack sx={{ flex: 1, gap: 1.25, minWidth: 0 }}>
        <Stack
          direction="row"
          sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography variant="h3">{title}</Typography>
          {actions && <Stack direction="row">{actions}</Stack>}
        </Stack>
        {children}
      </Stack>
      {aside && (
        <Stack sx={{ width: { md: '20rem' }, gap: 2 }}>{aside}</Stack>
      )}
    </Stack>
  )
}

/** Short facts, each with its name. */
export function Facts({ of }: { of: Record<string, ReactNode> }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        '& > *': { m: 0, py: 1.25, borderTop: 1, borderColor: 'divider' },
        '& > dt': { color: 'text.secondary', pr: 4 },
        '& > dd': { textAlign: 'right' },
      }}
    >
      {Object.entries(of).map(([name, value]) => [
        <dt key={name}>{name}</dt>,
        <dd key={`${name}-value`}>{value}</dd>,
      ])}
    </Box>
  )
}
