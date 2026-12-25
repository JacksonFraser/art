import Stack from '@mui/material/Stack'
import type { StackProps } from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { TypographyProps } from '@mui/material/Typography'

/** Words that matter less than the ones around them. */
export const Muted = (props: TypographyProps<'p', { component?: 'div' }>) => (
  <Typography color="textSecondary" {...props} />
)

/** Things side by side, onto another line when they run out of room. */
export const Inline = ({
  sx,
  ...props
}: StackProps<'div', { component?: 'nav' }>) => (
  <Stack
    direction="row"
    {...props}
    sx={[{ flexWrap: 'wrap', gap: 1 }, ...(Array.isArray(sx) ? sx : [sx])]}
  />
)
