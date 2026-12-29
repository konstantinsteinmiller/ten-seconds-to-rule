import { Vector3 } from 'three'
import type { Clash } from '../sim/clash'
import { CUTS, MOVES, SHAPES, type Court } from '../sim/data'
import { type Body, type ClipName, clipOf, long, mark } from './motion'

/** Which recorded movement plays for what the rules say. The rules set the moments (a blow lands now), the clip is fitted to them. */
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v))
const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
/** Runs up to a mark at the time the rules hit, then on at its own pace. */
const strike = (b: Body, clip: ClipName, t: number, hit: number, lead: number, after = 1.15, fade = 0.07): void => { const m = mark(clip, 'hit'); b.hold(clip, t < hit ? m - lead * (1 - (t / hit) ** 1.6) : Math.min(long(clip), m + (t - hit) * after), fade) }

export class Walker {
  phase = 0; private lastStep = 0
  /** Feet that match the ground covered. `gait`: the clip whose legs walk. */
  go(b: Body, gait: ClipName, speed: number, dir: number, k: number, dt: number, onStep: (speed: number) => void): void {
    const c = clipOf(gait); const cycle = (c.travel ?? 1) * b.scale * (gait === 'run' ? 1.25 : 1.1); this.phase = (this.phase + (speed * dt) / cycle) % 1
    b.stride = { clip: gait, time: this.phase * long(gait), yaw: dir, k }; const half = Math.floor(this.phase * 2); if (half !== this.lastStep && k > 0.5) { this.lastStep = half; onStep(speed) }
  }
}

