/**
 * Invented artists and artworks, so the gallery has something on its walls
 * before the real work arrives. The pictures are drawn here in code.
 */

type Medium = 'painting' | 'print' | 'drawing' | 'glass'

export interface SampleArtwork {
  artist: string
  title: string
  medium: Medium
  materials: string
  year: number
  widthCm: number
  heightCm: number
  description: string
  alt: string
  priceDollars?: number
  sold?: boolean
  draw: (width: number, height: number) => string
}

export const sampleArtists = [
  {
    name: 'Wren Halloway',
    location: 'Sample artist',
    bio: 'Paints the same ridge line over and over, at different hours and in different weather, until the hills turn into bands of colour.',
  },
  {
    name: 'Tomas Birk',
    location: 'Sample artist',
    bio: 'Prints with a handful of cut shapes and four inks. The colours he wants only show up where two inks overlap.',
  },
  {
    name: 'Ines Calloway',
    location: 'Sample artist',
    bio: 'Draws in one sitting with one pen. Each line follows the one before it, so an early wobble travels right across the sheet.',
  },
  {
    name: 'Odette Marsh',
    location: 'Sample artist',
    bio: 'Builds leadlight panels from salvaged window glass, and plans each one around the wall the sun will throw it on.',
  },
]

function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const svg = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>`

const n = (value: number) => value.toFixed(1)

/** Bands of hills under a low sun, with edges roughened like a dry brush. */
function hills(seed: number, sky: [string, string], sun: string, bands: string[]) {
  return (w: number, h: number) => {
    const next = random(seed)
    const sunX = w * (0.25 + next() * 0.5)
    const layers = bands.map((colour, i) => {
      const base = h * (0.36 + (0.56 * i) / bands.length)
      const swell = h * (0.09 - i * 0.006)
      const [a, b, c] = [next() * 6, next() * 6, next() * 6]
      let path = `M-40 ${h + 40}`
      for (let x = -40; x <= w + 40; x += w / 60) {
        const t = x / w
        const y =
          base -
          swell *
            (Math.sin(t * 4 + a) +
              0.5 * Math.sin(t * 9 + b) +
              0.18 * Math.sin(t * 23 + c))
        path += `L${n(x)} ${n(y)}`
      }
      return `<path d="${path}L${w + 40} ${h + 40}Z" fill="${colour}"/>`
    })
    return svg(
      w,
      h,
      `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".62" stop-color="${sky[1]}"/></linearGradient>
<filter id="b" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".012 .09" numOctaves="3" seed="${seed}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="26" result="d"/><feColorMatrix in="t" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 .7 0 0 0 -.28" result="k"/><feComposite in="k" in2="d" operator="in" result="l"/><feMerge><feMergeNode in="d"/><feMergeNode in="l"/></feMerge></filter></defs>
<g id="hills"><rect width="${w}" height="${h}" fill="url(#s)"/><circle cx="${n(sunX)}" cy="${n(h * 0.24)}" r="${n(Math.min(w, h) * 0.1)}" fill="${sun}"/>${layers.join('')}</g><use href="#hills" filter="url(#b)"/>`,
    )
  }
}

/** Flat shapes in transparent ink on paper. */
function overprint(paper: string, shapes: string) {
  return (w: number, h: number) =>
    svg(
      w,
      h,
      `<defs><filter id="p"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" result="t"/><feColorMatrix in="t" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.6 1.72" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>
