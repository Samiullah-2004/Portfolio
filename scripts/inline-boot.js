/**
 * Vite plugin for a quick opening. It
 *   - writes src/boot/blueprint.js and the lines it draws (src/stage/plan.js) straight into the page,
 *     right after #boot, so the drawing starts without waiting for a single file, and
 *   - asks the browser to fetch the 3D engine together with the app, instead of after it.
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { minifySync } from 'vite'

const FILE = 'src/boot/blueprint.js'
const PLAN = path.resolve('src/stage/plan.js')
const MARK = '<!-- boot-drawing -->'

export default function inlineBoot() {
  let build
  return [
    {
      name: 'inline-boot',
      configResolved(c) {
        build = c.command === 'build'
      },
      transformIndexHtml: {
        order: 'pre',
        async handler(html) {
          if (!html.includes(MARK)) throw new Error(`inline-boot: index.html has no ${MARK}`)
          let code = fs.readFileSync(FILE, 'utf8')
          if (build) {
            const small = minifySync(FILE, code)
            if (small.errors?.length) throw new Error(`inline-boot: ${small.errors[0].message}`)
            code = small.code
          }
          // read again whenever the plan has changed
          const { drawingData } = await import(/* @vite-ignore */ `${pathToFileURL(PLAN)}?${fs.statSync(PLAN).mtimeMs}`)
          code = `{const PLAN=${JSON.stringify(drawingData())};${code}}`
          if (code.includes('</script')) throw new Error('inline-boot: the drawing would close its own script tag')
          return html.replace(MARK, () => `<script>${code}</script>`)
        },
      },
    },
    {
      name: 'preload-engine',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(_, { bundle }) {
          const engine = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && f.facadeModuleId?.endsWith('/stage/index.js'))
          if (!engine) throw new Error('preload-engine: no engine chunk in the build')
          return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${engine.fileName}` }, injectTo: 'head' }]
        },
      },
    },
  ]
}
