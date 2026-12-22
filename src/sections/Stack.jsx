import { useMemo, useRef, useState } from 'react'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { projects } from '../data/projects'
import { skillCategories, skillLayers } from '../data/skills'
import { useCurrent } from '../hooks/useCurrent'
import { buildSkillIndex } from '../lib/skillMatch'

const Skill = ({ item, picked, near, onPick }) => {
  const Icon = item.icon
  return (
    <button
      type="button"
      aria-pressed={picked}
      onClick={onPick}
      className={`cut inline-flex min-h-11 items-center gap-2.5 border px-3.5 py-2 text-[1rem] font-medium transition-colors duration-200 ${
        picked ? 'border-[#0f42cf] bg-[#0f42cf] text-white' : near ? 'border-saffron bg-saffron text-[#0f1a4f]' : 'border-line bg-ground hover:border-lapis hover:text-lapis'
      }`}
    >
      {Icon ? (
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      ) : (
        <>
          <img
            src={item.logo}
            alt=""
            loading="lazy"
            className={`h-[18px] w-[18px] object-contain ${item.mono ? (picked ? 'brightness-0 invert' : 'brightness-0 night:invert') : ''} ${item.night ? (picked ? 'hidden' : 'night:hidden') : ''}`}
          />
          {item.night && <img src={item.night} alt="" loading="lazy" className={`h-[18px] w-[18px] object-contain ${picked ? '' : 'hidden night:block'}`} />}
        </>
      )}
      {item.name}
    </button>
  )
}

const Stack = () => {
  const ref = useRef(null)
  const current = useCurrent(ref, [50, 70])
  const skills = useMemo(() => buildSkillIndex(skillCategories, projects), [])
  const byName = useMemo(() => new Map(skills.map((s) => [s.name, s])), [skills])
  const [picked, setPicked] = useState(null)
  const chosen = picked && byName.get(picked.name)

  return (
    <section id="stack" className="section">
      <div className="wrap">
        <Heading className="h-section">What I build with</Heading>
        <p className="mt-4 max-w-xl text-[1.15rem] text-soft">
          Everything a product needs, from the screen down to the servers. Pick a tool to see the projects I used it in.
        </p>
      </div>

      <div ref={ref} className="wrap sideways:grid sideways:grid-cols-2 sideways:gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="sticky top-[67px] z-10 -mx-[clamp(1.25rem,4.5vw,4.5rem)] h-fit bg-ground sideways:top-0 sideways:mx-0 sideways:flex sideways:h-screen sideways:items-center sideways:bg-transparent sideways:pt-[72px] lg:top-0 lg:mx-0 lg:flex lg:h-screen lg:items-center lg:bg-transparent">
          <WallSlot mode="layers" active={current} front className="h-[36svh] w-full sideways:h-[calc(100svh-84px)] lg:h-[74vh]" />
        </div>

        <ol>
          {skillLayers.map((layer, i) => (
            <li key={layer.title} data-step={i} className="flex min-h-[56svh] flex-col justify-center py-10 lg:min-h-[92vh]">
              <h3 className="text-[clamp(1.8rem,3.4vw,2.8rem)]">{layer.title}</h3>
              <p className="mt-2 text-[1.1rem] text-soft">{layer.text}</p>
              {layer.categories.map((c) => (
                <div key={c.label} className="mt-6">
                  <h4 className="mb-3 !font-body text-[1rem] !font-semibold !tracking-normal text-soft">{c.label}</h4>
                  <ul className="flex flex-wrap gap-2">
                    {c.items.map((item) => (
                      <li key={item.name}>
                        <Skill
                          item={item}
                          picked={picked?.name === item.name}
                          near={!!chosen?.pairs.includes(byName.get(item.name).id)}
                          onPick={() => setPicked(picked?.name === item.name ? null : { name: item.name, layer: i })}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div aria-live="polite" className="mt-6 min-h-[4.6rem]">
                {chosen && picked.layer === i && (
                  <p className="border-l-4 border-saffron py-1 pl-4">
                    {chosen.projects.length ? (
                      <>
                        {chosen.name} is in{' '}
                        {chosen.projects.map((p, n) => (
                          <span key={p.slug}>
                            {n > 0 && (n === chosen.projects.length - 1 ? ' and ' : ', ')}
                            <TLink to={`/${p.slug}`} className="link">
                              {p.title}
                            </TLink>
                          </span>
                        ))}
                        .{chosen.pairs.length > 0 && ' The highlighted tools are the ones I use with it most.'}
                      </>
                    ) : (
                      <>I know {chosen.name}, but it isn't part of a project on this site yet.</>
                    )}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export default Stack
