import { useEffect, useRef } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { GitHubIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { featuredProjects, projects } from '../data/projects'
import { useCurrent } from '../hooks/useCurrent'
import { preloadImage, wallReady } from '../lib/wall'

// SmokeScreen opens the section and gets a step for each of its chapters; the others get one each
const [lead, ...others] = featuredProjects
const steps = [
  { project: lead, image: lead.images[0], first: true },
  ...lead.spotlight.chapters.slice(1).map((c) => ({ project: lead, chapter: c, image: lead.images[c.images[0]] })),
  ...others.map((project) => ({ project, image: project.images[0], first: true })),
]
const rest = projects.filter((p) => !p.featured)

const Links = ({ project }) => (
  <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
    <TLink to={`/${project.slug}`} className="btn btn-main">
      Read about {project.title}
    </TLink>
    {project.live && (
      <a href={project.live} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center gap-1.5">
        Visit the site
        <ArrowUpRight className="h-4 w-4" />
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

const Work = () => {
  const ref = useRef(null)
  const current = useCurrent(ref, [50, 72])
  const step = steps[current]

  // Have the next screenshots ready before the tiles turn over
  useEffect(() => {
    wallReady.then(() => [current + 1, current + 2, current - 1].forEach((i) => preloadImage(steps[i]?.image)))
  }, [current])

  return (
    <section id="projects" className="section !pb-[clamp(3rem,6vw,6rem)]">
      <div className="wrap">
        <Heading className="h-section">Products I've built</Heading>
        <p className="mt-4 max-w-xl text-[1.15rem] text-soft">
          A live AI video platform, an AI chatbot builder, a restaurant ordering system and more. Open one to see what it does and how I built it.
        </p>
      </div>

      <div ref={ref} className="wrap mt-6 sideways:grid sideways:grid-cols-2 sideways:gap-8 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-14">
        <div className="sticky top-[67px] z-10 -mx-[clamp(1.25rem,4.5vw,4.5rem)] h-fit bg-ground px-[clamp(0.6rem,3vw,3rem)] py-3 sideways:order-2 sideways:top-0 sideways:mx-0 sideways:flex sideways:h-screen sideways:items-center sideways:bg-transparent sideways:px-0 sideways:pb-2 sideways:pt-[72px] lg:order-2 lg:top-0 lg:mx-0 lg:flex lg:h-screen lg:items-center lg:bg-transparent lg:p-0">
          <WallSlot
            mode="panel"
            image={step.image}
            front
            label={`${step.project.title} screenshot`}
            className="mx-auto aspect-[16/9] w-full max-lg:max-w-[calc(52svh*16/9)] sideways:max-w-[calc((100svh-84px)*16/9)] lg:-mr-6 xl:-mr-10"
          />
        </div>

        <ol className="sideways:order-1 lg:order-1">
          {steps.map(({ project, chapter, first }, i) => (
            <li
              key={i}
              data-step={i}
              className={`flex flex-col justify-center py-10 transition-opacity duration-500 ${chapter ? 'min-h-[42svh] lg:min-h-[66vh]' : 'min-h-[62svh] lg:min-h-screen'} ${
                current === i ? '' : 'lg:opacity-25'
              }`}
            >
              {first ? (
                <>
                  <h3 className="text-[clamp(2rem,4vw,3.4rem)]">{project.title}</h3>
                  <p className="mt-2 text-[1.15rem] font-medium text-lapis">{project.subtitle}</p>
                  <p className="mt-4 max-w-md text-soft">{project.about[0]}</p>
                  {project.slug === lead.slug && (
                    <p className="mt-4 max-w-md text-soft">
                      Client work at JayTech Elite Firm. V2 is a complete rebuild that I co-built with the Lead Developer, and it's live in
                      production.
                    </p>
                  )}
                  <p className="mt-4 max-w-md text-[0.98rem]">{project.tags.join(', ')}</p>
                  <Links project={project} />
                </>
              ) : (
                <>
                  <h3 className="text-[clamp(1.6rem,2.6vw,2.2rem)]">{chapter.feature}</h3>
                  <p className="mt-3 max-w-md text-soft">{chapter.line}</p>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>

      <div className="wrap mt-10">
        <h3 className="text-[clamp(1.6rem,3vw,2.4rem)]">More projects</h3>
        <ul className="mt-6 grid gap-x-12 sm:grid-cols-2">
          {rest.map((p) => (
            <li key={p.slug} className="border-t border-line">
              <TLink to={`/${p.slug}`} className="group flex items-baseline justify-between gap-4 py-4">
                <span className="font-display text-[1.25rem] font-semibold transition-colors group-hover:text-lapis">{p.title}</span>
                <span className="text-right text-[0.98rem] text-soft">{p.subtitle}</span>
              </TLink>
            </li>
          ))}
        </ul>
        <TLink to="/all-projects" className="btn btn-line mt-8">
          See all {projects.length} projects
        </TLink>
      </div>
    </section>
  )
}

export default Work
