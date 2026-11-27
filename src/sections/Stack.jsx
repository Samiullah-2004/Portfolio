import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import LogoLoop from '../logo/LogoLoop'
import SectionHeading from '../components/SectionHeading'
import { TLink } from '../components/TransitionLink'
import { useReveal } from '../hooks/useReveal'
import { scrollToTarget } from '../hooks/useLenis'
import { useReducedMotion } from '../lib/motion'
import { revealDelay, whenRevealsAllowed } from '../lib/intro'
import { buildSkillIndex } from '../lib/skillMatch'
import { skillCategories, skillCount } from '../data/skills'
import { projects } from '../data/projects'

gsap.registerPlugin(Flip, ScrollTrigger, useGSAP)

// ── Data, computed once ───────────────────────────────────────────────────────
const INDEX = buildSkillIndex(skillCategories, projects)
const BY_ID = new Map(INDEX.map((s) => [s.id, s]))
const featuredCount = (s) => s.projects.filter((p) => p.featured).length
// "All" lists the skills I've shipped with most first (stable sort keeps the curated order on ties)
const RANKED = [...INDEX].sort((a, b) => b.projects.length - a.projects.length || featuredCount(b) - featuredCount(a))
const FILTERS = [
  { label: 'All', count: INDEX.length },
  ...skillCategories.map((c) => ({ label: c.label, count: c.items.length })),
]
const MARQUEE = INDEX.filter((s) => s.logo)
const MAPPED = INDEX.filter((s) => s.projects.length).length

const poolFor = (filter) => (filter === 'All' ? RANKED : INDEX.filter((s) => s.category === filter))
// Collapsed height: 3 rows on phones (results stay close below), more beside the desktop panel
const rowsFor = (cols) => (cols <= 3 ? 3 : cols === 4 ? 4 : 5)

function visibleFor(filter, expanded, cols) {
  const pool = poolFor(filter)
  const limit = cols * rowsFor(cols)
  // Only collapse when "show more" would reveal more than a single extra row
  const collapsible = pool.length > limit + cols
  return { pool, collapsible, visible: expanded || !collapsible ? pool : pool.slice(0, limit) }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// ── Pieces ────────────────────────────────────────────────────────────────────
const SkillLogo = ({ skill, className = '' }) => {
  if (skill.logo) {
    return (
      <img
        src={skill.logo}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`object-contain ${skill.mono ? 'brightness-0 invert' : ''} ${className}`}
      />
    )
  }
  const Icon = skill.icon
  return <Icon className={`text-soft ${className}`} strokeWidth={1.6} aria-hidden="true" />
}

