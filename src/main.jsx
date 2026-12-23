import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './pointer.css'
import App from './App.jsx'
import { LenisProvider } from './hooks/useLenis.jsx'

const start = () =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      {/* LenisProvider sits above everything — one scroll engine for the whole app */}
      <LenisProvider>
        <App />
      </LenisProvider>
    </StrictMode>,
  )

// Building the page keeps the browser busy, so two things get going first: the opening drawing's
// own thread, and the graphics chip (src/stage/early.js), if the 3D has already been downloaded.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const chip = import('./stage/index.js').then((m) => m.prepare()).catch(() => {})
Promise.all([window.__boot?.when('ready', 250), Promise.race([chip, wait(150)])]).then(start)
