import type { ReactNode } from 'react'
import { business, isDraft } from '#/lib/business'
import { pageTitle } from '#/lib/gallery'
import {
  Box,
  EmailLink,
  Inline,
  Link,
  Muted,
  Notice,
  Page,
  READABLE,
  Typography,
} from '#/ui'

const pages = {
  '/terms': 'Terms',
  '/refunds': 'Refunds',
  '/privacy': 'Privacy',
} as const

/** A page of rules or promises, in one column. */
export function Policy({
  title,
  lead,
  children,
}: {
  title: string
  lead: ReactNode
  children: ReactNode
}) {
  return (
    <Page title={title} lead={lead}>
      <Box sx={{ maxWidth: READABLE }}>
        {isDraft && (
          <Notice>
            This is a draft. It doesn’t apply to anyone yet, and buying isn’t
            open.
          </Notice>
        )}
        {children}
        <Muted variant="body2" sx={{ mt: 8 }}>
          Last changed <Blank value={business.updated}>date</Blank>.
        </Muted>
      </Box>
    </Page>
  )
}

/** One part of it. The name makes a link, such as /terms#auctions. */
export const Part = ({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) => (
  <Box
    component="section"
    id={id}
    sx={{
      mt: 6,
      scrollMarginTop: 96,
      '& > p': { mt: 2 },
      '& > ul': { mt: 2, mb: 0, pl: 3 },
      '& > ul > li': { mb: 1, pl: 0.5 },
    }}
  >
    <Typography variant="h3" component="h2">
      {title}
    </Typography>
    {children}
  </Box>
)

/** Something only the gallery's owner can fill in, or a gap where it goes. */
const Blank = ({ value, children }: { value: string; children: string }) =>
  value || (
    <Box component="mark" sx={{ bgcolor: 'action.hover', color: 'inherit', px: 0.5 }}>
      [{children}]
    </Box>
  )

export const GalleryName = () => (
  <Blank value={business.name}>the gallery’s legal name</Blank>
)
export const Abn = () => <Blank value={business.abn}>ABN</Blank>
export const State = () => <Blank value={business.state}>state</Blank>
export const Share = () => <Blank value={business.share}>percent</Blank>
export const Contact = () =>
  business.email ? (
    <EmailLink to={business.email} />
  ) : (
    <Blank value="">email address</Blank>
  )

/** Links to all of them, for the foot of every page. */
export const PolicyLinks = () => (
  <Inline component="nav" aria-label="Rules" sx={{ gap: 3 }}>
    {Object.entries(pages).map(([to, name]) => (
      <Link key={to} to={to as keyof typeof pages} color="textSecondary">
        {name}
      </Link>
    ))}
  </Inline>
)

/** Search engines leave a draft alone. */
export const policyHead = (path: keyof typeof pages) => ({
  meta: [
    { title: pageTitle(pages[path]) },
    ...(isDraft ? [{ name: 'robots', content: 'noindex' }] : []),
  ],
})
