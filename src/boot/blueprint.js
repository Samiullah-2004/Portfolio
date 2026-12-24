// The opening drawing: a blueprint of the reactor, drawn from a spark in its centre while the site
// loads. The machine that then assembles in 3D (src/stage/opening.js) stands exactly on these lines:
// both come from src/stage/plan.js. If there is no 3D, this drawing fills with metal and light and
// opens by itself.
//
// scripts/inline-boot.js puts this file and the plan (PLAN) into index.html, so it starts before
// anything else has loaded. It draws in a thread of its own: building the 3D can't make it stutter.
/* global PLAN */

;(() => {
  /** The draughtsman. Runs inside a worker, so everything it needs is in here. */
  function artist(plan, tell) {
    const clamp = (v) => Math.min(1, Math.max(0, v))
    const span = (t, a, b) => clamp((t - a) / (b - a))
    const soft = (t) => t * t * (3 - 2 * t)
    const out = (t) => 1 - (1 - t) ** 3
    const next = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16)
    const LOOKS = {
      night: { ground: '#08090b', line: '186,232,250', head: '#eafaff', glow: '110,214,255' },
      day: { ground: '#ecf1f4', line: '10,38,56', head: '#005c80', glow: '0,122,172' },
    }
    // light to dark, for the filled drawing
    const METAL = [null, ['#e4eaee', '#87919a'], ['#a9b3bb', '#5a646d'], ['#69747e', '#333b43'], ['#252b31', '#14181c'], ['#d2a45c', '#7d5b2a']]

    // every stroke knows when it is drawn: from the centre outwards, one group after another
    const TURN = [[0, 0.34], [0.1, 0.34], [0.18, 0.5], [0.32, 0.68], [0.46, 0.8], [0.52, 0.86], [0.6, 0.93], [0.68, 1], [0.74, 1]]
    const strokes = []
    const add = (p, z, g, w, closed = true) => {
      const pts = closed ? [...p, p[0]] : p
      const at = [0]
      for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
      const mx = p.reduce((s, q) => s + q[0], 0) / p.length
      const my = p.reduce((s, q) => s + q[1], 0) / p.length
      const [a, b] = TURN[g]
      const far = Math.min(1, Math.hypot(mx, my) / 1.1)
      const from = a + (b - a) * far * 0.45
      strokes.push({ pts, at, z, w, from, to: from + (b - a) * 0.55 })
    }
    const flip = (p) => p.map(([x, y]) => [-x, y])
    const circle = (r, from = -Math.PI / 2, n = 72) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(from + (i / n) * Math.PI * 2) * r, plan.mid + Math.sin(from + (i / n) * Math.PI * 2) * r])
    // construction: axes through the centre and the circles everything is measured from
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6
      add([[0, plan.mid], [Math.cos(a) * 1.22, plan.mid + Math.sin(a) * 1.22]], 0, 0, -1, false)
    }
    ;[0.262, 0.525, 1.1].forEach((r) => add(circle(r), 0, 0, -1, false))
    plan.lines.forEach((l) => {
      add(l.p, l.z, l.g, l.w)
      if (l.m) add(flip(l.p), l.z, l.g, l.w)
    })
    const panes = plan.panes.flatMap((p) => (p.m ? [p, { ...p, p: flip(p.p) }] : [p]))
    const fills = plan.lines.flatMap((l) => (l.m ? [l, { ...l, p: flip(l.p) }] : [l])).sort((a, b) => a.o - b.o)

    let canvas, ctx, look
    let W = 1, H = 1, D = 1
    let S = 1, X = 0, Y = 0, far = 8 // size of the reactor in pixels, its place, the camera's distance
    let load = 0.3
    let pen = 0 // 0..1 how much is drawn
    let wait = 0
    let hurry = false, still = false, paint = false, leave = false, halt = false
    let P = 0, A = 0 // seconds of filling, of opening
    let last = 0
    let running = false
    const told = {}
    const once = (name) => {
      if (told[name]) return
      told[name] = true
      tell(name)
    }
    // the same lens as the 3D, so the two lie on top of each other to the pixel
    const px = (x, z, zoom) => X + (x * S * zoom * far) / (far - z)
    const py = (y, z, zoom) => Y - (y * S * zoom * far) / (far - z)
    const trace = (p, z, zoom) => {
      p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](px(x, z, zoom), py(y, z, zoom)))
    }

    const ink = (zoom, strength, time) => {
      const hair = Math.max(1, D * 0.65)
      const heads = []
      const alpha = look === LOOKS.day ? { '-1': 0.34, 0: 0.72, 1: 0.95, 2: 1 } : { '-1': 0.2, 0: 0.42, 1: 0.66, 2: 1 }
      for (const w of [-1, 0, 1, 2]) {
        ctx.beginPath()
        for (const s of strokes) {
          if (s.w !== w) continue
          const k = soft(span(pen, s.from, s.to))
          if (k <= 0) continue
          const end = k * s.at[s.at.length - 1]
          ctx.moveTo(px(s.pts[0][0], s.z, zoom), py(s.pts[0][1], s.z, zoom))
          for (let i = 1; i < s.pts.length; i++) {
            const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i]
            if (s.at[i] <= end) ctx.lineTo(px(bx, s.z, zoom), py(by, s.z, zoom))
            else {
              const f = (end - s.at[i - 1]) / (s.at[i] - s.at[i - 1])
              const x = px(ax + (bx - ax) * f, s.z, zoom), y = py(ay + (by - ay) * f, s.z, zoom)
              ctx.lineTo(x, y)
              if (w >= 0) heads.push([x, y, w])
              break
            }
          }
        }
        ctx.lineWidth = hair
        ctx.strokeStyle = `rgba(${look.line},${alpha[w] * strength})`
        ctx.stroke()
        // still loading: a ring of light runs out along the lines, again and again
        if (w >= 0 && pen > 0.6 && pen < 1) {
          const m = py(plan.mid, 0, zoom)
          const at = ((time * 0.75) % 1) * 0.9
          const g = ctx.createRadialGradient(X, m, 0, X, m, S * 1.35)
          g.addColorStop(at, `rgba(${look.glow},0)`)
          g.addColorStop(at + 0.07, `rgba(${look.glow},${0.95 * (1 - at)})`)
          g.addColorStop(at + 0.1, `rgba(${look.glow},0)`)
          ctx.strokeStyle = g
          ctx.lineWidth = hair * 1.6
          ctx.stroke()
        }
      }
      // the points of the pens
      ctx.fillStyle = look.head
      for (const [x, y, w] of heads) {
        const r = (w === 2 ? 1.9 : 1.2) * D
        ctx.globalAlpha = strength
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 7)
        ctx.fill()
      }
      // the spark it all starts from, and its breath while the site loads
      const g = 1 - span(pen, 0, 0.5) * 0.55 + Math.sin(time * 5) * 0.12 * (pen >= 0.6 ? 1 : 0.3)
      const r = S * (0.1 + 0.16 * span(pen, 0, 0.4)) * g
      const m = py(plan.mid, 0, zoom)
      const c = ctx.createRadialGradient(X, m, 0, X, m, r)
      c.addColorStop(0, `rgba(${look.glow},0.85)`)
      c.addColorStop(0.18, `rgba(${look.glow},0.28)`)
      c.addColorStop(1, `rgba(${look.glow},0)`)
      ctx.globalAlpha = strength * (1 - span(pen, 0.92, 1)) // out before the 3D takes over
      ctx.fillStyle = c
      ctx.fillRect(X - r, m - r, r * 2, r * 2)
      ctx.globalAlpha = 1
    }

    /** Without 3D: the drawing becomes metal, lights up, and its triangle is the way in. */
    const metal = (zoom, time) => {
      for (const f of fills) {
        const k = out(span(P, 0.05 + (f.o / 9) * 0.55, 0.45 + (f.o / 9) * 0.55))
        if (k <= 0) continue
        if (f.o >= 5 && !metal.lit) {
          metal.lit = true
          glow(zoom, time)
        }
        const ys = f.p.map((q) => q[1]), xs = f.p.map((q) => q[0])
        const g = ctx.createLinearGradient(px(Math.min(...xs), f.z, zoom), py(Math.max(...ys), f.z, zoom), px(Math.max(...xs), f.z, zoom), py(Math.min(...ys), f.z, zoom))
        g.addColorStop(0, METAL[f.f][0])
        g.addColorStop(1, METAL[f.f][1])
        ctx.globalAlpha = k
        ctx.beginPath()
        trace(f.p, f.z, zoom)
        ctx.closePath()
        ctx.fillStyle = g
        ctx.fill()
        ctx.lineWidth = Math.max(1, S * 0.006)
        ctx.strokeStyle = f.f === 4 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.4)'
        ctx.stroke()
      }
      metal.lit = false
      ctx.globalAlpha = 1
    }
    const glow = (zoom) => {
      for (const p of panes) {
        const on = span(P, 0.75 + p.o * 0.1, 0.85 + p.o * 0.1) * (P > 1.3 ? 1 : 0.6)
        ctx.beginPath()
        trace(p.p, 0, zoom)
        ctx.closePath()
        ctx.globalAlpha = out(span(P, 0.1, 0.5))
        ctx.fillStyle = '#0a1a20'
        ctx.fill()
        if (on <= 0) continue
        const m = py(plan.mid, 0, zoom)
        const g = ctx.createRadialGradient(X, m, 0, X, m, S * zoom * 0.95)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(0.28, '#d8f7ff')
        g.addColorStop(0.62, '#5fd8ff')
        g.addColorStop(1, '#138fc4')
        ctx.globalAlpha = on
        ctx.fillStyle = g
        ctx.fill()
      }
    }

    const draw = (time = 0) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = look.ground
      ctx.fillRect(0, 0, W * D, H * D)
      const a = clamp(A / 0.85)
      const dive = 1 + a * a * a * 9
      ink(dive, 1 - span(P, 0.3, 0.9) * 0.75, time)
      if (P > 0) metal(dive, time)
      if (P > 1.2) {
        const r = Math.max(W, H) * D * (0.5 + a)
        const m = py(plan.mid, 0, dive)
        const g = ctx.createRadialGradient(X, m, 0, X, m, r)
        const k = out(span(P, 1.2, 1.45)) * (0.3 + a * 0.5)
        g.addColorStop(0, `rgba(190,240,255,${k})`)
        g.addColorStop(0.3, `rgba(90,205,255,${k * 0.35})`)
        g.addColorStop(1, 'rgba(90,205,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W * D, H * D)
      }
      if (a > 0) {
        // the page is behind the triangle
        const k = a * a * a * 9 * 1.6
        ctx.beginPath()
        trace(plan.tri.map(([x, y]) => [x * k * 0.7, plan.mid + (y - plan.mid) * k * 0.7]), 0, 1)
        ctx.closePath()
        ctx.lineWidth = (3 + a * 26) * D
        ctx.strokeStyle = '#eafaff'
        ctx.stroke()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = '#000'
        ctx.fill()
      }
    }

    const frame = (now) => {
      if (halt) return
      const dt = Math.min(0.08, (now - last) / 1000 || 0.016)
      last = now
      const speed = hurry ? 3.4 : 1
      // the pen keeps pace with what has really arrived; the last lines wait for all of it
      const gate = load >= 1 ? 1 : 0.52 + load * 0.4
      wait += dt
      if (pen < gate) pen = Math.min(gate, pen + dt * speed * (load >= 1 ? 3 : 1.5))
      else if (pen < 0.97) pen += (0.97 - pen) * dt * 0.3 // still loading: never stand quite still
      if (pen >= 1) once('drawn')
      if (paint && pen >= 1) {
        P += dt * speed
        if (P >= 1.75) once('painted')
        if (leave) A += dt * speed
      }
      draw(wait)
      if (A >= 0.9) {
        running = false
        once('gone')
        return
      }
      next(frame)
    }
    const start = () => {
      if (running) return
      running = true
      last = performance.now()
      next(frame)
    }

    return (m) => {
      if (m.canvas) {
        canvas = m.canvas
        // In the worker the lines are painted by the worker itself, not by the graphics chip: on a weak
        // chip unfinished pictures would pile up there, and the 3D would have to wait behind them all.
        ctx = canvas.getContext('2d', { willReadFrequently: typeof document === 'undefined' })
        still = m.still
      }
      if (m.look) look = LOOKS[m.look]
      if (m.w) {
        W = m.w
        H = m.h
        D = m.d
        canvas.width = Math.round(W * D)
        canvas.height = Math.round(H * D)
        const s = Math.min(W * 0.4, H * 0.315) // the same as placing() in src/stage/plan.js
        S = s * D
        X = (W * D) / 2
        Y = H * D * 0.465
        far = H / 2 / s / Math.tan((plan.lens * Math.PI) / 360)
      }
      if (m.load) load = Math.max(load, m.load)
      if (m.hurry) hurry = true
      if (m.leave) leave = true
      if (m.paint) paint = true
      if (m.stop) halt = true // the 3D has taken over: nothing more to draw
      if (halt) return
      if (still) {
        pen = 1
        draw()
      } else start()
    }
  }

  const boot = document.getElementById('boot')
  let canvas = boot.querySelector('canvas')
  const heard = {}
  const waiting = {}
  const hear = (name) => {
    heard[name] = true
    ;(waiting[name] ?? []).forEach((go) => go())
  }
  const saved = (key) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight, d: Math.min(window.devicePixelRatio || 1, 2) })

  const past = [] // kept, so a stand-in can catch up
  let worker = null
  let send = null
  const say = (m) => {
    past.push(m)
    send?.(m)
  }
  const begin = (surface, carry) => {
    const first = { canvas: surface, look: document.documentElement.dataset.theme === 'day' ? 'day' : 'night', still: saved('sa-motion') === 'reduced', ...size() }
    send = (m) => carry(m)
    send(first)
    past.forEach(send)
  }
  // Browsers that can't draw in a worker: the same draughtsman, on the page itself
  let standIn = false
  const here = () => {
    if (standIn) return
    standIn = true
    worker?.terminate()
    worker = null
    if (send) {
      const fresh = canvas.cloneNode()
      canvas.replaceWith(fresh)
      canvas = fresh
    }
    begin(canvas, artist(PLAN, hear))
  }
  try {
    const code = URL.createObjectURL(new Blob([`const a=(${artist})(${JSON.stringify(PLAN)},(m)=>postMessage(m));onmessage=(e)=>a(e.data);postMessage('ready')`], { type: 'text/javascript' }))
    worker = new Worker(code)
    worker.onmessage = (e) => hear(e.data)
    worker.onerror = here
    const surface = canvas.transferControlToOffscreen()
    begin(surface, (m) => worker.postMessage(m, m.canvas ? [m.canvas] : []))
    setTimeout(() => heard.ready || here(), 1500)
  } catch {
    here()
  }

  const onResize = () => say(size())
  window.addEventListener('resize', onResize)

  // somebody in a hurry before the app has started: remember it
  const rush = () => {
    window.__boot.hurried = true
    say({ hurry: true })
  }
  const signs = ['pointerdown', 'keydown', 'wheel', 'touchmove']
  signs.forEach((e) => window.addEventListener(e, rush, { once: true, passive: true }))

  // How the app talks to it (src/lib/intro.js)
  window.__boot = {
    say,
    hurried: false,
    /** Resolves when the draughtsman reports `name`, or after `ms` whatever happens. */
    when: (name, ms) =>
      new Promise((go) => {
        if (heard[name]) return go()
        ;(waiting[name] ??= []).push(go)
        setTimeout(go, ms)
      }),
    end() {
      window.removeEventListener('resize', onResize)
      signs.forEach((e) => window.removeEventListener(e, rush))
      heard.ready = true
      worker?.terminate()
      boot.remove()
    },
  }
})()