<rect width="${w}" height="${h}" fill="${paper}"/><g transform="scale(${w / 100} ${h / 100})"><g style="mix-blend-mode:multiply" filter="url(#p)">${shapes}</g></g>`,
    )
}

const ink = (colour: string, shape: string) =>
  `<g style="mix-blend-mode:multiply" fill="${colour}">${shape}</g>`

/** Pen lines that each follow the wobble of the line inside them. */
function contours(seed: number, paper: string, pen: string, rings: number) {
  return (w: number, h: number) => {
    const next = random(seed)
    const waves = Array.from({ length: 7 }, (_, i) => ({
      k: i + 2,
      size: (0.16 * next()) / (i * 0.5 + 1),
      turn: next() * 6.28,
    }))
    const cx = w * (0.38 + next() * 0.24)
    const cy = h * (0.38 + next() * 0.24)
    const reach = Math.min(w, h) * 0.5
    const lines = Array.from({ length: rings }, (_, i) => {
      const r = ((i + 1) / rings) * reach
      const grow = (i / rings) ** 1.4
      let path = ''
      for (let step = 0; step <= 140; step++) {
        const angle = (step / 140) * 2 * Math.PI
        const wobble = waves.reduce(
          (sum, wave) =>
            sum + wave.size * Math.sin(wave.k * angle + wave.turn + grow),
          0,
        )
        const radius = r * (1 + wobble * (0.4 + grow))
        const x = cx + radius * Math.cos(angle)
        const y = cy + radius * Math.sin(angle) * (h > w ? 1.12 : 0.88)
        path += `${step ? 'L' : 'M'}${n(x)} ${n(y)}`
      }
      return `<path d="${path}Z" stroke-width="${n(1.6 + 2.2 * next())}"/>`
    })
    return svg(
      w,
      h,
      `<rect width="${w}" height="${h}" fill="${paper}"/><g fill="none" stroke="${pen}" stroke-linejoin="round">${lines.join('')}</g>`,
    )
  }
}

/** A leadlight panel: a round window crossed by lead, lit from behind. */
function leadlight(seed: number, colours: string[], spokes: number) {
  return (w: number, h: number) => {
    const next = random(seed)
    const [cx, cy] = [w / 2, h * 0.56]
    const reach = Math.hypot(w, h)
    const rings: [number, number][] = [
      [0, 0.13],
      [0.13, 0.24],
      [0.24, 0.37],
      [0.37, 1],
    ]
    let cells = ''
    for (const [ring, [from, to]] of rings.entries()) {
      const [inner, outer] = [from * reach, to * reach]
      const count = ring === 0 ? spokes / 2 : ring === 3 ? spokes * 1.5 : spokes
      const step = (2 * Math.PI) / count
      const turn = ring % 2 ? step / 2 : 0
      for (let i = 0; i < count; i++) {
        const [a, b] = [i * step + turn, (i + 1) * step + turn]
        const at = (r: number, angle: number) =>
          `${n(cx + r * Math.cos(angle))} ${n(cy + r * Math.sin(angle))}`
        const colour = colours[Math.floor(next() * colours.length)]
        cells += `<path d="M${at(inner, a)}L${at(outer, a)}A${n(outer)} ${n(outer)} 0 0 1 ${at(outer, b)}L${at(inner, b)}A${n(inner)} ${n(inner)} 0 0 0 ${at(inner, a)}Z" fill="${colour}" fill-opacity="${n(0.75 + next() * 0.25)}"/>`
      }
    }
    return svg(
      w,
      h,
      `<defs><radialGradient id="g" cx=".5" cy=".5" r=".75"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#101820" stop-opacity=".45"/></radialGradient>
