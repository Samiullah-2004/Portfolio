import { useCallback, useRef } from 'react'
import Fade from '../components/Fade'
import Heading from '../components/Heading'
import LocalTime from '../components/LocalTime'
import { certifications, education, openSource } from '../data/education'
import { useAct, useStage } from '../lib/stage'
import { useStops } from '../stage/experienceStops'

const strengths = [
  ['AI features', 'Chatbots that answer from your own documents, plus photo, voice and video tools. I built the document search (RAG) from scratch.'],
  ['Real-time apps', 'Video calls, live chat, shared editing and order tracking that update the moment something changes.'],
  ['Payments and billing', 'Card payments with Stripe, Flutterwave and Squad, with plans, credits and prices in more than one currency.'],
  ['Design to launch', 'Screens that work on any phone or computer, tested, then released to Vercel, Railway or Hostinger.'],
]

const big = 'text-[clamp(2.3rem,4.3vw,4.1rem)] leading-[0.98] sideways:text-[1.9rem]'

const About = () => {
  const el = useRef(null)
  const place = useAct('about')
  const ref = useCallback(
    (node) => {
      el.current = node
      place(node)
    },
    [place]
  )
  useStops('about', el)
  const plain = useStage() === 'off'

  // beside the 3D picture on wide screens, below it on phones; with no 3D, simply one part after another
  const beat = plain
    ? 'py-14 lg:py-20'
    : 'flex pb-[60svh] sideways:min-h-[125svh] sideways:items-center sideways:!pb-0 lg:min-h-[125svh] lg:items-center lg:!pb-0'
  const words = plain ? 'max-w-3xl' : 'w-full sideways:max-w-[42%] lg:max-w-[min(41%,35rem)]'

  return (
    <section id="about-me" ref={ref} className={`relative overflow-x-clip ${plain ? 'py-16' : ''}`}>
      <div className="wrap">
        <div className={plain ? beat : 'flex pb-[60svh] pt-[56svh] sideways:min-h-[125svh] sideways:items-center sideways:!py-0 lg:min-h-[130svh] lg:items-center lg:!py-0'}>
          <div data-stop className={words}>
            <Fade className="-mx-3 -mb-4 px-3 pb-4">
              <Heading className="text-[clamp(2.7rem,4.9vw,4.7rem)] !leading-[0.95] sideways:text-[2.2rem]">Based in Lahore, working anywhere</Heading>
            </Fade>
            <div className="mt-6 flex max-w-[34rem] flex-col gap-4 text-[1.08rem] text-soft sideways:mt-3 sideways:gap-2 sideways:text-[0.9rem] sideways:leading-snug lg:mt-8">
              <Fade as="p">
                I'm Samiullah. When you work with me, one person looks after the whole product: the design, the API, the database, the
                payments, the tests and the release. You explain it once, and nothing gets lost between teams.
              </Fade>
              <Fade as="p">
                At JayTech Elite Firm I co-built SmokeScreen V2 with the Lead Developer, and I still fix production issues on it. Before
                that I finished web development internships at Qwetrum Technologies and Decode Labs. I'm studying computer science and take
                on freelance projects through Upwork.
              </Fade>
              <Fade as="p" className="font-medium text-ink">
                I'm open to freelance projects and remote full-stack roles.
              </Fade>
              <Fade>
                <LocalTime />
              </Fade>
            </div>
          </div>
        </div>

        <div className={plain ? beat : 'pb-[60svh] sideways:pb-[40svh] lg:pb-[24svh] lg:pt-[10svh]'}>
          <div className={plain ? '' : words}>
            <Fade className="-mx-3 -mb-3 px-3 pb-3">
              <h3 className={big}>What I can build for you</h3>
            </Fade>
            <dl className={plain ? 'mt-10 grid gap-x-14 gap-y-10 sm:grid-cols-2' : 'mt-8 flex flex-col gap-9 sideways:gap-6 lg:mt-12 lg:gap-[7svh]'}>
              {strengths.map(([title, text]) => (
                <Fade key={title} data-stop>
                  <dt className="font-display text-[clamp(1.5rem,2.1vw,1.95rem)] font-medium italic leading-tight tracking-[-0.02em]">{title}</dt>
                  <dd className="mt-2 max-w-[30rem] text-[1.05rem] text-soft">{text}</dd>
                </Fade>
              ))}
            </dl>
          </div>
        </div>

        {/* without 3D the last three stand side by side */}
        <div className={plain ? 'gap-x-16 lg:grid lg:grid-cols-2' : ''}>
          <div id="education" className={beat}>
            <div data-stop className={words}>
              <Fade className="-mx-3 -mb-3 px-3 pb-3">
                <h3 className={big}>Education</h3>
                <p className="mt-5 text-[1.2rem] font-semibold leading-snug">{education.degree}</p>
                <p className="mt-2 text-soft">
                  {education.school}, {education.location}
                </p>
                <p className="text-soft">{education.period.replace('–', 'to')}</p>
              </Fade>
              <Fade>
                <p className="mt-5 flex items-baseline gap-3">
                  <span className="text-soft">CGPA</span>
                  <strong className="font-display text-[2.1rem] font-medium italic leading-none">{education.cgpa}</strong>
                </p>
                <p className="mt-5 max-w-[30rem] text-soft">{education.coursework.join(', ')}</p>
              </Fade>
            </div>
          </div>

          <div className={beat}>
            <div data-stop className={words}>
              <Fade className="-mx-3 -mb-3 px-3 pb-3">
                <h3 className={big}>{openSource.title}</h3>
                <p className="mt-5 max-w-[30rem] text-[1.08rem] text-soft">{openSource.text}</p>
                <a href={openSource.href} target="_blank" rel="noopener noreferrer" className="link mt-3 inline-flex min-h-11 items-center">
                  See the pull request
                </a>
              </Fade>
            </div>
          </div>

          <div className={plain ? `${beat} lg:col-start-2 lg:row-span-2 lg:row-start-1` : beat.replace('pb-[60svh]', 'pb-[26svh]')}>
            <div data-stop className={words}>
              <Fade className="-mx-3 -mb-3 px-3 pb-3">
                <h3 className={big}>Certificates</h3>
              </Fade>
              <ul className="mt-6 sideways:mt-3">
                {certifications.map((c) => (
                  <Fade as="li" key={c.title} className="border-t border-line py-4 first:border-t-0 sideways:py-2">
                    <p className="text-[1.1rem] font-semibold leading-snug">{c.title}</p>
                    <p className="mt-0.5 text-soft">{c.issuer.replace(' · ', ', on ')}</p>
                    {c.detail && <p className="mt-1 text-[0.98rem] leading-snug text-soft">{c.detail}</p>}
                  </Fade>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default About
