/**
 * Spotlight — the featured SmokeScreen case study on the home page.
 *
 * Desktop with a mouse (≥1024px, fine pointer, animations on): a pinned, scroll-driven sequence.
 * A large browser frame tilts flat in 3D as the section arrives, then wipes through the real V2
 * screens while a rail of four chapters (taken from the project's `features`) tracks progress.
 *
 * Phones, tablets, touch screens and calm mode: no pin. A swipeable scroll-snap carousel of the
 * same screens, the chapters as cards, then the same stats and links.
 *
 * Everything shown comes from src/data/projects.js (the SmokeScreen entry and its `spotlight`).
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import { ButtonLink } from '../components/Buttons'
import { TLink } from '../components/TransitionLink'
import { useReveal } from '../hooks/useReveal'
import { scrollToTarget } from '../hooks/useLenis.jsx'
import { useReducedMotion } from '../lib/motion'
import { revealDelay, whenRevealsAllowed } from '../lib/intro'
import { getProject } from '../data/projects'

gsap.registerPlugin(ScrollTrigger, useGSAP)

// ── Content (all derived from the project data) ─────────────────────────────
const project = getProject('smokescreen')
const pad = (n) => String(n).padStart(2, '0')
const host = new URL(project.live).hostname

const chapters = project.spotlight.chapters.map((c, k) => {
  const feature = project.features.find((f) => f.title === c.feature)
  return { ...c, n: pad(k + 1), title: feature.title, Icon: feature.icon }
})

// Screens in the order the chapters tell them
const screens = chapters.flatMap((c, k) =>
  c.images.map((i) => ({ src: project.images[i], label: project.spotlight.screens[i], chapter: k }))
)
const TOTAL = screens.length

// Where each chapter starts / ends on the pinned timeline (screen i is fully in at time i)
const chapterSpan = chapters.map((_, k) => {
  const first = screens.findIndex((s) => s.chapter === k)
  const last = screens.findLastIndex((s) => s.chapter === k)
  return { first, from: k === 0 ? 0 : first - 0.25, to: k === chapters.length - 1 ? TOTAL : last + 0.75 }
})

const stats = project.stats.map((s) => {
  const m = s.value.match(/^(\d+)(.*)$/)
  return { ...s, num: m ? Number(m[1]) : null, suffix: m ? m[2] : '' }
})

// ── Which version to render ─────────────────────────────────────────────────
const CINEMATIC_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
const subscribeQuery = (cb) => {
  const mq = window.matchMedia(CINEMATIC_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const getQuery = () => window.matchMedia(CINEMATIC_QUERY).matches

// Re-measure every trigger once images that could still move the layout have loaded.
function useRefreshOnImages(scopeRef) {
  useEffect(() => {
    let timer = 0
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
    }
    const imgs = [...(scopeRef.current?.querySelectorAll('img') ?? [])].filter((img) => !img.complete)
    imgs.forEach((img) => img.addEventListener('load', refresh, { once: true }))
    if (document.readyState !== 'complete') window.addEventListener('load', refresh, { once: true })
    return () => {
      window.clearTimeout(timer)
      imgs.forEach((img) => img.removeEventListener('load', refresh))
      window.removeEventListener('load', refresh)
    }
  }, [scopeRef])
}

// ── Shared bits ─────────────────────────────────────────────────────────────
const StatusBadge = () => (
  <span className="inline-flex items-center gap-2.5 rounded-full border border-neon/30 bg-neon/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-neon">
    <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-neon" />
    {project.status}
  </span>
)

const Dots = () => (
  <span className="flex shrink-0 gap-1.5" aria-hidden="true">
    {[0, 1, 2].map((d) => (
      <span key={d} className="h-2.5 w-2.5 rounded-full bg-white/15" />
    ))}
  </span>
)

// ═══ Desktop: pinned, scroll-driven sequence ════════════════════════════════
const Cinematic = () => {
  const root = useRef(null) // stays the React-owned parent of GSAP's pin-spacer
  const stage = useRef(null)
  const goTo = useRef(() => {})

  useGSAP(
    () => {
      const q = gsap.utils.selector(root)
      const frame = q('[data-frame]')[0]
      const slides = q('[data-slide]')
      const imgs = q('[data-slide] img')
      const wipe = q('[data-wipe]')[0]
      const fills = q('[data-fill]')
      const items = q('[data-chapter]')
      const lines = q('[data-line]')
      const labelEl = q('[data-screen-label]')[0]
      const countEl = q('[data-screen-count]')[0]
      const bar = q('[data-progress]')[0]

      // ── Arrival: the frame tilts flat and the rail slides in as the stage scrolls up
      gsap.fromTo(
        frame,
        { rotateX: 24, scale: 0.84, yPercent: 10, transformOrigin: '50% 100%' },
        {
          rotateX: 0,
          scale: 1,
          yPercent: 0,
          ease: 'none',
          scrollTrigger: { trigger: stage.current, start: 'top bottom', end: 'top top', scrub: 0.6 },
        }
      )
      gsap.fromTo(
        q('[data-rail] > *'),
        // opacity, not autoAlpha: the chapter buttons stay reachable by keyboard before the rail arrives
        { x: -36, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: stage.current, start: 'top 70%', end: 'top 5%', scrub: 0.6 },
        }
      )

      // Decode every screen well before the stage arrives, so no wipe ever reveals a blank frame
      ScrollTrigger.create({
        trigger: stage.current,
        start: 'top 300%',
        once: true,
        onEnter: () =>
          imgs.forEach((img) => {
            img.loading = 'eager'
            img.decode?.().catch(() => {})
          }),
      })

      // ── Pinned: wipe through every screen
      gsap.set(slides.slice(1), { clipPath: 'inset(0% 0% 0% 100%)' })
      gsap.set(wipe, { autoAlpha: 0 })
      gsap.set(fills, { scaleY: 0 })
      gsap.set(bar, { scaleX: 0 })
      gsap.set(lines.slice(1), { autoAlpha: 0, y: 14 })

      const fillTo = fills.map((f) => gsap.quickSetter(f, 'scaleY'))
      const barTo = gsap.quickSetter(bar, 'scaleX')
      let screen = -1
      let chapter = -1

      const update = (t) => {
        chapterSpan.forEach((c, k) => fillTo[k](gsap.utils.clamp(0, 1, (t - c.from) / (c.to - c.from))))
        barTo(t / TOTAL)

        const s = gsap.utils.clamp(0, TOTAL - 1, Math.round(t - 0.25))
        if (s === screen) return
        screen = s
        labelEl.textContent = screens[s].label
        countEl.textContent = pad(s + 1)

        const c = screens[s].chapter
        if (c === chapter) return
        const first = chapter === -1
        chapter = c
        items.forEach((el, k) => {
          el.dataset.active = String(k === c)
          el.querySelector('button')?.setAttribute('aria-current', k === c ? 'step' : 'false')
        })
        if (first) return
        lines.forEach((el, k) =>
          gsap.to(el, {
            autoAlpha: k === c ? 1 : 0,
            y: k === c ? 0 : -10,
            duration: k === c ? 0.55 : 0.25,
            delay: k === c ? 0.12 : 0,
            ease: k === c ? 'power3.out' : 'power2.in',
            overwrite: true,
          })
        )
      }

      const tl = gsap.timeline({ defaults: { ease: 'none' } })
      for (let i = 1; i < TOTAL; i++) {
        const at = i - 0.5
        tl.to(slides[i], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power2.inOut' }, at)
          .fromTo(imgs[i], { scale: 1.14, xPercent: 5 }, { scale: 1, xPercent: 0, duration: 0.5, ease: 'power2.out' }, at)
          .to(imgs[i - 1], { xPercent: -7, autoAlpha: 0.35, duration: 0.5, ease: 'power2.inOut' }, at)
          .fromTo(
            wipe,
            { xPercent: 100, autoAlpha: 1 },
            { xPercent: 0, duration: 0.5, ease: 'power2.inOut', immediateRender: false },
            at
          )
          .set(wipe, { autoAlpha: 0 }, i)
      }
      tl.set({}, {}, TOTAL) // hold the last screen before the section lets go

      const st = ScrollTrigger.create({
        trigger: stage.current,
        start: 'top top',
        end: () => '+=' + Math.round(window.innerHeight * 2.5),
        pin: true,
        anticipatePin: 1,
        scrub: 0.5,
        animation: tl,
        invalidateOnRefresh: true,
      })
      update(0)

      // Sync the rail and the frame's label from the timeline's actual time on every tick. The
      // timeline's own onUpdate is not enough: ScrollTrigger renders it with events suppressed after
      // jumps and refreshes (scroll restoration on Back, hash links, programmatic scrolls), which
      // left the rail and label on chapter 1 while the frame showed a later screen.
      let lastT = 0
      const sync = () => {
        const t = tl.time()
        if (t !== lastT) update((lastT = t))
      }
      gsap.ticker.add(sync)

      goTo.current = (k) => {
        const t = k === 0 ? 0 : chapterSpan[k].first
        scrollToTarget(Math.ceil(st.start + ((st.end - st.start) * t) / TOTAL) + 2)
      }
      return () => {
        gsap.ticker.remove(sync)
        goTo.current = () => {}
      }
    },
    { scope: root }
  )

  useRefreshOnImages(root)

  return (
    <div ref={root}>
      <div ref={stage} className="relative flex h-svh items-center">
        <div className="container-page grid w-full grid-cols-[minmax(0,290px)_minmax(0,1fr)] items-center gap-10 pt-[72px] xl:!max-w-[1480px] xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)] xl:gap-14">
          {/* ── Chapter rail */}
          <div data-rail className="min-w-0">
            <div>
              <StatusBadge />
            </div>
            <p className="mt-5 text-[14px] leading-relaxed text-muted short:mt-4">
              {project.role} · {project.year}
            </p>

            <ol className="mt-7 short:mt-5" aria-label="SmokeScreen chapters">
              {chapters.map((c, k) => (
                <li key={c.n} data-chapter data-active={k === 0 ? 'true' : 'false'} className="group/ch">
                  <button
                    type="button"
                    onClick={() => goTo.current(k)}
                    aria-current={k === 0 ? 'step' : 'false'}
                    className="flex w-full items-stretch gap-4 py-2.5 text-left short:py-2"
                  >
                    <span className="relative w-[2px] shrink-0 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                      <span data-fill className="absolute inset-0 origin-top bg-neon" />
                    </span>
                    <span className="pt-[0.35em] text-[12px] tabular-nums text-muted transition-colors duration-500 group-data-[active=true]/ch:text-neon">
                      {c.n}
                    </span>
                    <span className="font-anton text-[clamp(1.35rem,1.9vw,1.85rem)] uppercase leading-[1.08] tracking-tight text-white/30 transition-colors duration-500 hover:text-white/60 group-data-[active=true]/ch:text-white short:text-[1.4rem]">
                      {c.title}
                    </span>
                  </button>
                </li>
              ))}
            </ol>

            <div className="mt-6 grid short:mt-4">
              {chapters.map((c) => (
                <p
                  key={c.n}
                  data-line
                  className="flex gap-3 text-[15px] leading-relaxed text-[#b8b8b8] [grid-area:1/1] short:text-[14px]"
                >
                  <c.Icon className="mt-[3px] h-[18px] w-[18px] shrink-0 text-soft" strokeWidth={1.75} aria-hidden="true" />
                  <span>{c.line}</span>
                </p>
              ))}
            </div>
          </div>

          {/* ── Device frame */}
          <div className="relative flex min-w-0 justify-center [perspective:1800px]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[8%] bottom-[-6%] top-[30%] rounded-[50%] bg-neon/[0.08] blur-[90px]"
            />
            <div data-frame className="relative w-full will-change-transform" style={{ maxWidth: 'calc((100svh - 210px) * 1.777)' }}>
              <TLink
                to="/smokescreen"
                data-cursor="view"
                data-cursor-label="Case study"
                aria-label="SmokeScreen V2 screens: read the case study"
                className="block overflow-hidden rounded-[18px] border border-white/10 bg-[#0d0d0f] shadow-[0_50px_120px_-30px_rgba(0,0,0,0.9)]"
              >
                <div className="flex h-10 items-center gap-4 border-b border-white/[0.06] bg-white/[0.03] px-4">
                  <Dots />
                  <span className="mx-auto flex min-w-0 items-center gap-2 rounded-full bg-white/[0.05] px-4 py-1 text-[12px] text-muted">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {host}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-[12px] tabular-nums text-muted" aria-hidden="true">
                    <span data-screen-label className="text-soft">
                      {screens[0].label}
                    </span>
                    <span className="h-3 w-px bg-white/15" />
                    <span>
                      <span data-screen-count>01</span>/{pad(TOTAL)}
                    </span>
                  </span>
                </div>

                <div className="relative aspect-[1800/1013] overflow-hidden bg-black">
                  {screens.map((s) => (
                    <div key={s.src} data-slide className="absolute inset-0 overflow-hidden bg-black">
                      <img
                        src={s.src}
                        alt={`SmokeScreen V2: ${s.label}`}
                        width="1800"
                        height="1013"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  ))}
                  <div data-wipe aria-hidden="true" className="pointer-events-none absolute inset-0">
                    <span className="absolute inset-y-0 left-0 w-[2px] -translate-x-1/2 bg-neon shadow-[0_0_28px_6px_rgba(46,240,106,0.45)]" />
                  </div>
                </div>
              </TLink>

              <div className="mt-4 flex items-center gap-4 text-[12px] text-muted" aria-hidden="true">
                <span className="eyebrow !text-[10px]">Scroll</span>
                <span className="relative h-px flex-1 overflow-hidden bg-white/10">
                  <span data-progress className="absolute inset-0 origin-left bg-white/60" />
                </span>
                <span className="eyebrow !text-[10px]">{pad(TOTAL)} screens</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ═══ Phones, tablets, calm mode: carousel + cards ═══════════════════════════
