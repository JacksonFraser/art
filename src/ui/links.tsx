import Button from '@mui/material/Button'
import type { ButtonProps } from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import type { ChipProps } from '@mui/material/Chip'
import MuiLink from '@mui/material/Link'
import type { LinkProps } from '@mui/material/Link'
import { createLink } from '@tanstack/react-router'

/** MUI's links and buttons, going wherever the router says. */

export const Link = createLink((props: LinkProps<'a'>) => <MuiLink {...props} />)

export const ButtonLink = createLink((props: ButtonProps<'a'>) => (
  <Button component="a" variant="contained" {...props} />
))

/** Marks itself on the page it goes to. */
export const NavLink = createLink((props: ButtonProps<'a'>) => (
  <Button
    component="a"
    color="inherit"
    {...props}
    sx={{
      color: 'text.secondary',
      minHeight: 40,
      px: { xs: 1.25, sm: 1.75 },
      '&:hover, &[data-status=active]': { color: 'text.primary' },
      '&[data-status=active]': { bgcolor: 'action.hover' },
    }}
  />
))

/** One of a few ways to narrow a list. */
export const FilterLink = createLink((props: ChipProps<'a'>) => (
  <Chip component="a" clickable {...props} />
))

export const EmailLink = ({ to }: { to: string }) => (
  <MuiLink href={`mailto:${to}`}>{to}</MuiLink>
)

/** A page on somebody else's site. */
export const OutsideLink = ({ href, children }: { href: string; children: string }) => (
  <MuiLink href={href}>{children}</MuiLink>
)
