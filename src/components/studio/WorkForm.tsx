import type { FunctionArgs } from 'convex/server'
import { useEffect, useState } from 'react'
import { Field, Problem, Select, TextArea } from '#/components/Field'
import type { Availability, Medium } from '#/lib/gallery'
import { mediums } from '#/lib/gallery'
import { useSubmit } from '#/lib/submit'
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
  const { busy, problem, submit } = useSubmit()
  const [picture, setPicture] = useState<File | null>(null)
  const priceIsFixed = availability === 'sold' || availability === 'reserved'

  return (
    <form
      className="mt-10 grid max-w-xl gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const text = (name: string) => String(form.get(name) ?? '')
        const price = text('price')
        void submit(() =>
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
              published: form.has('published'),
              priceCents: priceIsFixed
                ? work?.priceCents
                : price
                  ? Math.round(Number(price) * 100)
                  : undefined,
            },
            picture,
          ),
        )
      }}
    >
      {!work && (
        <div>
          <Field
            label="Picture"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(event) => setPicture(event.target.files?.[0] ?? null)}
            hint="One straight photo of the whole work. The location your camera saves is removed."
          />
          {picture && <Chosen picture={picture} />}
        </div>
      )}
      <Field
        label="Title"
        name="title"
        required
        maxLength={120}
        defaultValue={work?.title}
      />
      <TextArea
        label="Description"
        name="description"
        required
        maxLength={2000}
        defaultValue={work?.description}
      />
      <div className="grid gap-8 sm:grid-cols-2">
        <Select
          label="Kind of work"
          name="medium"
          required
          defaultValue={work?.medium ?? ''}
        >
          <option value="" disabled>
            Choose one
          </option>
          {Object.entries(mediums).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
        <Field
          label="Made of"
          name="materials"
          required
          maxLength={120}
          defaultValue={work?.materials}
          hint="Such as oil on linen."
        />
      </div>
      <div className="grid grid-cols-3 gap-6 sm:gap-8">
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
          min="0.1"
          step="0.1"
          defaultValue={work?.widthCm}
        />
        <Field
          label="Height, cm"
          name="heightCm"
          type="number"
          required
          min="0.1"
          step="0.1"
          defaultValue={work?.heightCm}
        />
      </div>
      <Field
        label="Price in Australian dollars"
        name="price"
        type="number"
        min="1"
        step="0.01"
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
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name="published"
          defaultChecked={work?.published ?? true}
          className="size-5 accent-black"
        />
        Show it in the gallery
      </label>
      <Problem>{problem}</Problem>
      <button disabled={busy} className="button justify-self-start">
        {busy ? 'Saving…' : work ? 'Save' : 'Hang it'}
      </button>
    </form>
  )
}

function Chosen({ picture }: { picture: File }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const preview = URL.createObjectURL(picture)
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  }, [picture])
  return <img src={url} alt="" className="mt-6 max-h-80" />
}