const SWINGS = [{ clip: 'cut1', hit: 0.1, lead: 0.2 }, { clip: 'cut2', hit: 0.1, lead: 0.2 }, { clip: 'cut3', hit: 0.15, lead: 0.27 }] as const
export interface Runner { x: number; z: number; vx: number; vz: number; yaw: number; state: string; t: number }
export class RulerAct {
  readonly walk = new Walker(); private tail: { clip: ClipName; at: number } | null = null
  constructor(readonly b: Body) {}
  clash(c: Clash, dt: number, onStep: (s: number) => void): void {
    const r = c.ruler; const e = c.champion; const { b } = this; b.stride = null; b.x = r.x; b.y = 0; b.z = r.z; b.yaw = r.yaw; b.look.set(e.x, e.y + 1.7, e.z); b.gaze = r.state === 'down' ? 0 : 0.9
    if (r.state !== 'free') this.tail = null
    if (r.state === 'swing') { const s = SWINGS[r.combo]!; strike(b, s.clip, r.t, s.hit, s.lead); this.tail = { clip: s.clip, at: b.time } }
    else if (r.state === 'charge') {
      // The blade goes back over the shoulder and trembles there, the feet keep going.
      const k = clamp(r.t / 0.35); b.hold('cut3', 0.02 + 0.1 * k * (2 - k) + Math.sin(r.held * 34) * 0.004 * clamp(r.held / 2), 0.14); const v = Math.hypot(r.vx, r.vz); if (v > 0.35) { let dir = angle(Math.atan2(r.vx, r.vz) - r.yaw); const back = Math.abs(dir) > 1.75; if (back) dir = angle(dir + Math.PI); this.walk.go(b, back ? 'back' : 'run', v, clamp(dir, -1.1, 1.1), clamp(v / 1.4), dt, onStep) }
    } else if (r.state === 'heavy') { strike(b, 'cut3', r.t, MOVES.heavy.hit, 0.27, 1.05, 0.05); this.tail = { clip: 'cut3', at: b.time } }
    else if (r.state === 'dance') {
      const i = Math.min(r.cut, CUTS.length - 1); const from = i ? CUTS[i - 1]! : 0; const after = i ? r.t - from : 9; const clip = (n: number): ClipName => (n === CUTS.length - 1 ? 'cut3' : n % 2 ? 'cut2' : 'cut1')
      // Each cut runs on for a moment before the next one is drawn back.
      if (r.cut >= CUTS.length) b.hold('cut3', Math.min(long('cut3') - 0.05, mark('cut3', 'hit') + (r.t - CUTS.at(-1)!) * 1.1), 0.05)
      else if (after < 0.045) b.hold(clip(i - 1), mark(clip(i - 1), 'hit') + after * 1.6, 0.03)
      else strike(b, clip(i), r.t - from, CUTS[i]! - from, 0.17, 1.2, 0.055)
      this.tail = r.cut >= CUTS.length ? { clip: 'cut3', at: b.time } : null
    } else if (r.state === 'parry') { b.hold('parry', Math.min(long('parry'), mark('parry', 'hit') - 0.06 + r.t * 1.1), 0.06) }
    else if (r.state === 'dash') b.hold('dash', 0.06 + (r.t / 0.22) * 0.42, 0.06)
    else if (r.state === 'hurt') b.hold('hurt', 0.06 + r.t * 1.35, 0.05)
    else if (r.state === 'down') { if (r.t < 0.72) b.hold('fall', 0.12 + r.t * 1.75, 0.08); else b.hold('getUp', (r.t - 0.72) * 2.6, 0.3) }
    else {
      const v = Math.hypot(r.vx, r.vz); const going = v > 0.55
      if (this.tail && !going) { this.tail.at += dt * 1.15; if (this.tail.at > long(this.tail.clip) - 0.12) this.tail = null }
      if (going) this.tail = null
      if (this.tail) b.hold(this.tail.clip, this.tail.at, 0.1)
      else if (!going) b.play('ready', { fade: 0.22 })
      else {
        // Facing the opponent he circles: legs one way, chest the other. Backwards is a walk of its own.
        let dir = angle(Math.atan2(r.vx, r.vz) - r.yaw); const back = Math.abs(dir) > 1.75; if (back) dir = angle(dir + Math.PI); const near = Math.hypot(e.x - r.x, e.z - r.z) < 3.6
        this.walk.go(b, back ? 'back' : 'run', v, clamp(dir, -1.1, 1.1), clamp(v / 1.6), dt, onStep)
        if (near || back) b.play('ready', { fade: 0.18 }); else { b.hold('run', this.walk.phase * long('run'), 0.16) }
      }
    }
  }
  /** Feet alone, no opponent: the tribute. */
  free(r: Runner, look: Vector3 | null, dt: number, onStep: (s: number) => void): void {
    const { b } = this; b.stride = null; b.x = r.x; b.y = 0; b.z = r.z; b.yaw = r.yaw; b.gaze = look ? 0.6 : 0; if (look) b.look.copy(look); const v = Math.hypot(r.vx, r.vz)
    if (r.state === 'dash') b.hold('dash', 0.06 + (r.t / 0.22) * 0.42, 0.06); else if (r.state === 'hurt') b.hold('hurt', 0.06 + r.t * 1.2, 0.05)
    else if (v < 0.55) b.play('ready', { fade: 0.2 }); else { this.walk.go(b, 'run', v, 0, clamp(v / 1.6), dt, onStep); b.hold('run', this.walk.phase * long('run'), 0.14) }
  }
}