<filter id="w"><feTurbulence type="fractalNoise" baseFrequency=".006 .03" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 1.5 0 0 -.55"/></filter></defs>
<rect width="${w}" height="${h}" fill="#fff"/><g stroke="#1b1e22" stroke-width="${n(w * 0.013)}" stroke-linejoin="round">${cells}</g><rect width="${w}" height="${h}" filter="url(#w)" opacity=".4"/><rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="none" stroke="#1b1e22" stroke-width="${n(w * 0.05)}"/>`,
    )
  }
}

/** Oldest first; the last one leads the front page. */
export const sampleArtworks: SampleArtwork[] = [
  {
    artist: 'Ines Calloway',
    title: 'Long Phone Call',
    medium: 'drawing',
    materials: 'Ink on paper',
    year: 2024,
    widthCm: 42,
    heightCm: 59,
    description:
      'Begun as a doodle in the middle of the page and finished when the call was.',
    alt: 'Blue pen rings spreading unevenly from the middle of a white sheet.',
    priceDollars: 320,
    sold: true,
    draw: contours(7, '#f7f6f2', '#1f3fa6', 44),
  },
  {
    artist: 'Tomas Birk',
    title: 'Two Boats, One Tide',
    medium: 'print',
    materials: 'Screenprint on cotton paper',
    year: 2024,
    widthCm: 50,
    heightCm: 50,
    description:
      'Two hulls cut from the same stencil. The dark shape between them was never drawn, only printed twice.',
    alt: 'Pink and blue half circles overlapping to make a dark violet shape, with a yellow disc above.',
    priceDollars: 280,
    draw: overprint(
      '#f3f1ea',
      ink('#f7c61e', '<circle cx="62" cy="30" r="17"/>') +
        ink('#ef5a8c', '<path d="M8 48H70A31 31 0 0 1 8 48Z"/>') +
        ink('#2a86d1', '<path d="M34 56H94A30 30 0 0 1 34 56Z"/><path d="M8 88H94V92H8Z"/>'),
    ),
  },
  {
    artist: 'Wren Halloway',
    title: 'Before the Rain Got Here',
    medium: 'painting',
    materials: 'Oil on linen',
    year: 2025,
    widthCm: 120,
    heightCm: 80,
    description:
      'Painted fast, from the back of a ute, with the last clear sky for a week going off behind the ridge.',
    alt: 'Violet and slate hills in layers under a pale green sky with a white sun.',
    priceDollars: 2400,
    draw: hills(12, ['#7c9fb0', '#dfe6c8'], '#fdfbe8', [
      '#a3a9c4',
      '#7d7fae',
      '#5b5a91',
      '#474a6e',
      '#2f3a4d',
      '#1f2a33',
    ]),
  },
  {
    artist: 'Odette Marsh',
    title: 'Stairwell, Facing West',
    medium: 'glass',
    materials: 'Leadlight, salvaged window glass',
    year: 2025,
    widthCm: 60,
    heightCm: 90,
    description:
      'Made for a landing that only gets sun for an hour. The blues are old louvres and the ambers came from a pub door.',
    alt: 'A tall leaded glass panel in blues and ambers, with cells spreading from a low centre.',
    priceDollars: 1850,
    draw: leadlight(
      21,
      ['#1c6fb5', '#58a9d8', '#a9d5e5', '#f2a31b', '#f7cf62', '#0f4f7d'],
      14,
    ),
  },
  {
    artist: 'Tomas Birk',
    title: 'Fruit Bowl Without a Bowl',
    medium: 'print',
    materials: 'Screenprint on cotton paper',
    year: 2025,
    widthCm: 50,
    heightCm: 70,
    description: 'Four fruit, three inks, no bowl.',
    alt: 'Overlapping red, yellow and green rounded shapes on off-white paper.',
    priceDollars: 280,
    draw: overprint(
      '#f3f1ea',
      ink('#ffd23c', '<ellipse cx="38" cy="36" rx="25" ry="18"/><ellipse cx="66" cy="72" rx="20" ry="14"/>') +
        ink('#ee4b3a', '<ellipse cx="62" cy="48" rx="24" ry="17"/><ellipse cx="30" cy="70" rx="18" ry="13"/>') +
        ink('#2fa37c', '<path d="M38 20C40 10 50 8 58 9C56 17 48 21 38 20Z"/><path d="M62 32C66 22 76 20 84 22C81 31 72 35 62 32Z"/>'),
    ),
  },
  {
    artist: 'Ines Calloway',
    title: 'Island, Remembered Wrong',
    medium: 'drawing',
    materials: 'Ink on paper',
    year: 2026,
    widthCm: 76,
    heightCm: 56,
    description:
      'A map of a place visited once, drawn from the middle out until it ran off what could be remembered.',
    alt: 'Dark green pen contours like a hand-drawn map of an island.',
    priceDollars: 540,
    draw: contours(31, '#f5f6f1', '#17493d', 58),
  },
  {
    artist: 'Wren Halloway',
    title: 'Burning Off',
    medium: 'painting',
    materials: 'Oil on board',
    year: 2026,
    widthCm: 60,
    heightCm: 75,
    description:
      'August, when the smoke sits in the valley and the sun goes the colour of a road cone.',
    alt: 'Smoky pink and grey hills with a bright orange sun.',
    draw: hills(5, ['#c9a7a6', '#f0cdb4'], '#ff5a1f', [
      '#cf9d9c',
      '#b07d88',
      '#855f74',
      '#5d4a60',
      '#3a3447',
    ]),
  },
  {
    artist: 'Odette Marsh',
    title: 'Kitchen Window for a Friend',
    medium: 'glass',
    materials: 'Leadlight, salvaged window glass',
    year: 2026,
    widthCm: 70,
    heightCm: 70,
    description:
      'Greens and pinks chosen to land on a white bench at breakfast time.',
    alt: 'A square leaded glass panel in greens, pinks and clear glass.',
    priceDollars: 1400,
    sold: true,
    draw: leadlight(
      44,
      ['#2f9e6e', '#8fd0a6', '#e6f3ea', '#ef7fa0', '#f8c4d0', '#17694c'],
      10,
    ),
  },
  {
    artist: 'Tomas Birk',
    title: 'Three Doors Down',
    medium: 'print',
    materials: 'Screenprint on cotton paper',
    year: 2026,
    widthCm: 70,
    heightCm: 50,
    description: 'A street reduced to its doors, with the inks a little out of line.',
    alt: 'Three arched door shapes in blue, coral and yellow, overlapping at the edges.',
    priceDollars: 340,
    draw: overprint(
      '#f3f1ea',
      ink('#2a86d1', '<path d="M10 90V40A15 22 0 0 1 40 40V90Z"/>') +
        ink('#f2694b', '<path d="M34 90V32A16 22 0 0 1 66 32V90Z"/>') +
        ink('#f9cf35', '<path d="M60 90V44A15 22 0 0 1 90 44V90Z"/><path d="M4 86H96V90H4Z"/>'),
    ),
  },
  {
    artist: 'Wren Halloway',
    title: 'Ridge at Ten Past Five',
    medium: 'painting',
    materials: 'Oil on linen',
    year: 2026,
    widthCm: 150,
    heightCm: 100,
    description:
      'The twelfth painting of the same ridge, and the first where the light held still long enough to finish the near hill.',
    alt: 'Bands of coral, magenta and deep blue hills under a yellow sky with a red sun.',
    priceDollars: 3200,
    draw: hills(3, ['#f6b93b', '#fbe3a1'], '#ee3b2b', [
      '#f49a6c',
      '#e8705f',
      '#c94a68',
      '#8b3a75',
      '#4a2f6b',
      '#1f2450',
    ]),
  },
]
