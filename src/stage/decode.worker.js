// Opens and shrinks pictures away from the page, so scrolling never waits for one.
self.onmessage = async ({ data: { id, url, width } }) => {
  try {
    const blob = await (await fetch(url)).blob()
    const full = await createImageBitmap(blob)
    const k = Math.min(1, width / full.width)
    const w = Math.round(full.width * k)
    const bitmap = await createImageBitmap(full, { imageOrientation: 'flipY', resizeWidth: w, resizeHeight: Math.round(full.height * k), resizeQuality: 'high' })
    full.close()
    if (bitmap.width !== w) throw new Error('resize not supported')
    self.postMessage({ id, bitmap }, [bitmap])
  } catch (e) {
    self.postMessage({ id, error: String(e) })
  }
}
