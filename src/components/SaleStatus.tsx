import type { Artwork } from '#/lib/gallery'
import { formatPrice } from '#/lib/gallery'

/** Galleries mark a sold work with a red dot, and half a dot while it's held. */
export function SaleStatus({
  artwork: { availability, priceCents },
}: {
  artwork: Artwork
}) {
  switch (availability) {
    case 'available':
      return priceCents === undefined ? null : (
        <span>{formatPrice(priceCents)}</span>
      )
    case 'reserved':
      return (
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full border-2 border-dot bg-linear-to-r from-dot from-50% to-transparent to-50%" />
          On hold
        </span>
      )
    case 'sold':
      return (
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-dot" />
          Sold
        </span>
      )
    case 'notForSale':
      return <span className="text-quiet">Not for sale</span>
  }
}