/** Two fighters never stand in each other: what of head, chest and hips would overlap is eased apart, for the eye only; the rules keep their own places. A dash slips past on one side. */
const BALLS = [['head', 0.17, 0.17], ['chest', 0.05, 0.18], ['hips', 0, 0.18]] as const
export class Room {
  private readonly r = [0, 0]; private readonly e = [0, 0]; private side = 0; private push = 0; private readonly pr = BALLS.map(() => new Vector3()); private readonly pe = BALLS.map(() => new Vector3())
  clear(): void { this.r.fill(0); this.e.fill(0); this.push = this.side = 0 }
  keep(c: Clash, R: Body, E: Body, dt: number): void {
    const r = c.ruler; const e = c.champion; let dx = r.x - e.x; let dz = r.z - e.z; const d = Math.hypot(dx, dz); const v = Math.hypot(r.vx, r.vz); const goal = [0, 0, 0, 0]
    if (r.state === 'dash' && v > 0.1) {
      const ux = r.vx / v; const uz = r.vz / v; if (!this.side) this.side = dx * -uz + dz * ux < 0 ? -1 : 1
      const along = dx * ux + dz * uz; const beside = (dx * -uz + dz * ux) * this.side; const wide = 0.2 * R.scale + 0.27 * E.scale + 0.12; const go = Math.max(0, Math.sqrt(Math.max(0, wide * wide - along * along)) - beside) * this.side; goal[0] = -uz * go; goal[1] = ux * go; this.push = 0
    } else {
      this.side = 0; if (d < 0.01) { dx = Math.sin(e.yaw); dz = Math.cos(e.yaw) } else { dx /= d; dz /= d }
      let deep = -9
      if (d < 3) { BALLS.forEach(([b, up], i) => { R.point(b, 0, up, 0.02, this.pr[i]!); E.point(b, 0, up, 0.02, this.pe[i]!) }); for (const [i, a] of this.pr.entries()) for (const [j, b] of this.pe.entries()) { const rr = BALLS[i]![2] * R.scale + BALLS[j]![2] * E.scale; const hx = a.x - b.x; const hz = a.z - b.z; const along = hx * dx + hz * dz; const beside = hx * -dz + hz * dx; const h = rr * rr - (a.y - b.y) ** 2 - beside * beside; if (h > 0) deep = Math.max(deep, Math.sqrt(h) - along) } }
      this.push += (clamp(this.push + deep, 0, 1.1) - this.push) * (1 - Math.exp(-dt * 22)); goal[0] = dx * this.push * 0.4; goal[1] = dz * this.push * 0.4; goal[2] = -dx * this.push * 0.6; goal[3] = -dz * this.push * 0.6
    }
    const k = 1 - Math.exp(-dt * 32); this.r[0]! += (goal[0]! - this.r[0]!) * k; this.r[1]! += (goal[1]! - this.r[1]!) * k; this.e[0]! += (goal[2]! - this.e[0]!) * k; this.e[1]! += (goal[3]! - this.e[1]!) * k
    R.x += this.r[0]!; R.z += this.r[1]!; E.x += this.e[0]!; E.z += this.e[1]!
  }
}

