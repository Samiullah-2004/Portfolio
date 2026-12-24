import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, Check, Copy } from 'lucide-react'
import { socialIcon, WhatsAppIcon } from '../components/BrandIcons'
import Fade from '../components/Fade'
import Heading from '../components/Heading'
import { MotionToggle } from '../components/Toggles'
import { site, socials, whatsappLink } from '../data/site'
import { useCopyEmail } from '../hooks/useCopyEmail'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { tell, useAct, useStage } from '../lib/stage'

const START = 'Hello'

const Contact = () => {
  const { copied, copy } = useCopyEmail()
  const [text, setText] = useState(START)
  const own = text.trim() && text.trim().toLowerCase() !== START.toLowerCase()
  const message = own ? `Hi Samiullah! I wrote "${text.trim()}" in light on your portfolio.` : undefined
  const plain = useStage() === 'off'

  const el = useRef(null)
  const closing = useRef(null)
  const field = useRef(null)
  const place = useAct('contact')
  const ref = useCallback(
    (node) => {
      el.current = node
      place(node)
    },
    [place]
  )

  useEffect(() => tell('contact', 'word', text), [text])

  // tell the 3D scene where the section and its closing scene are
  useEffect(() => {
    const measure = () => {
      if (!el.current || !closing.current) return
      const y = window.scrollY
      tell('contact', 'marks', [el.current.getBoundingClientRect().top + y, closing.current.getBoundingClientRect().top + y, window.innerHeight])
    }
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('resize', measure)
    measure()
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const focus = (e) => {
    e.target.select()
    // on a phone the keyboard takes the lower half: keep the word and the field above it
    if (!plain && window.innerWidth < 1024 && window.innerHeight > window.innerWidth) {
      const top = field.current.getBoundingClientRect().top + window.scrollY
      scrollToTarget(top - window.innerHeight * 0.5, { duration: 0.6 })
    }
  }

  return (
    <footer id="contact" ref={ref} className="relative overflow-x-clip">
      <div className="wrap">
        <div
          className={
            plain
              ? 'pb-10 pt-24'
              : 'relative pb-[8svh] pt-[53svh] sideways:flex sideways:min-h-svh sideways:items-center sideways:pb-6 sideways:pt-16 lg:flex lg:min-h-svh lg:items-center lg:pb-10 lg:pt-24'
          }
        >
          <div className={plain ? 'max-w-3xl' : 'w-full sideways:max-w-[44%] lg:max-w-[41%]'}>
            <Fade className="-mx-3 -mb-4 px-3 pb-4">
              <Heading className="text-[clamp(3rem,6.2vw,6rem)] !leading-[0.94] sideways:text-[2.2rem]">Let's build your idea</Heading>
            </Fade>

            {plain && (
              <p aria-hidden="true" className="mt-10 min-h-[1.2em] break-words font-display text-[clamp(4rem,13vw,10rem)] italic leading-none tracking-[-0.03em] text-glow">
                {text}
              </p>
            )}

            <div
              ref={field}
              data-veil=""
              className={
                plain
                  ? 'mt-6 print:hidden'
                  : 'mt-7 print:hidden sideways:absolute sideways:top-[66svh] sideways:left-[71%] sideways:mt-0 sideways:w-[15rem] sideways:-translate-x-1/2 lg:absolute lg:bottom-[13svh] lg:left-[71%] lg:mt-0 lg:w-[21rem] lg:-translate-x-1/2'
              }
            >
              <Fade>
                <label className="flex max-w-md flex-col gap-2 text-soft sideways:gap-1 sideways:whitespace-nowrap sideways:text-center sideways:text-[0.9rem] lg:text-center">
                  Write your own word in the light
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onFocus={focus}
                    maxLength={20}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    enterKeyHint="done"
                    className="cut h-14 w-full border border-line bg-sheet/80 px-5 font-display text-[1.45rem] italic text-ink outline-none transition-colors hover:border-glow/60 focus:border-glow sideways:h-11 sideways:text-center lg:text-center"
                  />
                </label>
              </Fade>
            </div>

            <Fade>
              <p className="mt-7 max-w-[27rem] text-[1.12rem] text-soft sideways:mt-3 sideways:text-[0.95rem] sideways:leading-snug">
                Tell me what you need and when you need it. WhatsApp is the quickest way to reach me, and email works too.
              </p>
              <a data-chat href={whatsappLink(message)} target="_blank" rel="noopener noreferrer" className="btn btn-main group mt-6 !min-h-14 !px-6 !text-[1.08rem] sideways:mt-3 sideways:!min-h-11">
                <WhatsAppIcon className="h-6 w-6 text-[#25d366]" />
                {own ? 'Send it on WhatsApp' : 'Chat on WhatsApp'}
              </a>
            </Fade>
            <Fade className="mt-5 flex flex-col items-start sideways:mt-2">
              <a href={`tel:+${site.whatsapp}`} className="link inline-flex min-h-11 items-center">
                {site.phone}
              </a>
              <div className="flex max-w-full flex-wrap items-center gap-x-4">
                <a href={`mailto:${site.email}`} className="link inline-flex min-h-11 items-center break-all">
                  {site.email}
                </a>
                <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-1.5 text-[1rem] text-soft transition-colors hover:text-glow">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </Fade>
            <Fade as="ul" className="mt-4 flex flex-wrap gap-2.5 sideways:mt-2">
              {socials.map((s) => {
                const Icon = socialIcon[s.id]
                return (
                  <li key={s.id}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer me" className="btn btn-line !min-h-12 !px-4 sideways:!min-h-11">
                      <Icon className="h-[18px] w-[18px]" />
                      {s.label}
                    </a>
                  </li>
                )
              })}
            </Fade>
          </div>
        </div>

        {/* the closing scene: nothing but the reactor, and the last line of the page */}
        <div ref={closing} className={`flex flex-col justify-end ${plain ? 'pt-10' : 'min-h-[115svh] lg:min-h-[130svh]'}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-t border-line pb-6 pt-4 text-[0.98rem] text-soft max-md:pb-24 md:pr-24">
            <p>
              © {new Date().getFullYear()} {site.name}, {site.location}
            </p>
            <div className="flex flex-wrap items-center gap-x-8">
              <MotionToggle />
              <button type="button" onClick={() => scrollToTarget(0, { duration: 1.6 })} className="inline-flex min-h-11 items-center gap-2 transition-colors hover:text-glow">
                Back to top
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
