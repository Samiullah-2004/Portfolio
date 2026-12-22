import { useEffect, useMemo, useRef, useState } from 'react'
import { Briefcase, Copy, FolderOpen, Hash, Layers, Mail, Moon, Search, Sparkles, Sun, X } from 'lucide-react'
import { experiences } from '../data/experience'
import { projects } from '../data/projects'
import { navLinks, site, socials, whatsappLink } from '../data/site'
import { skillLayers } from '../data/skills'
import { useCopyEmail } from '../hooks/useCopyEmail'
import { lockScroll } from '../hooks/useLenis.jsx'
import { setReducedMotion, useReducedMotion } from '../lib/motion'
import { onOpenPalette } from '../lib/palette'
import { projectsUsing } from '../lib/skillMatch'
import { setTheme, useTheme } from '../lib/theme'
import { socialIcon, WhatsAppIcon } from './BrandIcons'
import { usePageTransition } from './TransitionLink'

const openTab = (href) => window.open(href, '_blank', 'noopener,noreferrer')

// Skills are only listed once something is typed; each opens the newest project that uses it
const skills = skillLayers.flatMap((layer) =>
  layer.categories.flatMap((c) => c.items.map((s) => ({ ...s, category: c.label, project: projectsUsing(s.name, projects)[0] })))
)

const rank = (item, q) => {
  const title = item.title.toLowerCase()
  if (title.startsWith(q)) return 4
  if (title.split(/[\s./]+/).some((w) => w.startsWith(q))) return 3
  if (title.includes(q)) return 2
  return q.length > 1 && `${item.note ?? ''} ${item.words ?? ''}`.toLowerCase().includes(q) ? 1 : 0
}

