import type { Artwork } from '#/lib/gallery'
import { ArtworkImage } from './ArtworkImage'

const WALL_HEIGHT_CM = 260
const FLOOR_CM = 20
const PERSON_CM = 170
/** Galleries hang work so its middle sits near eye level. */
const EYE_LEVEL_CM = 150

/** The artwork on a wall beside a person, all to the same scale. */
export function ToScale({ artwork }: { artwork: Artwork }) {
  const wallWidth = Math.max(360, artwork.widthCm + 220)
  const wallHeight = Math.max(WALL_HEIGHT_CM, artwork.heightCm + 70)
  const middle = Math.max(EYE_LEVEL_CM, artwork.heightCm / 2 + 30)
  const share = (cm: number, of: number) => `${(cm / of) * 100}%`

  return (
    <figure>
      <div
        className="relative w-full overflow-hidden"
        style={{ aspectRatio: `${wallWidth} / ${wallHeight + FLOOR_CM}` }}
      >
        <div
          className="absolute inset-x-0 border-t border-black"
          style={{ bottom: share(FLOOR_CM, wallHeight + FLOOR_CM) }}
        />
        <div
          className="absolute"
          style={{
            left: share(wallWidth * 0.44 - artwork.widthCm / 2, wallWidth),
            width: share(artwork.widthCm, wallWidth),
            bottom: share(
              middle - artwork.heightCm / 2 + FLOOR_CM,
              wallHeight + FLOOR_CM,
            ),
          }}
        >
          <ArtworkImage image={artwork.image} className="h-auto w-full" />
        </div>
        <svg
          viewBox="0 0 52 170"
          aria-hidden
          className="absolute"
          style={{
            height: share(PERSON_CM, wallHeight + FLOOR_CM),
            bottom: share(FLOOR_CM / 2, wallHeight + FLOOR_CM),
            left: share(
              wallWidth * 0.44 + artwork.widthCm / 2 + 30,
              wallWidth,
            ),
          }}
        >
          <path
            d="M26 0c6.500 0 10.500 4.800 10.500 11.500S32 24 26 24 15.500 18.200 15.500 11.500 19.500 0 26 0ZM19 27h14c8 0 12.500 4.500 13.500 12l4.500 40c.4 3.800-1.200 6.500-3.800 6.800-2.700.3-4.500-1.600-5-4.800L38.500 55l-1 32 2.500 74 6 5.500c1.500 1.500.8 3.500-1.500 3.500H32.500c-1.500 0-2.500-1-2.600-2.500L26 96l-3.900 71.500c-.1 1.500-1.100 2.500-2.600 2.500H7.500c-2.300 0-3-2-1.500-3.500l6-5.500 2.500-74-1-32-3.700 26c-.5 3.200-2.300 5.100-5 4.800C2.200 85.500.6 82.800 1 79l4.500-40C6.500 31.500 11 27 19 27Z"
          />
        </svg>
      </div>
      <figcaption className="mt-4 text-sm text-grey">
        Beside someone 170 cm tall
      </figcaption>
    </figure>
  )
}