const Tile = ({ skill, selected, dim, onSelect }) => {
  const n = skill.projects.length
  return (
    <button
      type="button"
      data-tile
      data-flip-id={skill.id}
      aria-pressed={selected}
      onClick={() => onSelect(skill.id)}
      className="group relative z-[1] block rounded-2xl text-center"
    >
      <span
        data-tilt
        className={`relative flex h-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl border px-1.5 pb-3.5 pt-5 transition-[border-color,background-color,opacity,box-shadow] duration-500 md:gap-3 md:pb-4 md:pt-6 ${
          selected
            ? 'border-neon/70 bg-neon/[0.07] shadow-[0_18px_50px_-20px_rgba(46,240,106,0.55)]'
            : 'border-white/[0.08] bg-white/[0.025] group-hover:border-white/25 group-hover:bg-white/[0.05]'
        } ${dim ? 'opacity-40 group-hover:opacity-100 group-focus-visible:opacity-100' : ''}`}
      >
        {/* Pointer spotlight (position set by the tilt handler) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(160px_circle_at_var(--x,50%)_var(--y,0%),rgba(255,255,255,0.09),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <SkillLogo skill={skill} className="relative h-7 w-7 md:h-8 md:w-8" />
        <span className="relative flex min-h-[2.5em] items-center text-[12px] leading-[1.25] md:text-[13px]">
          <span className={`line-clamp-2 transition-colors duration-300 ${selected ? 'text-white' : 'text-soft'}`}>
            {skill.name}
          </span>
        </span>
        {n > 0 && (
          <span
            aria-hidden="true"
            className={`absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-semibold tabular-nums transition-colors duration-300 md:right-2 md:top-2 md:h-5 md:min-w-5 ${
              selected ? 'bg-neon text-ink' : 'border border-neon/30 bg-neon/[0.06] text-neon'
            }`}
          >
            {n}
          </span>
        )}
        <span className="sr-only">{n ? `, used in ${plural(n, 'project')}` : ', not in a listed project'}</span>
      </span>
    </button>
  )
}

const Panel = ({ skill, onPick, panelRef }) => {
  const n = skill.projects.length
  // With projects: the skills it ships alongside. Without: the most-used skills, same category first.
  const suggestions = n
    ? skill.pairs.map((id) => BY_ID.get(id))
    : [
        ...RANKED.filter((s) => s.category === skill.category && s.projects.length),
        ...RANKED.filter((s) => s.category !== skill.category),
      ].slice(0, 5)

  return (
    <div ref={panelRef} aria-live="polite" className="glass rounded-3xl p-5 sm:p-7">
      <div data-panel-item className="flex items-center justify-between gap-4">
        <p className="eyebrow flex items-center gap-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-neon" aria-hidden="true" />
          Used in
        </p>
        <span className="text-[12px] uppercase tracking-[0.16em] text-muted">{skill.category}</span>
      </div>

      <div data-panel-item className="mt-5 flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.04]">
          <SkillLogo skill={skill} className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <h3 className="break-words font-anton text-[clamp(1.75rem,3vw,2.35rem)] uppercase leading-none tracking-tight text-white">
            {skill.name}
          </h3>
          <p className="mt-2 text-[14px] text-muted">
            {n ? (
              <>
                <span className="font-semibold tabular-nums text-neon">{n}</span> {n === 1 ? 'project' : 'projects'} on this site
              </>
            ) : (
              'Not in a listed project yet'
            )}
          </p>
        </div>
      </div>

      {n > 0 ? (
        <ul className="mt-5">
          {skill.projects.map((p) => (
            <li key={p.slug} data-panel-item className="border-t border-white/[0.08]">
              <TLink
                to={`/${p.slug}`}
                data-cursor="view"
                data-cursor-label="Open"
                className="group flex items-center gap-3.5 rounded-lg py-2.5 sm:gap-4"
              >
                <span className="h-11 w-[68px] shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5">
                  <img
                    src={p.images[0]}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width="68"
                    height="44"
                    className="h-full w-full object-cover object-top transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-110"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-white transition-colors duration-300 group-hover:text-neon">
                    {p.title}
                  </span>
                  <span className="block truncate text-[13px] text-muted">{p.subtitle}</span>
                </span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-soft transition-all duration-500 ease-[var(--ease-out-expo)] group-hover:rotate-45 group-hover:border-neon group-hover:bg-neon group-hover:text-ink">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </TLink>
            </li>
          ))}
        </ul>
      ) : (
        <p data-panel-item className="mt-5 border-t border-white/[0.08] pt-5 text-[14px] leading-relaxed text-[#b8b8b8]">
          {skill.name} is part of my toolkit, but none of the projects listed on this site use it yet.
        </p>
      )}

      {suggestions.length > 0 && (
        <div data-panel-item className="mt-5 border-t border-white/[0.08] pt-5">
          <p className="eyebrow mb-3">{n ? 'Often shipped with' : 'Explore nearby'}</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onPick(s.id)}
                className="tech-chip transition-colors duration-300 hover:border-neon/50 hover:text-white"
              >
                <SkillLogo skill={s} className="h-4 w-4" />
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Section ───────────────────────────────────────────────────────────────────
const Stack = () => {
  const ref = useRef(null)
  const chipsRef = useRef(null)
  const gridRef = useRef(null)
  const ghostRef = useRef(null)
  const explorerRef = useRef(null)
  const panelWrapRef = useRef(null)
  const panelRef = useRef(null)
  const pendingFlip = useRef(null)
  const entrance = useRef({ finish: () => {} })
  useReveal(ref)
  const reduced = useReducedMotion()

  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState(false)
  const [cols, setCols] = useState(5)
  const [selected, setSelected] = useState(RANKED[0].id)

  const { pool, collapsible, visible } = visibleFor(filter, expanded, cols)
  const current = BY_ID.get(selected)
  const related = current.related

  // Columns come from CSS (container queries); read them so "show more" always cuts on a full row
  useLayoutEffect(() => {
    const grid = gridRef.current
    const measure = () => {
      const n = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 5
      setCols((c) => (c === n ? c : n))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(grid.parentElement)
    return () => ro.disconnect()
  }, [])

  // ── Tiles rise in as the grid scrolls into view (after the preloader) ──────
  useGSAP(
    () => {
      if (reduced) return // calm mode: the explorer block simply fades in with the section
      const tiles = gsap.utils.toArray('[data-tile]', gridRef.current)
      gsap.set(tiles, { autoAlpha: 0, y: 28, scale: 0.94 })
      let done = false
      let cancel = () => {}
      const finish = () => {
        if (done) return
        done = true
        st.kill()
        cancel()
        gsap.killTweensOf(tiles)
        gsap.set(tiles, { autoAlpha: 1, y: 0, scale: 1 })
      }
      const st = ScrollTrigger.create({
        trigger: gridRef.current,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          cancel = whenRevealsAllowed(() => {
            gsap.to(tiles, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.9,
              ease: 'power3.out',
              stagger: { amount: 0.5, grid: 'auto', from: 'start' },
              delay: revealDelay(),
              onComplete: () => (done = true),
            })
          })
        },
      })
      entrance.current.finish = finish
      return () => {
        cancel()
        entrance.current.finish = () => {}
      }
    },
    { scope: ref, dependencies: [reduced], revertOnUpdate: true }
  )

  // ── Tilt + spotlight on fine pointers ────────────────────────────────────
  useGSAP(
    () => {
      if (reduced) return
      const mm = gsap.matchMedia()
      mm.add('(hover: hover) and (pointer: fine)', () => {
        const grid = gridRef.current
        let cur = null
        let tile = null
        let rx = null
        let ry = null
        const leave = () => {
          if (!cur) return
          rx(0)
          ry(0)
          cur = tile = null
        }
        const move = (e) => {
          const t = e.target instanceof Element ? e.target.closest('[data-tile]') : null
          if (t !== tile) {
            leave()
            if (!t || !grid.contains(t)) return
            tile = t
            cur = t.querySelector('[data-tilt]')
            gsap.set(cur, { transformPerspective: 700 })
            rx = gsap.quickTo(cur, 'rotationX', { duration: 0.6, ease: 'power3' })
            ry = gsap.quickTo(cur, 'rotationY', { duration: 0.6, ease: 'power3' })
          }
          const r = tile.getBoundingClientRect()
          const px = (e.clientX - r.left) / r.width
          const py = (e.clientY - r.top) / r.height
          ry((px - 0.5) * 18)
          rx(-(py - 0.5) * 18)
          cur.style.setProperty('--x', `${(px * 100).toFixed(1)}%`)
          cur.style.setProperty('--y', `${(py * 100).toFixed(1)}%`)
        }
        grid.addEventListener('pointermove', move, { passive: true })
        grid.addEventListener('pointerleave', leave)
        return () => {
          grid.removeEventListener('pointermove', move)
          grid.removeEventListener('pointerleave', leave)
        }
      })
      return () => mm.revert()
    },
    { dependencies: [reduced], revertOnUpdate: true }
  )

  // ── Filter / show-more transitions (Flip) ────────────────────────────────
  const refreshTimer = useRef(0)
  const refreshLater = () => {
    // Content below moved: let ScrollTrigger (and the reveals that rely on it) re-measure
    clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(() => ScrollTrigger.refresh(), 120)
  }
  useLayoutEffect(() => () => clearTimeout(refreshTimer.current), [])

  // Before the state change: remember where every tile is, and leave a ghost of each tile
  // that is about to disappear so it can fade out instead of vanishing.
  const prepareFlip = (nextIds, filterChanged) => {
    entrance.current.finish()
    const layer = ghostRef.current
    layer.replaceChildren()
    if (reduced) {
      pendingFlip.current = { reduced: true }
      return
    }
    const tiles = gsap.utils.toArray('[data-tile]', gridRef.current)
    const ghosts = tiles
      .filter((t) => !nextIds.has(t.dataset.flipId))
      .map((t) => {
        const g = t.cloneNode(true)
        g.removeAttribute('data-tile')
        g.removeAttribute('data-flip-id')
        g.tabIndex = -1
        Object.assign(g.style, {
          position: 'absolute',
          left: `${t.offsetLeft}px`,
          top: `${t.offsetTop}px`,
          width: `${t.offsetWidth}px`,
          height: `${t.offsetHeight}px`,
          margin: '0',
        })
        layer.appendChild(g)
        return g
      })
    pendingFlip.current = {
      state: Flip.getState(tiles),
      ghosts,
      chip: filterChanged ? Flip.getState(chipsRef.current.querySelector('[data-chip-ind]')) : null,
    }
  }

  // After the state change has rendered: play the transition. (Its tweens belong to this
  // hook's context, so they're cleaned up if the section unmounts mid-flight.)
  useGSAP(
    () => {
      const p = pendingFlip.current
      if (!p) return
      pendingFlip.current = null
      const tiles = gsap.utils.toArray('[data-tile]', gridRef.current)
      if (p.reduced) {
        gsap.fromTo(tiles, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'power1.out', overwrite: true })
        refreshLater()
        return
      }
      if (p.ghosts.length) {
        gsap.to(p.ghosts, {
          autoAlpha: 0,
          scale: 0.86,
          duration: 0.35,
          ease: 'power2.in',
          stagger: 0.004,
          onComplete: () => p.ghosts.forEach((g) => g.remove()),
        })
      }
      Flip.from(p.state, {
        targets: tiles,
        duration: 0.75,
        ease: 'power3.inOut',
        stagger: 0.008,
        onEnter: (els) =>
          gsap.fromTo(
            els,
            { autoAlpha: 0, scale: 0.7, y: 18 },
            { autoAlpha: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(1.5)', delay: 0.16, stagger: 0.014, overwrite: true }
          ),
        onComplete: refreshLater,
      })
      if (p.chip) {
        Flip.from(p.chip, {
          targets: chipsRef.current.querySelector('[data-chip-ind]'),
          duration: 0.6,
          ease: 'power3.inOut',
          scale: true,
        })
      }
    },
    { dependencies: [filter, expanded], scope: ref }
  )

  const changeFilter = (label, e) => {
    if (label === filter) return
    const next = visibleFor(label, false, cols).visible
    prepareFlip(new Set(next.map((s) => s.id)), true)
    setFilter(label)
    setExpanded(false)
    // Keep the active chip in view in the swipeable phone row
    const chip = e.currentTarget
    const row = chipsRef.current
    if (row.scrollWidth > row.clientWidth) {
      row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 2 + chip.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' })
    }
  }

  const toggleExpanded = () => {
    const next = visibleFor(filter, !expanded, cols).visible
    prepareFlip(new Set(next.map((s) => s.id)), false)
    setExpanded(!expanded)
    // Collapsing from far down the list: bring the explorer back into view
    if (expanded && explorerRef.current.getBoundingClientRect().top < 0) {
      scrollToTarget(explorerRef.current, { offset: -110, immediate: reduced })
    }
  }

  const selectFromGrid = (id) => {
    setSelected(id)
    // Phones / tablets: the results sit under the grid; if they're out of sight, glide to them
    if (window.matchMedia('(max-width: 1023px)').matches) {
      const top = panelWrapRef.current.getBoundingClientRect().top
      if (top > window.innerHeight - 90) scrollToTarget(panelWrapRef.current, { offset: -96, immediate: reduced })
    }
  }

  // ── Panel content change: items rise in ─────────────────────────────────
  const shownSkill = useRef(selected)
  useGSAP(
    () => {
      if (shownSkill.current === selected) return
      shownSkill.current = selected
      const items = gsap.utils.toArray('[data-panel-item]', panelRef.current)
      if (reduced) gsap.fromTo(items, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, overwrite: true })
      else
        gsap.fromTo(
          items,
          { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.045, overwrite: true }
        )
    },
    { dependencies: [selected], scope: panelRef }
  )

  return (
    <section id="stack" ref={ref} className="section">
      <div className="container-page">
        <SectionHeading
          index="02"
          kicker="Skills"
          title="My Stack"
          aside={`${skillCount} languages, frameworks, services and tools. Pick one to see the projects I've shipped with it.`}
        />
      </div>

      {/* Energy band: every logo, one continuous loop (the explorer below is the accessible list) */}
      <div aria-hidden="true" data-reveal="fade" className="mb-10 border-y border-white/[0.07] py-4 md:mb-14 md:py-5">
        <LogoLoop
          logos={MARQUEE}
          speed={reduced ? 0 : 34}
          direction="left"
          logoHeight={24}
          gap={44}
          pauseOnHover
          fadeOut
          ariaLabel="Technologies"
          renderItem={(s) => (
            <span className="flex items-center gap-2.5">
              <SkillLogo skill={s} className="!h-5 !w-5 md:!h-6 md:!w-6" />
              <span className="whitespace-nowrap text-[12px] uppercase tracking-[0.18em] text-muted md:text-[13px]">
                {s.name}
              </span>
            </span>
          )}
        />
      </div>

      <div className="container-page" ref={explorerRef}>
        {/* Category filter */}
        <div data-reveal>
          {/* On phones this is a swipeable row (clipped on purpose; data-marquee marks it as an intended scroller) */}
          <div
            ref={chipsRef}
            data-marquee
            role="group"
            aria-label="Filter skills by category"
            className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [mask-image:linear-gradient(to_right,#000_82%,transparent)] sm:-mx-8 sm:px-8 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:[mask-image:none]"
          >
            {FILTERS.map((f) => {
              const active = f.label === filter
              return (
                <button
                  key={f.label}
                  type="button"
                  aria-pressed={active}
                  onClick={(e) => changeFilter(f.label, e)}
                  className={`relative shrink-0 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors duration-300 ${
                    active
                      ? 'border-neon text-ink'
                      : 'border-white/10 bg-white/[0.03] text-soft hover:border-white/30 hover:text-white'
                  }`}
                >
                  {active && (
                    <span
                      data-chip-ind
                      data-flip-id="chip-ind"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-neon"
                    />
                  )}
                  <span className="relative whitespace-nowrap">
                    {f.label}
                    <span className={`ml-1.5 text-[11px] tabular-nums ${active ? 'text-ink/70' : 'text-muted'}`}>{f.count}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-6 grid gap-8 md:mt-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-12">
          <div className="min-w-0">
            <div
              data-reveal="fade"
              className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] uppercase tracking-[0.16em] text-muted"
            >
              <span>
                Showing <span className="tabular-nums text-soft">{visible.length}</span> of{' '}
                <span className="tabular-nums text-soft">{pool.length}</span>
                {filter === 'All' && <span className="hidden sm:inline"> · most used first</span>}
              </span>
              <span className="flex items-center gap-2">
                <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full border border-neon/30 bg-neon/[0.06] px-1 text-[10px] font-semibold normal-case text-neon">
                  n
                </span>
                projects using it
              </span>
            </div>

            <div className="@container">
              <div
                ref={gridRef}
                className="relative grid grid-cols-3 gap-2 sm:gap-2.5 @[30rem]:grid-cols-4 @[38rem]:grid-cols-5 @[56rem]:grid-cols-6"
              >
                {/* Ghosts of tiles leaving during a filter change */}
                <div ref={ghostRef} inert aria-hidden="true" className="pointer-events-none absolute inset-0 z-0" />
                {visible.map((s) => (
                  <Tile
                    key={s.id}
                    skill={s}
                    selected={s.id === selected}
                    dim={related.size > 0 && s.id !== selected && !related.has(s.id)}
                    onSelect={selectFromGrid}
                  />
                ))}
              </div>
            </div>

            {collapsible && (
              <button
                type="button"
                onClick={toggleExpanded}
                aria-expanded={expanded}
                className="group mt-3 flex w-full items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 py-3.5 text-[13px] font-medium text-soft transition-colors duration-300 hover:border-neon/60 hover:text-neon"
              >
                {expanded ? 'Show fewer' : `Show all ${pool.length} skills`}
                {!expanded && (
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] tabular-nums text-muted">
                    +{pool.length - visible.length}
                  </span>
                )}
                <ChevronDown
                  aria-hidden="true"
                  className={`h-4 w-4 transition-transform duration-500 ${expanded ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </div>

          <div
            ref={panelWrapRef}
            data-reveal="scale"
            className="min-w-0 [@media(min-width:1024px)_and_(min-height:860px)]:sticky [@media(min-width:1024px)_and_(min-height:860px)]:top-24"
          >
            <Panel skill={current} onPick={setSelected} panelRef={panelRef} />
            <p className="mt-3 px-1 text-[12px] leading-relaxed text-muted">
              {MAPPED} of {skillCount} skills appear in the stacks of my {projects.length} listed projects.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Stack
