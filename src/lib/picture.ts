import { PictureError } from './submit'

const LONGEST_SIDE = 2400

/**
 * Get a photo ready to upload. Drawing it again makes it a sensible size and
 * leaves behind whatever the camera added, such as where it was taken.
 */
export async function preparePicture(file: File) {
  const photo = await createImageBitmap(file).catch(() => {
    throw new PictureError(
      'That picture couldn’t be opened. Try a JPEG, PNG or WebP.',
    )
  })
  const scale = Math.min(1, LONGEST_SIDE / Math.max(photo.width, photo.height))
  const width = Math.round(photo.width * scale)
  const height = Math.round(photo.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const paint = canvas.getContext('2d')!
  // JPEG has no transparency, and see-through parts would turn black.
  paint.fillStyle = '#fff'
  paint.fillRect(0, 0, width, height)
  paint.drawImage(photo, 0, 0, width, height)
  photo.close()

  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, 'image/jpeg', 0.9),
  )
  if (!blob) throw new PictureError('That picture is too big to prepare.')
  return { blob, width, height }
}
