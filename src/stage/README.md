# The 3D world

One fixed canvas (`#stage`, z-index 0) behind the page. The page scrolls normally over it.

- `world.js` – renderer, camera, flights between sections, the shared reactor, dust, pointer, adaptive sharpness.
- `holo.js` – the look of light. `core.holo.set()` gives a family of materials (`line`, `flat`, `points`, `glow`, `add(material, {tone, opacity, day, blend})`) that fades as one (`set.fade(level)`) and follows the theme. `core.holo.u` are shared uniforms: `uTime uNight uGround uInk uGlow uDeep`.
- `acts/<name>.js` – one set per section. `lib/stage.js` is the page's side: `useAct(name)`, `tell(act, type, data)`, `hear(act, type, cb)`, `useStage()`.

## An act

```js
export default function work(core) {
  // core: THREE renderer scene camera holo env quality('high'|'low') size picture(url,{width}) night() calm() emit(type,data)
  return {
    group,               // THREE.Group; the world places it (never move or rotate it yourself)
    init: async () => {},// optional, awaited before the site opens: keep it fast, load pictures later
    layout(size) {},     // on resize. size: { w, h, dpr, aspect, compact, sideways }
    camera(p, out, f) {},// p 0..1 through the section. Set out.pos, out.look (local to the group), out.fov,
                         // out.shift (x,y in -1..1: where the look point sits in the window), out.sway
    reactor(p, out, f) {},// out.pos, out.rot, out.scale, out.power, out.show. Leave it out = no reactor
    update(f) {},        // every frame while visible. f: { t, dt, p, vis, inside, enter(0..1 while flying in, then 1), leave(0..1 while flying out), speed, pointer{x,y,active}, size, night, calm }
    message(type, data) {},
    theme(night) {},
  }
}
```

- `f.vis` rises 0→1 while the camera flies in and falls while it leaves: `set.fade(f.vis)`, and use it to build the set up.
- `camera(1)` of one act and `camera(0)` of the next are joined by the world. Sets are ~74 units apart along -Z; the camera should look roughly down -Z at p=0 and p=1.
- Progress comes from scrolling (`p`) and from messages (which step is current). Smooth messages yourself: `x += (target - x) * (1 - Math.exp(-dt * 6))`.
- `f.calm` (visitor turned animations off): no idle motion, jump to end states.
- Day theme: blending is normal, tones are dark ink on light grey. Never rely on additive light only.
- No allocation in `update`/`camera`/`reactor`. Target: 60 fps on Intel UHD 620 at 1440x900. Instancing for anything repeated. No post-processing, no transmission, no real-time shadows, no real lights unless agreed (the metal is lit by `scene.environment`).