/** Search everything on the site. Opens with Ctrl K, Cmd K or "/". */
const CommandPalette = () => {
  const dialog = useRef(null)
  const input = useRef(null)
  const list = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const { go } = usePageTransition()
  const { copied, copy } = useCopyEmail()
  const reduced = useReducedMotion()
  const night = useTheme() === 'night'

  useEffect(() => {
    const show = () => {
      setQuery('')
      setIndex(0)
      setOpen(true)
    }
    const key = (e) => {
      const typing = e.target.closest?.('input, textarea, [contenteditable]')
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        if (document.documentElement.dataset.open !== 'true') return
        e.preventDefault()
        show()
      }
    }
    const stop = onOpenPalette(show)
    window.addEventListener('keydown', key)
    return () => {
      stop()
      window.removeEventListener('keydown', key)
    }
  }, [])

  useEffect(() => {
    const el = dialog.current
    if (open && !el.open) {
      el.showModal()
      lockScroll(true)
      input.current?.focus()
    }
    if (!open && el.open) el.close()
    if (open) return () => lockScroll(false)
  }, [open])

  const items = useMemo(
    () => [
      { group: 'Get in touch', icon: WhatsAppIcon, title: 'Message me on WhatsApp', note: site.phone, words: 'chat contact call phone hire', run: () => openTab(whatsappLink()) },
      { group: 'Get in touch', icon: Copy, title: copied ? 'Email copied' : 'Copy email address', note: site.email, words: 'mail contact hire', stay: true, run: copy },
      { group: 'Get in touch', icon: Mail, title: 'Write an email', words: 'contact send', run: () => window.location.assign(`mailto:${site.email}`) },
      ...navLinks.map((l) => ({ group: 'Go to', icon: Hash, title: l.label, words: 'section page', run: () => go(`/#${l.id}`) })),
      { group: 'Go to', icon: Hash, title: 'Education', words: 'university certificates degree', run: () => go('/#education') },
      { group: 'Go to', icon: Layers, title: 'All projects', words: 'list archive', run: () => go('/all-projects') },
      ...projects.map((p) => ({ group: 'Projects', icon: FolderOpen, title: p.title, note: p.subtitle, words: [...p.tags, ...p.stack].join(' '), run: () => go(`/${p.slug}`) })),
      ...experiences.map((e) => ({ group: 'Experience', icon: Briefcase, title: e.company, note: e.role, words: `job work ${e.period}`, run: () => go(`/${e.slug}`) })),
      ...skills.map((s) => ({
        group: 'Skills',
        icon: Sparkles,
        title: s.name,
        note: s.project ? `used in ${s.project.title}` : s.category,
        hidden: true,
        run: () => go(s.project ? `/${s.project.slug}` : '/#stack'),
      })),
      { group: 'Settings', icon: night ? Sun : Moon, title: night ? 'Switch to light' : 'Switch to dark', words: 'theme mode day night', stay: true, run: () => setTheme(night ? 'day' : 'night') },
      { group: 'Settings', icon: Sparkles, title: reduced ? 'Turn animations on' : 'Turn animations off', words: 'motion reduce calm', stay: true, run: () => setReducedMotion(!reduced) },
      ...socials.map((s) => ({ group: 'Profiles', icon: socialIcon[s.id], title: s.label, words: 'social profile', run: () => openTab(s.href) })),
    ],
    [copied, copy, go, night, reduced]
  )

  const q = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (!q) return items.filter((i) => !i.hidden)
    const groups = new Map() // best match decides the group's place
    items
      .map((item) => ({ item, r: rank(item, q) }))
      .filter((x) => x.r)
      .sort((a, b) => b.r - a.r)
      .forEach(({ item }) => groups.set(item.group, [...(groups.get(item.group) ?? []), item]))
    return [...groups.values()].flatMap((g) => g.slice(0, 7))
  }, [items, q])
  const at = Math.min(index, Math.max(0, results.length - 1))

  const run = (item) => {
    if (!item) return
    if (!item.stay) setOpen(false)
    // let the window close (and scrolling unlock) before moving the page
    requestAnimationFrame(() => item.run())
  }

  const key = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step && results.length) {
      e.preventDefault()
      const next = (at + step + results.length) % results.length
      setIndex(next)
      list.current?.querySelector(`#option-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(results[at])
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search the site"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === dialog.current && setOpen(false)}
      className="m-0 mx-auto mt-[max(4.5rem,11vh)] w-[min(640px,calc(100vw-1.5rem))] bg-transparent p-0 text-ink backdrop:bg-[#0a1033]/55 backdrop:backdrop-blur-[3px]"
    >
      <div className="cut overflow-hidden border border-line bg-sheet shadow-[0_30px_90px_rgb(10_16_51/0.4)]">
        <div className="flex items-center gap-3 border-b border-line pl-5 pr-2">
          <Search className="h-5 w-5 shrink-0 text-soft" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIndex(0)
            }}
            onKeyDown={key}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results.length ? `option-${at}` : undefined}
            aria-label="Search projects, skills and pages"
            placeholder="Search projects, skills and pages"
            autoComplete="off"
            spellCheck="false"
            className="h-16 min-w-0 flex-1 bg-transparent text-[1.1rem] outline-none placeholder:text-soft"
          />
          <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="grid h-11 w-11 place-items-center text-soft hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div ref={list} id="palette-list" role="listbox" aria-label="Results" data-lenis-prevent className="max-h-[min(58vh,30rem)] overflow-y-auto overscroll-contain p-2">
          {results.map((item, i) => {
            const Icon = item.icon
            return (
              <div key={`${item.group}-${item.title}`} role="presentation">
                {item.group !== results[i - 1]?.group && <p className="px-3 pb-1 pt-3 text-[14px] font-semibold text-soft">{item.group}</p>}
                <div
                  id={`option-${i}`}
                  role="option"
                  aria-selected={i === at}
                  onPointerMove={() => i !== at && setIndex(i)}
                  onClick={() => run(item)}
                  className="cut flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 aria-selected:bg-[#0f42cf] aria-selected:text-white"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="shrink-0 font-medium">{item.title}</span>
                  {item.note && <span className="ml-auto truncate pl-3 text-[15px] opacity-75">{item.note}</span>}
                </div>
              </div>
            )
          })}
          {!results.length && <p className="px-4 py-10 text-center text-soft">Nothing here matches "{query}". Try a project or a technology.</p>}
        </div>
      </div>
    </dialog>
  )
}

export default CommandPalette
