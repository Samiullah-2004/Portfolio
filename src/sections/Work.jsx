import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { GitHubIcon } from '../components/BrandIcons'
import Fade from '../components/Fade'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import { projects } from '../data/projects'
import { useCurrent } from '../hooks/useCurrent'
import { hear, tell, useAct, useStage } from '../lib/stage'
import { rest, steps, WALL } from '../stage/workSteps'

const point = (i) => tell('work', 'point', i)

const Links = ({ project }) => (
  <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-6">
    <TLink to={`/${project.slug}`} className="btn btn-main">
      Read about {project.title}
    </TLink>
    {project.live && (
      <a href={project.live} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center gap-1.5">
        Visit the site
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    )}
    {project.repo && (
      <a href={project.repo} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center gap-2">
        <GitHubIcon className="h-4 w-4" />
        Code
      </a>
    )}
  </div>
)

/** The words of one step. Small blocks, so each can dissolve on its own under the picture. */
const Step = ({ project, chapter }) =>
  chapter ? (
    <>
      <Fade>
        <h3 className="text-[clamp(1.9rem,3vw,2.9rem)] lg:leading-[1.04]">{chapter.feature}</h3>
      </Fade>
      <Fade className="pt-4">
        <p className="max-w-md text-[1.1rem] text-soft">{chapter.line}</p>
      </Fade>
    </>
  ) : (
    <>
      <Fade>
        <h3 className="text-[clamp(2.7rem,5.4vw,5.2rem)] leading-[0.95]">{project.title}</h3>
        <p className="pt-4 text-[1.2rem] font-medium leading-snug text-glow">{project.subtitle}</p>
      </Fade>
      <Fade className="pt-4">
        <p className="max-w-md text-soft">{project.about[0]}</p>
      </Fade>
      {project === steps[0].project && (
        <Fade className="pt-4">
          <p className="max-w-md text-soft">
            Client work at JayTech Elite Firm. V2 is a complete rebuild that I co-built with the Lead Developer, and it's live in production.
          </p>
        </Fade>
      )}
      <Fade className="pt-4">
        <p className="max-w-md text-[0.98rem]">{project.tags.join(', ')}</p>
      </Fade>
      <Fade>
        <Links project={project} />
      </Fade>
    </>
  )

/** Clicking the floating screen or a thumbnail opens that project. Mouse and touch only: the same links are in the words. */
const ScreenLinks = ({ current }) => {
  const [rects, setRects] = useState(null)
  useEffect(() => {
    const stop = hear('work', 'rects', setRects)
    tell('work', 'ask', true)
    return () => {
      stop()
      tell('work', 'hover', false)
    }
  }, [])
  if (!rects) return null
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="sticky top-0 h-svh">
        {current < WALL ? (
          <TLink
            to={`/${steps[current].project.slug}`}
            tabIndex={-1}
            aria-label={steps[current].project.title}
            className="pointer-events-auto absolute"
            style={rects.screen}
            onPointerEnter={(e) => e.pointerType === 'mouse' && tell('work', 'hover', true)}
            onPointerLeave={() => tell('work', 'hover', false)}
          />
        ) : (
          rest.map((p, i) => (
            <TLink
              key={p.slug}
              to={`/${p.slug}`}
              tabIndex={-1}
              aria-label={p.title}
              className="pointer-events-auto absolute"
              style={rects.wall[i]}
              onPointerEnter={(e) => e.pointerType === 'mouse' && point(i)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && point(-1)}
            />
          ))
        )}
      </div>
    </div>
  )
}

