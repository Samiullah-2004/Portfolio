import { useRef, useCallback } from 'react'
import Fade from '../components/Fade'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import { experiences } from '../data/experience'
import { useAct, useStage } from '../lib/stage'
import { useStops } from '../stage/experienceStops'

const Experience = () => {
  const el = useRef(null)
  const place = useAct('experience')
  const ref = useCallback(
    (node) => {
      el.current = node
      place(node)
    },
    [place]
  )
  useStops('experience', el)
  const plain = useStage() === 'off'

  // one <section> for both looks: the menu and the 3D scene keep watching this very element
  return (
    <section id="experience" ref={ref} className={`relative overflow-x-clip ${plain ? 'py-24 lg:py-36' : ''}`}>
      {plain ? <Plain /> : <Walk />}
    </section>
  )
}

/** Beside the 3D corridor: a doorway, then one stop for each job. */
const Walk = () => (
  <div className="wrap">
    <div
      data-stop
      className="flex min-h-svh flex-col justify-end pb-[14svh] sideways:justify-center sideways:pb-0 sideways:pt-16 lg:justify-center lg:pb-0"
    >
      <Fade className="-mx-3 w-fit px-3 pb-5">
        <Heading className="h-section w-fit">Experience</Heading>
      </Fade>
    </div>
    <ol>
      {experiences.map((e) => (
        <li
          key={e.slug}
          className="flex pb-[62svh] last:pb-[24svh] sideways:min-h-[125svh] sideways:items-center sideways:!pb-0 lg:min-h-[128svh] lg:items-center lg:!pb-0"
        >
          <div data-stop className="w-full sideways:max-w-[42%] lg:max-w-[min(41%,34rem)]">
            <Words e={e} />
          </div>
        </li>
      ))}
    </ol>
  </div>
)

const Words = ({ e }) => (
  <>
    {/* the padding keeps the italic's long tails inside the soft edge */}
    <Fade className="-mx-3 -mb-3 px-3 pb-3">
      <p className="text-[1.05rem] text-glow">{e.period.replace('–', 'to')}</p>
      <h3 className="mt-3 text-[clamp(2.3rem,4.3vw,4.1rem)] leading-[0.98] sideways:text-[1.9rem]">{e.company}</h3>
    </Fade>
    <Fade>
      <p className="mt-4 text-[1.15rem] font-medium sideways:mt-2 sideways:text-[1rem]">{e.role}</p>
      <p className="mt-3 max-w-[31rem] text-[1.08rem] text-soft sideways:mt-1 sideways:text-[0.95rem] sideways:leading-snug">{e.summary}</p>
    </Fade>
    <Fade>
      <TLink to={`/${e.slug}`} className="link mt-3 inline-flex min-h-11 items-center" aria-label={`What I did at ${e.company}`}>
        What I did there
      </TLink>
    </Fade>
  </>
)

/** Without 3D: the same three jobs with their screens. */
const Plain = () => (
  <div className="wrap">
    <Heading className="h-section">Experience</Heading>
    <ol className="mt-12 flex flex-col gap-20 lg:mt-20 lg:gap-28">
      {experiences.map((e) => (
        <li key={e.slug} className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-[5fr_7fr]">
          <div className="max-w-xl">
            <Words e={e} />
          </div>
          <div className="grid grid-cols-6 gap-3">
            {e.images.map((src, i) => (
              <img
                key={src}
                src={src}
                alt=""
                loading="lazy"
                className={`cut w-full border border-line ${i === 0 ? 'col-span-6' : e.images.length === 4 ? 'col-span-2' : 'col-span-3'}`}
              />
            ))}
          </div>
        </li>
      ))}
    </ol>
  </div>
)

export default Experience
