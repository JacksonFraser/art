import type { Artwork } from '#/lib/gallery'
import { formatPrice } from '#/lib/gallery'

/** Galleries put a dot beside a sold work, and half a dot while it's held. */
export function SaleStatus({
  artwork: { availability, priceCents, auction },
}: {
  artwork: Artwork
}) {
  switch (availability) {
    case 'available':
      return priceCents === undefined ? null : (
        <span>{formatPrice(priceCents)}</span>
      )
    case 'auction':
      if (!auction) return <span>Auction ending</span>
      return (
        <span>
          {auction.bidCount > 0 ? 'Bid of ' : 'Bids from '}
          {formatPrice(auction.priceCents)}
        </span>
      )
    case 'reserved':
      return (
        <span className="inline-flex items-center gap-[0.4em]">
          <span className="size-[0.6em] rounded-full border border-black bg-linear-to-r from-black from-50% to-white to-50%" />
          On hold
        </span>
      )
    case 'sold':
      return (
        <span className="inline-flex items-center gap-[0.4em]">
          <span className="size-[0.6em] rounded-full bg-black" />
          Sold
        </span>
      )
    case 'notForSale':
      return <span className="text-grey">Not for sale</span>
  }
}
