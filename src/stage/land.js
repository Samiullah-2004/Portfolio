// Land and sea on a 4 degree grid (90 columns from 180W, 45 rows from 90N), from Natural Earth (public domain).
const COLS = 90
const ROWS = [
  '0',
  '0',
  '3flqyvff3q9vy8',
  '7z86e0zowyr7e2o',
  'c26pgmpc685sfls',
  '2fhqq4madeczeexrlr',
  '4uzma9zmn52reu8e7',
  'j50ob0asgd2i77zrk',
  '1d7073i9i8evvm0g',
  'olvq2mpp74zuiw0',
  'caxm9znvij3iccg',
  'caxfph743twv0u8',
  'cau12s5baxeonpc',
  '65d2gou85cfs7i8',
  '32ip0alfdxdhq80',
  '2zhotf71r6qiry8',
  '1fwnv79o8rj7dog',
  'b8vkoilkn7fym8',
  '31072cd6l8xk3k',
  'gjn25x1zhdg5c',
  '7jjip9msuc7pc',
  '3tyk3048x9ngg',
  '7q3y412gzaccg',
  '7s0xcgo4uwsg0',
  '7s5uq18k9hzi8',
  '3w0gp06e4o4qo',
  '3vvjbfpwscd8g',
  '1xsuawr1h22o0',
  '1wza0pa9839mo',
  '1wza0oaqo0vi8',
  '1vvuznz2j3vy8',
  '1tp0y8de4hv2a',
  '1gk0rdwbasoao',
  '1gk0rdwbasoas',
  '3emprwfed6wow',
  '2x41irsmllclc',
  '0',
  '0',
  '0',
  'hio94uk07gg0',
  '70sz2i4hg1cq2k',
  'lvga3g2tmdfhel80',
  'lvg78032zzrmi5sw',
  'knpegc60ajhnu2870',
  '4bjnyplq6fua5tenlr',
]

const bits = ROWS.map((row) => {
  let n = 0n
  for (const ch of row) n = n * 36n + BigInt(parseInt(ch, 36))
  return n.toString(2).padStart(COLS, '0')
})

/** Is there land at this latitude / longitude (degrees)? */
export const isLand = (lat, lon) => {
  const row = Math.min(ROWS.length - 1, Math.max(0, Math.floor((90 - lat) / 4)))
  const col = ((Math.floor((lon + 180) / 4) % COLS) + COLS) % COLS
  return bits[row][col] === '1'
}
