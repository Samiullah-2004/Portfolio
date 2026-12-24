// Works out the shapes of the 3D beside the page, so the page never stands still for them.
import { cutGlobe } from './aboutShapes.js'
import { bayMetal } from './experienceBay.js'
import { cutPhoto } from './photo.js'
import { blocks, raw } from './raw.js'
import { cutReactor } from './reactorParts.js'

const jobs = { reactor: cutReactor, globe: cutGlobe, bay: () => raw(bayMetal()), photo: cutPhoto }
self.onmessage = ({ data: { id, job, input } }) => {
  try {
    const data = jobs[job](input)
    self.postMessage({ id, data }, [...blocks(data)])
  } catch {
    self.postMessage({ id, data: null }) // the page works this one out by itself
  }
}
