import { whatsappLink } from '../data/site'
import { useOpen } from '../lib/intro'
import { WhatsAppIcon } from './BrandIcons'

/** The star that floats on every page: one tap opens a WhatsApp chat. */
const WhatsAppStar = () => {
  const open = useOpen()
  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with me on WhatsApp"
      className={`group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[90] flex items-center transition-[opacity,transform] delay-700 duration-500 ease-tile md:bottom-7 md:right-7 ${
        open ? '' : 'translate-y-6 opacity-0'
      }`}
    >
      <span className="cut pointer-events-none absolute right-full mr-3 hidden translate-x-2 whitespace-nowrap bg-[#0f1a4f] px-4 py-2.5 text-[15px] font-semibold text-white opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 md:block">
        Chat on WhatsApp
      </span>
      <span className="relative grid h-[58px] w-[58px] place-items-center drop-shadow-[0_6px_14px_rgba(6,60,35,0.35)] md:h-[74px] md:w-[74px]">
        <span className="star absolute inset-0 bg-[#1faa53] transition-transform duration-700 ease-tile group-hover:rotate-[90deg]" />
        <span className="star absolute inset-[7%] border-0 bg-[#25d366] transition-transform duration-700 ease-tile group-hover:rotate-[45deg]" />
        <WhatsAppIcon className="relative h-[26px] w-[26px] text-white md:h-8 md:w-8" />
      </span>
    </a>
  )
}

export default WhatsAppStar
