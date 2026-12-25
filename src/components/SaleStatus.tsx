import Chip from '@mui/material/Chip'
import type { ReactNode } from 'react'
import type { Artwork } from '#/lib/gallery'
import { formatPrice } from '#/lib/gallery'
import { Box } from '#/ui'

/** The price, or why it hasn't got one. */
export function SaleStatus({ artwork }: { artwork: Artwork }) {
  const { availability, priceCents, auction } = artwork
  switch (availability) {
    case 'available':
      return priceCents === undefined ? null : (
        <Price>{formatPrice(priceCents)}</Price>
      )
    case 'auction':
      if (!auction) return <Price>Auction ending</Price>
      return (
        <Price>
          {auction.bidCount > 0 ? 'Bid of ' : 'Bids from '}
          {formatPrice(auction.priceCents)}
        </Price>
      )
    case 'reserved':
      return <State variant="outlined">On hold</State>
    case 'sold':
      return <State variant="filled">Sold</State>
    case 'notForSale':
      return <Box sx={{ color: 'text.secondary' }}>Not for sale</Box>
  }
}

const Price = ({ children }: { children: ReactNode }) => (
  <Box sx={{ color: 'text.primary', fontWeight: 500 }}>{children}</Box>
)

const State = ({
  variant,
  children,
}: {
  variant: 'filled' | 'outlined'
  children: string
}) => (
  <Chip
    size="small"
    color={variant === 'filled' ? 'primary' : undefined}
    variant={variant}
    label={children}
    sx={{ display: 'flex', width: 'fit-content', mt: 0.75 }}
  />
)
