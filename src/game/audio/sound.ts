import type { Bus, Phase } from '../sim/bus'
import type { Reign } from '../sim/reign'
import { LINES, type LineKey } from './lines'
import { LEAD, Music, spotOf } from './music'
import { CODE_MADE } from './recorded'
import { levelOf, notesAt, STEP_SECONDS, STEPS, type Mood } from './score'
import { BEATS } from '../sim/data'
import { EFFECTS, RATE, VOICES, works, type EffectName, type VoiceName } from './synth'
import SynthWorker from './synth.worker.ts?worker&inline'

export interface Volumes { music: number; sfx: number; voice: number }
const DUCK = 10 ** (-9 / 20)
/** Seconds before a beat of the sentence at which its three drum strokes fall. */
const LEADS = [0.9, 0.6, 0.3]

/** Effects, music on the phase clock, and the Herald. Silent until the first gesture; the game never waits for it. */
export class Sound {
  onLine: (key: LineKey | null) => void = () => {}
  private ctx: AudioContext | null = null
  private out!: GainNode; private sfx!: GainNode; private impact!: GainNode; private music!: GainNode; private duck!: GainNode; private dip!: GainNode; private voice!: GainNode; private score: Music | null = null; private echo!: ConvolverNode; private bed: AudioBufferSourceNode | null = null
  private readonly buffers = new Map<string, AudioBuffer>(); private readonly files = new Map<LineKey, Promise<ArrayBuffer | null>>(); private readonly spoken = new Map<LineKey, AudioBuffer>()
  private phase: Phase = 'P0_DECREE'; private step = -1; private mood: Mood = 'win'; private mute = false
  private now: { key: LineKey; src: AudioBufferSourceNode | null; until: number; began: number } | null = null; private queue: LineKey[] = []; private clock = 0; private last = new Map<string, number>()
  private vol: Volumes = { music: 0.7, sfx: 0.9, voice: 1 }

  constructor(private readonly get: () => Reign) {}

