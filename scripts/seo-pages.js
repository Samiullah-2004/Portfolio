/**
 * Vite build plugin: gives every route its own complete HTML file, plus the sitemap.
 *
 * The site is a single-page app, so without this every URL is served the same almost empty
 * index.html. Search engines and link previews that don't run JavaScript would see nothing but
 * the home page's <head>. After the build this writes dist/<route>.html (served at /<route>
 * thanks to `cleanUrls` in vercel.json) with
 *   - the right title, description, canonical and Open Graph tags, with the page's own share picture
 *     from public/share/<route>.jpg (1200x630, under 300 KB so WhatsApp shows it) or home.jpg,
 *   - schema.org data that ties every page to one person, and
 *   - the page's real text and links inside #root, which React replaces when it starts.
 * Everything comes from src/data, so adding a project there is enough.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`
const a = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`

async function loadData(root) {
  const server = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  try {
    const load = (file) => server.ssrLoadModule(`/src/data/${file}.js`)
    const [site, projects, experience, education, skills] = await Promise.all(['site', 'projects', 'experience', 'education', 'skills'].map(load))
    return { ...site, ...projects, ...experience, ...education, ...skills }
  } finally {
    await server.close()
  }
}

export function buildRoutes(d) {
  const { site, socials, projects, experiences, education, certifications, openSource, skillCategories } = d
  const url = site.url.replace(/\/+$/, '')
  const me = `${url}/#person`
  const person = {
    '@type': 'Person',
    '@id': me,
    name: site.fullName,
    givenName: 'Samiullah',
    familyName: 'Akram',
    alternateName: site.name,
    jobTitle: site.role,
    description: `${site.name} is a full-stack developer in Lahore, Pakistan who builds AI products, real-time apps and payment systems.`,
    url: `${url}/`,
    image: `${url}/share/home.jpg`,
    email: `mailto:${site.email}`,
    address: { '@type': 'PostalAddress', addressLocality: 'Lahore', addressCountry: 'PK' },
    worksFor: { '@type': 'Organization', name: site.current.company },
    affiliation: { '@type': 'CollegeOrUniversity', name: education.school },
    knowsAbout: ['Full-stack web development', 'React', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'Retrieval-augmented generation', 'WebRTC', 'Payment integration'],
    sameAs: socials.map((s) => s.href),
  }
  const website = { '@type': 'WebSite', '@id': `${url}/#website`, url: `${url}/`, name: site.name, alternateName: [site.fullName, `${site.fullName} portfolio`], inLanguage: 'en', author: { '@id': me }, publisher: { '@id': me } }
  const crumbs = (name, p) => ({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: site.name, item: `${url}/` },
      { '@type': 'ListItem', position: 2, name, item: url + p },
    ],
  })
  const nav = `<nav>${[['/', site.name], ['/all-projects', 'All projects'], ['/#about-me', 'About'], ['/#contact', 'Contact']].map(([h, t]) => a(h, t)).join(' ')}</nav>`
  const contact = `<footer><h2>Contact ${esc(site.name)}</h2>${list([a(d.whatsappLink(), `WhatsApp ${site.phone}`), a(`mailto:${site.email}`, site.email), ...socials.map((s) => a(s.href, `${site.name} on ${s.label}`))])}</footer>`

  const home = {
    path: '/',
    priority: '1.0',
    title: `${site.name}, Full-Stack Developer in Lahore, Pakistan`,
    description: `${site.name} turns ideas into live web products: AI features, real-time apps and payments. Full-stack developer in Lahore, Pakistan, open to freelance work.`,
    graph: [
      person,
      website,
      { '@type': 'ProfilePage', '@id': `${url}/#page`, url: `${url}/`, name: site.name, isPartOf: { '@id': `${url}/#website` }, mainEntity: { '@id': me } },
    ],
    body: `<h1>${esc(site.name)}</h1><p>I turn ideas into live web products. Design, code, payments and AI features, all handled by one full-stack developer in Lahore, Pakistan.</p>
<h2>Products I've built</h2>${list(projects.map((p) => `${a(`/${p.slug}`, p.title)}: ${esc(p.subtitle)}`))}
<h2>Experience</h2>${list(experiences.map((e) => `${a(`/${e.slug}`, e.company)}, ${esc(e.role)}, ${esc(e.period)}. ${esc(e.summary)}`))}
<h2>What I build with</h2>${skillCategories.map((c) => `<h3>${esc(c.label)}</h3><p>${esc(c.items.map((i) => i.name).join(', '))}</p>`).join('')}
<h2>Education and certificates</h2><p>${esc(education.degree)}, ${esc(education.school)}, ${esc(education.period)}, CGPA ${esc(education.cgpa)}</p>${list(certifications.map((c) => `${esc(c.title)}, ${esc(c.issuer)}`))}
<h2>${esc(openSource.title)}</h2><p>${esc(openSource.text)} ${a(openSource.href, 'See the pull request')}</p>`,
  }

  const all = {
    path: '/all-projects',
    priority: '0.8',
    title: `All projects by ${site.name}`,
    description: `Every project ${site.name} has built: ${projects.slice(0, 5).map((p) => p.title).join(', ')} and ${projects.length - 5} more.`,
    graph: [person, website, { '@type': 'CollectionPage', url: `${url}/all-projects`, name: `All projects by ${site.name}`, about: { '@id': me } }, crumbs('All projects', '/all-projects')],
    body: `<h1>All projects by ${esc(site.name)}</h1>${list(projects.map((p) => `${a(`/${p.slug}`, p.title)}: ${esc(p.subtitle)}. ${esc(p.tags.join(', '))}`))}`,
  }

  const detail = (e, name, sub, groups) =>
    `<h1>${esc(name)}</h1><p>${esc(sub)}</p>${e.about.map((p) => `<p>${esc(p)}</p>`).join('')}${groups.map((g) => `${g.title ? `<h2>${esc(g.title)}</h2>` : ''}${g.items.map((i) => `<h3>${esc(i.title)}</h3><p>${esc(i.desc)}</p>`).join('')}`).join('')}<h2>Built with</h2><p>${esc(e.stack.join(', '))}</p>${[e.live, e.repo, e.link].filter(Boolean).map((h) => `<p>${a(h, h)}</p>`).join('')}`

  const works = projects.map((p) => ({
    path: `/${p.slug}`,
    priority: '0.7',
    title: `${p.title} by ${site.name}`,
    description: `${p.title}: ${p.subtitle}. Built by ${site.name}, ${p.role.toLowerCase()}, with ${p.tags.slice(0, 4).join(', ')}.`,
    graph: [
      person,
      website,
      {
        '@type': 'CreativeWork',
        name: p.title,
        headline: p.subtitle,
        description: p.about[0],
        url: `${url}/${p.slug}`,
        dateCreated: p.year,
        keywords: p.tags.join(', '),
        // V2 of SmokeScreen is client work built with the lead developer, hence contributor
        [p.type === 'Client project' ? 'contributor' : 'creator']: { '@id': me },
        ...(p.live || p.repo ? { sameAs: [p.live, p.repo].filter(Boolean) } : {}),
      },
      crumbs(p.title, `/${p.slug}`),
    ],
    body: detail(p, p.title, `${p.subtitle}. ${p.role}, ${p.year}.`, [{ title: p.featuresTitle ?? 'Key features', items: p.features }]),
  }))

  const jobs = experiences.map((e) => ({
    path: `/${e.slug}`,
    priority: '0.6',
    title: `${site.name} at ${e.company}`,
    description: `${site.name}, ${e.role} at ${e.company} (${e.period}). ${e.summary}`,
    graph: [person, website, { '@type': 'WebPage', url: `${url}/${e.slug}`, name: `${site.name} at ${e.company}`, about: { '@id': me } }, crumbs(e.company, `/${e.slug}`)],
    body: detail(e, e.company, `${e.role}, ${e.period}`, e.groups),
  }))

  return { url, routes: [home, all, ...works, ...jobs].map((r) => ({ ...r, body: `${nav}<main>${r.body}</main>${contact}` })) }
}

const setMeta = (html, attr, key, value) => {
  const re = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`, 's')
  if (!re.test(html)) throw new Error(`seo-pages: index.html has no ${key}`)
  return html.replace(re, (_, x, y) => x + esc(value) + y)
}

export function renderRoute(template, siteUrl, route, image = 'home') {
  const url = siteUrl + route.path
  let html = template.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(route.title)}</title>`)
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (_, x, y) => x + url + y)
  html = setMeta(html, 'property', 'og:url', url)
  html = setMeta(html, 'property', 'og:title', route.title)
  html = setMeta(html, 'name', 'twitter:title', route.title)
  html = setMeta(html, 'property', 'og:image', `${siteUrl}/share/${image}.jpg`)
  html = setMeta(html, 'name', 'twitter:image', `${siteUrl}/share/${image}.jpg`)
  if (image !== 'home') html = setMeta(html, 'property', 'og:image:alt', route.title)
  for (const [attr, key] of [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']]) html = setMeta(html, attr, key, route.description)
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': route.graph }).replace(/</g, '\\u003c')
  html = html.replace('</head>', () => `  <script type="application/ld+json">${data}</script>\n  </head>`)
  html = html.replace('<div id="root"></div>', () => `<div id="root">${route.body}</div>`)
  if (!html.includes(`href="${url}"`) || !html.includes('<div id="root"><nav>')) throw new Error(`seo-pages: ${route.path} was not filled in`)
  return html
}

export default function seoPages() {
  let config
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(c) {
      config = c
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const { url, routes } = buildRoutes(await loadData(config.root))
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      // Unknown addresses are rewritten to "/", so index.html is the home page
      for (const route of routes) {
        const own = route.path.slice(1)
        const image = own && fs.existsSync(path.join(outDir, 'share', `${own}.jpg`)) ? own : 'home'
        fs.writeFileSync(path.join(outDir, `${own || 'index'}.html`), renderRoute(template, url, route, image))
      }
      const today = new Date().toISOString().slice(0, 10)
      fs.writeFileSync(
        path.join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
          .map((r) => `  <url>\n    <loc>${url}${r.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${r.priority}</priority>\n  </url>`)
          .join('\n')}\n</urlset>\n`
      )
      this.info?.(`seo-pages: ${routes.length} pages + sitemap`)
    },
  }
}