const Stacked = () => {
  const root = useRef(null)
  const track = useRef(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = track.current
    let raf = 0
    const read = () => {
      raf = 0
      const slide = el.firstElementChild
      if (!slide) return
      const step = slide.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0')
      setActive(Math.max(0, Math.min(TOTAL - 1, Math.round(el.scrollLeft / step))))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  const show = useCallback(
    (i) => {
      const el = track.current
      const slide = el?.children[gsap.utils.clamp(0, TOTAL - 1, i)]
      if (slide) el.scrollTo({ left: slide.offsetLeft, behavior: reduced ? 'auto' : 'smooth' })
    },
    [reduced]
  )

  useRefreshOnImages(root)

  return (
    <div ref={root} className="container-page">
      <div data-reveal className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <StatusBadge />
        <span className="text-[14px] text-muted">
          {project.role} · {project.year}
        </span>
      </div>

      <div data-reveal="scale" className="mt-8">
        <div
          ref={track}
          data-marquee
          tabIndex={0}
          aria-label="SmokeScreen V2 screens, swipe or use the arrow keys"
          className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain rounded-2xl [scrollbar-width:none]"
        >
          {screens.map((s, i) => (
            <figure
              key={s.src}
              className="w-[88%] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0f] sm:w-[78%] lg:w-[64%]"
              aria-label={`${i + 1} of ${TOTAL}: ${s.label}`}
            >
              <div className="flex h-8 items-center gap-3 border-b border-white/[0.06] bg-white/[0.03] px-3">
                <Dots />
                <span className="truncate text-[11px] text-muted">{host}</span>
              </div>
              <img
                src={s.src}
                alt={`SmokeScreen V2: ${s.label}`}
                width="1800"
                height="1013"
                loading="lazy"
                decoding="async"
                className="aspect-[1800/1013] w-full object-cover object-top"
              />
            </figure>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-4">
          <p className="min-w-0 flex-1 truncate text-[14px] text-muted" aria-live="polite">
            <span className="tabular-nums text-white">{pad(active + 1)}</span>
            <span className="tabular-nums"> / {pad(TOTAL)}</span>
            <span className="mx-2 text-white/20">·</span>
            <span className="text-soft">{screens[active].label}</span>
          </p>
          <div className="hidden items-center sm:flex" aria-hidden="true">
            {screens.map((s, i) => (
              <span
                key={s.src}
                className={`mx-[3px] h-1 rounded-full transition-all duration-300 ${i === active ? 'w-5 bg-white' : 'w-1.5 bg-white/20'}`}
              />
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => show(active - 1)}
              disabled={active === 0}
              aria-label="Previous screen"
              className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white transition-colors duration-300 hover:border-neon hover:text-neon disabled:opacity-30 disabled:hover:border-white/15 disabled:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => show(active + 1)}
              disabled={active === TOTAL - 1}
              aria-label="Next screen"
              className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white transition-colors duration-300 hover:border-neon hover:text-neon disabled:opacity-30 disabled:hover:border-white/15 disabled:hover:text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <ol className="mt-12 grid gap-4 sm:grid-cols-2" aria-label="SmokeScreen chapters">
        {chapters.map((c) => (
          <li key={c.n} data-reveal className="glass relative overflow-hidden rounded-3xl p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.06] text-white">
                <c.Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="text-[13px] tabular-nums text-neon">{c.n}</span>
            </div>
            <h3 className="mt-6 font-anton text-[clamp(1.5rem,5vw,1.9rem)] uppercase leading-[1.08] tracking-tight text-white">
              {c.title}
            </h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#b8b8b8]">{c.line}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ═══ Stats that count up as they arrive ═════════════════════════════════════
const Stats = () => {
  const root = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const q = gsap.utils.selector(root)
      const nums = q('[data-count-to]')
      const words = q('[data-stat-in]')
      const ticks = q('[data-tick]')
      const labels = q('[data-stat-label]')
      const pending = []

      nums.forEach((el) => (el.textContent = '0'))
      gsap.set(ticks, { scaleX: 0 })
      gsap.set(words, { yPercent: 110 })
      gsap.set(labels, { autoAlpha: 0, y: 12 })

      ScrollTrigger.create({
        trigger: root.current,
        start: 'top 88%',
        once: true,
        onEnter: () =>
          pending.push(
            whenRevealsAllowed(() => {
              const delay = revealDelay()
              nums.forEach((el, i) => {
                const counter = { v: 0 }
                gsap.to(counter, {
                  v: Number(el.dataset.countTo),
                  duration: 1.8,
                  delay: delay + i * 0.1,
                  ease: 'power3.out',
                  onUpdate: () => (el.textContent = Math.round(counter.v)),
                })
              })
              gsap.to(words, { yPercent: 0, duration: 1.1, delay, stagger: 0.1, ease: 'expo.out' })
              gsap.to(ticks, { scaleX: 1, duration: 1.1, delay, stagger: 0.1, ease: 'expo.out' })
              gsap.to(labels, { autoAlpha: 1, y: 0, duration: 0.9, delay: delay + 0.15, stagger: 0.1, ease: 'power3.out' })
            })
          ),
      })

      return () => {
        pending.forEach((cancel) => cancel())
        // Text isn't part of GSAP's revert: always leave the real values in place
        nums.forEach((el) => (el.textContent = el.dataset.countTo))
      }
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true }
  )

  return (
    <dl ref={root} className="mt-16 grid grid-cols-2 gap-x-6 gap-y-10 md:mt-20 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="relative flex min-w-0 flex-col-reverse border-t border-white/10 pt-6">
          <span data-tick aria-hidden="true" className="absolute -top-px left-0 h-px w-12 origin-left bg-neon" />
          <dt data-stat-label className="mt-3 text-[13px] leading-snug text-muted sm:text-[14px]">
            {s.label}
          </dt>
          <dd className="overflow-hidden whitespace-nowrap font-anton text-[clamp(2rem,8.5vw,4.25rem)] leading-[1.05] tracking-tight text-white lg:text-[clamp(2.5rem,4.4vw,4.25rem)]">
            {s.num != null ? (
              <>
                <span className="sr-only">{s.value}</span>
                <span data-stat-in aria-hidden="true" className="inline-block">
                  <span data-count-to={s.num} className="tabular-nums">
                    {s.num}
                  </span>
                  <span className="text-neon">{s.suffix}</span>
                </span>
              </>
            ) : (
              <span data-stat-in className="inline-block">
                {s.value}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// ═══ Section ════════════════════════════════════════════════════════════════
const Spotlight = () => {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const desktop = useSyncExternalStore(subscribeQuery, getQuery, () => false)
  const cinematic = desktop && !reduced
  useReveal(ref, { dependencies: [cinematic] })

  return (
    <section id="spotlight" ref={ref} className="section" aria-label="Featured case study: SmokeScreen">
      <div className="container-page">
        <SectionHeading
          index="04"
          kicker="Featured case study"
          title="SmokeScreen"
          aside={
            <>
              {project.subtitle}. V2 is a complete rebuild I co-built with the Lead Developer at JayTech Elite Firm,{' '}
              <span className="text-white">now live in production.</span>
            </>
          }
        />
      </div>

      {/* Keyed wrappers: switching versions replaces the whole subtree (and GSAP's pin-spacer with it) */}
      {cinematic ? <Cinematic key="cinematic" /> : <Stacked key="stacked" />}

      <div className="container-page">
        <Stats />
        <div data-reveal className="mt-12 flex flex-wrap items-center gap-4 md:mt-14">
          <ButtonLink to="/smokescreen" data-cursor="view" data-cursor-label="Read">
            Read the case study
          </ButtonLink>
          <ButtonLink href={project.live} variant="ghost" icon="external">
            {project.liveLabel}
          </ButtonLink>
        </div>
      </div>
    </section>
  )
}

export default Spotlight
