import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { whatsappLink } from '../data/site'
import { useOpen } from '../lib/open'
import { WhatsAppIcon } from './BrandIcons'

/** Floats on every page: one tap opens a WhatsApp chat. Over the hero it waits, to leave the portrait alone. */
const WhatsAppButton = () => {
  const open = useOpen()
  const { pathname } = useLocation()
  const [past, setPast] = useState(false)
  const [aside, setAside] = useState(false)
  useEffect(() => {
    const on = () => {
      // on a phone it steps aside while the big WhatsApp button and the e-mail address are on screen
      const own = window.innerWidth < 768 && document.querySelector('[data-chat]')?.getBoundingClientRect()
      const near = own && own.top < window.innerHeight * 0.95 && own.bottom > -window.innerHeight * 0.3
      setPast(window.scrollY > window.innerHeight * 0.55)
      setAside(!!near)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [pathname])
  const shown = open && !aside && (past || pathname !== '/')

  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with me on WhatsApp"
      inert={!shown}
      className={`group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[90] flex items-center transition-[opacity,transform] duration-500 ease-suit md:bottom-7 md:right-7 ${
        shown ? '' : 'pointer-events-none translate-y-6 opacity-0'
      }`}
    >
      <span className="cut pointer-events-none absolute right-full mr-3 hidden translate-x-2 whitespace-nowrap border border-line bg-sheet px-4 py-2.5 text-[15px] font-medium opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 md:block">
        Chat on WhatsApp
      </span>
      <span className="wa-shield grid h-[56px] w-[56px] place-items-center text-[#25d366] transition-colors duration-300 group-hover:text-white md:h-[64px] md:w-[64px]">
        <WhatsAppIcon className="relative h-[25px] w-[25px] md:h-7 md:w-7" />
      </span>
    </a>
  )
}

export default WhatsAppButton
