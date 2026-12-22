import { ArrowDown } from 'lucide-react'
import { WhatsAppIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { site, whatsappLink } from '../data/site'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { useOpen } from '../lib/intro'

const Hero = () => {
  const open = useOpen()
  return (
    <section id="home" className={`relative flex min-h-svh flex-col overflow-x-clip lg:justify-center ${open ? 'in' : ''}`}>
      <div className="wrap pointer-events-none relative z-10 pt-[92px] sideways:pb-6 sideways:pt-[80px] lg:pb-16 lg:pt-[96px]">
        <Heading as="h1" className="max-w-[6em] text-[clamp(3.3rem,min(15.5vw,17svh),4.9rem)] font-extrabold !leading-[0.92] lg:text-[clamp(5rem,min(9.4vw,19svh),10rem)]">
          {site.name}
        </Heading>
        <p className="settle mt-5 max-w-[29rem] text-[clamp(1.1rem,1.5vw,1.35rem)] leading-normal lg:mt-7" style={{ '--d': '350ms' }}>
          I turn ideas into live web products. Design, code, payments and AI features, all handled by one full-stack
          developer in Lahore, Pakistan.
        </p>
        <div className="settle pointer-events-auto mt-6 flex w-fit flex-wrap gap-3 lg:mt-8" style={{ '--d': '480ms' }}>
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-main">
            <WhatsAppIcon className="h-5 w-5" />
            Discuss your project
          </a>
          <button type="button" onClick={() => scrollToTarget('projects')} className="btn btn-line">
            See my work
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
        <p className="settle pointer-events-auto mt-6 max-w-[27rem] text-[1rem] text-soft max-lg:hidden" style={{ '--d': '620ms' }}>
          Now live:{' '}
          <TLink to="/smokescreen" className="link">
            {site.current.product}
          </TLink>
          , the AI video platform I <span className="whitespace-nowrap">co-built</span> at {site.current.company}. I'm open to freelance and remote work.
        </p>
      </div>
      <WallSlot
        mode="wave"
        className="relative min-h-[15rem] flex-1 max-lg:mt-2 sideways:absolute sideways:inset-y-0 sideways:left-[33rem] sideways:right-0 sideways:mt-0 sideways:min-h-0 lg:absolute lg:inset-y-0 lg:left-[calc(max((100vw-1440px)/2,0px)+clamp(1.25rem,4.5vw,4.5rem)+30rem)] lg:right-0 lg:min-h-0"
      />
    </section>
  )
}

export default Hero
