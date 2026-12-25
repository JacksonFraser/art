import Skeleton from '@mui/material/Skeleton'
import { Container } from '#/ui'

/** The shape of a page, until it's known whose it is. */
export function Opening() {
  return (
    <Container component="main" aria-busy sx={{ py: { xs: 5, sm: 9 } }}>
      <Skeleton variant="rounded" sx={{ width: 'min(26rem, 80%)', height: 64 }} />
      <Skeleton variant="rounded" sx={{ width: 'min(36rem, 100%)', height: 24, mt: 3 }} />
      <Skeleton variant="rounded" sx={{ height: 280, mt: 6 }} />
    </Container>
  )
}