/** Each challenger moves like themself: Vance struts, Gorgoroth creeps, the Regent hardly bothers. */
const WAYS: Record<Court, { idle: ClipName; gait: ClipName; carry: ClipName }> = { 1: { idle: 'ready', gait: 'swagger', carry: 'ready' }, 2: { idle: 'prowl', gait: 'creep', carry: 'prowl' }, 3: { idle: 'stand', gait: 'swagger', carry: 'stand' } }
export class ChampionAct {
  readonly walk = new Walker(); private side = 1; private since = 9; private last = ''; private downed = 0
  constructor(readonly b: Body, readonly court: Court) {}
  struck(side: number): void { this.since = 0; this.side = side }
  private blow(side: number): ClipName { return this.court === 2 ? (side > 0 ? 'claw' : 'clawBack') : side > 0 ? 'sweep' : 'sweepBack' }
  clash(c: Clash, dt: number, onStep: (s: number) => void): void {
    const e = c.champion; const r = c.ruler; const { b } = this; const w = WAYS[this.court]; b.stride = null; b.x = e.x; b.y = e.y; b.z = e.z; b.yaw = e.yaw; b.look.set(r.x, 1.5, r.z); b.gaze = e.state === 'broken' ? 0.25 : 0.9; this.since += dt
    if (e.state !== this.last) { this.last = e.state; if (e.state === 'broken') this.downed = 0 }
    if (e.state === 'windup') {
      if (e.kind === 'slam') { const m = long('crouch'); b.hold('crouch', m * clamp(e.t / Math.max(0.01, e.long - SHAPES.slam.leap)), 0.22) }
      else if (e.kind === 'charge') { b.play('paw', { speed: 2.4, fade: 0.25 }) }
      else {
        const clip = this.blow(e.side); const up = mark(clip, 'up'); const hit = mark(clip, 'hit'); const left = e.long - e.t; const quick = 0.17
        if (this.since < 0.24 && e.kind === 'pendulum') { const p = this.blow(this.side); b.hold(p, mark(p, 'hit') + this.since * 1.2, 0.05) }
        else b.hold(clip, left > quick ? up - 0.05 + 0.05 * clamp(1 - (left - quick) / Math.max(0.1, e.long - quick)) - Math.max(0, up - 0.05) * (1 - clamp(e.t / Math.min(0.42, e.long * 0.6))) ** 2 : up + (hit - up) * (1 - left / quick) ** 1.5, 0.18)
      }
      if (e.moving > 0.4) this.walk.go(b, w.gait, e.moving, 0, 0.85, dt, onStep)
    } else if (e.state === 'leap') b.hold('leap', long('leap') * clamp(1 - (e.long - e.t) / SHAPES.slam.leap), 0.08)
    else if (e.state === 'run') { this.walk.phase = (this.walk.phase + dt * 2.6) % 1; b.hold('ram', (this.walk.phase * long('ram')), 0.08) }
    else if (e.state === 'recover') {
      if (e.kind === 'slam') { const t = 0.05 + e.t * 1.0; if (t < long('slam')) b.hold('slam', t, 0.05); else b.play(this.court === 2 ? 'prowl' : 'spent', { fade: 0.35 }) }
      else if (e.kind === 'charge') b.play(this.court === 2 ? 'prowl' : 'spent', { fade: 0.25 })
      else { const p = this.blow(this.side); const t = mark(p, 'hit') + e.t * 1.05; if (t < long(p) - 0.1) b.hold(p, t, 0.05); else b.play(this.court === 2 ? 'prowl' : 'spent', { fade: 0.4 }) }
    } else if (e.state === 'reel') b.hold('reel', 0.05 + Math.min(e.t, 0.7) * 1.0, 0.06)
    else if (e.state === 'tumble') { const k = clamp(e.t / e.long); b.hold('reel', 0.05 + e.t * 1.25, 0.05); b.yaw = e.yaw + Math.PI * 2 * k * k * (3 - 2 * k); b.gaze = 0 }
    else if (e.state === 'broken') { this.downed += dt; if (this.downed < 1.1) b.hold('kneelDown', 0.15 + this.downed * 1.45, 0.14); else b.play('kneel', { fade: 0.3 }) }
    else { b.play(w.idle, { fade: 0.3 }); if (e.moving > 0.4) this.walk.go(b, w.gait, e.moving, 0, 1, dt, onStep) }
  }
}

// ── the court ──

