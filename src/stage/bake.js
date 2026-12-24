// Asks bake.worker.js for numbers. Every answer can be null (an old browser, a worker that could not
// start): then the part that needs them works them out by itself.
import BakeWorker from './bake.worker.js?worker'

export function createBaker() {
  let worker = null
  let n = 0
  const waiting = new Map()
  let guard = 0
  const stop = () => {
    clearTimeout(guard)
    worker?.terminate()
    worker = null
    waiting.forEach((done) => done(null))
    waiting.clear()
  }
  try {
    worker = new BakeWorker()
    worker.onerror = stop
    worker.onmessage = ({ data: { id, data } }) => {
      waiting.get(id)?.(data)
      waiting.delete(id)
    }
  } catch {
    /* no workers here */
  }
  const ask = (job, input) =>
    new Promise((done) => {
      if (!worker) return done(null)
      waiting.set(++n, done)
      worker.postMessage({ id: n, job, input })
    })
  const shapes = Promise.all(['reactor', 'globe', 'bay'].map((job) => ask(job))).then(([reactor, globe, bay]) => ({ reactor, globe, bay }))
  guard = setTimeout(stop, 9000) // it never answered: the page does not wait for ever
  shapes.then(() => clearTimeout(guard))
  return { ask, shapes, stop }
}
