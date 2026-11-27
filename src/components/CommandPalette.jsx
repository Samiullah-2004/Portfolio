/* eslint-disable react-refresh/only-export-components */
/**
 * CommandPalette — the "SA terminal".
 *
 * ⌘K / Ctrl+K or "/" (or the search pill in the header) opens a glass dialog that can reach
 * everything on the site: home sections, every project and role, the socials, copy-email and
 * the animation switch. Fuzzy search, full keyboard control and a few terminal easter eggs
 * (type `help`).
 *
 * • Mounted once in RootLayout. The dialog itself only exists while open.
 * • Navigation goes through the page-transition `go()`; same-page sections glide with Lenis.
 * • Scroll is locked while open (only if nothing else had already locked it).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  CornerDownLeft,
  Copy,
  FolderGit2,
  GraduationCap,
  House,
  Layers,
  LayoutGrid,
  Mail,
  Search,
  Sparkles,
  UserRound,
  Zap,
  ZapOff,
} from 'lucide-react'
import { navLinks, site, socials } from '../data/site'
import { projects } from '../data/projects'
import { experiences } from '../data/experience'
import { socialIcon } from './BrandIcons'
import { Spinner } from './SectionHeading'
import { usePageTransition } from './TransitionLink'
import { lockScroll, scrollToTarget } from '../hooks/useLenis.jsx'
import { useCopyEmail } from '../hooks/useCopyEmail'
import { setReducedMotion, useReducedMotion } from '../lib/motion'

gsap.registerPlugin(useGSAP)

// ── Public API (used by the header button) ─────────────────────────────────
let openPalette = null
/** Opens the palette; `opener` gets focus back when it closes. */
export const openCommandPalette = (opener) => openPalette?.(opener)

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '')
/** "⌘K" on Apple devices, "Ctrl K" elsewhere. */
export const shortcutLabel = isMac ? '⌘K' : 'Ctrl K'

// ── Commands ────────────────────────────────────────────────────────────────
const sectionMeta = {
  home: { icon: House, desc: 'The intro: who I am and what I build.' },
  'about-me': { icon: UserRound, desc: 'Background, approach and what I care about.' },
  stack: { icon: Layers, desc: 'The languages, frameworks and tools I work with.' },
  experience: { icon: BriefcaseBusiness, desc: 'Where I have worked, newest first.' },
  spotlight: { icon: Sparkles, desc: 'SmokeScreen V2, the live AI video SaaS, screen by screen.' },
  projects: { icon: FolderGit2, desc: 'Selected projects, with a page for each one.' },
  education: { icon: GraduationCap, desc: 'Degree, certifications and open source.' },
  contact: { icon: Mail, desc: 'Email, socials and how to start a project together.' },
}

const domainOf = (href) => href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

