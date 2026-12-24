import { useEffect, useRef, useState } from 'react'
import photo from '../assets/images/hero/samiullah.webp'
import { TLink } from '../components/TransitionLink'
import { site, whatsappLink } from '../data/site'
import { useOpen } from '../lib/open'
import { hear, tell, useAct, useStage } from '../lib/stage'

const Letters = ({ text }) =>
  [...text].map((ch, i) => (
    <span key={i} style={{ '--i': i }}>
      {ch}
    </span>
  ))

/** The portrait and the signature are drawn in 3D behind this (stage/acts/hero.js). */
const Hero = () => {
  const open = useOpen()
  const ref = useAct('hero')
  const off = useStage() === 'off'

  useEffect(() => {
    if (open) tell('hero', 'form', { from: 'air' })
  }, [open])
  useEffect(() => () => tell('hero', 'reset'), [])

  // without 3D, or while the portrait's pictures have not arrived, the photo itself stands here
  const [plain, setPlain] = useState(false)
  useEffect(() => {
    const stop = hear('hero', 'plain', setPlain)
    tell('hero', 'ask')
    return stop
  }, [])

  // the 3D scene keeps the portrait quiet behind the sentence
  const words = useRef(null)
  useEffect(() => {
    const measure = () => {
      if (!words.current) return // the page is being left
      const r = words.current.getBoundingClientRect()
      const y = window.scrollY
      tell('hero', 'words', [r.left, r.top + y, r.right, r.bottom + y])
    }
    const ro = new ResizeObserver(measure)
    ro.observe(words.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <section id="home" ref={ref} className={`relative flex h-svh min-h-[560px] flex-col justify-end overflow-clip sideways:min-h-0 ${open ? 'in' : ''}`}>
      {(off || plain) && (
        <img
          src={photo}
          alt=""
          className="absolute left-1/2 top-[10%] h-[92%] max-w-none -translate-x-1/2 object-contain object-top max-lg:top-[11%] max-lg:h-[62%]"
        />
      )}
      <div className="wrap relative z-10 pb-[max(1.1rem,env(safe-area-inset-bottom))]">
        {/* above the name: the tall boxes of its letters reach over these links and would take the clicks */}
        <div ref={words} data-veil="" className="relative z-10 w-fit">
          <p className="settle hero-words text-[clamp(1.02rem,1.25vw,1.2rem)] leading-[1.45] text-ink sideways:text-[0.9rem]" style={{ '--d': '900ms' }}>
            I turn ideas into live web products. Design, code, payments and AI features, all handled by one full-stack developer.{' '}
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="link whitespace-nowrap py-2">
              Discuss your project
            </a>
          </p>
          <p className="settle mt-1.5 max-w-[27.5rem] text-[0.98rem] text-soft lg:hidden sideways:hidden" style={{ '--d': '1050ms' }}>
            Now live:{' '}
            <TLink to="/smokescreen" className="link">
              {site.current.product}
            </TLink>
          </p>
        </div>
        <h1 data-veil="" className="hero-name" aria-label={site.name}>
          <span aria-hidden="true">
            <Letters text={site.name} />
          </span>
        </h1>
      </div>
    </section>
  )
}

export default Hero
