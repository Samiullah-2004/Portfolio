// Every tool with its layer and the tools it is most used with. Shared by the page
// (sections/Stack.jsx) and the 3D set (acts/stack.js). No three.js in here.

import { projects } from '../data/projects'
import { skillCategories, skillLayers } from '../data/skills'
import { buildSkillIndex } from '../lib/skillMatch'

const skills = buildSkillIndex(skillCategories, projects)
const byId = new Map(skills.map((s) => [s.id, s]))
export const skillOf = new Map(skills.map((s) => [s.name, s]))

/** In page order: { name, layer, item } */
export const tools = skillLayers.flatMap((l, layer) => l.categories.flatMap((c) => c.items.map((item) => ({ name: item.name, layer, item }))))
export const indexOf = new Map(tools.map((t, i) => [t.name, i]))
/** Names of the tools most often used together with this one */
export const pairsOf = (name) => skillOf.get(name).pairs.map((id) => byId.get(id).name)
export const layerCount = skillLayers.length
