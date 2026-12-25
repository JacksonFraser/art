import type { FunctionArgs } from 'convex/server'
import { useEffect, useState } from 'react'
import type { Availability, Medium } from '#/lib/gallery'
import { mediums } from '#/lib/gallery'
import {
  Box,
  Field,
  Form,
  Muted,
  Stack,
  Tick,
  Together,
  Typography,
} from '#/ui'
import type { api } from '#convex/_generated/api'

export type WorkDetails = FunctionArgs<typeof api.studio.updateWork>['work']

export function WorkForm({
  work,
  availability,
  onSave,
}: {
  /** Leave out to add a new artwork, which also asks for its picture. */
  work?: WorkDetails
  availability?: Availability
  onSave: (details: WorkDetails, picture: File | null) => Promise<void>
}) {
  const [picture, setPicture] = useState<File | null>(null)
  const priceIsFixed = availability === 'sold' || availability === 'reserved'

  return (
    <Form
      submit={work ? 'Save' : 'Hang it'}
      onSubmit={({ text, cents, ticked }) =>
        onSave(
          {
            title: text('title'),
            description: text('description'),
            medium: text('medium') as Medium,
            materials: text('materials'),
            year: Number(text('year')),
            widthCm: Number(text('widthCm')),
            heightCm: Number(text('heightCm')),
            alt: text('alt'),
            published: ticked('published'),
            priceCents: priceIsFixed ? work?.priceCents : cents('price'),
          },
          picture,
        )
      }
    >
      {!work && <PicturePicker picture={picture} onPick={setPicture} />}
      <Field
        label="Title"
        name="title"
        required
        maxLength={120}
        defaultValue={work?.title}
      />
      <Field
        label="Description"
        name="description"
        required
        multiline
        minRows={4}
        maxLength={2000}
        defaultValue={work?.description}
      />
      <Together widths="1fr 1fr">
        <Field
          label="Kind of work"
          name="medium"
          required
          options={mediums}
          defaultValue={work?.medium ?? ''}
        />
        <Field
          label="Made of"
          name="materials"
          required
          maxLength={120}
          defaultValue={work?.materials}
          hint="Such as oil on linen."
        />
      </Together>
      <Together widths="1fr 1fr 1fr">
        <Field
          label="Year"
          name="year"
          type="number"
          required
          defaultValue={work?.year}
        />
        <Field
          label="Width, cm"
          name="widthCm"
          type="number"
          required
          min={0.1}
          step={0.1}
          defaultValue={work?.widthCm}
        />
        <Field
          label="Height, cm"
          name="heightCm"
          type="number"
          required
          min={0.1}
          step={0.1}
          defaultValue={work?.heightCm}
        />
      </Together>
      <Field
        label="Price in Australian dollars"
        name="price"
        type="number"
        min={1}
        step={0.01}
        disabled={priceIsFixed}
        defaultValue={work?.priceCents && work.priceCents / 100}
        hint={
          priceIsFixed
            ? 'The price is fixed once someone has bought or is buying it.'
            : 'What the buyer pays, delivery within Australia included. Leave it empty if it isn’t for sale.'
        }
      />
      <Field
        label="What the picture shows (optional)"
        name="alt"
        maxLength={300}
        defaultValue={work?.alt}
        hint="Read aloud to people who can’t see it."
      />
      <Tick
        name="published"
        label="Show it in the gallery"
        defaultChecked={work?.published ?? true}
      />
    </Form>
  )
}

/** Press it or drop a picture on it, and the picture takes its place. */
function PicturePicker({
  picture,
  onPick,
}: {
  picture: File | null
  onPick: (picture: File | null) => void
}) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!picture) return
    const preview = URL.createObjectURL(picture)
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  }, [picture])

  return (
    <Stack
      component="label"
      sx={{
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0.5,
        minHeight: 240,
        p: 3,
        border: '1px dashed',
        borderColor: 'text.secondary',
        borderRadius: 1,
        bgcolor: 'action.hover',
        textAlign: 'center',
        '&:focus-within': { outline: 2, outlineOffset: 2 },
      }}
    >
      {picture && url ? (
        <Box component="img" src={url} alt="" sx={{ maxHeight: 320, maxWidth: 1 }} />
      ) : (
        <>
          <Typography variant="subtitle2">Choose a picture</Typography>
          <Muted variant="body2">
            One straight photo of the whole work, as a JPEG, PNG or WebP. The
            location your camera saves is removed.
          </Muted>
        </>
      )}
      <Box
        component="input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required
        onChange={(event) => onPick(event.currentTarget.files?.[0] ?? null)}
        sx={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
      />
    </Stack>
  )
}
