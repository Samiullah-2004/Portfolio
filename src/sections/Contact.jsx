import { useRef } from 'react'
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react'
import { useReveal } from '../hooks/useReveal'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { site, socials } from '../data/site'
import { socialIcon } from '../components/BrandIcons'
import { MotionToggle } from '../components/MotionControls'
import KineticMarquee from '../components/footer/KineticMarquee'
import EmailWave from '../components/footer/EmailWave'
import LocalClock from '../components/footer/LocalClock'
import MagneticLink from '../components/footer/MagneticLink'

const Contact = () => {
  const ref = useRef(null)
  useReveal(ref)

  return (
    <footer id="contact" ref={ref} className="relative overflow-hidden pb-8 pt-[clamp(5rem,11vw,9rem)]">
      <div className="container-page flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <p data-reveal="fade" className="eyebrow flex items-center gap-3">
          <span className="pulse-dot h-2 w-2 rounded-full bg-neon" />
          Have a project in mind?
        </p>
        <p data-reveal="fade" className="text-[13px] text-muted">
          {site.availability}
        </p>
      </div>

      <h2 className="sr-only">Let's build something great</h2>
      <div className="mt-8 md:mt-10">
        <KineticMarquee />
      </div>

      <div className="container-page">
        <div data-reveal className="mt-12 md:mt-16">
          <p className="eyebrow mb-4 md:mb-5">Write to me</p>
          <EmailWave />
        </div>

        <div className="mt-14 grid gap-12 border-t border-white/10 pt-10 md:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:gap-16">
          <div>
            <p data-reveal className="max-w-md text-[16px] leading-relaxed text-muted">
              Whether it's a full-time remote role, a freelance build or a quick question, my inbox is always open.
            </p>
            <div data-reveal className="mt-8">
              <a
                href={`mailto:${site.email}`}
                className="group inline-flex items-center gap-2.5 rounded-full bg-neon px-6 py-3.5 text-[14px] font-semibold text-[#0a0a0a] transition-[background-color,transform] duration-300 hover:bg-white active:scale-[0.97]"
              >
                <Mail className="h-4 w-4" />
                Send an email
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 min-[480px]:grid-cols-2 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:gap-10">
            <div data-reveal>
              <p className="eyebrow">Local time in Lahore</p>
              <div className="mt-5">
                <LocalClock />
              </div>
            </div>

            <div data-reveal>
              <p className="eyebrow">Based in</p>
              <p className="mt-4 text-[15px] text-[#c8c8c8]">{site.location}</p>
              <p className="eyebrow mt-7">Open to</p>
              <p className="mt-4 text-[15px] leading-relaxed text-[#c8c8c8]">Remote full-stack roles & freelance projects</p>
            </div>

            <div data-reveal className="min-[480px]:col-span-2 md:col-span-1">
              <p className="eyebrow">Socials</p>
              <ul className="mt-4 flex flex-wrap gap-3 md:flex-col md:items-start">
                {socials.map((s) => {
                  const Icon = socialIcon[s.id]
                  return (
                    <li key={s.id}>
                      <MagneticLink
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        pillClassName="rounded-full border border-white/12 bg-white/[0.03] px-4 py-2.5 text-[14px] text-[#d0d0d0] transition-colors duration-300 group-hover:border-neon group-hover:bg-neon group-hover:text-ink"
                      >
                        <Icon className="h-4 w-4" />
                        {s.label}
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </MagneticLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-20 flex flex-col-reverse items-start justify-between gap-5 border-t border-white/10 pt-6 text-[13px] text-muted sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {site.name}. Designed &amp; built by{' '}
            <a
              href={socials[0].href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#c8c8c8] transition-colors duration-300 hover:text-neon"
            >
              Samiullah
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <MotionToggle />
            <button
              type="button"
              onClick={() => scrollToTarget(0, { duration: 1.6 })}
              className="group inline-flex items-center gap-2 uppercase tracking-[0.18em] transition-colors duration-300 hover:text-neon"
            >
              Back to top
              <span className="grid h-8 w-8 place-items-center rounded-full border border-white/15 transition-colors duration-300 group-hover:border-neon">
                <ArrowUp className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
