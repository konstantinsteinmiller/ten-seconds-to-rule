import { shallowReactive } from 'vue'
import { loadSave, writeSave, type Save } from '@/save'
import type { LineKey } from './audio/lines'
import { Sound } from './audio/sound'
import { Input, type Verb } from './input'
import { playStep, type Taste } from './sim/bot'
import { Bus, dice, type Phase, type ScoreWhy } from './sim/bus'
import { STEP } from './sim/clock'
import { LISTS, MOVES, VOWS, VOW_GOOD, type Court, type DecreeId, type Outcome, type RelicId } from './sim/data'
import type { Letter, TrialId } from './sim/trial'
import type { ThrustGrade } from './sim/joust'
import { CALLS, type Call } from './sim/acclaim'
import { FRESH, Reign, type BeatGrade, type CourtStart, type Sentence } from './sim/reign'
import { loadModels } from './stage/models'
import { loadArt } from '@/plates'
import { loadMotion } from './stage/motion'
import { Stage } from './stage/stage'
import { View, type Tier } from './stage/view'

const CAMERA_YAW = 0.2
/** A hint goes once its action has worked this often. */
const LEARNED = 3
export type Lesson = 'move' | 'cleave' | 'parry' | 'dash' | 'decree' | 'relic' | 'strike' | 'scales' | 'aim' | 'spur' | 'shield' | 'lean' | 'call' | 'vow' | 'heavy' | 'dance'

/** What the HUD shows. Written once a frame, and only where something changed; the clock and the bars are drawn from `reign` directly. */
export const createHud = () => shallowReactive({
  painting: false, state: 'loading' as 'loading' | 'title' | 'play' | 'failed', reason: '' as string, progress: 0,
  phase: 'P0_DECREE' as Phase, court: 1 as Court, running: false, waiting: null as null | 'retry' | 'end', rushing: false, late: false,
  picked: -1, decree: null as DecreeId | null, vault: [] as { id: RelicId; chained: boolean }[], slotted: [] as RelicId[], slots: 2, used: [] as boolean[],
  hp: 100, maxHp: 100, tyranny: 0, score: 0, parries: 0, clutches: 0, broken: false, slammed: false,
  outcome: null as Outcome | null, pips: 0, steady: false, sigil: 'closed' as 'closed' | 'open' | 'taken', beats: [] as (BeatGrade | null)[], mercies: 0, needed: 1, sentence: null as Sentence | null,
  line: null as LineKey | null, touch: matchMedia('(pointer: coarse)').matches, paused: false, hint: null as Lesson | null, flash: {} as Partial<Record<Lesson, number>>, refused: { relic: 0, dash: 0, cleave: 0, parry: 0, active: 0, strike: 0, accuse: 0, dance: 0 },
  trial: null as TrialId | null, goal: 0, done: 0, wrong: 0, round: -1, letter: 0, letters: [] as readonly Letter[], locked: false, caught: null as { id: number; x: number; y: number } | null, splats: [] as { id: number; x: number; y: number; turn: number }[], found: 0, answered: null as { id: number; stamp: boolean; right: boolean; was: Letter } | null, told: false,
  /** Hits in a row without being hit. */ glow: 0, dancing: false,
  /** This court's duel is ridden; it is on now. */ ridden: false, lists: false, pass: 0, spurs: 0, /** his lance is coming: what helps */ spear: null as null | 'shield' | 'lean', /** clean hits until he falls, and whether he has */ rest: 0, thrown: false, thrusts: [] as ThrustGrade[], calls: [] as (Call['grade'])[], vows: [] as (boolean | null)[],
  pop: null as { id: number; why: ScoreWhy; amount: number } | null, best: 0, record: false, endings: [] as string[], caps: 0,
})
export type Hud = ReturnType<typeof createHud>

export class Engine {
  readonly hud = createHud(); readonly save: Save = loadSave(); reign!: Reign
  readonly sound: Sound; input!: Input
  /** Called every drawn frame, for what must not go through Vue. */
  readonly frame = new Set<(e: Engine) => void>()
  private view!: View; private stage!: Stage; private last = 0; private rest = 0; private slow = 0; private frames: number[] = []; private bot: { taste: Taste; dice: () => number; memo: Map<number, boolean> } | null = null; private lidLeft = 0; private pops = 0; private dirty = true; private lineShown: LineKey | null = null; private still = 0; private seed = (Date.now() & 0xffff) + 1; private frozen = false

