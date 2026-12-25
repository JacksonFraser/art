import type { api } from '#convex/_generated/api'
import type { FunctionReturnType } from 'convex/server'

export type Artwork = FunctionReturnType<
  typeof api.artworks.list
>['artworks'][number]
export type Medium = Artwork['medium']
export type Availability = Artwork['availability']

export const mediums: Record<Medium, string> = {
  painting: 'Paintings',
  drawing: 'Drawings',
  print: 'Prints',
  photography: 'Photographs',
  sculpture: 'Sculpture',
  textile: 'Textiles',
  glass: 'Glass',
}

const dollars = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  trailingZeroDisplay: 'stripIfInteger',
})

export const formatPrice = (cents: number) => dollars.format(cents / 100)

const day = new Intl.DateTimeFormat('en-AU', { dateStyle: 'long' })

export const formatDate = (time: number) => day.format(time)

export const onSale: Record<Availability, string> = {
  notForSale: 'Not for sale',
  available: 'For sale',
  reserved: 'Being bought',
  sold: 'Sold',
}

export const formatSize = ({ widthCm, heightCm }: Artwork) =>
  `${widthCm} × ${heightCm} cm`

export const pageTitle = (title: string) => `${title} | Art`