function buildCommands(reduced) {
  // Same order and numbers as the SectionHeading indexes on the home page (the hero is unnumbered)
  const homeSections = [
    ...navLinks.filter((l) => l.id !== 'contact'),
    { label: 'Featured: SmokeScreen', id: 'spotlight' },
    ...navLinks.filter((l) => l.id === 'contact'),
  ]
  const order = ['home', 'about-me', 'stack', 'experience', 'spotlight', 'projects', 'education', 'contact']
  homeSections.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  // The hero and the contact footer carry no section number on the page
  const numberOf = (id, i) => (id === 'home' ? 'SA' : id === 'contact' ? '@' : String(i).padStart(2, '0'))
  const subOf = (id, i) => (id === 'home' ? 'Top of the page' : id === 'contact' ? 'Footer' : `Section ${numberOf(id, i)}`)
  const sections = homeSections.map((l, i) => ({
    id: `section-${l.id}`,
    group: 'Navigate',
    kind: 'section',
    title: l.label,
    sub: subOf(l.id, i),
    keywords: `go jump scroll section ${l.id}${l.id === 'spotlight' ? ' case study featured smokescreen' : ''}`,
    icon: sectionMeta[l.id]?.icon ?? House,
    index: numberOf(l.id, i),
    desc: sectionMeta[l.id]?.desc,
    target: l.id,
  }))

  const pages = [
    {
      id: 'page-all-projects',
      group: 'Navigate',
      kind: 'page',
      title: 'All Projects',
      sub: `${projects.length} projects`,
      keywords: 'work portfolio list archive page',
      icon: LayoutGrid,
      desc: 'Every project in one place, client work and personal builds.',
      to: '/all-projects',
    },
  ]

  const projectCmds = projects.map((p) => ({
    id: `project-${p.slug}`,
    group: 'Projects',
    kind: 'project',
    title: p.title,
    sub: p.subtitle,
    keywords: `open project ${p.slug} ${(p.tags || []).join(' ')} ${p.type || ''} ${p.label || ''}`,
    image: p.images?.[0],
    icon: p.features?.[0]?.icon ?? FolderGit2,
    meta: [p.year, p.type ?? 'Personal project'].filter(Boolean).join(' · '),
    tags: p.tags || [],
    to: `/${p.slug}`,
  }))

  const experienceCmds = experiences.map((e) => ({
    id: `experience-${e.slug}`,
    group: 'Experience',
    kind: 'experience',
    title: e.company,
    sub: `${e.role} · ${e.period}`,
    keywords: `open experience work job role ${e.slug} ${e.role}`,
    image: e.images?.[0],
    icon: BriefcaseBusiness,
    desc: e.summary,
    current: e.current,
    to: `/${e.slug}`,
  }))

  const linkCmds = socials.map((s) => ({
    id: `link-${s.id}`,
    group: 'Links',
    kind: 'link',
    title: s.label,
    sub: domainOf(s.href),
    keywords: `open profile social external ${s.id}`,
    icon: socialIcon[s.id],
    href: s.href,
  }))

  const actions = [
    {
      id: 'action-copy-email',
      group: 'Actions',
      kind: 'copy',
      title: 'Copy email',
      sub: site.email,
      keywords: 'mail contact clipboard address hire',
      icon: Copy,
      desc: 'Copies my email address to your clipboard.',
    },
    {
      id: 'action-email',
      group: 'Actions',
      kind: 'mailto',
      title: 'Write an email',
      sub: 'Opens your mail app',
      keywords: 'mail contact send hire message',
      icon: Mail,
      desc: `Starts a new email to ${site.email}.`,
      href: `mailto:${site.email}`,
    },
    {
      id: 'action-motion',
      group: 'Actions',
      kind: 'motion',
      title: reduced ? 'Turn animations on' : 'Turn animations off',
      sub: reduced ? 'Animations are off' : 'Animations are on',
      keywords: 'motion reduce reduced animation toggle calm accessibility',
      icon: reduced ? Zap : ZapOff,
      desc: 'Switches the site between full motion and a calm, static mode. Your choice is remembered.',
    },
    {
      id: 'action-top',
      group: 'Actions',
      kind: 'top',
      title: 'Back to top',
      sub: 'Scroll to the top of this page',
      keywords: 'scroll up top start beginning',
      icon: ArrowUp,
      desc: 'Glides back to the top of the current page.',
    },
  ]

  return [...sections, ...pages, ...projectCmds, ...experienceCmds, ...linkCmds, ...actions]
}

const GROUP_ORDER = ['Navigate', 'Projects', 'Experience', 'Links', 'Actions']

// ── Fuzzy matching ──────────────────────────────────────────────────────────
const isBoundary = (t, i) => i === 0 || /[\s\-·/().&]/.test(t[i - 1])

/** Returns { score, idx } (idx = matched character positions) or null. */
function fuzzy(query, text, { loose = true } = {}) {
  if (!text) return null
  const t = text.toLowerCase()
  const at = t.indexOf(query)
  if (at !== -1) {
    const bonus = at === 0 ? 60 : isBoundary(t, at) ? 35 : 0
    return { score: 100 + bonus - at * 0.5 - (t.length - query.length) * 0.05, idx: Array.from(query, (_, i) => at + i) }
  }
  const q = query.replace(/\s+/g, '')
  if (!loose || q.length < 2) return null
  const idx = []
  let from = 0
  let score = 0
  for (const ch of q) {
    let found = t.indexOf(ch, from)
    if (found === -1) return null
    // Prefer the start of a word if one appears shortly after
    for (let j = found; j !== -1 && j < found + 8; j = t.indexOf(ch, j + 1)) {
      if (isBoundary(t, j)) {
        found = j
        break
      }
    }
    const prev = idx[idx.length - 1]
    score += prev === found - 1 ? 7 : isBoundary(t, found) ? 6 : 1
    score -= Math.min(found - from, 10) * 0.25
    idx.push(found)
    from = found + 1
  }
  return { score, idx }
}

