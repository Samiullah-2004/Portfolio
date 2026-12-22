import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Search, X, Menu } from 'lucide-react'
import { navLinks, site, socials, whatsappLink } from '../data/site'
import { lockScroll } from '../hooks/useLenis.jsx'
import { useOpen } from '../lib/intro'
import { openPalette } from '../lib/palette'
import { WhatsAppIcon } from './BrandIcons'
import StarMark from './StarMark'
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

const Nav = () => {
  const { pathname, key } = useLocation()
  const home = pathname === '/'
  const section = useSection(home)
  const open = useOpen()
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
    const on = () => setScrolled(window.scrollY > 30)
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

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[100] transition-[opacity,background-color,border-color] duration-500 ${open ? '' : 'opacity-0'} ${
          scrolled || menu ? 'border-b border-line bg-ground/92 backdrop-blur-md' : 'border-b border-transparent'
        }`}
      >
        <div className="wrap flex h-[68px] items-center justify-between gap-4 lg:h-[76px]">
          <TLink to="/" onClick={leave} className="flex items-center gap-3 font-display text-[1.1rem] font-bold tracking-tight">
            <StarMark className="h-9 w-9" />
            <span className="max-[380px]:sr-only">{site.name}</span>
          </TLink>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((l) => (
              <TLink
                key={l.id}
                to={`/#${l.id}`}
                aria-current={section === l.id ? 'location' : undefined}
                className="relative px-3.5 py-3 text-[1rem] font-medium text-ink transition-colors hover:text-lapis aria-[current]:text-lapis"
              >
                {l.label}
                <span
                  className={`star absolute bottom-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 bg-saffron transition-transform duration-500 ease-tile ${
                    section === l.id ? 'rotate-45 scale-100' : 'scale-0'
                  }`}
                />
              </TLink>
            ))}
          </nav>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                if (menu) leave()
                openPalette()
              }}
              aria-label="Search the site"
              title="Search (Ctrl K)"
              className="grid h-11 w-11 place-items-center text-ink transition-colors hover:text-lapis"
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
        className={`fixed inset-0 z-[95] overflow-y-auto bg-ground pb-28 pt-[88px] transition-[clip-path,visibility] duration-500 ease-tile lg:hidden ${
          menu ? 'visible [clip-path:inset(0)]' : 'invisible [clip-path:inset(0_0_100%_0)]'
        }`}
      >
        <nav aria-label="Menu" className="wrap flex flex-col">
          {[...navLinks, { label: 'All projects', to: '/all-projects' }].map((l) => (
            <TLink
              key={l.label}
              to={l.to ?? `/#${l.id}`}
              onClick={leave}
              className="border-b border-line py-3.5 font-display text-[clamp(1.7rem,8vw,2.4rem)] font-bold leading-tight tracking-tight"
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
