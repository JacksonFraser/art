import Button from '@mui/material/Button'
import type { ButtonProps } from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import { useId, useState } from 'react'
import { useSubmit } from '#/lib/submit'
import { Problem } from './Notice'

type Looks = Pick<ButtonProps, 'children' | 'disabled' | 'size' | 'sx' | 'variant'>

/** Does one thing when it's pressed, and says so if that didn't work. */
export function ActionButton({
  onAction,
  ...looks
}: Looks & { onAction: () => Promise<unknown> }) {
  const { busy, problem, submit } = useSubmit()
  return (
    <Stack sx={{ alignItems: 'flex-start', gap: 1.5 }}>
      <Button
        variant="contained"
        {...looks}
        loading={busy}
        onClick={() => void submit(onAction)}
      />
      {problem && <Problem>{problem}</Problem>}
    </Stack>
  )
}

/** For steps that can't be undone: the first press only asks. */
export function ConfirmButton({
  label,
  question,
  confirm,
  keep = 'Keep it',
  onConfirm,
  ...looks
}: Omit<Looks, 'children'> & {
  label: string
  question: string
  confirm: string
  /** What the way out says. */
  keep?: string
  onConfirm: () => Promise<unknown>
}) {
  const id = useId()
  const [asking, setAsking] = useState(false)
  const { busy, problem, submit } = useSubmit()
  const close = () => setAsking(false)

  return (
    <>
      <Button {...looks} onClick={() => setAsking(true)}>
        {label}
      </Button>
      <Dialog
        open={asking}
        onClose={busy ? undefined : close}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-question`}
      >
        <DialogTitle id={`${id}-label`}>{label}</DialogTitle>
        <DialogContent>
          <DialogContentText id={`${id}-question`} sx={{ mb: problem ? 2 : 0 }}>
            {question}
          </DialogContentText>
          <Problem>{problem}</Problem>
        </DialogContent>
        <DialogActions>
          <Button autoFocus disabled={busy} onClick={close}>
            {keep}
          </Button>
          <Button
            variant="contained"
            loading={busy}
            onClick={async () => {
              if (await submit(onConfirm)) close()
            }}
          >
            {confirm}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

/** The end of a long list, while there's more of it. */
export function ShowMore({
  loading,
  onClick,
}: {
  loading: boolean
  onClick: () => void
}) {
  return (
    <Stack sx={{ mt: { xs: 7, sm: 10 }, alignItems: 'center' }}>
      <Button variant="outlined" size="large" loading={loading} onClick={onClick}>
        Show more
      </Button>
    </Stack>
  )
}
