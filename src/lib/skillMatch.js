// Links the "My Stack" skills to the projects that use them.
//
// Project stacks are written by hand, so the same technology appears under different names
// ("React.js" / "React", "NextAuth.js v5" / "NextAuth.js", "Groq (Llama 3.3)" / "Groq").
// Every label is turned into a small set of normalised keys, and a skill matches a project
// when any key of the skill equals any key of one of the project's `stack` / `tags` entries.

// Extra keys for skills whose common short form isn't derivable from the label itself.
// Keys are already normalised (see `norm`).
const ALIASES = {
  tailwindcss: ['tailwind'],
  jwtauth: ['jwt'],
  prismaorm: ['prisma'],
  redux: ['reduxtoolkit'],
  html5: ['html'],
  css3: ['css'],
  googlegemini: ['gemini', 'geminiai'],
  oauth: ['googleoauth', 'githuboauth'],
  restapis: ['restapi', 'rest'],
  apolloserver: ['apolloserverv5'],
  aws: ['awsec2', 'awsecs', 'awsecr'],
  ragpipelines: ['rag'],
}

/** "NextAuth.js v5" → "nextauth", "Socket.IO" → "socketio", "AWS EC2" → "awsec2". */
export const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/\s+v\d+(\.\d+)*$/, '') // trailing version: "Apollo Server v5"
    .replace(/\.js\b/g, '') // "React.js", "Express.js"
    .replace(/[^a-z0-9]/g, '') // dots, spaces, hyphens, slashes, brackets

/** All the keys a label can be known by: the whole label plus the parts outside / inside brackets. */
const known = new Map() // the same labels are asked for hundreds of times
export function keysOf(label) {
  if (!known.has(label)) known.set(label, readKeys(label))
  return known.get(label)
}

function readKeys(label) {
  const keys = new Set([norm(label)])
  const m = String(label).match(/^(.*?)\s*\((.*)\)\s*$/)
  if (m) {
    keys.add(norm(m[1])) // "Supabase (PostgreSQL)" → supabase
    m[2].split(/[,/]/).forEach((part) => keys.add(norm(part))) // … and postgresql
  }
  for (const k of [...keys]) (ALIASES[k] ?? []).forEach((a) => keys.add(a))
  keys.delete('')
  return keys
}

const matches = (skillKeys, label) => {
  for (const k of keysOf(label)) if (skillKeys.has(k)) return true
  return false
}

/** Projects (in their original order) whose stack or tags mention the skill. */
export function projectsUsing(skillName, projects) {
  const skillKeys = keysOf(skillName)
  return projects.filter((p) => [...(p.stack ?? []), ...(p.tags ?? [])].some((label) => matches(skillKeys, label)))
}

/**
 * Build the explorer's index once: every skill with its category and projects, and for each
 * skill the other skills it most often ships alongside (shared projects, most first).
 */
export function buildSkillIndex(categories, projects) {
  const skills = categories.flatMap((cat) =>
    cat.items.map((item) => ({
      ...item,
      id: norm(item.name),
      category: cat.label,
      projects: projectsUsing(item.name, projects),
    }))
  )
  const bySlug = new Map()
  skills.forEach((s) => s.projects.forEach((p) => bySlug.set(p.slug, [...(bySlug.get(p.slug) ?? []), s])))

  skills.forEach((s) => {
    const shared = new Map()
    s.projects.forEach((p) =>
      bySlug.get(p.slug).forEach((other) => {
        if (other.id !== s.id) shared.set(other.id, { skill: other, n: (shared.get(other.id)?.n ?? 0) + 1 })
      })
    )
    s.related = new Set(shared.keys())
    s.pairs = [...shared.values()]
      .sort((a, b) => b.n - a.n || b.skill.projects.length - a.skill.projects.length)
      .slice(0, 6)
      .map((x) => x.skill.id)
  })
  return skills
}