  /** Recordings are fetched while the hall is built (effects first, then the music) and join in as they come; the game does not wait for them. What does not arrive is worked out by code. */
  build(): void {
    this.synth(['@l', '@r', ...CODE_MADE])
    const names = (Object.keys(EFFECTS) as EffectName[]).filter(n => !CODE_MADE.includes(n))
    const effects = Promise.all(names.map(async n => ((await this.load(n, `sfx/${n}`)) ? '' : n))).then(all => { const lost = all.filter(Boolean); if (lost.length) this.synth(lost) })
    void (async () => { await effects; for (const n of ['play', 'win', 'loss', 'iron', 'boss']) if (!(await this.load(n, `music/${n}`)) && (n === 'play' || n === 'boss')) this.fallback() })()
  }
  /** Decoded before the first gesture: an offline context may do that. */
  private async load(name: string, path: string): Promise<boolean> {
    try {
      const r = await fetch(`./audio/${path}.mp3`, { priority: 'low' }); if (!r.ok) return false
      const b = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer())
      // An encoder puts a few hundredths of silence in front; a blow must sound at once.
      if (path.startsWith('sfx') && name !== 'fire') { const x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]!) < 0.002) i++; this.at.set(b, Math.max(0, i - 24) / b.sampleRate) }
      this.keep(name, b); return true
    } catch { return false }
  }
  /** Where a recording begins to sound. */
  private readonly at = new WeakMap<AudioBuffer, number>()
  private keep(name: string, b: AudioBuffer): void { this.buffers.set(name, b); if (this.ctx) this.take() }
  /** No track: the code-made score plays. */
  private fallback(): void { if (this.plain) return; this.plain = true; this.synth(Object.keys(VOICES).map(n => `~${n}`)) }
  private plain = false
  private synth(names: string[]): void {
    const keep = (name: string, data: Float32Array<ArrayBuffer>): void => { const b = new AudioBuffer({ length: data.length, sampleRate: RATE }); b.copyToChannel(data, 0); this.keep(name, b) }
    // Some frames allow no worker: then one sound at a time here, with room for pictures in between.
    let alone = false
    const here = (): void => { if (alone) return; alone = true; const all = works(names); const next = (): void => { const r = all.next(); if (r.done) return; keep(...r.value); setTimeout(next, 30) }; next() }
    try {
      const w = new SynthWorker()
      w.onmessage = (e: MessageEvent<{ name: string; data: Float32Array<ArrayBuffer> }>) => { if (e.data.name) keep(e.data.name, e.data.data); else w.terminate() }
      w.onerror = () => { w.terminate(); here() }
      w.postMessage(names)
    } catch { here() }
  }
  private take(): void {
    const c = this.ctx!; const l = this.buffers.get('@l'); const r = this.buffers.get('@r')
    if (!this.echo.buffer && l && r) { const ir = c.createBuffer(2, l.length, RATE); ir.copyToChannel(l.getChannelData(0), 0); ir.copyToChannel(r.getChannelData(0), 1); this.echo.buffer = ir }
    const fire = this.buffers.get('fire')
    if (!this.bed && fire) { this.bed = c.createBufferSource(); this.bed.buffer = fire; this.bed.loop = true; if (fire.duration > 8.4) { this.bed.loopStart = LEAD; this.bed.loopEnd = LEAD + 8 } this.bed.connect(this.duck); this.bed.start(0, this.bed.loopStart) }
  }
  fetchLines(match: (k: LineKey) => boolean): void { for (const k of Object.keys(LINES) as LineKey[]) if (match(k) && !this.files.has(k)) this.files.set(k, fetch(`./audio/voice/${k}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null), () => null)) }

  get unlocked(): boolean { return this.ctx?.state === 'running' }
  /** Call from a gesture. */
  unlock(): void {
    if (!this.ctx) this.start()
    if (this.ctx!.state !== 'running') void this.ctx!.resume().catch(() => {})
  }
  private start(): void {
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); const gain = (to: AudioNode, g = 1): GainNode => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n }
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.16; limit.connect(c.destination)
    this.out = gain(limit, 0.9); this.duck = gain(this.out); this.dip = gain(this.duck); this.music = gain(this.dip); this.score = new Music(this.music, n => this.buffers.get(n)); this.impact = gain(this.out); this.sfx = gain(this.impact, 0.78); this.voice = gain(this.out)
    this.echo = c.createConvolver(); this.echo.normalize = false; this.echo.connect(gain(this.duck, 0.3))
    this.take()
    this.volumes(this.vol)
  }
  volumes(v: Volumes): void { this.vol = { ...v }; if (!this.ctx) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(v.music ** 1.6 * 0.62, t, 0.05); this.impact.gain.setTargetAtTime(v.sfx ** 1.6, t, 0.05); this.voice.gain.setTargetAtTime(v.voice ** 1.6 * 1.15, t, 0.05) }
  /** An open pause: the music goes behind a wall, the Herald stops in the middle of the word and goes on from there. */
  pause(on: boolean): void {
    this.paused = on; const c = this.ctx; if (!c) return; this.score!.mood(this.wall()); const n = this.now
    if (on && n?.src) { try { n.src.stop(c.currentTime + 0.03) } catch { /* already over */ } n.src = null; this.cutAt = this.clock - n.began } else if (!on && n && this.cutAt >= 0) { const b = this.spoken.get(n.key); if (b && this.cutAt < b.duration) { n.src = c.createBufferSource(); n.src.buffer = b; n.src.connect(this.voice); n.src.start(0, this.cutAt) } }
    if (!on) { this.cutAt = -1; this.placed = '' }
  }
  private paused = false; private cutAt = -1
  private wall(): 'full' | 'paused' | 'lost' { return this.paused ? 'paused' : this.mood === 'loss' && this.phase === 'P5_CORONATION' && this.get().sentence ? 'lost' : 'full' }
  /** A hidden tab is silent. */
  hold(on: boolean): void { if (!this.ctx) return; if (on) void this.ctx.suspend().catch(() => {}); else if (navigator.userActivation?.hasBeenActive !== false) void this.ctx.resume().catch(() => {}) }

  play(name: EffectName, o: { gain?: number; rate?: number; pan?: number; wet?: number; gap?: number } = {}): void {
    if (!this.unlocked) return
    const c = this.ctx!; if (o.gap && c.currentTime - (this.last.get(name) ?? -9) < o.gap) return; this.last.set(name, c.currentTime)
    this.fire(this.buffers.get(name), this.sfx, c.currentTime, (o.gain ?? 1), o.rate ?? 1, o.wet ?? 0.16, o.pan ?? 0)
  }
  private fire(b: AudioBuffer | undefined, to: AudioNode, when: number, gain: number, rate: number, wet: number, pan: number): void {
    if (!b) return
    const c = this.ctx!; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = c.createGain(); g.gain.value = gain; s.connect(g)
    if (pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p); p.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.echo) } } else { g.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.echo) } }
    s.start(when, this.at.get(b) ?? 0)
  }

  /** A hoof on the track: heavier the faster, his from ahead and further off. */
  hoof(who: 'ruler' | 'champion', v: number): void { this.play(who === 'ruler' ? 'step' : 'stomp', { gain: who === 'ruler' ? Math.min(1.3, 0.35 + v * 0.11) : Math.min(0.5, 0.1 + v * 0.045), rate: (who === 'ruler' ? 0.62 : 0.8) + Math.random() * 0.16, wet: 0.05, pan: who === 'ruler' ? 0.12 : -0.18, gap: 0.03 }) }

  // ── the Herald ──

  /** `cut`: speak at once. Else after the line that is on. */
  say(key: LineKey, cut = false): void {
    if (this.mute && this.phase === 'P2_CLASH') return
    if (cut) { this.queue = [key]; this.shut() } else this.queue = [...this.queue.slice(-1), key]
    void this.decode(key)
  }
  private shut(): void { if (!this.now) return; const n = this.now; this.now = null; if (n.src && this.ctx) { try { n.src.stop(this.ctx.currentTime + 0.03) } catch { /* already over */ } } }
  private async decode(key: LineKey): Promise<void> { this.fetchLines(k => k === key); if (this.spoken.has(key)) return; const raw = await this.files.get(key); if (raw && this.ctx && !this.spoken.has(key)) { try { this.spoken.set(key, await this.ctx.decodeAudioData(raw.slice(0))) } catch { /* the subtitle stands alone */ } } }
  private herald(dt: number): void {
    this.clock += dt
    if (this.now && this.clock >= this.now.until) this.now = null
    const next = this.queue[0]
    if (!this.now && next) {
      const b = this.spoken.get(next)
      // A line that is still loading may come a blink late; the words do not wait longer than that.
      if (!b && this.unlocked && (this.waited += dt) < 0.35) return
      this.waited = 0; this.queue.shift(); let src: AudioBufferSourceNode | null = null
      if (b && this.unlocked) { src = this.ctx!.createBufferSource(); src.buffer = b; src.connect(this.voice); src.start() }
      this.now = { key: next, src, until: this.clock + (b?.duration ?? LINES[next].max * 0.85) + 0.12, began: this.clock }
    }
    this.onLine(this.now?.key ?? null)
    if (this.ctx) this.duck.gain.setTargetAtTime(this.now?.src ? DUCK : 1, this.ctx.currentTime, this.now?.src ? 0.05 : 0.22)
  }
  private waited = 0

  // ── one frame ──

  update(dt: number): void {
    this.herald(dt)
    if (!this.unlocked) return
    const r = this.get(); if (!r.running) return
    if (!this.plain) { this.follow(r); return }
    if (r.waiting) { this.step = -1; return }
    // The code-made score reads the phase clock and is scheduled a little ahead; while the clock races only the drum runs along.
    const c = this.ctx!; const t = r.clock.elapsed; const ahead = Math.min(STEPS - 1, Math.floor((t + 0.09) / STEP_SECONDS))
    while (this.step < ahead) { this.step++; if (r.clock.rushing) { if (this.step % 4 === 0) this.fire(this.buffers.get('~drum'), this.music, c.currentTime, 0.4, 1 + this.step / 90, 0.2, 0); continue } const when = Math.max(c.currentTime, c.currentTime + this.step * STEP_SECONDS - t); for (const n of notesAt(this.phase, this.step, r.court, this.mood)) this.fire(this.buffers.get(`~${n.v satisfies VoiceName}`), this.music, when, n.g * levelOf(this.phase, this.mood), 2 ** (n.n / 12), n.v === 'low' || n.v === 'drum' ? 0.1 : 0.3, n.v === 'lute' ? -0.25 : n.v === 'brass' ? 0.2 : 0) }
  }

  /** The track is where the phase is: checked once when a phase (or the game after a pause) begins, then it runs on by itself. */
  private follow(r: Reign): void {
    const t = r.clock.elapsed; const key = `${this.phase} ${r.court}`; const racing = r.clock.rushing
    if (key !== this.placed && !r.waiting) { const s = spotOf(this.phase, r.court); if (this.score!.go(s.track, s.at + t)) this.placed = key }
    // A sealed ruling lets the clock race: a drum runs along with it. And three rising strokes lead into every beat of the sentence.
    if (racing && !r.waiting) { const n = Math.floor(t / 0.62); if (n !== this.roll) { this.roll = n; this.play('war', { gain: 0.26, rate: 1 + t / 22, wet: 0.1 }) } } else this.roll = -1
    if (this.phase === 'P4_FINISHER') for (const b of BEATS) for (const [i, d] of LEADS.entries()) { const at = 10 - b - d; if (this.heard < at && t >= at) this.play('war', { gain: 0.2 + i * 0.13, rate: 1.25 + i * 0.12, wet: 0.1 }) }
    this.heard = t
  }
  private placed = ''; private roll = -1; private heard = 0
  /** A great blow: the music steps back for a moment. */
  private stagger(depth = 0.5, long = 0.3): void { if (!this.ctx) return; const g = this.dip.gain; const t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.012); g.setTargetAtTime(1, t + long, 0.22) }

  private oath = 0
  /** The oath, sentence by sentence, each with its picture. */
  tell(): void { if (this.phase === 'OATH' && this.oath < 4) this.say(`oath_${++this.oath as 1 | 2 | 3 | 4}`, true) }

  bind(bus: Bus): void {
    const at = (x: number): number => x / 7
    bus.on('phase', e => {
      this.phase = e.phase; this.step = -1; this.placed = ''; this.heard = 0; if (this.score) { this.score.hush(); this.score.mood(this.wall()) } this.queue = this.queue.slice(-1); if (e.phase === 'P0_DECREE') this.mute = false
      if (e.phase === 'P0_DECREE') { this.say(`decree_${e.court}`, true); this.fetchLines(k => !k.startsWith('ending_') && (!/_[123]$/.test(k) || k.endsWith(`_${e.court}`) || k.startsWith('mockery'))) }
      if (e.phase === 'OATH') { this.oath = 0; this.fetchLines(k => k.startsWith('oath_') || k === 'decree_1'); if (this.get().running) this.tell() }
      if (e.phase === 'P5_CORONATION') this.fetchLines(k => k.startsWith('trial_') || k === 'seized' || k === 'knife')
      if (e.phase === 'P1_SATCHEL') { this.say(`satchel_${e.court}`); this.play('creak') }
      if (e.phase === 'P2_CLASH') { this.shut(); this.queue = []; this.play('heavy'); this.play('parry', { gain: 0.5, rate: 0.75 }); this.say(this.get().joust && e.court === 3 ? 'clash_1' : `clash_${e.court}`, true) }
      if (e.phase === 'P3_VERDICT') this.play('stone')
      if (e.phase === 'P4_FINISHER') { this.play('anvil', { gain: 0.8, rate: 0.8 }); this.say(this.get().needed > 1 ? 'finisher_last' : 'finisher', true); this.fetchLines(k => k.startsWith('ending_')) }
    })
    bus.on('second', e => { if (e.left <= 3 && this.phase !== 'P5_CORONATION') { this.play(e.left % 2 ? 'tick' : 'tock', { gain: 1.3 }) } else this.play(e.left % 2 ? 'tick' : 'tock', { gain: 0.62 }); if (e.left === 2 && this.phase === 'P0_DECREE' && this.get().picked < 0) this.say('decree_now', true) })
    bus.on('half', e => { if (this.phase === 'P5_CORONATION') return; if (e.left % 1) this.play(e.left > 1.6 ? 'tock' : 'tick', { gain: 1.1 }); if (e.left === 1.5 || e.left === 0.5) this.play('war', { gain: 0.8 }) })
    bus.on('zero', e => { this.play(e.phase === 'P1_SATCHEL' ? 'lid' : 'gavel'); if (e.phase !== 'P5_CORONATION') this.play('war', { gain: 0.7 }) })
    bus.on('second', e => { if (this.phase === 'OATH' && (e.left === 7 || e.left === 5 || e.left === 2)) this.tell() })
    bus.on('trial', e => this.say(`trial_${e.id}`, true)); bus.on('tried', e => this.say(e.done >= e.goal * 0.6 ? 'trial_good' : 'trial_poor', true))
    bus.on('toss', () => this.play('dash', { gain: 0.5, rate: 1.3 + Math.random() * 0.3 })); bus.on('caught', e => this.play('slot', { gain: 1.1, rate: 0.9 + Math.min(12, e.n) * 0.045 }))
    bus.on('round', () => this.play('ready', { gain: 0.8 })); bus.on('accuse', e => { if (e.right) { this.play('smash', { wet: 0.4 }); this.say('seized', true) } else this.play('jeer', { gain: 0.5, rate: 1.2 }) }); bus.on('knife', () => { this.play('hurt'); this.play('parry', { rate: 1.4 }); this.say('knife', true) })
    bus.on('petition', e => { this.play(e.stamp ? 'seal' : 'phial', { gain: e.stamp ? 1 : 0.8, rate: 1.1 }); if (!e.right) this.play('no') })
    bus.on('heave', e => this.play('dash', { gain: 0.55, rate: 0.85, pan: e.side * 0.5 })); bus.on('weigh', e => { this.play('stomp', { gain: 1.1, rate: 0.8, pan: e.side * 0.4 }); this.play('anvil', { gain: 0.34, rate: 1.5 - e.mass * 0.5, pan: e.side * 0.4 }) })
    bus.on('clank', e => this.play('anvil2', { gain: 0.4, rate: 0.7, pan: e.side * 0.4, gap: 0.25 })); bus.on('pip', e => { this.play('slot', { gain: 1, rate: 0.86 + e.n * 0.045 }); if (e.full) this.play('crest', { gain: 0.9, wet: 0.5 }) })
    bus.on('lock', () => this.say('locked', true))
    bus.on('pick', () => this.play('pick'))
    bus.on('seal', e => { this.mute = e.id === 'ignore'; this.play('seal'); this.say(e.id === 'silence' ? 'silence' : `seal_${e.id}`, true) })
    bus.on('relic', e => this.play(e.on ? 'slot' : 'unslot'))
    bus.on('refused', () => this.play('no', { gap: 0.12 }))
    bus.on('swing', e => this.play((['swing', 'swing2', 'heavy'] as const)[e.combo]!, { rate: 0.95 + Math.random() * 0.1 }))
    bus.on('hit', e => this.play(e.heavy ? 'smash' : Math.random() < 0.5 ? 'hit' : 'hit2', { pan: at(e.x), rate: 0.95 + Math.random() * 0.1 }))
    bus.on('charging', () => this.play('gather', { gain: 1, rate: 0.5 })); bus.on('charged', () => { this.play('ready', { gain: 1.1, rate: 0.8, wet: 0.4 }); this.play('ignite', { gain: 0.35, rate: 1.4 }) })
    bus.on('heavy', e => { this.play('heavy', { gain: 0.8 + e.k * 0.5, rate: 0.95 - e.k * 0.2 }); if (e.hit) { this.play('slam', { gain: 0.5 + e.k * 0.7, wet: 0.4 }); if (e.k > 0.5) { this.play('crack', { gain: 0.7, rate: 0.9 }); this.stagger() } } }); bus.on('tumble', () => this.play('fall', { gain: 0.6, rate: 1.3 }))
    bus.on('glow', e => { if (e.n) this.play('slot', { gain: 0.5, rate: 0.9 + e.n * 0.12 }); if (e.n === 5) this.play('crest', { gain: 0.7, rate: 1.15, wet: 0.4 }) })
    bus.on('dance', () => { this.play('phial', { gain: 0.6, rate: 0.7 }); this.play('rush', { gain: 0.7, rate: 1.3 }) }); bus.on('cut', e => this.play(e.last ? 'heavy' : e.index % 2 ? 'swing2' : 'swing', { gain: 1, rate: e.last ? 0.85 : 1.15 + e.index * 0.05, pan: Math.sin(e.yaw) * -0.35, gap: 0.02 }))
    bus.on('parryUp', () => this.play('guard')); bus.on('parried', e => { this.play(e.perfect ? 'perfect' : 'parry', { wet: 0.4 }); if (e.perfect) this.stagger(0.55, 0.2) }); bus.on('dash', () => this.play('dash'))
    bus.on('hurt', () => this.play('hurt')); bus.on('windup', e => { if (e.kind !== 'drag') this.play('gather', { gain: e.kind === 'pendulum' ? 0.8 : 1 }) })
    bus.on('land', e => { if (e.kind === 'slam') this.play('slam', { wet: 0.4 }); else if (e.kind === 'charge') this.play('rush'); else if (e.kind === 'sigils') this.play('sigil', { pan: at(e.x), gap: 0.05 }); else if (e.kind === 'ember') this.play('ember', { pan: at(e.x) }); else this.play('heavy', { rate: 0.72, gain: 1.2 }) })
    bus.on('broken', () => { this.stagger(); this.play('crack', { wet: 0.4 }); this.say('broken', true) }); bus.on('down', () => { this.play('fall', { wet: 0.4 }); this.say('down', true) }); bus.on('up', () => this.play('rise'))
    bus.on('horn', () => this.play('horn', { wet: 0.5 })); bus.on('phial', () => this.play('phial')); bus.on('ignite', () => this.play('ignite')); bus.on('drag', () => this.play('drag')); bus.on('heal', () => this.play('heal', { gap: 0.2 }))
    bus.on('outcome', e => this.say(`verdict_${e.outcome}`, true)); bus.on('sigilOpen', () => this.play('ready', { wet: 0.4 })); bus.on('sigil', () => this.play('crest', { wet: 0.5 }))
    // The lists: hooves come from the stage (hoof), the rest is iron and splintering ash.
    bus.on('charge', () => { this.play('horn', { gain: 0.6, rate: 1.22, wet: 0.4 }); this.play('cheer', { gain: 0.35, wet: 0.4 }) }); bus.on('spur', e => { this.play('dash', { gain: 0.8, rate: 0.9 + e.n * 0.12 }); this.play('ready', { gain: 0.35, rate: 1 + e.n * 0.14 }) })
    bus.on('thrust', e => { if (e.grade === 'miss') { this.play('swing', { rate: 0.7 }); this.play('jeer', { gain: 0.35, rate: 1.15 }); return } const full = e.grade === 'perfect'; if (e.grade !== 'glance') this.stagger(); this.play(e.grade === 'glance' ? 'parry' : 'smash', { gain: 1.1, rate: full ? 0.86 : 1, wet: 0.4 }); this.play('crack', { gain: e.grade === 'glance' ? 0.4 : 0.85, rate: 1.25 }); if (e.grade !== 'glance') this.play('cheer', { gain: full ? 0.8 : 0.5, wet: 0.4 }) })
    bus.on('call', e => { if (e.grade === 'miss') { this.play('miss'); return } this.play(e.won ? 'crest' : 'swing2', { gain: 0.8, rate: 0.92 + e.index * 0.06, pan: e.side * 0.4, wet: 0.3 }); if (e.won) this.play('cheer', { gain: 0.5, pan: e.side * 0.6, rate: 0.95 + Math.random() * 0.1, wet: 0.4 }); else this.play('hit2', { gain: 0.7, pan: e.side * 0.4 }) })
    bus.on('vow', e => { this.play(e.good ? 'anvil2' : 'miss', { gain: 0.8, rate: 0.8 + e.index * 0.1, wet: 0.5 }) })
    bus.on('beat', e => { if (e.grade === 'miss') this.play('miss'); else { this.play(e.grade === 'perfect' ? 'anvil2' : 'anvil', { wet: 0.4 }); this.play('smash'); this.stagger(e.grade === 'perfect' ? 0.35 : 0.5) } })
    bus.on('sentence', e => {
      this.mood = !e.won ? 'loss' : e.ending === 'IRON_TYRANT' ? 'iron' : 'win'; if (this.unlocked) { this.score!.sting(this.mood); this.score!.mood(this.wall()) }
      this.play(e.won ? (e.ending === 'IRON_TYRANT' ? 'murmur' : 'cheer') : 'jeer', { wet: 0.4 })
      this.say(e.ending ? ({ TRUE_SOVEREIGN: 'ending_true', IRON_TYRANT: 'ending_iron', SHATTERED_CROWN: 'ending_shattered' } as const)[e.ending] : !e.won ? (this.get().retries % 2 ? 'mockery_2' : 'mockery_1') : e.botched ? 'botched' : e.mercy ? 'win_spare' : 'win_execute', true)
    })
    bus.on('second', e => { if (this.phase === 'P5_CORONATION' && e.left % 3 === 0 && this.get().sentence) this.play(this.mood === 'loss' ? 'jeer' : this.mood === 'iron' ? 'murmur' : 'cheer', { gain: 0.55, rate: 0.94 + Math.random() * 0.12, wet: 0.4 }) })
  }
}
