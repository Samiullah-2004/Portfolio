import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Search, X, Menu } from 'lucide-react'
import { navLinks, site, socials, whatsappLink } from '../data/site'
import { lockScroll } from '../hooks/useLenis.jsx'
import { useLahoreTime } from '../hooks/useLahoreTime'
import { useOpen } from '../lib/open'
import { openPalette } from '../lib/palette'
import { WhatsAppIcon } from './BrandIcons'
import Mark from './Mark'
import { MotionToggle, ThemeButton } from './Toggles'
import { TLink } from './TransitionLink'

/** Id of the home section currently in the middle of the window. */
const useSection = (home) => {
  const [id, setId] = useState('')
  useEffect(() => {
    if (!home) return
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setId(e.target.id)), {
      rootMargin: '-45% 0px -55% 0px',
    })
    document.querySelectorAll('#home, #projects, #stack, #experience, #about-me, #contact').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [home])
  return home ? id : ''
}

/** Whether words that reach the menu's free part (marked data-veil) are near the bar. */
const useCover = (home) => {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!home) return
    const inside = new Set()
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => inside[e.isIntersecting ? 'add' : 'delete'](e.target))
        setNear(inside.size > 0)
      },
      { rootMargin: '0px 0px -82% 0px' }
    )
    document.querySelectorAll('[data-veil]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [home])
  return home && near
}

const Nav = () => {
  const { pathname, key } = useLocation()
  const home = pathname === '/'
  const section = useSection(home)
  const cover = useCover(home)
  const open = useOpen()
  const time = useLahoreTime()
  // Remember where the menu was opened, so any change of page closes it
  const [menuAt, setMenuAt] = useState(null)
  const menu = menuAt === key
  const setMenu = (next) => setMenuAt(next ? key : null)
  const [scrolled, setScrolled] = useState(false)
  const button = useRef(null)
  const sheet = useRef(null)
  // Unlock scrolling before the link scrolls the page
  const leave = () => {
    lockScroll(false)
    setMenu(false)
  }

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 60)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    if (!menu) return
    lockScroll(true)
    const opener = button.current
    sheet.current?.querySelector('a')?.focus({ preventScroll: true })
    const key = (e) => {
      if (e.key === 'Escape') setMenuAt(null)
      if (e.key !== 'Tab') return
      const all = [button.current, ...sheet.current.querySelectorAll('a, button')]
      const i = all.indexOf(document.activeElement)
      e.preventDefault()
      all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus()
    }
    const wide = window.matchMedia('(min-width: 1024px)')
    const close = () => wide.matches && setMenuAt(null)
    window.addEventListener('keydown', key)
    wide.addEventListener('change', close)
    return () => {
      lockScroll(false)
      window.removeEventListener('keydown', key)
      wide.removeEventListener('change', close)
      opener?.focus({ preventScroll: true })
    }
  }, [menu])

  const wide = home && !scrolled // over the hero: one quiet row across the whole window

  return (
    <>
      <header
        data-cover={cover || undefined}
        className={`fixed inset-x-0 top-0 z-[100] transition-[opacity,background-color] duration-500 ${open ? '' : 'opacity-0'} ${
          menu ? 'bg-ground' : scrolled ? `nav-veil ${home ? 'veil-words' : ''}` : ''
        }`}
      >
        <div className="wrap flex h-[68px] items-center justify-between gap-6 lg:h-[76px]">
          <TLink to="/" onClick={leave} aria-label={`${site.name}, home`} className="group flex min-h-11 items-center gap-3 lg:w-[16%]">
            <Mark className="h-9 w-9 transition-colors duration-300 group-hover:text-glow" />
            <span className={`whitespace-nowrap font-display text-[1.35rem] font-medium italic tracking-[-0.03em] transition-opacity duration-500 max-[380px]:hidden ${wide ? 'opacity-0' : ''}`}>
              {site.name}
            </span>
          </TLink>

          <div
            aria-hidden={!wide}
            inert={!wide}
            className={`hidden flex-1 justify-between gap-8 pr-[4%] text-[0.95rem] leading-[1.35] transition-[opacity,transform] duration-500 min-[1200px]:flex ${wide ? '' : 'pointer-events-none -translate-y-3 opacity-0'}`}
          >
            <p className="min-[1440px]:whitespace-nowrap">
              <span className="block text-soft">Currently</span>
              {site.current.role},{' '}
              <TLink to={site.current.link} className="link">
                {site.current.company}
              </TLink>
            </p>
            <p className="min-[1440px]:whitespace-nowrap">
              <span className="block text-soft">Based in</span>
              {site.location} ({time})
            </p>
          </div>

          <div className="flex items-center">
            <nav aria-label="Main" className="mr-3 hidden items-center lg:flex">
              {navLinks.map((l) => (
                <TLink
                  key={l.id}
                  to={`/#${l.id}`}
                  aria-current={section === l.id ? 'location' : undefined}
                  className="relative px-2.5 py-3 text-[0.98rem] font-medium text-ink transition-colors hover:text-glow aria-[current]:text-glow xl:px-3"
                >
                  {l.label}
                  <span
                    className={`absolute inset-x-2.5 bottom-2 h-px origin-left bg-glow transition-transform duration-500 ease-suit xl:inset-x-3 ${
                      section === l.id ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </TLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => {
                if (menu) leave()
                openPalette()
              }}
              aria-label="Search the site"
              title="Search (Ctrl K)"
              className="grid h-11 w-11 place-items-center text-ink transition-colors hover:text-glow"
            >
              <Search className="h-5 w-5" />
            </button>
            <ThemeButton />
            <button
              ref={button}
              type="button"
              aria-expanded={menu}
              aria-controls="menu"
              aria-label={menu ? 'Close menu' : 'Open menu'}
              onClick={() => setMenu(!menu)}
              className="-mr-2 grid h-11 w-11 place-items-center lg:hidden"
            >
              {menu ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </header>

      <div
        id="menu"
        ref={sheet}
        inert={!menu}
        data-lenis-prevent
        className={`fixed inset-0 z-[95] overflow-y-auto bg-ground pb-28 pt-[88px] transition-[clip-path,visibility] duration-500 ease-suit lg:hidden ${
          menu ? 'visible [clip-path:inset(0)]' : 'invisible [clip-path:inset(0_0_100%_0)]'
        }`}
      >
        <nav aria-label="Menu" className="wrap flex flex-col">
          {[...navLinks, { label: 'All projects', to: '/all-projects' }].map((l) => (
            <TLink
              key={l.label}
              to={l.to ?? `/#${l.id}`}
              onClick={leave}
              className="border-b border-line py-3.5 font-display text-[clamp(1.9rem,9vw,2.7rem)] font-medium italic leading-tight tracking-[-0.03em]"
            >
              {l.label}
            </TLink>
          ))}
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-main mt-7">
            <WhatsAppIcon className="h-5 w-5" />
            Message me on WhatsApp
          </a>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {socials.map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" className="link py-2">
                {s.label}
              </a>
            ))}
          </div>
          <MotionToggle className="mt-3 self-start" />
        </nav>
      </div>
    </>
  )
}

export default Nav
