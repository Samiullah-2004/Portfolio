import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import CommandPalette from '../components/CommandPalette'
import Cursor from '../components/Cursor'
import { MotionHint } from '../components/MotionHint'
import Nav from '../components/Nav'
import { TransitionContext } from '../components/TransitionLink'
import ScrollRail from '../components/ScrollRail'
import Shutter from '../components/Shutter'
import WhatsAppButton from '../components/WhatsApp'
import { getExperience } from '../data/experience'
import { getProject } from '../data/projects'
import { site } from '../data/site'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { useKeepPlace } from '../lib/keepPlace'
import { setOpen } from '../lib/open'
import { isReducedMotion } from '../lib/motion'
import Contact from '../sections/Contact'

const RootLayout = () => {
  const location = useLocation()
  const navType = useNavigationType()
  const navigate = useNavigate()
  useKeepPlace()

  const busy = useRef(false)
  const covered = useRef(false)
  const positions = useRef(new Map())
  const currentKey = useRef(location.key)
  const firstLoad = useRef(true)
  const failsafe = useRef(0)
  const [shut, setShut] = useState(false)

  // ── Remember the scroll position of every history entry ──────────────────
  useEffect(() => {
    let raf = 0
    const save = () => {
      raf = 0
      positions.current.set(currentKey.current, window.scrollY)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(save)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  // ── Page change: the shutter closes → navigate → it opens on the new page ──────────
  const reveal = useCallback(() => {
    window.clearTimeout(failsafe.current)
    covered.current = false // lifting now; a second call must not start another lift
    busy.current = false
    // two frames, so the new page is laid out and drawn before it is seen
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setShut(false)
        window.setTimeout(() => setOpen(true), 160)
      })
    )
  }, [])

  const cover = useCallback(
    async (after) => {
      if (busy.current) return
      if (isReducedMotion()) {
        after()
        return
      }
      busy.current = true
      setShut(true)
      await new Promise((r) => setTimeout(r, 620))
      covered.current = true
      setOpen(false)
      after()
      // If the navigation never lands (it always should), don't leave the page covered
      window.clearTimeout(failsafe.current)
      failsafe.current = window.setTimeout(() => covered.current && reveal(), 2000)
    },
    [reveal]
  )

  const go = useCallback(
    (to) => {
      if (to === -1) {
        const idx = window.history.state?.idx ?? 0
        if (idx > 0) {
          cover(() => navigate(-1))
          return
        }
        to = '/'
      }

      const url = new URL(to, window.location.href)
      if (url.origin !== window.location.origin) {
        window.location.assign(to)
        return
      }
      const id = decodeURIComponent(url.hash.slice(1))

      // Same page: just glide to the section
      if (url.pathname === location.pathname) {
        if (!id || !scrollToTarget(id)) scrollToTarget(0)
        return
      }
      cover(() => navigate(url.pathname + url.hash))
    },
    [cover, location.pathname, navigate]
  )

  // ── After every navigation: restore / reset scroll, uncover
  useLayoutEffect(() => {
    currentKey.current = location.key
    const id = decodeURIComponent(location.hash.slice(1))
    const saved = navType === 'POP' ? positions.current.get(location.key) : undefined
    const settle = covered.current || firstLoad.current
    // the link that was pressed went away with its page: go on from the top of the new one
    if (!firstLoad.current && (!document.activeElement || document.activeElement === document.body)) {
      document.getElementById('main')?.focus({ preventScroll: true })
    }
    firstLoad.current = false

    const apply = () => {
      if (saved != null) scrollToTarget(saved, { immediate: true })
      else if (!id || !scrollToTarget(id, { immediate: true })) scrollToTarget(0, { immediate: true })
    }
    apply()

    const raf = requestAnimationFrame(() => {
      if (settle) apply()
    })
    // Late layout (fonts, images) can still move anchors — re-apply while the curtain is up
    const timer = setTimeout(() => {
      if (settle && (saved != null || id)) apply()
    }, 300)

    if (covered.current) reveal()

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])

  // ── Keep canonical / og:url in step after client-side navigation (each route's static HTML
  //    already ships the right ones — see scripts/seo-pages.js). Unknown URLs are the 404 page:
  //    they get `noindex` and no canonical, so search engines don't index them as real pages.
  useEffect(() => {
    const path = location.pathname.replace(/\/+$/, '') || '/'
    const slug = path.slice(1)
    const known = path === '/' || path === '/all-projects' || !!getProject(slug) || !!getExperience(slug)
    const head = document.head
    let canonical = head.querySelector('link[rel="canonical"]')
    let robots = head.querySelector('meta[name="robots"]')
    const ogUrl = head.querySelector('meta[property="og:url"]')
    if (known) {
      const url = site.url + (path === '/' ? '/' : path)
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        head.appendChild(canonical)
      }
      canonical.href = url
      ogUrl?.setAttribute('content', url)
      robots?.remove()
    } else {
      canonical?.remove()
      if (!robots) {
        robots = document.createElement('meta')
        robots.name = 'robots'
        head.appendChild(robots)
      }
      robots.content = 'noindex'
    }
  }, [location.pathname])

  const ctx = useMemo(() => ({ go }), [go])

  return (
    <TransitionContext.Provider value={ctx}>
      <a
        href="#main"
        className="cut sr-only bg-ink font-semibold text-ground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:px-5 focus:py-3"
      >
        Skip to content
      </a>
      <Nav />
      <div className="relative z-[2]">
        <main id="main" tabIndex={-1} className="outline-none">
          <Outlet />
        </main>
        <Contact />
      </div>
      <WhatsAppButton />
      <MotionHint />
      <CommandPalette />
      <ScrollRail />
      <Shutter shut={shut} />
      <Cursor />
    </TransitionContext.Provider>
  )
}

export default RootLayout
