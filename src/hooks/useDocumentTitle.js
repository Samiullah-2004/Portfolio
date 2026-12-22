import { useEffect } from 'react'
import { site } from '../data/site'

// Keep these in step with scripts/seo-pages.js, which writes the same titles into the static HTML.
const HOME = `${site.name}, Full-Stack Developer in Lahore, Pakistan`

/** Sets the browser tab title; without one it is the home page's. */
export function useDocumentTitle(title = HOME) {
  useEffect(() => {
    document.title = title
  }, [title])
}