function search(commands, raw) {
  const query = raw.trim().toLowerCase()
  if (!query) return commands.map((c) => ({ cmd: c, score: 0, titleIdx: [], subIdx: [] }))
  const out = []
  for (const cmd of commands) {
    const a = fuzzy(query, cmd.title)
    const b = fuzzy(query, cmd.sub, { loose: false })
    const k = cmd.keywords.toLowerCase().includes(query) ? { score: 40 } : null
    const best = Math.max(a ? a.score + 20 : -Infinity, b ? b.score * 0.6 : -Infinity, k ? k.score : -Infinity)
    if (best === -Infinity || best < 4) continue
    out.push({ cmd, score: best, titleIdx: a?.idx ?? [], subIdx: !a && b ? b.idx : [] })
  }
  return out
}

/** Group results, ordering groups by their best hit and items by score. */
function groupResults(results, ranked) {
  const groups = new Map()
  for (const r of results) {
    if (!groups.has(r.cmd.group)) groups.set(r.cmd.group, [])
    groups.get(r.cmd.group).push(r)
  }
  let list = [...groups.entries()].map(([name, items]) => ({
    name,
    items: ranked ? [...items].sort((x, y) => y.score - x.score) : items,
    top: Math.max(...items.map((i) => i.score)),
  }))
  list = ranked
    ? list.sort((x, y) => y.top - x.top)
    : list.sort((x, y) => GROUP_ORDER.indexOf(x.name) - GROUP_ORDER.indexOf(y.name))
  return list
}

// ── Terminal easter eggs ────────────────────────────────────────────────────
function terminalFor(raw, all) {
  const q = raw.trim().toLowerCase()
  const pick = (ids) => ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
  if (q === 'help' || q === '?' || q === 'man' || q === '--help') {
    return {
      cmd: q,
      lines: [
        ['dim', 'SA terminal — type any of these:'],
        ['row', 'about · stack · projects', 'jump to a section'],
        ['row', 'smokescreen · codemeet …', 'open a project'],
        ['row', 'jaytech · qwetrum …', 'open a role'],
        ['row', 'email', 'copy my email'],
        ['row', 'github · linkedin', 'open a profile'],
        ['row', 'animations', 'switch motion on / off'],
        ['row', 'whoami · ls', 'for the curious'],
        ['dim', `open anywhere with ${shortcutLabel} or /`],
      ],
      items: [],
    }
  }
  if (q === 'whoami') {
    return {
      cmd: q,
      lines: [
        ['out', site.name.toLowerCase()],
        ['out', `${site.role} · ${site.tagline}`],
        ['out', `${site.location} · ${site.current.role} at ${site.current.company}`],
        ['ok', site.availability],
      ],
      items: pick(['section-about-me', 'action-copy-email', 'link-linkedin']),
    }
  }
  if (q === 'ls' || q === 'ls -la' || q === 'dir' || q === 'ls projects') {
    return {
      cmd: q,
      lines: [
        ['dirs', projects.map((p) => `${p.slug}/`)],
        ['dim', `${projects.length} projects · ${experiences.length} roles`],
      ],
      items: all.filter((c) => c.group === 'Projects'),
    }
  }
  if (q === 'sudo' || q.startsWith('sudo ')) {
    return {
      cmd: q,
      lines: [
        ['ok', 'permission granted.'],
        ['out', "no root needed though, just say hi:"],
      ],
      items: pick(['action-copy-email', 'action-email', 'section-contact']),
    }
  }
  if (q === 'exit' || q === 'quit' || q === ':q' || q === ':wq') {
    return { cmd: q, lines: [['dim', 'press esc to close the terminal']], items: [] }
  }
  return null
}

