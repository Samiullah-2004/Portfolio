import { useRef, useState } from 'react'
import BackLink from '../components/BackLink'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { projects } from '../data/projects'
import { useCurrent } from '../hooks/useCurrent'
import { site } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const AllProjects = () => {
  const ref = useRef(null)
  const current = useCurrent(ref, [50, 66])
  const [hovered, setHovered] = useState(null)
  const shown = projects[hovered ?? current]
  useDocumentTitle(`All projects by ${site.name}`)

  return (
    <div className="pt-[92px] lg:pt-[110px]">
      <div className="wrap">
        <BackLink />
        <Heading as="h1" className="mt-3 text-[clamp(2.8rem,8vw,7rem)] font-extrabold">
          All projects
        </Heading>
        <p className="mt-4 max-w-xl text-[1.15rem] text-soft">
          Client work, AI products, an online store, real-time apps and more. Pick one to see what it does and how I built it.
        </p>
      </div>

      <div ref={ref} className="wrap mt-6 sideways:grid sideways:grid-cols-2 sideways:gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
        <div className="sticky top-[67px] z-10 -mx-[clamp(1.25rem,4.5vw,4.5rem)] h-fit bg-ground px-[clamp(0.6rem,3vw,3rem)] py-3 sideways:order-2 sideways:top-0 sideways:mx-0 sideways:flex sideways:h-screen sideways:items-center sideways:bg-transparent sideways:px-0 sideways:pb-2 sideways:pt-[72px] lg:order-2 lg:top-0 lg:mx-0 lg:flex lg:h-screen lg:items-center lg:bg-transparent lg:p-0">
          <WallSlot mode="panel" image={shown.images[0]} front label={`${shown.title} screenshot`} className="mx-auto aspect-[16/9] w-full max-lg:max-w-[calc(46svh*16/9)] sideways:max-w-[calc((100svh-84px)*16/9)]" />
        </div>
        <ul className="pb-[24svh] lg:py-[16vh]" onPointerLeave={() => setHovered(null)}>
          {projects.map((p, i) => (
            <li key={p.slug} data-step={i} className="border-t border-line last:border-b">
              <TLink
                to={`/${p.slug}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                className="block py-6 lg:py-7"
              >
                <h2 className={`text-[clamp(1.6rem,3vw,2.5rem)] transition-colors duration-300 ${shown === p ? 'text-lapis' : ''}`}>{p.title}</h2>
                <p className="mt-1.5 text-[1.08rem]">{p.subtitle}</p>
                <p className="mt-1.5 text-[1rem] text-soft">{p.tags.join(', ')}</p>
              </TLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default AllProjects
