// The opening drawing: a craftsman's star, made the way tilework patterns really are. A compass
// swings a circle, eight more give the points, two squares join them, and gold is poured into the
// star they leave. Then the view pulls back and that star is one of hundreds, exactly where the 3D
// tiles are about to land (src/lib/intro.js carries on from there).
//
// scripts/inline-boot.js puts this file into index.html, so it starts before anything else has
// loaded. It draws in a thread of its own: building the 3D scene can't make it stutter.

;(() => {
  /** The artist. Runs inside a worker, so everything it needs is in here. `tell(name)` reports back. */
  function artist(tell) {
    const TAU = Math.PI * 2
    // The same star as src/three/shapes.js: one unit from tip to tip
    const R = 0.5
    const r = (R * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8)
    const at = (rad, deg) => [rad * Math.cos((deg * TAU) / 360), rad * Math.sin((deg * TAU) / 360)]
    const ring = (n, from, rad) => Array.from({ length: n }, (_, k) => at(rad(k), from + (k * 360) / n))
    const starPts = ring(16, -90, (k) => (k % 2 ? r : R))
    const squares = [ring(4, -90, () => R), ring(4, -135, () => R)]
    const tips = ring(8, -90, () => R)

    const clamp = (v) => Math.min(1, Math.max(0, v))
    const span = (t, a, b) => clamp((t - a) / (b - a))
    const soft = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
    const out = (t) => 1 - (1 - t) ** 3
    const mix = (a, b, t) => a + (b - a) * t
    const chance = (i) => Math.abs((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1)
    const next = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16)

    const LOOKS = {
      night: { ground: '#0a1033', line: '201,216,244', trace: '#ffbe12', glow: '255,190,18' },
      day: { ground: '#edf1f8', line: '15,66,207', trace: '#0f42cf', glow: '15,66,207' },
    }
    const GLAZE = { lapis: '#1a4fdd', deep: '#0c2c98', turq: '#10a8a2', gold: '#ffbe12' }

    let canvas, ctx, look
    let W = 1
    let H = 1
    let D = 1
    let S0 = 1 // the big star, tip to tip, in pixels
    let pitch = 0 // the same star once it is a tile
    let field = null
    let load = 0.3 // how much of the site has really arrived
    let shown = 0
    let hurry = false
    let still = false
    let paint = false
    let leave = false
    let rest = false
    // Seconds spent in each act: drawing, pouring the gold, pulling back, waiting, glazing, opening
    let T = 0
    let M = 0
    let Z = 0
    let Q = 0
    let P = 0
    let A = 0
    let last = 0
    let running = false
    const PULL = 0.72 // seconds the view takes to pull back
    const told = {}
    const say = (name) => {
      if (!told[name]) tell(name)
      told[name] = true
    }

    const poly = (path, pts, x = 0, y = 0, k = 1) => {
      pts.forEach((p, i) => (i ? path.lineTo(x + p[0] * k, y + p[1] * k) : path.moveTo(x + p[0] * k, y + p[1] * k)))
      path.closePath()
    }
    const star = new Path2D()
    poly(star, starPts)
    const letter = new Path2D('M5 3H11L12 4V6H10V5H6V7H11L12 8V12L11 13H5L4 12V10H6V11H10V9H5L4 8V4Z')

    /** Draw the first part `f` of a closed line; returns where the pen is. */
    const walk = (pts, f) => {
      let pen = pts[0]
      const n = pts.length
      const d = f * n
      ctx.beginPath()
      ctx.moveTo(pen[0], pen[1])
      for (let i = 0; i < d; i++) {
        const a = pts[i % n]
        const b = pts[(i + 1) % n]
        const k = Math.min(1, d - i)
        pen = [mix(a[0], b[0], k), mix(a[1], b[1], k)]
        ctx.lineTo(pen[0], pen[1])
      }
      ctx.stroke()
      return pen
    }

    /** Every star of the finished pattern, in tiles, from the middle of the window. */
    const plan = () => {
      const nx = 2 * Math.ceil(W / pitch / 2 + 0.5)
      const ny = 2 * Math.ceil(H / pitch / 2 + 0.5)
      field = { stars: new Path2D(), circles: new Path2D(), rings: new Path2D(), dots: new Path2D(), lapis: new Path2D(), deep: new Path2D(), turq: new Path2D(), gold: new Path2D() }
      for (let j = 0, n = 0; j < ny; j++)
        for (let i = 0; i < nx; i++, n++) {
          const x = i - (nx - 1) / 2
          const y = j - (ny - 1) / 2
          poly(field.stars, starPts, x, y)
          if (!paint) {
            field.circles.moveTo(x + R, y)
            field.circles.arc(x, y, R, 0, TAU)
            continue
          }
          const v = chance(n)
          const drift = clamp(0.5 + (x / nx) * 0.75 - (y / ny) * 0.65)
          const glaze = v > 0.97 ? 'gold' : v < drift ** 2.2 * 0.9 ? 'turq' : v > 0.8 ? 'deep' : 'lapis'
          poly(field[glaze], starPts, x, y, 0.965)
          if (glaze === 'gold') continue
          poly(field.rings, starPts, x, y, 0.7)
          poly(field.dots, starPts, x, y, 0.3)
        }
    }

    const draw = () => {
      const { ground, line, trace, glow } = LOOKS[look]
      const cx = W / 2
      const cy = H / 2
      const far = Math.hypot(W, H) / 2
      const pull = soft(span(Z, 0, PULL))
      const S = S0 * (pitch ? (pitch / S0) ** pull : 1)
      const X = cx - 0.5 * pitch * pull
      const Y = cy - 0.5 * pitch * pull
      const px = 1 / S
      const pen = (alpha, width, color = `rgb(${line})`) => {
        ctx.globalAlpha = alpha
        ctx.lineWidth = width * px
        ctx.strokeStyle = color
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, W * D, H * D)
      // #boot has this same colour. Painting it here as well hides the name underneath once the
      // view moves, without waiting for the page, which is busy building the 3D scene right now.
      ctx.globalAlpha = still ? 0 : span(Z, 0, 0.2)
      ctx.fillStyle = ground
      ctx.fillRect(0, 0, W * D, H * D)

      // The pattern the star belongs to, spreading outwards as the view pulls back
      if (pull > 0 && field) {
        ctx.setTransform(S * D, 0, 0, S * D, (X + S / 2) * D, (Y + S / 2) * D)
        const reach = mix(S0 * 0.5, far * 1.7, out(pull)) * px
        const fade = ctx.createRadialGradient(-0.5, -0.5, 0, -0.5, -0.5, reach)
        fade.addColorStop(0, `rgba(${line},1)`)
        fade.addColorStop(0.65, `rgba(${line},.9)`)
        fade.addColorStop(1, `rgba(${line},0)`)
        if (pull < 1 && !paint) {
          pen(0.3 * (1 - pull), 1, fade)
          ctx.stroke(field.circles)
        }
        pen(0.62, 1.25, fade)
        ctx.stroke(field.stars)

        // Still loading: light runs along the lines, out from the gold star
        if (Q > 0 && !paint && !rest) {
          const wave = ((Q % 1.3) / 1.3) * far * 1.25
          const light = ctx.createRadialGradient(-0.5, -0.5, Math.max(0, wave - 170) * px, -0.5, -0.5, (wave + 60) * px)
          light.addColorStop(0, `rgba(${glow},0)`)
          light.addColorStop(0.75, `rgba(${glow},1)`)
          light.addColorStop(1, `rgba(${glow},0)`)
          pen(0.9, 2, light)
          ctx.stroke(field.stars)
        }

        // No 3D on this device: glaze the drawing itself
        if (P > 0) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(-0.5, -0.5, far * 1.15 * soft(span(P, 0, 0.95)) * px, 0, TAU)
          ctx.clip()
          ctx.globalAlpha = 1
          ctx.fillStyle = look === 'night' ? '#c9d8f4' : '#f4f7fc'
          ctx.fillRect(-W * px, -H * px, 2 * W * px, 2 * H * px)
          for (const key in GLAZE) {
            ctx.fillStyle = GLAZE[key]
            ctx.fill(field[key])
          }
          pen(0.9, pitch * 0.035, '#f4f7fc')
          ctx.stroke(field.rings)
          ctx.fillStyle = GLAZE.gold
          ctx.fill(field.dots)
          ctx.restore()
        }
      }

      ctx.setTransform(S * D, 0, 0, S * D, X * D, Y * D)
      ctx.lineJoin = 'miter'
      ctx.lineCap = 'butt'

      // Construction: thin lines, gone as soon as the view moves
      const thin = 1 - span(pull, 0, 0.3)
      if (thin > 0) {
        const idle = Math.max(0, T - 1.3)
        const swing = -90 + 360 * soft(span(T, 0.04, 0.6))
        const settle = 1 - 0.45 * span(M, 0, 0.3)

        // eight circles, one on every point
        for (let k = 0; k < 8; k++) {
          const f = soft(span(T, 0.3 + k * 0.04, 0.95 + k * 0.04))
          if (!f) continue
          const [x, y] = at(R, -90 + k * 45 + idle * 5)
          const a = Math.atan2(-y, -x)
          pen(0.3 * thin * settle, 1)
          ctx.beginPath()
          ctx.arc(x, y, R, a, a + TAU * f)
          ctx.stroke()
        }
        // four lines through the middle, reaching past the circle
        for (let k = 0; k < 4; k++) {
          const f = out(span(T, 0.25 + k * 0.05, 0.7 + k * 0.05)) * R * 1.2
          const [x, y] = at(f, -90 + k * 45)
          pen(0.32 * thin * settle, 1)
          ctx.beginPath()
          ctx.moveTo(-x, -y)
          ctx.lineTo(x, y)
          ctx.stroke()
        }
        // the circle
        pen(0.75 * thin, 1.5)
        ctx.beginPath()
        ctx.arc(0, 0, R, -TAU / 4, (swing * TAU) / 360)
        ctx.stroke()
        // two squares, one turned an eighth
        squares.forEach((pts, k) => {
          const f = soft(span(T, 0.5 + k * 0.1, 1.05 + k * 0.1))
          pen(0.6 * thin, 1.25)
          if (f) walk(pts, f)
        })
        // where the points are
        tips.forEach(([x, y], k) => {
          const f = out(span(T, 0.12 + k * 0.06, 0.4 + k * 0.06))
          ctx.globalAlpha = f * thin
          ctx.fillStyle = `rgb(${line})`
          ctx.beginPath()
          ctx.arc(x, y, 3 * px * f, 0, TAU)
          ctx.fill()
        })
        // the compass: it keeps swinging for as long as the site needs
        const arm = at(R, swing + idle * 80)
        const here = span(T, 0, 0.12) * thin * (1 - span(M, 0, 0.2))
        pen(0.7 * here, 1.5, trace)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(arm[0], arm[1])
        ctx.stroke()
        ctx.fillStyle = trace
        ctx.globalAlpha = here
        for (const [x, y, size] of [[0, 0, 4.5], [arm[0], arm[1], 5.5]]) {
          ctx.beginPath()
          ctx.arc(x, y, size * px, 0, TAU)
          ctx.fill()
        }
      }

      // The star's outline: as much of it as has really loaded
      const traced = drawn()
      if (traced > 0 && !M) {
        pen(1, 3.5, trace)
        ctx.lineJoin = 'round'
        const [x, y] = walk(starPts, traced)
        const g = ctx.createRadialGradient(x, y, 0, x, y, 26 * px)
        g.addColorStop(0, `rgba(${glow},.75)`)
        g.addColorStop(1, `rgba(${glow},0)`)
        ctx.globalAlpha = 1
        ctx.fillStyle = g
        ctx.fillRect(x - 26 * px, y - 26 * px, 52 * px, 52 * px)
      }

      // Gold poured in from the middle, and the letter cut out of it
      if (M > 0) {
        const pour = out(span(M, 0, 0.3))
        const halo = pour * (1 - span(pull, 0, 0.6))
        if (halo > 0) {
          const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1.1)
          g.addColorStop(0, 'rgba(255,190,18,.34)')
          g.addColorStop(1, 'rgba(255,190,18,0)')
          ctx.globalAlpha = halo
          ctx.fillStyle = g
          ctx.fillRect(-1.1, -1.1, 2.2, 2.2)
          // the outline rings out once
          const f = out(span(M, 0.1, 0.65))
          if (f > 0 && f < 1) {
            const k = 1 + f * 0.55
            ctx.save()
            ctx.scale(k, k)
            pen((1 - f) * 0.8, 2.5 / k, trace)
            ctx.stroke(star)
            ctx.restore()
          }
        }
        ctx.save()
        ctx.clip(star)
        ctx.globalAlpha = 1
        ctx.fillStyle = GLAZE.gold
        ctx.beginPath()
        ctx.arc(0, 0, pour * R * 1.02, 0, TAU)
        ctx.fill()
        ctx.clip()
        // facets, as if the star were cut from one block; flat again by the time it is a tile
        const relief = pour * (1 - span(pull, 0.35, 0.95))
        if (relief > 0) {
          for (let i = 0; i < 16; i++) {
            const a = starPts[i]
            const b = starPts[(i + 1) % 16]
            const light = Math.cos(Math.atan2(a[1] + b[1], a[0] + b[0]) + (i % 2 ? 0.95 : -0.95) + TAU * 0.35)
            ctx.globalAlpha = relief * Math.abs(light) * (light > 0 ? 0.42 : 0.3)
            ctx.fillStyle = light > 0 ? '#fff3c4' : '#b35c00'
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(a[0], a[1])
            ctx.lineTo(b[0], b[1])
            ctx.fill()
          }
        }
        ctx.restore()
        const cut = soft(span(M, 0.1, 0.38))
        if (cut > 0) {
          ctx.save()
          ctx.scale(1 / 16, 1 / 16)
          ctx.translate(-8, -8)
          ctx.beginPath()
          ctx.rect(0, 2.5, 16, 11 * cut)
          ctx.clip()
          ctx.globalAlpha = 1
          ctx.fillStyle = '#0a1033'
          ctx.fill(letter)
          ctx.restore()
        }
      }

      // The way out when there is no 3D: the gold star opens like a door onto the page
      if (A > 0) {
        const k = mix(pitch, far * 3, soft(span(A, 0, 0.95)))
        ctx.setTransform(k * D, 0, 0, k * D, X * D, Y * D)
        ctx.rotate(0.4 * span(A, 0, 0.95))
        ctx.globalAlpha = 1
        ctx.lineWidth = 14 / Math.max(k, 1)
        ctx.strokeStyle = GLAZE.gold
        ctx.stroke(star)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fill(star)
      }
    }

    const drawn = () => Math.min(soft(span(T, 0.7, 1.3)), shown)

    const frame = (time) => {
      const dt = Math.min(0.1, (time - last) / 1000 || 0) * (hurry ? 2.5 : 1)
      last = time
      T += dt
      const goal = load < 1 ? Math.min(0.95, load + T * 0.025) : 1 // never quite still
      shown += (goal - shown) * (1 - Math.exp(-dt * 10))
      if (goal - shown < 0.02) shown = goal
      if (drawn() >= 1 && pitch) {
        if (!field) plan()
        M += dt
        say('marked')
      }
      if (M > 0.42) Z += dt
      if (Z > PULL * 0.5) say('laid')
      if (Z > PULL) {
        say('set')
        Q += dt
        if (paint) P += dt
      }
      if (P > 1) say('painted')
      if (leave) A += dt
      draw()
      if (A > 0.95) say('gone')
      // finished: hold the last picture and cost nothing
      running = !(told.gone || (told.set && rest) || (told.painted && !leave))
      if (running) next(frame)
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
        ctx = canvas.getContext('2d')
        look = m.look
        still = m.still
      }
      if (m.w) {
        W = m.w
        H = m.h
        D = m.d
        S0 = 2 * Math.min(W * 0.34, H * 0.27)
        canvas.width = Math.round(W * D)
        canvas.height = Math.round(H * D)
      }
      if (m.load) load = Math.max(load, m.load)
      if (m.hurry) hurry = true
      if (m.leave) leave = true
      if (m.rest) rest = true
      if (m.pitch) pitch = m.pitch
      if (m.paint) {
        paint = true
        field = null // planned again, this time with its colours
        pitch ||= Math.max(W / (W < H ? 10 : 30), H / (W < H ? 20 : 16))
      }
      if (still) {
        T = M = 9
        draw()
      } else if (m.canvas || m.leave || m.paint) start()
      else if (!running) draw()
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
  // Browsers that can't draw in a worker: the same artist, on the page itself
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
    begin(canvas, artist(hear))
  }
  try {
    const code = URL.createObjectURL(new Blob([`const a=(${artist})((m)=>postMessage(m));onmessage=(e)=>a(e.data);postMessage('ready')`], { type: 'text/javascript' }))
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

  // How the app talks to it (src/lib/intro.js)
  window.__boot = {
    say,
    /** Resolves when the artist reports `name`, or after `ms` whatever happens. */
    when: (name, ms) =>
      new Promise((go) => {
        if (heard[name]) return go()
        ;(waiting[name] ??= []).push(go)
        setTimeout(go, ms)
      }),
    end() {
      window.removeEventListener('resize', onResize)
      heard.ready = true
      worker?.terminate()
      boot.remove()
    },
  }
})()