// ── Small pieces ────────────────────────────────────────────────────────────
const Kbd = ({ children, className = '' }) => (
  <kbd
    className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md border border-white/12 bg-white/[0.05] px-1.5 text-[11px] font-medium leading-none text-soft shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)] ${className}`}
  >
    {children}
  </kbd>
)

/** Text with the matched characters lit in neon. */
const Highlight = ({ text, idx }) => {
  if (!idx?.length) return text
  const set = new Set(idx)
  const parts = []
  let buf = ''
  let on = false
  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i)
    if (hit !== on && buf) {
      parts.push(on ? <mark key={i} className="bg-transparent text-neon">{buf}</mark> : buf)
      buf = ''
    }
    on = hit
    buf += text[i]
  }
  if (buf) parts.push(on ? <mark key="end" className="bg-transparent text-neon">{buf}</mark> : buf)
  return parts
}

// Rows use light lucide icons; the (large) screenshots only load in the preview pane.
const OptionIcon = ({ cmd, active }) => {
  const Icon = cmd.icon
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-colors duration-300 ${
        active ? 'border-neon/60 bg-neon/10 text-neon' : 'border-white/10 bg-white/[0.03] text-soft'
      }`}
    >
      {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} />}
    </span>
  )
}

const trailingHint = (cmd, here) => {
  if (here) return 'You are here'
  switch (cmd.kind) {
    case 'section':
      return 'Jump'
    case 'link':
    case 'mailto':
      return 'Open'
    case 'copy':
      return 'Copy'
    case 'motion':
      return 'Toggle'
    case 'top':
      return 'Scroll'
    default:
      return 'Open'
  }
}

