// What the theatre shows, in order. Shared by the page (sections/Work.jsx) and the 3D set
// (acts/work.js), so both always agree. No three.js in here.

import { featuredProjects, projects } from '../data/projects'

const [lead, ...others] = featuredProjects
/** Up to three more screenshots of the same project, the closest relatives of `main` first. */
const beside = (project, main, near = []) =>
  [...near.map((i) => project.images[i]), ...project.images].filter((src, i, all) => src !== main && all.indexOf(src) === i).slice(0, 3)

const step = (project, chapter, image, near) => ({ project, chapter, image, beside: beside(project, image, near) })

// SmokeScreen opens the section and gets a step for each of its chapters; the others get one each
export const steps = [
  step(lead, null, lead.images[0], lead.spotlight.chapters[0].images),
  ...lead.spotlight.chapters.slice(1).map((c) => step(lead, c, lead.images[c.images[0]], c.images)),
  ...others.map((p) => step(p, null, p.images[0])),
]

/** The projects of the small wall after the theatre */
export const rest = projects.filter((p) => !p.featured)
/** The "step" in which the screen folds into that wall */
export const WALL = steps.length
