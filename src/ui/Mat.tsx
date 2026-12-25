import Box from '@mui/material/Box'

export interface Picture {
  url: string
  alt: string
  width?: number
  height?: number
}

/** A whole picture, never cropped, on the grey it hangs against. */
export function Mat({
  picture,
  faded,
  eager,
  shape = '1',
}: {
  picture: Picture | null | undefined
  faded?: boolean
  /** For the one picture that a page is about. */
  eager?: boolean
  /** Width over height. */
  shape?: string
}) {
  return (
    <Box
      sx={{
        aspectRatio: shape,
        p: '9%',
        bgcolor: 'action.hover',
        borderRadius: 1,
        overflow: 'hidden',
      }}
    >
      {picture && (
        <Box
          component="img"
          src={picture.url}
          alt={picture.alt}
          width={picture.width}
          height={picture.height}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          sx={{
            display: 'block',
            width: 1,
            height: 1,
            objectFit: 'contain',
            opacity: faded ? 0.3 : 1,
            filter: 'drop-shadow(0 6px 14px rgb(0 0 0 / 0.2))',
            transition: 'transform 400ms cubic-bezier(0.2, 0.7, 0.2, 1)',
            'a:hover &': { transform: 'scale(1.035)' },
          }}
        />
      )}
    </Box>
  )
}