/** Large preview of the active command (desktop only). */
const Preview = ({ cmd, copied, reduced, query }) => {
  const ref = useRef(null)
  useGSAP(
    () => {
      if (reduced || !ref.current) return
      gsap.fromTo(ref.current, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'expo.out', overwrite: 'auto' })
    },
    { dependencies: [cmd?.id, reduced], revertOnUpdate: true }
  )
  const q = query.trim().toLowerCase()
  if (!cmd) {
    return (
      <div ref={ref} className="flex h-full flex-col items-start justify-end">
        <Spinner className="h-12 w-12" duration="8s" />
        <p className="mt-6 font-anton text-[26px] uppercase leading-none tracking-tight text-white">SA terminal</p>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">Every section, project and profile on this site, a few keystrokes away.</p>
      </div>
    )
  }
  const Icon = cmd.icon

  return (
    <div ref={ref} className="flex h-full flex-col">
      {cmd.image ? (
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-white/10">
          <img src={cmd.image} alt="" decoding="async" className="h-full w-full object-cover object-top" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        </div>
      ) : cmd.kind === 'section' ? (
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(120%_90%_at_100%_0%,rgba(46,240,106,0.10),transparent_55%)]">
          <span className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-neon/40 bg-neon/10 text-neon">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
          <span className="absolute bottom-3 left-4 font-anton text-[84px] leading-[0.8] tracking-tight text-white/[0.12]">{cmd.index}</span>
        </div>
      ) : (
        <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-soft">
            {cmd.kind === 'copy' && copied ? <Check className="h-6 w-6 text-neon" /> : Icon && <Icon className="h-6 w-6" strokeWidth={1.6} />}
          </span>
        </div>
      )}

      <p className="mt-5 font-anton text-[26px] uppercase leading-[1.02] tracking-tight text-white">{cmd.title}</p>
      {cmd.kind === 'project' && <p className="mt-1.5 text-[13.5px] leading-snug text-soft">{cmd.sub}</p>}
      {cmd.kind === 'experience' && <p className="mt-1.5 text-[13.5px] leading-snug text-soft">{cmd.sub}</p>}
      {cmd.kind === 'link' && <p className="mt-1.5 break-all text-[13px] text-muted">{cmd.sub}</p>}

      {cmd.meta && <p className="eyebrow mt-4 !text-[10.5px]">{cmd.meta}</p>}
      {cmd.desc && <p className="mt-3 line-clamp-4 text-[13px] leading-relaxed text-muted">{cmd.desc}</p>}
      {cmd.kind === 'copy' && (
        <p className={`mt-2 break-all text-[13px] ${copied ? 'text-neon' : 'text-soft'}`}>{copied ? 'Copied to clipboard' : site.email}</p>
      )}

      {cmd.tags?.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {cmd.tags.slice(0, 6).map((t) => (
            <li
              key={t}
              className={`rounded-full border px-2.5 py-1 text-[11.5px] ${
                q.length > 1 && t.toLowerCase().includes(q) ? 'border-neon/50 bg-neon/10 text-neon' : 'border-white/10 bg-white/[0.03] text-soft'
              }`}
            >
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── The dialog (mounted only while open) ────────────────────────────────────
function PaletteDialog({ opener, closeRef, onClosed }) {
  const reduced = useReducedMotion()
  const { pathname } = useLocation()
  const { copied, copy } = useCopyEmail()

  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const innerRef = useRef(null)
  const markerRef = useRef(null)
  const closing = useRef(false)
  const shown = useRef(false)
  const navByKeys = useRef(false)

  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const commands = useMemo(() => buildCommands(reduced), [reduced])
  const terminal = useMemo(() => terminalFor(query, commands), [query, commands])
  const groups = useMemo(() => {
    if (terminal) {
      if (!terminal.items.length) return []
      const name = terminal.items.every((c) => c.group === 'Projects') ? 'Projects' : 'Suggestions'
      return [{ name, items: terminal.items.map((c) => ({ cmd: c, titleIdx: [], subIdx: [] })) }]
    }
    return groupResults(search(commands, query), !!query.trim())
  }, [commands, query, terminal])
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const indexOf = useMemo(() => new Map(flat.map((r, i) => [r.cmd.id, i])), [flat])
  const activeIndex = Math.min(active, Math.max(0, flat.length - 1))
  const current = flat[activeIndex]?.cmd

  const herePath = pathname.replace(/\/+$/, '') || '/'
  const isHere = (cmd) => (cmd.to ? cmd.to === herePath : false)

  // ── Scroll lock + focus handling ──
  useEffect(() => {
    const alreadyLocked = document.documentElement.style.overflow === 'hidden'
    if (!alreadyLocked) lockScroll(true)
    document.documentElement.dataset.paletteOpen = 'true'
    const raf = requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
    return () => {
      cancelAnimationFrame(raf)
      if (!alreadyLocked) lockScroll(false)
      delete document.documentElement.dataset.paletteOpen
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
    }
  }, [opener])

  // ── Open animation ──
  const { contextSafe } = useGSAP(
    () => {
      if (shown.current) return // already on screen (e.g. the motion switch was flipped while open)
      const done = () => (shown.current = true)
      if (reduced) {
        gsap
          .timeline({ onComplete: done })
          .fromTo('[data-pal-overlay]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, ease: 'none' }, 0)
          .fromTo(panelRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, ease: 'none' }, 0)
        return
      }
      gsap
        .timeline({ defaults: { ease: 'expo.out' }, onComplete: done })
        .fromTo('[data-pal-overlay]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, 0)
        .fromTo(panelRef.current, { autoAlpha: 0, scale: 0.955, y: 18 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.6 }, 0)
        .fromTo('[data-pal-line]', { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'expo.inOut' }, 0.05)
        .fromTo(
          gsap.utils.toArray('[data-pal-row]').slice(0, 10),
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.5, stagger: 0.022, clearProps: 'opacity,transform' },
          0.1
        )
        .fromTo('[data-pal-aside]', { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.6, clearProps: 'opacity,transform' }, 0.16)
    },
    { scope: rootRef, dependencies: [reduced], revertOnUpdate: true }
  )

  const close = useCallback(
    (after) =>
      contextSafe(() => {
        if (closing.current) return
        closing.current = true
        const finish = () => onClosed(after)
        if (reduced) {
          gsap.to([panelRef.current, '[data-pal-overlay]'], { autoAlpha: 0, duration: 0.12, ease: 'none', onComplete: finish })
          return
        }
        gsap
          .timeline({ onComplete: finish })
          .to(panelRef.current, { autoAlpha: 0, scale: 0.97, y: 10, duration: 0.22, ease: 'power2.in' }, 0)
          .to('[data-pal-overlay]', { autoAlpha: 0, duration: 0.26, ease: 'power1.in' }, 0.02)
      })(),
    [contextSafe, onClosed, reduced]
  )

  useEffect(() => {
    closeRef.current = close
    return () => {
      if (closeRef.current === close) closeRef.current = null
    }
  }, [close, closeRef])

  // ── Sliding highlight + keep the active option in view ──
  useLayoutEffect(() => {
    const marker = markerRef.current
    const list = listRef.current
    if (!marker || !list) return
    const el = current ? document.getElementById(`pal-opt-${current.id}`) : null
    if (!el) {
      marker.style.opacity = '0'
      return
    }
    const top = el.offsetTop
    const h = el.offsetHeight
    marker.style.opacity = '1'
    marker.style.height = `${h}px`
    marker.style.transform = `translate3d(0, ${top}px, 0)`
    if (navByKeys.current) {
      navByKeys.current = false
      const pad = 36
      if (top - pad < list.scrollTop) list.scrollTop = Math.max(0, top - pad)
      else if (top + h + 8 > list.scrollTop + list.clientHeight) list.scrollTop = top + h + 8 - list.clientHeight
    }
  }, [current, groups])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0
  }, [query])

  // ── Running a command ──
  const run = useCallback(
    (cmd) => {
      if (!cmd) return
      switch (cmd.kind) {
        case 'copy':
          copy()
          return
        case 'motion':
          setReducedMotion(!reduced)
          return
        case 'link':
          window.open(cmd.href, '_blank', 'noopener,noreferrer')
          close()
          return
        case 'mailto':
          close(() => window.location.assign(cmd.href))
          return
        default:
          close(() => cmd)
      }
    },
    [close, copy, reduced]
  )

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!flat.length) return
      navByKeys.current = true
      const dir = e.key === 'ArrowDown' ? 1 : -1
      setActive((activeIndex + dir + flat.length) % flat.length)
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault()
      navByKeys.current = true
      setActive(0)
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault()
      navByKeys.current = true
      setActive(flat.length - 1)
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault()
      if (!flat.length) return
      navByKeys.current = true
      const step = e.key === 'PageDown' ? 6 : -6
      setActive(Math.max(0, Math.min(flat.length - 1, activeIndex + step)))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) run(current)
    }
  }

  // Escape + Tab trap live on the dialog (capture) so they win over the menu's own handlers
  const onDialogKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') {
      const focusables = [...panelRef.current.querySelectorAll('input, button:not([disabled])')]
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      } else if (!panelRef.current.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  const promptPath = herePath === '/' ? '~' : `~${herePath}`

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[150]"
      data-lenis-prevent
      onKeyDownCapture={onDialogKeyDown}
    >
      <div data-pal-overlay className="absolute inset-0 bg-[#050506]/75" onClick={() => close()} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center px-4 pt-[max(16px,env(safe-area-inset-top))] sm:pt-[max(56px,11vh)] short:pt-10">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="pointer-events-auto relative w-full max-w-[640px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0e0e10]/[0.94] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.85),0_0_0_1px_rgba(0,0,0,0.4)] lg:max-w-[940px]"
        >
          {/* soft neon glow at the top edge (a gradient, not a blur filter: the grid behind animates) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(46,240,106,0.09),transparent_70%)]"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0)_30%)]" />

          {/* ── Prompt ── */}
          <div className="relative flex items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
            <Spinner className="h-[18px] w-[18px]" duration="4s" />
            <span aria-hidden="true" className="hidden shrink-0 font-mono text-[13px] sm:inline">
              <span className="text-neon">sa@portfolio</span>
              <span className="text-muted">:</span>
              <span className="text-soft">{promptPath}</span>
              <span className="text-muted">$</span>
            </span>
            <span aria-hidden="true" className="font-mono text-[15px] text-neon sm:hidden">›</span>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="pal-listbox"
              aria-autocomplete="list"
              aria-activedescendant={current ? `pal-opt-${current.id}` : undefined}
              aria-label="Search the site or type a command"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck="false"
              enterKeyHint="go"
              placeholder="Search or type help"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              className="min-w-0 flex-1 bg-transparent font-mono text-[15px] text-white caret-neon outline-none placeholder:text-white/30 focus-visible:outline-none sm:text-[14px]"
            />
            <button
              type="button"
              onClick={() => close()}
              aria-label="Close command palette"
              className="shrink-0 rounded-md transition-opacity duration-200 hover:opacity-80"
            >
              <Kbd>esc</Kbd>
            </button>
          </div>
          <div aria-hidden="true" className="relative h-px bg-white/[0.07]">
            <div data-pal-line className="absolute inset-0 origin-left bg-gradient-to-r from-neon/0 via-neon/70 to-neon/0" />
          </div>

          <div className="relative sm:min-h-[min(388px,calc(100dvh-260px))] lg:grid lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* ── Results ── */}
            <div
              ref={listRef}
              data-lenis-prevent
              className="relative max-h-[min(460px,calc(100dvh-210px))] overflow-y-auto overscroll-contain px-2 py-2 [scrollbar-width:thin] short:max-h-[calc(100dvh-190px)] sm:max-h-[min(460px,calc(100dvh-260px))]"
            >
              {terminal && (
                <div role="status" aria-live="polite" className="mx-2 mb-1 mt-1 rounded-xl border border-white/[0.07] bg-black/30 px-4 py-3.5 font-mono text-[12.5px] leading-[1.7]">
                  <p className="text-muted">
                    <span className="text-neon">$</span> {terminal.cmd}
                  </p>
                  {terminal.lines.map((line, i) => {
                    const [type, a, b] = line
                    if (type === 'row')
                      return (
                        <p key={i} className="flex flex-wrap gap-x-3">
                          <span className="min-w-[13.5rem] text-soft">{a}</span>
                          <span className="pl-4 text-muted sm:pl-0">
                            <span aria-hidden="true" className="text-white/25 sm:hidden"># </span>
                            {b}
                          </span>
                        </p>
                      )
                    if (type === 'dirs')
                      return (
                        <p key={i} className="flex flex-wrap gap-x-4 text-neon/90">
                          {a.map((d) => (
                            <span key={d}>{d}</span>
                          ))}
                        </p>
                      )
                    return (
                      <p key={i} className={type === 'ok' ? 'text-neon' : type === 'dim' ? 'text-muted' : 'text-soft'}>
                        {a}
                      </p>
                    )
                  })}
                </div>
              )}

              <div ref={innerRef} id="pal-listbox" role="listbox" aria-label="Commands" className="relative">
                <div
                  ref={markerRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 rounded-xl border border-white/[0.08] bg-white/[0.055] opacity-0 transition-[transform,height,opacity] duration-300 ease-[var(--ease-out-expo)] will-change-transform"
                >
                  <span className="absolute left-0 top-1/2 h-[46%] w-[2px] -translate-y-1/2 rounded-full bg-neon shadow-[0_0_12px_rgba(46,240,106,0.7)]" />
                </div>

                {groups.map((group) => (
                  <div key={group.name} role="group" aria-labelledby={`pal-group-${group.name}`} className="pb-1">
                    <div data-pal-row className="flex items-center justify-between px-3 pb-1.5 pt-3">
                      <span id={`pal-group-${group.name}`} className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted">
                        {group.name}
                      </span>
                      <span aria-hidden="true" className="font-mono text-[10.5px] text-white/25">
                        {String(group.items.length).padStart(2, '0')}
                      </span>
                    </div>
                    {group.items.map((r) => {
                      const i = indexOf.get(r.cmd.id)
                      const cmd = r.cmd
                      const on = i === activeIndex
                      const here = isHere(cmd)
                      const isCopied = cmd.kind === 'copy' && copied
                      return (
                        <div
                          key={cmd.id}
                          id={`pal-opt-${cmd.id}`}
                          role="option"
                          aria-selected={on}
                          data-pal-row
                          data-cursor
                          onPointerMove={(e) => {
                            if (e.pointerType === 'mouse' && i !== activeIndex) setActive(i)
                          }}
                          onClick={() => {
                            setActive(i)
                            run(cmd)
                          }}
                          className="relative flex cursor-pointer select-none items-center gap-3.5 rounded-xl px-3 py-2.5"
                        >
                          <OptionIcon cmd={cmd} active={on} />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-[14.5px] font-medium transition-colors duration-200 ${on ? 'text-white' : 'text-soft'}`}>
                              <Highlight text={cmd.title} idx={r.titleIdx} />
                            </span>
                            <span className={`mt-0.5 block truncate text-[12.5px] ${isCopied ? 'text-neon' : 'text-muted'}`}>
                              {isCopied ? 'Copied to clipboard' : <Highlight text={cmd.sub} idx={r.subIdx} />}
                            </span>
                          </span>
                          {cmd.current && (
                            <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-neon/30 bg-neon/[0.08] px-2 py-0.5 text-[10.5px] font-medium text-neon sm:inline-flex">
                              <span className="h-1.5 w-1.5 rounded-full bg-neon" />
                              Now
                            </span>
                          )}
                          <span
                            className={`hidden shrink-0 items-center gap-1.5 text-[11.5px] transition-opacity duration-200 sm:inline-flex ${
                              on || here ? 'opacity-100' : 'opacity-0'
                            } ${here ? 'text-neon' : 'text-muted'}`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-neon" />
                                <span className="text-neon">Copied</span>
                              </>
                            ) : (
                              <>
                                {trailingHint(cmd, here)}
                                {!here && (cmd.kind === 'link' ? <ArrowUpRight className="h-3.5 w-3.5" /> : <CornerDownLeft className="h-3.5 w-3.5" />)}
                              </>
                            )}
                          </span>
                          {isCopied && <Check className="h-4 w-4 shrink-0 text-neon sm:hidden" />}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>

              {!terminal && flat.length === 0 && (
                <div role="status" className="px-4 py-10 text-center font-mono text-[13px] leading-relaxed">
                  <p className="text-soft">
                    <span className="text-neon">sa:</span> command not found: <span className="break-all text-white">{query.trim()}</span>
                  </p>
                  <p className="mt-2 text-muted">
                    Type <button type="button" onClick={() => setQuery('help')} className="text-neon underline decoration-neon/40 underline-offset-4">help</button> to see what you can do.
                  </p>
                </div>
              )}
            </div>

            {/* ── Preview (large screens) ── */}
            <aside data-pal-aside aria-hidden="true" className="hidden border-l border-white/[0.07] bg-white/[0.015] p-5 lg:block">
              <Preview cmd={current} copied={copied} reduced={reduced} query={query} />
            </aside>
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center justify-between gap-4 border-t border-white/[0.07] bg-black/20 px-4 py-2.5 text-[11.5px] text-muted sm:px-5">
            <div className="hidden items-center gap-4 pointer-fine:flex">
              <span className="flex items-center gap-1.5">
                <Kbd>
                  <ArrowUp className="h-3 w-3" aria-label="Up" />
                </Kbd>
                <Kbd>
                  <ArrowDown className="h-3 w-3" aria-label="Down" />
                </Kbd>
                <span className="ml-0.5">navigate</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd>
                  <CornerDownLeft className="h-3 w-3" aria-label="Enter" />
                </Kbd>
                <span className="ml-0.5">open</span>
              </span>
              <span className="hidden items-center gap-1.5 sm:flex">
                <Kbd>esc</Kbd>
                <span className="ml-0.5">close</span>
              </span>
            </div>
            <span className="flex items-center gap-2 pointer-fine:hidden">
              <Search className="h-3.5 w-3.5" />
              Tap a result to open
            </span>
            <span className="font-mono">
              type <span className="text-neon">help</span>
            </span>
          </div>

          <p className="sr-only" aria-live="polite">
            {copied ? 'Email copied to clipboard' : ''}
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Root: shortcuts + open state ────────────────────────────────────────────
const isTypingTarget = (el) =>
  !!el &&
  (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!el.closest?.('[contenteditable="true"]'))

export default function CommandPalette() {
  const [state, setState] = useState(null) // null | { opener }
  const closeRef = useRef(null)
  const pending = useRef(null)
  const { go } = usePageTransition()
  const { pathname } = useLocation()

  const open = useCallback((opener) => {
    // Not while the intro covers the page
    if (document.querySelector('[data-preloader]')) return
    setState((cur) => cur ?? { opener: opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null) })
  }, [])

  useEffect(() => {
    openPalette = open
    return () => {
      if (openPalette === open) openPalette = null
    }
  }, [open])

  // Global shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented) return
      const k = e.key?.toLowerCase()
      if (k === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        if (closeRef.current) closeRef.current()
        else open()
        return
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !closeRef.current && !isTypingTarget(e.target)) {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // A route change from outside (browser back/forward) closes the palette
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    closeRef.current?.()
  }, [pathname])

  const onClosed = useCallback((after) => {
    pending.current = after ?? null
    setState(null)
  }, [])

  // Run the chosen command once the dialog has gone (scroll unlocked, focus restored)
  useEffect(() => {
    if (state || !pending.current) return
    const after = pending.current
    pending.current = null
    const cmd = after()
    if (!cmd || typeof cmd !== 'object') return
    if (cmd.kind === 'section') {
      if (document.getElementById(cmd.target)) scrollToTarget(cmd.target)
      else go(`/#${cmd.target}`)
    } else if (cmd.kind === 'top') {
      scrollToTarget(0)
    } else if (cmd.to) {
      go(cmd.to)
    }
  }, [state, go])

  if (!state) return null
  return <PaletteDialog opener={state.opener} closeRef={closeRef} onClosed={onClosed} />
}