type Mood = 'wait' | 'tense' | 'hush' | 'joy' | 'scorn' | 'dread'
const SCENES: Record<Mood, readonly ClipName[]> = {
  wait: ['watch1', 'watch2', 'watch3', 'watch4', 'watch5', 'chat1', 'chat2'], tense: ['tense', 'watch3', 'watch2', 'watch4', 'tense'], hush: ['watch2', 'watch5', 'watch1', 'tense', 'watch4'],
  joy: ['cheer1', 'cheer4', 'cheer2', 'clap1', 'cheer3', 'cheer5', 'clap2', 'cheer4'], scorn: ['jeer1', 'jeer2', 'jeer3', 'laugh1', 'laugh2', 'jeer2'], dread: ['homage'],
}
/** Where they stand (the right side; the left is its mirror): round the ring, in rows for the traitors' trial, beside the throne at the coronation. Clear of columns, braziers and each other. */
export const HOME: [number, number][] = [[5.1, -2.9], [5.45, 1.0], [5.4, -0.95], [5.2, 2.95], [7.0, 0.02], [4.3, 4.85], [7.0, 4.1]]
export const ROWS: [number, number][] = [[-3.6, -1.9], [0, -1.9], [3.6, -1.9], [-2.7, 0.05], [0.9, 0.05], [-1.8, 2.0], [1.8, 2.0], [-1.8, -1.9], [1.8, -1.9], [-0.9, 0.05], [2.7, 0.05], [-3.6, 2.0], [0, 2.0], [3.6, 2.0]]
/** The same for an upright screen: narrow and deep, wider towards the back as the lens sees it. */
export const ROWS_TALL: [number, number][] = [[-0.85, -1.9], [0.85, -1.9], [-1.35, -0.45], [0, -0.45], [1.35, -0.45], [-0.8, 0.95], [0.8, 0.95], [-1.6, 2.3], [0, 2.3], [1.6, 2.3], [-0.9, 3.6], [0.9, 3.6], [-2.3, 3.7], [2.3, 3.7]]
export const BESIDE: [number, number][] = [[4.7, -9.1], [4.7, -7.3], [5.9, -6.1], [6.4, -8.9], [5.0, -3.1], [6.9, -4.3], [3.9, -1.5]]
export interface Member { body: Body; side: -1 | 1; home: number; /** their place in the hall */ at: [number, number]; left: number; seed: number; row: number; temper: number; burst: number; threw: boolean }
export class Court16 {
  /** In a trial some of them do as they are told: member index to clip. */
  orders: ((i: number) => ClipName | null) | null = null
  readonly folk: Member[] = []; mood: Mood = 'wait'
  /** What everybody watches. */
  readonly focus = new Vector3(0, 1.4, 0); private t = 0
  onThrow: (from: Vector3) => void = () => {}
  add(m: Member): void { this.folk.push(m) }
  /** Of these movements, one that has room beside what the neighbours are doing (with none: the narrowest). */
  private fits(m: Member, list: readonly ClipName[]): ClipName {
    const b = m.body; let free = 9; for (const o of this.folk) { if (o === m) continue; const d = Math.hypot(o.body.x - b.x, o.body.z - b.z); if (d < 3.2) free = Math.min(free, d - Math.max(0.42, clipOf(o.body.clip).wide) * o.body.scale) }
    const ok = list.filter(c => c !== b.clip && clipOf(c).wide * b.scale <= free); return ok[Math.floor(Math.random() * ok.length)] ?? [...list].sort((x, y) => clipOf(x).wide - clipOf(y).wide)[0]!
  }
  /** A change of the scene: they do not all turn at once. */
  set(mood: Mood, spread = 0.9): void { if (mood === this.mood) return; this.mood = mood; for (const m of this.folk) { m.burst = 0; m.left = m.temper * spread } }
  cut(): void { for (const m of this.folk) { this.next(m); m.body.time = m.seed * long(m.body.clip); m.body.snap() } }
  /** Something happened in the ring. `side`: whose people it pleases (0: everybody). */
  burst(kind: 'cheer' | 'duck' | 'clap' | 'groan', side: number, share: number, x = 0, z = 0): void {
    for (const m of this.folk) {
      if (m.burst > 0 && kind !== 'duck') continue; const mine = side === 0 || m.side === side
      if (kind === 'duck') { const d = Math.hypot(m.body.x - x, m.body.z - z); if (d < 4.2 && Math.random() < share) { m.body.play('duck', { again: true, at: 0.1, speed: 1.15, fade: 0.12 }); m.burst = 1.9 } continue }
      if (!mine || Math.random() > share) continue
      const list: readonly ClipName[] = kind === 'cheer' ? ['cheer1', 'cheer4', 'cheer3', 'cheer2'] : kind === 'clap' ? ['clap1', 'clap2', 'cheer3'] : ['jeer1', 'jeer3', 'jeer2']; const c = this.fits(m, list)
      m.left = Math.random() * 0.22; m.burst = 1.3 + Math.random() * 1.1; m.body.play(c, { at: Math.random() * long(c), speed: 1, fade: 0.28 })
    }
  }
  /** Everybody to a place of their own, or back home. */
  stand(places: readonly [number, number][] | null, face: number | [number, number]): void { for (const [i, m] of this.folk.entries()) { const [x, z] = places?.[i] ?? m.at; m.body.x = x; m.body.z = z; m.home = !places ? Math.atan2(-x, -0.6 - z) : typeof face === 'number' ? face : Math.atan2(face[0] - x, face[1] - z); m.body.yaw = m.home } }
  /** Somebody on this side throws: where their hand is. */
  throwFrom(side: number, x: number, z: number, out: Vector3): Vector3 { const m = this.folk.filter(q => q.side === side && q.body.clip !== 'throw').sort((a, b) => Math.hypot(a.body.x - x, a.body.z - z) - Math.hypot(b.body.x - x, b.body.z - z))[Math.floor(Math.random() * 2)]; if (!m) return out.set(side * 5.2, 1.8, z); m.body.play('throw', { again: true, at: mark('throw', 'hit') - 0.08, speed: 1.2, fade: 0.12 }); m.burst = 0.75; m.threw = true; return m.body.point('handR', -0.6262, 0.47, 0.03, out) }
  /** One of them throws what they brought. */
  toss(): void { const free = this.folk.filter(m => m.body.clip !== 'throw' && m.burst <= 0); const m = free[Math.floor(Math.random() * free.length)]; if (!m) return; m.body.play('throw', { again: true, at: 0.12, speed: 1.25, fade: 0.2 }); m.burst = 1.15; m.threw = false }
  private next(m: Member): void {
    const c = this.fits(m, SCENES[this.mood])
    if (this.mood === 'dread' && m.body.clip !== 'homage' && m.body.clip !== 'kneelDown') { m.body.play('kneelDown', { speed: 1.05, fade: 0.35 }); m.left = 1.55; return }
    m.body.play(c, { at: Math.random() * long(c), speed: 0.93 + Math.random() * 0.14, fade: 0.45 }); m.left = this.mood === 'joy' ? 2 + Math.random() * 2.5 : this.mood === 'dread' ? 99 : 3.5 + Math.random() * 5
  }
  update(dt: number): void {
    this.t += dt
    for (const [i, m] of this.folk.entries()) {
      const b = m.body; const order = m.burst > 0 ? null : this.orders?.(i); if (order) { if (b.clip !== order && (m.left -= dt) <= 0) { b.play(order, { at: Math.random() * long(order), speed: 0.95 + m.seed * 0.1, fade: 0.35 }); m.left = m.seed * 0.35 } b.look.copy(this.focus); b.gaze = 0.5; b.update(dt); continue }
      if (b.clip === 'throw' && !m.threw && b.time > mark('throw', 'hit')) { m.threw = true; this.onThrow(b.point('handR', -0.6262, 0.47, 0.03, new Vector3())) }
      if (m.burst > 0) { m.burst -= dt; if (m.burst <= 0) m.left = 0 } else if ((m.left -= dt) <= 0) this.next(m)
      // They stand towards the ring and follow it with their eyes; whoever talks looks at their neighbour now and then.
      const chat = b.clip === 'chat1' || b.clip === 'chat2' || b.clip.startsWith('laugh'); const to = Math.atan2(this.focus.x - b.x, this.focus.z - b.z); b.yaw += angle(m.home + clamp(angle(to - m.home), -0.75, 0.75) * 0.7 - b.yaw) * (1 - Math.exp(-dt * 2.2))
      if (chat && Math.sin(this.t * 0.7 + m.seed * 20) > -0.2) { const n = this.folk[(this.folk.indexOf(m) + 1) % this.folk.length]!; b.look.set(n.body.x, 1.6, n.body.z) } else b.look.copy(this.focus)
      b.gaze = this.mood === 'dread' || b.clip === 'duck' || b.clip.startsWith('laugh') ? 0.1 : b.clip.startsWith('cheer') ? 0.55 : 0.85; b.update(dt)
    }
  }
}
