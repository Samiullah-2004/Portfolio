import { useRef, useState } from 'react'
import BackLink from '../components/BackLink'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import Hologram from '../components/Hologram'
import { projects } from '../data/projects'
import { useCurrent } from '../hooks/useCurrent'
import { site } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useAct } from '../lib/stage'

const AllProjects = () => {
  const ref = useRef(null)
  const act = useAct('backdrop')
  const current = useCurrent(ref, [50, 66])
  const [hovered, setHovered] = useState(null)
  const shown = projects[hovered ?? current]
  useDocumentTitle(`All projects by ${site.name}`)

  return (
    <div ref={act} className="pt-[92px] lg:pt-[112px]">
      <div className="wrap">
        <BackLink />
        <Heading as="h1" className="h-section mt-3">
          All projects
        </Heading>
        <p className="mt-5 max-w-xl text-[1.15rem] text-soft">
          Client work, AI products, an online store, real-time apps and more. Pick one to see what it does and how I built it.
        </p>
      </div>

      <div ref={ref} className="wrap mt-8 sideways:grid sideways:grid-cols-2 sideways:gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="sticky top-[64px] z-10 -mx-[clamp(1.25rem,3.4vw,3.5rem)] h-fit bg-ground px-[clamp(1rem,3vw,3rem)] py-3 sideways:order-2 sideways:top-0 sideways:mx-0 sideways:flex sideways:h-screen sideways:items-center sideways:bg-transparent sideways:px-0 sideways:pt-[72px] lg:order-2 lg:top-0 lg:mx-0 lg:flex lg:h-screen lg:items-center lg:bg-transparent lg:px-0">
          <Hologram image={shown.images[0]} label={`${shown.title} screenshot`} className="mx-auto w-full max-lg:max-w-[calc(40svh*16/9)] sideways:max-w-[calc((100svh-90px)*16/9)]" />
        </div>
        <ul className="pb-[24svh] sideways:order-1 lg:order-1 lg:py-[14vh]" onPointerLeave={() => setHovered(null)}>
          {projects.map((p, i) => (
            <li key={p.slug} data-step={i}>
              <TLink
                to={`/${p.slug}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                className={`block py-5 transition-opacity duration-300 lg:py-6 ${shown === p ? '' : 'opacity-55 hover:opacity-100'}`}
              >
                <h2 className={`text-[clamp(2.1rem,4.4vw,3.9rem)] transition-colors duration-300 ${shown === p ? 'text-glow' : ''}`}>{p.title}</h2>
                <p className="mt-2 text-[1.08rem]">{p.subtitle}</p>
                <p className="mt-1 text-[1rem] text-soft">{p.tags.join(', ')}</p>
              </TLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default AllProjects
