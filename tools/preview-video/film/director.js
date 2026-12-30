// Runs in the page, served by the dev server: it stages a shot in the real game, plays it frame by frame and
// writes down every sound the game asked for. The rules, the models, the movement and the effects are the game's own;
// only the camera, the speed of time and the slams of text belong to the film.
import { Vector3 } from 'three'

const STEP = 1 / 60
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const soft = k => { const t = clamp(k); return t * t * (3 - 2 * t) }
export const mix = (a, b, k) => a + (b - a) * k
export const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k))
/** A place on a circle round a point: 0 looks from the gate, a quarter turn looks from the right. */
export const round = ([x, y, z], r, yaw, up) => [x + Math.sin(yaw) * r, y + up, z + Math.cos(yaw) * r]
const dice = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))

const CSS = `
.game > *:not(canvas) { visibility: hidden !important; }
.game .film-show, .game .film-show * { visibility: visible !important; }
#film { position: fixed; inset: 0; z-index: 99999; pointer-events: none; overflow: hidden; }
#film > * { position: absolute; }
#film .bar { left: 0; right: 0; height: 12.5vh; background: #050304; }
#film .cap { left: 0; right: 0; top: 0; bottom: 0; display: flex; justify-content: center; align-items: flex-end; padding-bottom: 7vh; }
#film .cap b { font: 800 19vh/1 'Grenze Gotisch Variable', serif; letter-spacing: .01em; color: #ffd45e; -webkit-text-stroke: 2.6vh #160a08; paint-order: stroke fill; white-space: nowrap; }
#film .cap b i { font-style: normal; background: linear-gradient(180deg, #fff3c4 12%, #ffd45e 46%, #f0901e 88%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; -webkit-text-stroke: 0; position: absolute; left: 0; top: 0; }
#film .cap.small b { font-size: 9vh; -webkit-text-stroke-width: 1.5vh; }
#film .logo { left: 50%; top: 44%; width: 82vh; }
#film .white { inset: 0; background: #fff6df; opacity: 0; }
#film .black { inset: 0; background: #050304; opacity: 0; }
`

class Director {
  cues = []; events = []; shot = null; u = 0; sim = 0; muted = true; captions = []
  constructor() { this.G = window.__game; this.S = this.G.stage; this.V = this.S.view }

