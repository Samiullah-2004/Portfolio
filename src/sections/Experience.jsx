import { useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import SectionHeading from '../components/SectionHeading'
import HoverList from '../components/HoverList'
import { useReveal } from '../hooks/useReveal'
import { useReducedMotion } from '../lib/motion'
import { experiences } from '../data/experience'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const items = experiences.map((e) => ({
  key: e.slug,
  to: `/${e.slug}`,
  title: e.company,
  meta: [e.role, e.period],
  summary: e.summary,
  image: e.images[0],
  badge: e.current ? 'Current role' : undefined,
}))

// Where the timeline's tip sits on screen; a role's node lights up as the tip reaches it.
const LINE_AT = 'center 62%'
const VIEW_AT = '62%'

const Experience = () => {
  const ref = useRef(null)
  const listRef = useRef(null)
  const fillRef = useRef(null)
  const tipRef = useRef(null)
  const nodesRef = useRef([])
  const reduced = useReducedMotion()
  useReveal(ref)

  useGSAP(
    () => {
      const list = listRef.current
      const nodes = nodesRef.current.filter(Boolean)
      if (!list) return

      // Put each node level with its row's title (rows are the list's <li>s)
      // (the row's own offset + the title's offset inside the row: both immune to the rows'
      // reveal transform, which moves the row and its title together)
      const place = () => {
        const ul = list.querySelector(':scope > ul')
        if (!ul) return
        ;[...ul.children].forEach((row, i) => {
          const title = row.querySelector('h3')
          if (!nodes[i] || !title) return
          const inRow = title.getBoundingClientRect().top - row.getBoundingClientRect().top
          const y = ul.offsetTop + row.offsetTop + inRow + title.offsetHeight / 2
          nodes[i].style.top = `${Math.round(y)}px`
        })
      }
      place()

      const lit = (node, on, instant) =>
        gsap.to(node.querySelectorAll('[data-node-on]'), {
          autoAlpha: on ? 1 : 0,
          scale: on ? 1 : 0.4,
          duration: instant ? 0 : on ? 0.55 : 0.35,
          ease: on ? 'back.out(2.4)' : 'power2.out',
          overwrite: true,
        })

      if (reduced) {
        // Calm: the line is drawn and every role is lit
        gsap.set(fillRef.current, { scaleY: 1 })
        gsap.set(tipRef.current, { autoAlpha: 0 })
        nodes.forEach((n) => lit(n, true, true))
      } else {
        gsap.set(fillRef.current, { scaleY: 0, transformOrigin: '50% 0%' })
        gsap.set(tipRef.current, { y: 0, autoAlpha: 0 })
        nodes.forEach((n) => lit(n, false, true))

        gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: list,
              start: `top ${VIEW_AT}`,
              end: `bottom ${VIEW_AT}`,
              scrub: 0.6,
              invalidateOnRefresh: true,
              onToggle: (self) => gsap.to(tipRef.current, { autoAlpha: self.isActive ? 1 : 0, duration: 0.3, overwrite: 'auto' }),
            },
          })
          .to(fillRef.current, { scaleY: 1 }, 0)
          .to(tipRef.current, { y: () => list.offsetHeight }, 0)

        nodes.forEach((node) =>
          ScrollTrigger.create({
            trigger: node,
            start: LINE_AT,
            onEnter: () => lit(node, true),
            onLeaveBack: () => lit(node, false),
          })
        )
      }

      // Rows change height with the viewport (and the phone thumbnails); keep nodes aligned
      let raf = 0
      let lastH = list.offsetHeight
      const ro = new ResizeObserver(() => {
        if (list.offsetHeight === lastH) return
        lastH = list.offsetHeight
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(() => {
          place()
          ScrollTrigger.refresh()
        })
      })
      ro.observe(list)
      return () => {
        cancelAnimationFrame(raf)
        ro.disconnect()
      }
    },
    { scope: ref, dependencies: [reduced], revertOnUpdate: true }
  )

  return (
    <section id="experience" ref={ref} className="section">
      <div className="container-page">
        <SectionHeading
          index="03"
          kicker="Career"
          title="Experience"
          aside="Where I've worked, what I shipped, and how I grew from internships to building a production SaaS."
        />

        <div ref={listRef} className="relative pl-8 sm:pl-12 md:pl-16">
          {/* Timeline spine */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[7px] w-px sm:left-[11px] md:left-[15px]">
            <span className="absolute inset-0 bg-gradient-to-b from-white/5 via-white/15 to-white/5" />
            <span
              ref={fillRef}
              className="absolute inset-0 origin-top bg-gradient-to-b from-neon/30 via-neon to-neon shadow-[0_0_12px_rgba(46,240,106,0.55)]"
            />
            {/* the glowing head that leads the line */}
            <span ref={tipRef} className="absolute left-1/2 top-0 -ml-[5px] -mt-[5px] h-[10px] w-[10px] rounded-full bg-neon opacity-0 shadow-[0_0_14px_4px_rgba(46,240,106,0.6)]" />

            {items.map((item, i) => (
              <span
                key={item.key}
                ref={(el) => (nodesRef.current[i] = el)}
                className="absolute left-1/2 top-0 -ml-[9px] -mt-[9px] h-[18px] w-[18px]"
              >
                <span className="absolute inset-0 rounded-full border border-white/20 bg-ink" />
                <span data-node-on className="absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgba(46,240,106,0.45),rgba(46,240,106,0)_65%)]" />
                <span data-node-on className="absolute inset-0 rounded-full border border-neon bg-ink" />
                <span data-node-on className="absolute inset-[4px] rounded-full bg-neon" />
              </span>
            ))}
          </div>

          <HoverList items={items} cursorLabel="Read" />
        </div>
      </div>
    </section>
  )
}

export default Experience
