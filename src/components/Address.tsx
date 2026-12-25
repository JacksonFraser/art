import { Typography } from '#/ui'

interface Delivery {
  name: string
  line1: string
  line2?: string
  city: string
  state: string
  postcode: string
}

export function Address({ to }: { to: Delivery }) {
  const town = [to.city, to.state, to.postcode].filter(Boolean).join(' ')
  return (
    <Typography
      component="address"
      sx={{ fontStyle: 'normal', whiteSpace: 'pre-line' }}
    >
      {[to.name, to.line1, to.line2, town].filter(Boolean).join('\n')}
    </Typography>
  )
}
