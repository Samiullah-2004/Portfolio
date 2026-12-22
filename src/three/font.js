// A 3 x 5 tile alphabet, one star per dot. Rows top to bottom, one octal digit per row (4 = left dot, 1 = right).
const GLYPHS = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227',
  J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', Q: '25573', R: '65655',
  S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71122', 8: '75757', 9: '75716',
  '!': '22202', '?': '61202', '.': '00002', ',': '00024', '-': '00700', "'": '22000', '+': '02720', '&': '25253',
  ':': '02020', '/': '11244', '#': '57575', '@': '75743',
}

export const canSpell = (ch) => ch === ' ' || ch.toUpperCase() in GLYPHS

/** Break text into lines that fit `cols` stars; long words are cut. */
export function layoutText(text, cols, rows) {
  const perLine = Math.floor((cols + 1) / 4)
  const maxLines = Math.max(1, Math.floor((rows + 1) / 6))
  const clean = [...text.toUpperCase()].filter(canSpell).join('')
  const lines = []
  let line = ''
  for (let word of clean.split(/\s+/).filter(Boolean)) {
    while (word.length > perLine) {
      if (line) lines.push(line)
      line = ''
      lines.push(word.slice(0, perLine))
      word = word.slice(perLine)
    }
    if (!word) continue
    const joined = line ? `${line} ${word}` : word
    if (joined.length <= perLine) line = joined
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines.slice(0, maxLines)
}

/** Which stars light up: a Uint8Array of cols x rows, row 0 at the top. */
export function spell(text, cols, rows) {
  const lit = new Uint8Array(cols * rows)
  const lines = layoutText(text, cols, rows)
  const top = Math.round((rows - (lines.length * 6 - 1)) / 2)
  lines.forEach((line, n) => {
    const left = Math.round((cols - (line.length * 4 - 1)) / 2)
    ;[...line].forEach((ch, c) => {
      const glyph = GLYPHS[ch]
      if (!glyph) return
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 3; x++) {
          if (!((+glyph[y] >> (2 - x)) & 1)) continue
          const col = left + c * 4 + x
          const row = top + n * 6 + y
          if (col >= 0 && col < cols && row >= 0 && row < rows) lit[row * cols + col] = 1
        }
    })
  })
  return lit
}