  constructor() { this.sound = new Sound(() => this.reign); this.newReign(this.save.court ?? FRESH, false, !this.save.court && !this.save.told); this.hud.told = this.save.told; this.hud.best = this.save.best; this.hud.endings = [...this.save.endings] }

  async boot(canvas: HTMLCanvasElement): Promise<void> {
    const h = this.hud; const q = new URLSearchParams(location.search)
    try {
      const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) { h.state = 'failed'; h.reason = 'gl'; return }
      const info = gl.getExtension('WEBGL_debug_renderer_info'); const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext()
      const tier: Tier = q.get('tier') === 'low' ? 'low' : q.get('tier') === 'high' ? 'high' : this.save.low || /swiftshader|llvmpipe|basic render|software/i.test(name) ? 'low' : 'high'
      const bar = (from: number, to: number) => (k: number): void => { h.progress = Math.max(h.progress, from + (to - from) * k) }
      this.ways.crowd = tier === 'low' ? 10 : 14; this.view = new View(canvas, tier); this.resize()
      this.sound.fetchLines(k => k === `decree_${this.reign.court}` || (this.reign.phase === 'OATH' && k.startsWith('oath_')))
      await Promise.all([loadModels(bar(0.05, 0.5)), loadMotion(), loadArt()]); performance.mark('hall:models')
      // Only now: beside the models the recordings made the start three seconds longer on a middling line.
      try { this.sound.build() } catch (e) { console.warn('sound:', e) }
      this.stage = new Stage(this.view, () => this.reign); await this.slices(this.stage.build(), 26, bar(0.5, 0.7)); performance.mark('hall:built')
      this.stage.onStep = (who, speed) => this.sound.play(who === 'ruler' ? 'step' : 'stomp', { gain: Math.min(1.2, 0.4 + speed * 0.12), rate: 0.9 + Math.random() * 0.2 }); this.stage.onSplat = () => this.sound.play('splat'); this.stage.lists.onHoof = (who, v) => this.sound.hoof(who, v)
      this.stage.rig.calm = this.save.calm; this.sound.volumes(this.save.volumes)
      this.listen(this.reign.bus); this.reign.open()
      await this.stage.warm(this.breathe, bar(0.7, 0.88)); performance.mark('hall:warm')
      this.input = new Input(canvas, { any: () => this.any(), press: v => this.verb(v), number: i => this.number(i), strike: (m, mouse) => this.strike(m, mouse), confirm: code => this.confirm(code), steer: (x, y) => this.steer(x, y), point: (x, y, press, mouse) => this.pointAt(x, y, press, mouse), pause: () => this.pause(!h.paused), touch: on => { h.touch = on } }, () => h.paused)
      addEventListener('resize', () => this.resize()); new ResizeObserver(() => this.resize()).observe(canvas)
      document.addEventListener('visibilitychange', () => { if (document.hidden) { if (h.running && !h.waiting) this.pause(true); this.sound.hold(true) } else this.sound.hold(false) })
      this.sync(); this.last = performance.now(); requestAnimationFrame(this.tick); await this.settle(); h.progress = 1; h.state = 'title'
    } catch (e) { h.state = 'failed'; h.reason = 'load'; console.error(e) }
  }
  /** The first pictures still have the graphics driver building: they are drawn behind the loader, with every part of the HUD once, until they come steadily. */
  private async settle(): Promise<void> {
    const h = this.hud; const t0 = performance.now(); let last = t0; let calm = 0; let n = 0; h.painting = true
    while (performance.now() - t0 < 3500 && (n < 8 || calm < 6)) { await new Promise<void>(r => { const done = setTimeout(r, 400); requestAnimationFrame(() => { clearTimeout(done); r() }) }); const now = performance.now(); calm = now - last < 40 ? calm + 1 : 0; last = now; if (++n === 10) h.painting = false; h.progress += (0.995 - h.progress) * 0.035 }
    h.painting = false
  }
  /** Build in slices of about a frame, so the loader's bar keeps moving. */
  private async slices(job: Generator<void>, about: number, bar: (k: number) => void): Promise<void> {
    const next = this.breathe
    let n = 0; let t = performance.now(); for (; ;) { if (job.next().done) break; bar(Math.min(1, ++n / about)); if (performance.now() - t > 12) { await next(); t = performance.now() } }
  }
  private readonly breathe = (): Promise<void> => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0) })
  private resize(): void { const c = this.view.renderer.domElement; const w = c.clientWidth; const h = c.clientHeight; if (w && h && (w !== this.view.width || h !== this.view.height || this.view.renderer.getPixelRatio() === 0)) { this.view.resize(w, h); this.dirty = true } }

  // ── the reign ──

  /** Other trials in the next reign. */
  private readonly ways = { oath: false, crowd: 14, trials: ['tithe', 'traitors'] as [TrialId, TrialId], lances: 1 }
  private newReign(from: CourtStart, open = true, oath = false): void { this.ways.oath = oath; /* sword and lance take turns, over the end of a reign too */ this.ways.lances = (this.save.reigns + 1) % 2; this.ways.trials = ([['tithe', 'traitors'], ['petitions', 'tithe'], ['traitors', 'petitions']] as const)[this.save.reigns % 3]!.slice() as [TrialId, TrialId]; this.reign = new Reign(new Bus(), from, this.seed++, this.ways); if (open) { this.listen(this.reign.bus); this.reign.open() } }
  private listen(bus: Bus): void {
    const h = this.hud; this.stage.bind(bus); this.sound.bind(bus)
    bus.on('phase', e => { this.input?.clear(); this.pushed = 0; this.still = 0; if (e.phase === 'P4_FINISHER' && (this.reign.scales?.pips ?? 0) >= 5) this.learn('scales'); if (e.phase === 'P0_DECREE' && this.reign.court > 1) { this.save.court = { ...this.reign.start }; writeSave(this.save) } })
    bus.on('score', e => { h.pop = { id: ++this.pops, why: e.why, amount: e.amount } })
    bus.on('refused', e => { h.refused = { ...h.refused, [e.what]: (h.refused[e.what] ?? 0) + 1 } })
    bus.on('hit', () => { if (!this.riding) this.learn('cleave') }); bus.on('parried', () => this.learn(this.riding ? 'shield' : 'parry')); bus.on('dash', () => { if (!this.riding) this.learn('dash') })
    bus.on('heavy', e => { if (e.hit) this.learn('heavy') }); bus.on('dance', () => this.learn('dance'))
    bus.on('thrust', e => { h.thrusts = [...h.thrusts, e.grade]; if (e.grade === 'good' || e.grade === 'perfect') this.learn('aim'); if (this.reign.joust?.ruler.state === 'lean') this.learn('lean') }); bus.on('spur', () => this.learn('spur')); bus.on('call', e => { if (e.grade !== 'miss') this.learn('call') }); bus.on('vow', e => { if (e.good) this.learn('vow') }); bus.on('seal', e => { if (e.id !== 'silence') this.learn('decree') }); bus.on('relic', e => { if (e.on) this.learn('relic') }); bus.on('beat', e => { if (e.grade !== 'miss') this.learn('strike') })
    bus.on('caught', e => { h.caught = { id: e.id, ...this.stage.screen(e.x, 0.8, e.z) } }); bus.on('splat', e => { if (e.hit) h.splats = [...h.splats.slice(-2), { id: e.id, x: 0.2 + ((e.id * 37) % 60) / 100, y: 0.28 + ((e.id * 53) % 40) / 100, turn: (e.id * 71) % 360 }] }); bus.on('accuse', e => { if (e.right) h.found++ })
    bus.on('phase', () => { h.caught = null; if (h.splats.length) h.splats = [] })
    bus.on('petition', e => { h.answered = { id: e.index, stamp: e.stamp, right: e.right, was: this.reign.trial!.letters[e.index]! } })
    bus.on('phase', e => { if (e.phase === 'P0_DECREE' && !this.save.told && this.reign.running) { this.save.told = h.told = true; writeSave(this.save) } })
    bus.on('lock', () => { h.slammed = true; this.lidLeft = 0.75 })
    bus.on('sentence', e => { if (!e.ending) return; const r = this.reign; h.record = r.score > this.save.best; this.save.best = Math.max(this.save.best, r.score); this.save.reigns++; if (!this.save.endings.includes(e.ending)) this.save.endings.push(e.ending); this.save.court = null; writeSave(this.save); h.best = this.save.best; h.endings = [...this.save.endings] })
  }
  private learn(l: Lesson): void { const n = (this.save.lessons[this.key(l)] ?? 0) + 1; this.save.lessons[this.key(l)] = Math.min(99, n); this.hud.flash = { ...this.hud.flash, [l]: (this.hud.flash[l] ?? 0) + 1 }; if (n <= LEARNED) writeSave(this.save); this.still = 0 }
  /** Fingers and keys are learned apart. */
  private key(l: Lesson): string { return `${this.hud.touch ? 'touch' : 'keys'}_${l}` }
  known(l: Lesson): boolean { return (this.save.lessons[this.key(l)] ?? 0) >= LEARNED }

  // ── what the player does ──

  /** The first touch of anything opens the hall: the clock starts with the ruler. */
  private any(): void { this.sound.unlock(); if (this.hud.state === 'title') { this.hud.state = 'play'; this.skip = performance.now() + 250; this.reign.begin(); if (this.reign.phase === 'OATH') this.sound.tell(); else this.sound.say(`decree_${this.reign.court}`, true) } }
  /** From the title: the story once more. */
  tale(): void { if (this.hud.state !== 'title') return; this.save.court = null; this.newReign(FRESH, true, true); this.any() }
  skipTale(): void { if (this.live) this.reign.skipOath() }
  private skip = 0
  private get live(): boolean { return this.hud.state === 'play' && !this.hud.paused && performance.now() > this.skip }
  number(i: number): void { if (!this.live) return; const r = this.reign; if (r.phase === 'TRIAL' && i < 2) { this.answer(i === 1); return } if (r.phase === 'P0_DECREE') this.pick(i); else if (r.phase === 'P1_SATCHEL') { const v = r.vault[i]; if (v) r.toggle(v.id) } else if (r.phase === 'P2_CLASH' && i < r.slotted.length) this.input.fire(i) }
  pick(i: number): void { if (this.live) this.reign.pick(i) }
  toggle(id: RelicId): void { if (this.live) this.reign.toggle(id) }
  close(): void { if (this.live) this.reign.close() }
  /** Petitions: stamp it or burn it. */
  answer(stamp: boolean): void { if (this.live && this.reign.trial?.id === 'petitions') this.ask = { answer: stamp } }
  private ask: { answer?: boolean; accuse?: number; call?: -1 | 1; aim?: { x: number; y: number } } = {}
  /** The lance follows the finger, as far as the finger goes. */
  drag(dx: number, dy: number): void { if (!this.live || !this.riding) return; const k = this.stage.lists.grip; const a = this.ask.aim ?? { x: 0, y: 0 }; this.ask.aim = { x: a.x + dx * k, y: a.y - dy * k } }
  private get riding(): boolean { return this.reign.phase === 'P2_CLASH' && !!this.reign.joust }
  /** In front of the court: a hand to this side. In the tale: the oath. */
  call(side: -1 | 1): void { if (this.live && this.reign.phase === 'P5_CORONATION' && !this.reign.waiting) this.ask.call = side }
  vow(): void { if (this.live) this.reign.vow() }
  /** The rings that are closing now. */
  due(): { side: -1 | 0 | 1; k: number; now: boolean }[] {
    const r = this.reign; if (r.phase === 'P5_CORONATION') return (r.acclaim?.due ?? []).map(d => ({ side: d.side, k: d.k, now: (1 - d.k) * CALLS.long < CALLS.good }))
    const i = r.vows.indexOf(null); if (r.phase !== 'OATH' || !r.running || i < 0) return []; const to = VOWS[i]! - r.clock.elapsed; return to < 1.3 ? [{ side: 0, k: Math.min(1, 1 - to / 1.3), now: to < VOW_GOOD }] : []
  }
  private steer(x: number, y: number): void { if (x && this.reign.phase === 'P5_CORONATION') { this.call(x > 0 ? 1 : -1); return } const t = this.live ? this.reign.trial : null; if (!t) return; if (t.id === 'petitions' && x) this.answer(x > 0); if (t.id === 'traitors') this.stage.aimed = this.stage.beside(this.stage.aimed, x, y) }
  private pointAt(x: number, y: number, press: boolean, mouse: boolean): void {
    if (!this.live) return; const j = this.reign.joust
    if (this.riding && j && mouse) { const p = this.stage.lists.under(x, y); this.ask.aim = { x: p.x - j.hand.x, y: p.y - j.hand.y }; return }
    if (press && this.reign.phase === 'P5_CORONATION') { this.call(x > 0 ? 1 : -1); return } if (press && this.reign.phase === 'OATH') { this.vow(); return }
    if ( this.reign.trial?.id !== 'traitors') return; const who = this.stage.under(x, y, this.view.width / this.view.height); if (who >= 0) this.stage.aimed = who; if (press && who >= 0) this.ask = { accuse: who } }
  private verb(_: Verb): void { /* read by the clash through Input.take */ }
  strike(mercy: boolean, mouse = false): void { if (!this.live) return; const r = this.reign; if (r.phase === 'P5_CORONATION') { if (!mouse) this.call(mercy ? -1 : 1); return } if (r.trial) { if (r.trial.id === 'traitors' && !mercy) this.accuse(); return } if (r.phase === 'P4_FINISHER') r.strike(mercy); else if (r.phase === 'P3_VERDICT' && !mercy && r.outcome === 'flawless' && r.sigil === 'open') r.interrupt() }
  /** The scales: a finger or the mouse holds this pan down. */
  push(side: -1 | 0 | 1): void { this.pushed = this.live ? side : 0 }
  private pushed: -1 | 0 | 1 = 0
  /** Over the head of whoever is pointed at, in shares of the screen. */
  looked(): { x: number; y: number } | null { return this.stage.looked() }
  accuse(): void { if (this.live && this.stage.aimed >= 0) this.ask = { accuse: this.stage.aimed } }
  confirm(code = 'Enter'): void { if (!this.live) return; const r = this.reign; if (r.waiting) this.go(); else if (r.phase === 'OATH') { if (code.startsWith('Shift')) r.skipOath(); else r.vow() } else if (r.trial?.id === 'traitors') this.accuse(); else if (r.phase === 'P0_DECREE' && r.picked < 0) r.bus.emit('refused', { what: 'relic' }); else if (r.phase === 'P0_DECREE' && r.picked >= 0) r.pick(r.picked); else if (r.phase === 'P1_SATCHEL') r.close() }
  /** After the mockery or an ending. */
  go(): void { const r = this.reign; if (r.waiting === 'retry') r.retry(); else if (r.waiting === 'end') { this.newReign(FRESH); this.reign.begin() } }
  restart(): void { this.save.court = null; writeSave(this.save); this.newReign(FRESH); this.reign.begin(); this.pause(false) }
  pause(on: boolean): void { const h = this.hud; if (h.state !== 'play' || h.paused === on) return; h.paused = on; this.input.clear(); this.pushed = 0; this.sound.pause(on); if (!on) { this.skip = performance.now() + 120; writeSave(this.save) } }
  settings(): void { this.sound.volumes(this.save.volumes); this.stage.rig.calm = this.save.calm; writeSave(this.save) }

  /** The heavy blow being gathered: how far, and where over the ruler's head on the screen. */
  gathered(): { k: number; x: number; y: number } | null { const c = this.reign.phase === 'P2_CLASH' ? this.reign.clash : null; const k = c?.gathered ?? 0; return c && k > 0.16 ? { k, ...this.stage.screen(c.ruler.x, 2.75, c.ruler.z) } : null }
  /** The sword dance, when five dots glow. */
  dance(): void { if (this.live && this.reign.phase === 'P2_CLASH') this.input.dance() }
  // ── one frame ──

  private readonly tick = (now: number): void => {
    requestAnimationFrame(this.tick)
    const real = (now - this.last) / 1000; this.last = now; if (this.frozen) return
    const dt = Math.min(0.05, Math.max(0, real)); this.watch(real)
    if (this.hud.paused) { if (this.dirty) { this.stage.update(0); this.dirty = false } return }
    this.advance(dt); this.stage.update(dt); this.dirty = false
  }
  private advance(dt: number): void {
    if (this.hud.state === 'play') { this.rest += dt; while (this.rest >= STEP - 1e-9) { this.rest -= STEP; if (this.bot) playStep(this.reign, this.bot.taste, this.bot.dice, this.bot.memo); else { this.reign.step({ ...(this.input?.take(this.reign.phase === 'P3_VERDICT' || this.riding ? 0 : CAMERA_YAW) ?? { x: 0, z: 0 }), ...(this.pushed && { x: this.pushed }), ...this.ask }); this.ask = {} } } }
    this.sound.update(dt); this.coach(dt); if (this.hud.slammed && (this.lidLeft -= dt) <= 0) this.hud.slammed = false
    this.sync(); for (const f of this.frame) f(this)
  }
  /** Slow for seconds on end: the simpler picture, from the next start on, and at once a little less to draw. */
  private watch(real: number): void { if (this.view.tier === 'low' || this.hud.state !== 'play' || real > 0.5 || document.hidden) return; this.frames.push(real); if (this.frames.length < 120) return; const mid = [...this.frames].sort((a, b) => a - b)[60]!; this.frames.length = 0; this.slow = mid > 1 / 37 ? this.slow + 1 : 0; if (this.slow >= 2 && !this.save.low) { this.save.low = true; writeSave(this.save); this.stage.lighten() } }

  /** Which hint is due. One at a time, never on a timer, gone once its action has worked three times. */
  private coach(dt: number): void {
    const r = this.reign; const h = this.hud; let hint: Lesson | null = null
    if (h.state === 'play' && r.running && !r.waiting) {
      if (r.phase === 'P0_DECREE' && !r.decree && !this.known('decree')) hint = 'decree'
      if (r.phase === 'P1_SATCHEL' && !r.clock.rushing && r.slotted.length < r.slots && !this.known('relic')) hint = 'relic'
      if (r.phase === 'P4_FINISHER' && r.beats.includes(null) && !this.known('strike')) hint = 'strike'
      if (r.phase === 'P3_VERDICT' && !r.scales?.full && !this.known('scales')) hint = 'scales'
      const c = r.clash; if (r.phase === 'P2_CLASH' && c) {
        if (c.ruler.moving > 1) this.moved += dt; if (this.moved > 0.9) { this.moved = -99; for (let i = 0; i < LEARNED; i++) this.learn('move') }
        const near = Math.hypot(c.champion.x - c.ruler.x, c.champion.z - c.ruler.z) < 2.7; const threat = c.marks.find(m => c.inside(m)); this.still += dt
        if (threat && !threat.block && !this.known('dash')) hint = 'dash'; else if (threat?.block && !this.known('parry')) hint = 'parry'; else if (c.ruler.glow >= MOVES.dance.dots && !this.known('dance')) hint = 'dance'; else if (near && (!this.known('cleave') || this.still > 4 || c.champion.state === 'broken')) hint = 'cleave'; else if (!this.known('move')) hint = 'move'; else if (this.known('cleave') && !this.known('heavy') && !threat) hint = 'heavy'
      }
    }
    const j = this.riding ? r.joust : null
    if (j && !j.met && h.state === 'play') { if (j.tell && j.tell.t > j.tell.long * 0.35) { if (j.tell.block && !this.known('shield')) hint = 'shield'; else if (!j.tell.block && !this.known('lean')) hint = 'lean' } if (!hint && !this.known('aim')) hint = 'aim'; else if (!hint && !this.known('spur') && j.ruler.spurs === 0 && j.until > 0.6) hint = 'spur' }
    if (r.phase === 'P5_CORONATION' && !r.waiting && r.acclaim?.due.length && !this.known('call')) hint = 'call'; if (r.phase === 'OATH' && r.running && !this.known('vow')) hint = 'vow'
    h.hint = hint
  }
  private moved = 0

  private sync(): void {
    const r = this.reign; const h = this.hud; const c = r.phase === 'P2_CLASH' ? r.duel : null; const j = this.riding ? r.joust : null
    h.phase = r.phase; h.court = r.court; h.running = r.running; h.waiting = r.waiting; h.rushing = r.clock.rushing; h.late = r.running && !r.waiting && r.clock.remaining <= 3
    h.picked = r.picked; h.decree = r.decree; h.slots = r.slots; h.hp = Math.round(r.hp); h.maxHp = r.maxHp; h.tyranny = r.tyranny; h.score = r.score; h.parries = r.parries; h.clutches = r.clutches
    h.outcome = r.outcome; h.pips = r.scales?.pips ?? 0; h.steady = !!r.scales?.full; h.sigil = r.sigil; h.mercies = r.mercies; h.needed = r.needed; h.sentence = r.sentence; h.broken = c?.champion.state === 'broken'
    const same = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])
    if (!same(h.slotted, r.slotted)) h.slotted = [...r.slotted]; if (!same(h.beats, r.beats)) h.beats = [...r.beats]; if (c && !same(h.used, c.used)) h.used = [...c.used]; if (!c && h.used.length) h.used = []
    h.glow = r.phase === 'P2_CLASH' ? r.clash?.ruler.glow ?? 0 : 0; h.dancing = r.clash?.ruler.state === 'dance'
    h.ridden = r.lists; h.lists = !!j; if (j) { h.pass = j.pass; h.spurs = j.ruler.spurs; h.spear = j.tell && !j.met ? (j.tell.block ? 'shield' : 'lean') : null; h.rest = Math.ceil((j.max - j.champion.posture) / LISTS.power.good); h.thrown = j.champion.breaks > 0 } else if (h.thrusts.length && r.phase !== 'P2_CLASH') h.thrusts = []
    const said = r.acclaim?.calls ?? []; if (h.calls.length !== said.length || said.some((q, i) => q.grade !== h.calls[i])) h.calls = said.map(q => q.grade); if (!same(h.vows, r.vows)) h.vows = [...r.vows]
    const t = r.trial; h.trial = t?.id ?? null; if (t) { h.goal = t.goal; h.done = t.done; h.wrong = t.wrong; h.round = t.round; h.letter = t.letter; h.letters = t.letters; h.locked = t.lock > 0 } else if (h.answered) h.answered = null
    const v = r.vault; if (!same(h.vault.map(q => q.id + q.chained), v.map(q => q.id + q.chained))) h.vault = v
    if (h.caps !== (this.input?.caps.size ?? 0)) h.caps = this.input.caps.size
    this.sound.onLine = this.show
  }
  private readonly show = (k: LineKey | null): void => { if (k !== this.lineShown) { this.lineShown = k; this.hud.line = k } }

  // ── for tests in a real browser (dev and qa builds) ──

  qa = {
    /** Stop the clock on the wall: from here on only run() moves the game. */
    freeze: (): void => { this.frozen = true; this.any(); this.skip = 0 },
    free: (): void => { this.frozen = false; this.last = performance.now() },
    bot: (taste: Taste | null, seed = 5): void => { this.bot = taste && { taste, dice: dice(seed), memo: new Map() } },
    court: (court: Court, more: Partial<CourtStart> = {}): void => { this.newReign({ ...FRESH, court, ...more }); this.reign.begin() },
    /** This court with the lance (or, on foot, with the sword). */
    duel: (court: Court, lance = true, more: Partial<CourtStart> = {}): void => { this.newReign({ ...FRESH, court, ...more }); this.ways.lances = (court - 1 + (lance ? 0 : 1)) % 2; this.reign.begin() },
    oath: (): void => { this.newReign(FRESH, true, true); this.reign.begin(); this.sound.tell() },
    trial: (id: TrialId): void => { this.newReign({ ...FRESH }); this.ways.trials = [id, id]; this.reign.begin() },
    run: (seconds: number): void => { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { this.rest = 0; this.advance(STEP); this.stage.update(STEP, i === n - 1) } },
    until: (phase: Phase, at = 0): void => { for (let i = 0; i < 60 * 160 && !(this.reign.phase === phase && this.reign.clock.elapsed >= at); i++) { this.rest = 0; this.advance(STEP); this.stage.update(STEP, false) } this.stage.update(0) },
    info: () => ({ calls: this.view.renderer.info.render.calls, tris: this.view.renderer.info.render.triangles, programs: this.view.renderer.info.programs?.length, ratio: this.view.renderer.getPixelRatio(), tier: this.view.tier }),
  }
}
