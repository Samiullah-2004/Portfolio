import { useEffect, useRef, useState } from 'react'
import Fade from '../components/Fade'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import { skillLayers } from '../data/skills'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { useCurrent } from '../hooks/useCurrent'
import { hear, tell, useAct, useStage } from '../lib/stage'
import { indexOf, pairsOf, skillOf, tools } from '../stage/stackTools'

const hover = (name) => tell('stack', 'hover', name)

/** A tool: a real button that looks like a word with its logo. */
const Tool = ({ item, picked, near, onPick }) => {
  const Icon = item.icon
  return (
    <button
      type="button"
      data-tool={item.name}
      aria-pressed={picked}
      onClick={onPick}
      onPointerEnter={(e) => e.pointerType === 'mouse' && hover(item.name)}
      onPointerLeave={() => hover(null)}
      onFocus={() => hover(item.name)}
      onBlur={() => hover(null)}
      className={`group relative inline-flex min-h-11 items-center gap-2.5 text-left text-[1.0625rem] font-medium leading-tight transition-colors duration-200 hover:text-glow ${
        picked || near ? 'text-glow' : ''
      }`}
    >
      {Icon ? (
        <Icon className="h-5 w-5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
      ) : (
        <>
          <img
            src={item.logo}
            alt=""
            loading="lazy"
            className={`h-5 w-5 shrink-0 object-contain ${item.mono ? 'brightness-0 night:invert' : ''} ${item.night ? 'night:hidden' : ''}`}
          />
          {item.night && <img src={item.night} alt="" loading="lazy" className="hidden h-5 w-5 shrink-0 object-contain night:block" />}
        </>
      )}
      <span className="relative">
        {item.name}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 -bottom-1 h-px origin-left bg-glow transition-transform duration-300 ease-suit ${
            picked ? 'scale-x-100' : near ? 'scale-x-100 opacity-45' : 'scale-x-0 group-hover:scale-x-100'
          }`}
        />
      </span>
    </button>
  )
}

/** Which projects use the picked tool. Opens under the group of tools it belongs to. */
const Answer = ({ skill }) => (
  <p className="max-w-md pb-2 pt-3 text-soft">
    {skill.projects.length ? (
      <>
        {skill.name} is in{' '}
        {skill.projects.map((p, n) => (
          <span key={p.slug}>
            {n > 0 && (n === skill.projects.length - 1 ? ' and ' : ', ')}
            <TLink to={`/${p.slug}`} className="link">
              {p.title}
            </TLink>
          </span>
        ))}
        .{skill.pairs.length > 0 && ' The highlighted tools are the ones I use with it most.'}
      </>
    ) : (
      <>I know {skill.name}, but it isn't part of a project on this site yet.</>
    )}
  </p>
)

/** The name of the chip under the mouse, written beside it. */
const ChipName = ({ over }) => {
  const ref = useRef(null)
  useEffect(() => {
    let name = null
    const stop = hear('stack', 'over', (o) => {
      const el = ref.current
      over.current = o?.name ?? null
      if (!el) return
      if (!o) {
        name = null
        el.style.opacity = 0
        return
      }
      if (name !== o.name) {
        name = o.name
        el.textContent = name
      }
      el.style.opacity = 1
      el.style.transform = `translate(${Math.round(o.x)}px, ${Math.round(o.y + o.r + 10)}px) translateX(-50%)`
    })
    return () => {
      stop()
      over.current = null
    }
  }, [over])
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="cut pointer-events-none fixed left-0 top-0 z-20 whitespace-nowrap bg-ink px-3 py-1.5 text-[0.95rem] font-medium leading-tight text-ground opacity-0 transition-opacity duration-150"
    />
  )
}

const Stack = () => {
  const list = useRef(null)
  const over = useRef(null)
  const place = useAct('stack')
  const off = useStage() === 'off'
  // The heading is step 0 (the whole atom); the layers follow
  const seen = useCurrent(list, [56, 74]) - 1
  const [picked, setPicked] = useState(null) // { name, layer, at: what was being read then }
  // A tool stays out while its layer is being read
  const held = picked && (picked.layer === seen || picked.at === seen) ? picked : null
  const layer = held ? held.layer : seen
  const near = held ? pairsOf(held.name) : []

  useEffect(() => tell('stack', 'layer', layer), [layer])
  useEffect(() => tell('stack', 'pick', held?.name ?? null), [held?.name])

  // Tools without a logo use an icon; hand the drawn icons to the 3D set
  useEffect(() => {
    const icons = {}
    list.current.querySelectorAll('[data-tool] svg').forEach((svg) => (icons[svg.closest('[data-tool]').dataset.tool] = svg.outerHTML))
    tell('stack', 'icons', icons)
  }, [])

  const pick = (name, at) => setPicked((now) => (now?.name === name && now.at === at ? null : { name, layer: tools[indexOf.get(name)].layer, at }))

  // A chip was pressed in the picture: pick it and bring its button into view
  useEffect(
    () =>
      hear('stack', 'tap', (name) => {
        const t = tools[indexOf.get(name)]
        setPicked({ name, layer: t.layer, at: t.layer })
        const el = list.current?.querySelector(`[data-tool="${CSS.escape(name)}"]`)
        if (!el) return
        const r = el.getBoundingClientRect()
        const top = window.innerWidth < 1024 && window.innerHeight > 500 ? window.innerHeight * 0.52 : 90
        if (r.top < top || r.bottom > window.innerHeight - 120) scrollToTarget(el, { offset: -window.innerHeight * 0.62 })
      }),
    []
  )
  const press = (e) => {
    if (e.target.closest('a, button')) return
    tell('stack', 'tap', { x: e.clientX, y: e.clientY })
  }

  const words = off ? '' : 'lg:w-[37.5%] sideways:w-[43%]'

  return (
    // the chips are a shortcut for the mouse and for touch; every tool is a button in the words
    <section id="stack" ref={place} onClick={press} className="relative overflow-x-clip">
      {!off && <ChipName over={over} />}
      <div ref={list} className="wrap relative">
        <div
          data-step={0}
          className={
            off
              ? `${words} pb-6 pt-28`
              : `${words} flex min-h-[94svh] flex-col pb-16 pt-[51svh] sideways:min-h-svh sideways:justify-center sideways:pt-16 lg:min-h-[96svh] lg:justify-center lg:pb-10 lg:pt-24`
          }
        >
          <Fade>
            <Heading className="h-section">What I build with</Heading>
          </Fade>
          <Fade className="pt-5">
            <p className="max-w-md text-[1.15rem] text-soft">
              Everything a product needs, from the screen down to the servers. Pick a tool to see the projects I used it in.
            </p>
          </Fade>
        </div>

        {skillLayers.map((l, i) => (
          <div
            key={l.title}
            data-step={i + 1}
            data-keep
            className={`${words} py-[8svh] transition-opacity duration-500 sideways:py-14 ${
              off ? 'border-t border-line lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12' : `flex flex-col justify-center lg:min-h-svh lg:py-24 ${layer === i ? '' : 'lg:opacity-25'}`
            }`}
          >
            <Fade>
              <h3 className="text-[clamp(2.6rem,4.8vw,4.6rem)] leading-[0.98]">{l.title}</h3>
              <p className="max-w-md pt-3 text-[1.15rem] text-soft">{l.text}</p>
            </Fade>
            <div>
              {l.categories.map((c) => {
                const mine = held && c.items.some((t) => t.name === held.name)
                return (
                  <div key={c.label} className="pt-6">
                    <Fade>
                      <h4 className="text-[0.98rem] font-medium text-soft">{c.label}</h4>
                      <ul className="flex flex-wrap gap-x-6 pt-1">
                        {c.items.map((item) => (
                          <li key={item.name}>
                            <Tool item={item} picked={held?.name === item.name} near={near.includes(item.name)} onPick={() => pick(item.name, seen)} />
                          </li>
                        ))}
                      </ul>
                    </Fade>
                    {/* always there, so it is measured before it opens; without it the answer would run over the picture */}
                    <Fade>
                      <div aria-live="polite" className={`grid transition-[grid-template-rows] duration-500 ease-suit ${mine ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                        <div className="overflow-hidden">{mine && <Answer skill={skillOf.get(held.name)} />}</div>
                      </div>
                    </Fade>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default Stack