  open() {
    const { G, S } = this; const d = this
    // The page is silent: what the game would play is written down and mixed afterwards by the same recipes.
    const s = G.sound; const last = new Map(); s.unlock = () => {}; s.update = () => {}; s.say = key => this.note('say', { key })
    s.play = (name, o = {}) => { if (o.gap && this.clock - (last.get(name) ?? -9) < o.gap) return; last.set(name, this.clock); if (this.muted || this.shot?.quiet?.includes(name)) return; const { gain = 1, rate = 1, pan = 0, wet = 0.16 } = o; this.cues.push({ t: this.clock, name, gain: gain * (this.shot?.loud ?? 1), rate: rate * mix(0.72, 1, clamp(this.pace)), pan, wet }) }
    s.hoof = (who, v) => s.play(who === 'ruler' ? 'step' : 'stomp', { gain: who === 'ruler' ? Math.min(1.3, 0.35 + v * 0.11) : Math.min(0.5, 0.1 + v * 0.045), rate: (who === 'ruler' ? 0.62 : 0.8) + Math.random() * 0.16, wet: 0.05, pan: who === 'ruler' ? 0.12 : -0.18, gap: 0.03 })
    G.qa.freeze()
    const see = (cam, dt) => { const f = this.shot?.cam?.(this.u, this); if (!f) return; const p = new Vector3(...f.p); const a = new Vector3(...f.a); S.rig.ride(this.V.camera, this.V, p, a, f.fov ?? 40, 0, 0, (f.shake ?? 0)); if (f.roll) this.V.camera.rotateZ(f.roll) }
    const hall = S.camera.bind(S); S.camera = (dt, r, late) => { hall(dt, r, this.shot?.cam ? false : late); see(this.V.camera, dt) }
    const lists = S.lists.camera.bind(S.lists); S.lists.camera = (dt, live, late) => { lists(dt, live, this.shot?.cam ? false : late); see(this.V.camera, dt) }
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css)
    const F = this.film = document.createElement('div'); F.id = 'film'; F.innerHTML = '<div class="bar up" style="top:0"></div><div class="bar low" style="bottom:0"></div><div class="black"></div><div class="cap"><b></b></div><img class="logo" src="/images/ui/logo.webp"><div class="white"></div>'; document.documentElement.append(F)
    this.ui = { up: F.querySelector('.up'), low: F.querySelector('.low'), cap: F.querySelector('.cap'), text: F.querySelector('.cap b'), logo: F.querySelector('.logo'), white: F.querySelector('.white'), black: F.querySelector('.black') }
    this.overlay(); return Promise.all([this.ui.logo.decode(), document.fonts.load("800 80px 'Grenze Gotisch Variable'")])
  }
  /** Seconds of the whole film, set by whoever records. */
  from = 0; get clock() { return this.from + this.u }
  note(what, e) { this.events.push([+this.u.toFixed(2), what, e]) }

  // ── staging ──
  get reign() { return this.G.reign } get clash() { return this.reign.clash } get joust() { return this.reign.joust } get trial() { return this.reign.trial }
  /** A court with this ruling and these relics, straight into this phase. */
  court(court, phase, { lance = false, decree = null, relics = [], hp = 100, trial = 'tithe', outcome = null, mercies = 0, beats = null, sentence = null, seed = 11 } = {}) {
    const G = this.G; G.seed = seed; if (phase === 'OATH') { G.qa.oath(); return } G.qa.duel(court, lance, { hp }); const r = this.reign; r.running = true; r.decree = decree; r.slotted = [...relics]
    if (phase === 'TRIAL') { r.ways.trials = [trial, trial]; r.enter('TRIAL'); return }
    if (phase === 'P0_DECREE') return
    if (['P3_VERDICT', 'P4_FINISHER', 'P5_CORONATION'].includes(phase)) { r.enter('P2_CLASH'); r.duel.champion.breaks = 1; r.outcome = outcome ?? 'flawless'; if (phase !== 'P3_VERDICT') { r.enter('P3_VERDICT') } if (beats) { r.beats = beats; r.mercies = mercies } }
    r.enter(phase); if (sentence) Object.assign(r.sentence, sentence)
  }
  /** The two of them on the floor, looking at each other. */
  place([rx, rz], [cx, cz], calm = true) { const c = this.clash; c.ruler.x = rx; c.ruler.z = rz; c.champion.x = cx; c.champion.z = cz; c.ruler.yaw = Math.atan2(cx - rx, cz - rz); c.champion.yaw = Math.atan2(rx - cx, rz - cz); if (calm) { c.next = 99; c.ran = true } }
  /** He attacks now, in this way. */
  attack(kind) { const c = this.clash; c.champion.state = 'idle'; c.wind(kind); this.reign.bus.emit('windup', { kind }) }

  begin(shot, from) {
    this.shot = null; this.muted = true; this.from = from; this.u = 0; this.sim = 0; this.rest = 0; this.pace = 1; this.slows = []; this.captions = []; this.flashes = []; this.done = new Set(); this.look = null; this.hold = null; this.taps = {}; this.stick = [0, 0]; this.events = []
    Math.random = dice([...shot.id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7)); for (const e of document.querySelectorAll('.film-show')) e.classList.remove('film-show')
    const look = this.V.look; for (const k of Object.keys(look)) look[k].value = 0; const S = this.S; S.wipeIn = 0; S.rig.shakeLeft = 0; S.rig.kick = 0; for (const s of S.fx.slashes) s.mesh.visible = false; for (const r of S.fx.rings) r.ring.mesh.visible = false; S.fx.bits.update(20)
    // From one joust straight into the next the lists would keep the first rider: the game always has the hall in between.
    if (S.lists.on) S.outside(false, this.reign.court)
    shot.stage(this); S.wipeIn = 0; this.shot = shot; const bus = this.reign.bus
    for (const k of ['hit', 'parried', 'hurt', 'broken', 'tumble', 'heavy', 'charged', 'dance', 'cut', 'down', 'up', 'land', 'windup', 'thrust', 'charge', 'dash', 'caught', 'splat', 'accuse', 'seal', 'beat', 'sentence', 'phase', 'horn', 'ignite', 'spur', 'lock', 'round', 'call']) bus.on(k, e => { this.note(k, e); if (!this.muted || shot.early) shot.on?.[k]?.(this, e) })
    const n = Math.round((shot.pre ?? 0) / STEP); for (let i = 0; i < n; i++) { this.advance(STEP, false) } this.u = 0; this.look = this.hold = null; this.events.push([0, '── on camera', '']); this.muted = false; this.V.look.flash.value = 0
    for (const f of shot.open ?? []) f(this); this.S.update(0, true); this.draw(0)
  }
  /** Time runs at this share of its pace for so many seconds of film, then eases back. */
  slow(pace, long, back = 0.25) { this.slows.push({ pace, from: this.u, long, back }) }
  caption(text, long = 1.2, small = false) { this.captions = [{ text, from: this.u, long, small }] }
  flash(k = 0.85, long = 0.25) { this.flashes.push({ k, from: this.u, long }) }
  /** A button pressed in the next step, like a thumb would. */
  tap(verb, more = {}) { Object.assign(this.taps, { [verb]: true }, more) }
  cue(name, gain = 1, rate = 1, at = 0, wet = 0.3) { this.cues.push({ t: this.clock + at, name, gain, rate, pan: 0, wet }) }

  tick(dt) { this.u += dt; for (const [i, [at, f]] of (this.shot.at ?? []).entries()) if (this.u >= at - 1e-6 && !this.done.has(i)) { this.done.add(i); f(this) } let p = typeof this.shot.speed === 'function' ? this.shot.speed(this.u, this) : this.shot.speed ?? 1; for (const s of this.slows) { const t = this.u - s.from; if (t < s.long + s.back) p = Math.min(p, t < s.long ? s.pace : mix(s.pace, 1, soft((t - s.long) / s.back))) } this.pace = p; this.advance(dt * p, true)
    // A flash of the game lasts as long in slow time as in full time, or it would wash the best moment out.
    if (p < 1) { const k = Math.exp(-12 * dt * (1 - p)); this.V.look.flash.value *= k; for (const a of [this.S.ruler, this.S.champ]) if (a?.flashK) a.flashK.value *= k } }

  /** The rules in their whole steps; between two steps the picture is drawn in between, so slow time runs smooth. */
  advance(dt, show) {
    const r = this.reign; this.rest += dt; let was = this.was
    while (this.rest >= STEP - 1e-9) { this.rest -= STEP; was = this.keep(); const want = this.shot?.walk?.(this.u, this) ?? [0, 0]; for (const n of [0, 1]) this.stick[n] += (want[n] - this.stick[n]) * 0.16; const i = { x: this.stick[0], z: this.stick[1], ...this.shot?.input?.(this.sim, this), ...this.taps }; this.taps = {}; r.step(i); this.sim += STEP }
    this.was = was; if (this.shot?.ui) { this.G.sync(); for (const f of this.G.frame) f(this.G) }
    const back = was ? this.blend(was, clamp(this.rest / STEP)) : []
    this.S.update(dt, show); for (const [o, k, v] of back) o[k] = v
    if (show) this.draw(dt)
  }
  things() { const r = this.reign; const d = r.duel; return [d, d?.ruler, d?.champion, r.trial?.ruler, r.joust?.aim, r.joust?.opening].filter(Boolean) }
  keep() { return this.things().map(o => ({ o, v: { ...o } })) }
  blend(was, k) { const back = []; const set = (o, key, v) => { back.push([o, key, o[key]]); o[key] = v }
    for (const { o, v } of was) { const same = o.state === v.state && o.pass === v.pass; for (const key of ['x', 'y', 'z', 'v', 'vx', 'vz', 'yaw', 't', 'held', 'time', 'r', 'moving']) { const b = o[key]; const a = v[key]; if (typeof b !== 'number' || typeof a !== 'number' || a === b) continue; if (!same && !['x', 'y', 'z', 'yaw'].includes(key)) continue; if (Math.abs(b - a) > 1.5 && key !== 'yaw') continue; if ('pass' in o && !same) continue; set(o, key, key === 'yaw' ? a + wrap(b - a) * k : mix(a, b, k)) } }
    const late = STEP * (1 - k); const c = this.reign.phase === 'P2_CLASH' ? this.clash : null; if (c && !(c.hitstop > 0)) { for (const m of c.marks) set(m, 't', Math.max(0, m.t - late)); for (const s of c.shots) { set(s, 'x', s.x - s.vx * late); set(s, 'z', s.z - s.vz * late) } }
    return back }

  draw() {
    for (const q of [].concat(this.shot.ui ?? [])) for (const e of document.querySelectorAll(q)) e.classList.add('film-show')
    if (this.shot.bare) { this.S.lists.marks.root.visible = false; this.S.fx.tell.visible = false; if (!this.redraw) { this.redraw = true; this.V.draw(this.S.scene); this.redraw = false } }
    this.overlay()
  }
  overlay() {
    const { ui, u } = this; const s = this.shot; const bars = s?.bars2 ? s.bars2(u) : 0; ui.up.style.transform = `translateY(${-(1 - bars) * 101}%)`; ui.low.style.transform = `translateY(${(1 - bars) * 101}%)`
    const c = this.captions?.find(q => u >= q.from - 1e-6 && u < q.from + q.long); ui.cap.style.visibility = c ? 'visible' : 'hidden'
    if (c) { const t = u - c.from; if (ui.text.dataset.t !== c.text) { ui.text.dataset.t = c.text; ui.text.textContent = c.text; const i = document.createElement('i'); i.textContent = c.text; ui.text.append(i) } ui.cap.className = `cap${c.small ? ' small' : ''}`; const k = t < 0.1 ? mix(2.4, 0.94, (t / 0.1) ** 0.7) : t < 0.2 ? mix(0.94, 1, (t - 0.1) / 0.1) : 1 + (t - 0.2) * 0.035; const out = clamp((c.from + c.long - u) / 0.1); ui.text.style.position = 'relative'; ui.text.style.transform = `scale(${k * mix(1.25, 1, out)}) rotate(${t < 0.1 ? -4 * (1 - t / 0.1) : 0}deg)`; ui.text.style.opacity = clamp(t / 0.05) * out }
    let w = 0; for (const f of this.flashes ?? []) w = Math.max(w, f.k * (1 - clamp((u - f.from) / f.long)) ** 1.6); ui.white.style.opacity = w; ui.black.style.opacity = s?.black?.(u) ?? 0
    const l = s?.logo?.(u); ui.logo.style.visibility = l ? 'visible' : 'hidden'; if (l) { ui.logo.style.transform = `translate(-50%, -50%) scale(${l.k})`; ui.logo.style.opacity = l.o ?? 1 }
  }
}

export const director = new Director()
