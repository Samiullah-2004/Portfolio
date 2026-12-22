import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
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

// Let the opening drawing's own thread get going first (a few milliseconds): building the page
// keeps the browser too busy to start it
if (window.__boot) window.__boot.when('ready', 250).then(start)
else start()
