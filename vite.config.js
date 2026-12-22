import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import inlineBoot from './scripts/inline-boot.js'
import seoPages from './scripts/seo-pages.js'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    inlineBoot(), // the opening drawing, inside index.html
    seoPages(), // per-route HTML (title, description, canonical, Open Graph) + sitemap.xml
  ],
})
