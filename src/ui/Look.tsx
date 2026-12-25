import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import Box from '@mui/material/Box'
import type { BoxProps } from '@mui/material/Box'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { dark, light } from './theme'

/** Goes around the whole site, once. */
export function Look({ children }: { children: ReactNode }) {
  // One for each request, or visitors would share styles on the server.
  const [cache] = useState(() => createCache({ key: 'css' }))
  return (
    <CacheProvider value={cache}>
      <ThemeProvider theme={light}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
  )
}

/** A black band across the page. */
export function Dark({ children, sx, ...props }: BoxProps) {
  return (
    <ThemeProvider theme={dark}>
      <Box
        {...props}
        sx={[
          { bgcolor: 'background.default', color: 'text.primary' },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {children}
      </Box>
    </ThemeProvider>
  )
}
