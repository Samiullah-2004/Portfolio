import { useState } from 'react'
import { ArrowUp, Check, Copy } from 'lucide-react'
import { socialIcon, WhatsAppIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import { MotionToggle } from '../components/Toggles'
import WallSlot from '../components/WallSlot'
import { site, socials, whatsappLink } from '../data/site'
import { useCopyEmail } from '../hooks/useCopyEmail'
import { scrollToTarget } from '../hooks/useLenis.jsx'

const START = 'salam'

const Contact = () => {
  const { copied, copy } = useCopyEmail()
  const [text, setText] = useState(START)
  const own = text.trim() && text.trim().toLowerCase() !== START
  const message = own ? `Hi Samiullah! I wrote "${text.trim()}" in tiles on your portfolio.` : undefined

  return (
    <footer id="contact" className="section !pb-8">
      <div className="wrap">
        <Heading className="h-section">Let's build your idea</Heading>

        <div className="mt-8 grid gap-x-14 gap-y-8 lg:mt-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)] lg:items-center">
          <div>
            <WallSlot mode="word" text={text} label={`Tiles spelling ${text || 'nothing yet'}`} className="aspect-[16/9] w-full" />
            <label className="mt-7 flex max-w-md flex-col gap-2 text-soft lg:mt-9">
              Write your own word in the tiles
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onFocus={(e) => e.target.select()}
                maxLength={20}
                autoComplete="off"
                spellCheck="false"
                enterKeyHint="done"
                className="cut h-14 border-[1.5px] border-line bg-sheet px-4 font-display text-[1.25rem] font-semibold text-ink outline-none transition-colors focus:border-lapis"
              />
            </label>
          </div>

          <div className="flex flex-col items-start">
            <p className="max-w-sm text-[1.15rem] text-soft">
              Tell me what you need and when you need it. WhatsApp is the quickest way to reach me, and email works too.
            </p>
            <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer" className="btn mt-6 bg-[#25d366] !px-6 !text-[1.1rem] text-[#06291a] hover:bg-saffron hover:text-[#0f1a4f]">
              <WhatsAppIcon className="h-6 w-6" />
              {own ? 'Send it on WhatsApp' : 'Chat on WhatsApp'}
            </a>
            <a href={`tel:+${site.whatsapp}`} className="link mt-5 py-1">
              {site.phone}
            </a>
            <div className="mt-1 flex max-w-full flex-wrap items-center gap-x-3">
              <a href={`mailto:${site.email}`} className="link break-all py-1">
                {site.email}
              </a>
              <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-1.5 text-[1rem] text-soft transition-colors hover:text-lapis">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <ul className="mt-5 flex flex-wrap gap-2.5">
              {socials.map((s) => {
                const Icon = socialIcon[s.id]
                return (
                  <li key={s.id}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer me" className="btn btn-line !min-h-12 !px-4">
                      <Icon className="h-[18px] w-[18px]" />
                      {s.label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line pt-5 text-[0.98rem] text-soft max-md:pb-20 md:pr-24">
          <p>
            © {new Date().getFullYear()} {site.name}, {site.location}
          </p>
          <div className="flex flex-wrap items-center gap-x-8">
            <MotionToggle />
            <button type="button" onClick={() => scrollToTarget(0, { duration: 1.6 })} className="inline-flex min-h-11 items-center gap-2 transition-colors hover:text-lapis">
              Back to top
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