const Work = () => {
  const section = useRef(null)
  const list = useRef(null)
  const place = useAct('work')
  // one stable function: a new one on every render would make the 3D world measure the page again
  const both = useCallback(
    (el) => {
      section.current = el
      place(el)
    },
    [place]
  )
  const off = useStage() === 'off'
  const current = useCurrent(section, [54, 74])
  const [lit, setLit] = useState(-1)

  useEffect(() => tell('work', 'step', current), [current])

  // Pictures start loading when the visitor is two windows away
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        tell('work', 'near', true)
        io.disconnect()
      },
      { rootMargin: '200% 0px' }
    )
    io.observe(section.current)
    return () => io.disconnect()
  }, [])

  // Without a mouse the name in the reading area is the one that lights up
  useEffect(() => {
    if (window.matchMedia('(hover: hover)').matches) return
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          const i = Number(e.target.dataset.name)
          if (e.isIntersecting) {
            point(i)
            setLit(i)
          } else setLit((now) => (now === i ? -1 : now))
        }),
      { rootMargin: '-66% 0px -34% 0px' }
    )
    list.current.querySelectorAll('[data-name]').forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      point(-1)
    }
  }, [])

  const words = 'relative lg:w-[38%] sideways:w-[42%]'

  return (
    <section
      id="projects"
      ref={both}
      className="relative overflow-x-clip"
    >
      {!off && <ScreenLinks current={current} />}
      <div className={`wrap pointer-events-none relative [&_a]:pointer-events-auto [&_h2]:pointer-events-auto [&_h3]:pointer-events-auto [&_p]:pointer-events-auto`}>
        <div
          className={
            off ? 'pb-10 pt-28' : `${words} flex flex-col justify-center pb-16 pt-[51svh] sideways:min-h-svh sideways:pt-16 lg:min-h-[92svh] lg:pb-10 lg:pt-24`
          }
        >
          <Fade>
            <Heading className="h-section">Products I've built</Heading>
          </Fade>
          <Fade className="pt-5">
            <p className="max-w-md text-[1.15rem] text-soft">
              A live AI video platform, an AI chatbot builder, a restaurant ordering system and more. Open one to see what it does and how I built it.
            </p>
          </Fade>
        </div>

        <ol>
          {steps.map(({ project, chapter, image }, i) => (
            <li
              key={i}
              data-step={i}
              data-keep
              className={`flex flex-col justify-center transition-opacity duration-500 ${off ? 'py-12' : 'py-[9svh] sideways:py-14'} ${
                chapter ? 'lg:min-h-[64svh] lg:py-10' : 'lg:min-h-[96svh] lg:py-16'
              } ${off || current === i ? '' : 'lg:opacity-25'}`}
            >
              {off ? (
                <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,38fr)_minmax(0,58fr)] lg:gap-[4%]">
                  <div>
                    <Step project={project} chapter={chapter} />
                  </div>
                  <img src={image} alt={`${project.title} screenshot`} loading="lazy" className="cut w-full border border-line" />
                </div>
              ) : (
                <div className={words}>
                  <Step project={project} chapter={chapter} />
                </div>
              )}
            </li>
          ))}
        </ol>

        <div
          ref={list}
          data-step={WALL}
          className={`${off ? 'pb-24 pt-12' : `${words} flex flex-col justify-center py-[9svh] lg:min-h-svh lg:pb-20 lg:pt-24`}`}
        >
          <Fade>
            <h3 className="text-[clamp(2.4rem,4.2vw,4rem)]">More projects</h3>
          </Fade>
          <ul className={`pt-6 ${off ? 'grid gap-x-12 sm:grid-cols-2' : ''}`} onPointerLeave={() => point(-1)}>
            {rest.map((p, i) => (
              <Fade as="li" key={p.slug} data-name={i}>
                <TLink
                  to={`/${p.slug}`}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && point(i)}
                  onFocus={() => point(i)}
                  onBlur={() => point(-1)}
                  className="group flex min-h-14 items-center gap-4 py-2"
                >
                  {off && <img src={p.images[0]} alt="" loading="lazy" className="cut h-14 w-24 shrink-0 border border-line object-cover object-top" />}
                  <span>
                    <span
                      className={`block font-display text-[1.6rem] italic leading-tight tracking-[-0.02em] transition-[color,transform] duration-300 ease-suit group-hover:translate-x-2 group-hover:text-glow group-focus-visible:text-glow ${lit === i ? 'text-glow' : ''}`}
                    >
                      {p.title}
                    </span>
                    <span className="block text-[0.98rem] leading-snug text-soft">{p.subtitle}</span>
                  </span>
                </TLink>
              </Fade>
            ))}
          </ul>
          <Fade className="pt-7">
            <TLink to="/all-projects" className="btn btn-line">
              See all {projects.length} projects
            </TLink>
          </Fade>
        </div>
      </div>
    </section>
  )
}

export default Work
