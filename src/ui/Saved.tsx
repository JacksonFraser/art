import Snackbar from '@mui/material/Snackbar'
import type { ReactNode } from 'react'
import { useState } from 'react'

/** Says that something was saved, then gets out of the way. */
export function useSaved() {
  const [open, setOpen] = useState(false)
  const saved = (message: ReactNode, action?: ReactNode) => (
    <Snackbar
      open={open}
      autoHideDuration={6000}
      onClose={(_, why) => why !== 'clickaway' && setOpen(false)}
      message={message}
      action={action}
    />
  )
  return [saved, () => setOpen(true)] as const
}
