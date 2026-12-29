import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Body, Mount } from './motion'
import { Steed } from './steed'

const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]
const [qa, qb] = [new Quaternion(), new Quaternion()]; const [va, vb, vc] = [new Vector3(), new Vector3(), new Vector3()]
const ease = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t) }
/** Where the rider's hips are over the saddle, and the soles in the stirrups (the horse's own metres). */
export const SADDLE = { hips: [0, 1.1, -0.045], stirrup: [0.292, 0.79, 0.045] } as const
/** From the right shoulder to the wrist, seen from the chest: the lance upright on the way in, couched for the blow. */
const UP = new Vector3(-0.2, -0.13, 0.25); const COUCHED = new Vector3(-0.045, -0.085, 0.2)
/** Upright he holds it nearer the butt, clear of the knee. A couched lance always lies across the neck to the left, never flatter than this, never pointing down. */
const SLIDE = 0.2; const ACROSS = 0.57; const OVER = { lance: 1.225, shield: 1.34 }; const LEVEL = 0.02
/** The shield seen from the chest: carried, and brought up against a blow. */
const CARRIED = { at: new Vector3(0.275, 0.05, 0.25), face: new Vector3(0.62, 0.05, 0.78).normalize() }; const RAISED = { at: new Vector3(0.115, 0.055, 0.315), face: new Vector3(0.2, 0.1, 0.97).normalize() }

/**
 * One in the saddle. The seat goes with the horse, the back takes up what the horse throws at it, the head stays on the opponent.
 * Knees round the barrel, soles in the stirrups, the shield on the left arm, the lance under the right one.
 */
export class Rider {
  readonly steed: Steed
  /** Where the lance points (world). */
  readonly goal = new Vector3(0, 1.8, 0)
  /** 0: the lance stands upright, 1: it is couched. 0..1: the shield is up, he leans away, he crouches into the blow. */
  couch = 0; shield = 0; lean = 0; brace = 0
  /** Thrown back by a blow; dies away by itself. */
  private readonly sway = { p: 0, pv: 0, r: 0, rv: 0, t: 0, tv: 0 }; private readonly low = { c: 0, s: 0, l: 0, b: 0 }; private vy = 0; private wasY = 0; private vf = 0; private fresh = true
  /** The lance's length against the one modelled. */
  long = 1
  readonly lance = new Matrix4(); readonly guard = new Matrix4()
  /** The lance's way as it is held now. */
  readonly way = new Vector3(0, 0, 1); private readonly mount: Mount = { hips: new Vector3(), seat: new Quaternion(), waist: new Quaternion(), breast: new Quaternion(), ankles: [new Vector3(), new Vector3()], horse: new Quaternion(), rein: new Vector3(), wrist: new Vector3(), way: this.way }
  /** Where the hips are (world). */
  get seat(): Vector3 { return this.mount.hips }
  constructor(readonly body: Body, readonly scale: number) { this.steed = new Steed(scale) }

  snap(phase?: number): void { this.fresh = true; this.steed.snap(phase); this.body.snap(); Object.assign(this.sway, { p: 0, pv: 0, r: 0, rv: 0, t: 0, tv: 0 }) }
  /** A blow: back, to the side, a twist (radians a second). */
  struck(back: number, side: number, twist: number): void { this.sway.pv -= back; this.sway.rv += side; this.sway.tv += twist }

  update(dt: number): void {
    const s = this.steed; const b = this.body; const S = this.scale; const m = this.mount; s.bow = ease(this.low.c); s.update(dt); const d = Math.min(dt, 0.033)
    const soft = (now: number, to: number, rate: number): number => (this.fresh ? to : now + (to - now) * (1 - Math.exp(-dt * rate))); const L = this.low
    L.c = soft(L.c, this.couch, 9); L.s = soft(L.s, this.shield, 22); L.l = soft(L.l, this.lean, 17); L.b = soft(L.b, this.brace, 8)
    const yaw = qa.setFromAxisAngle(Y, s.yaw).clone(); const barrel = s.turn('barrel'); const rel = qb.copy(yaw).invert().multiply(barrel); const pitch = 2 * rel.x; const roll = 2 * rel.z
    s.point('barrel', SADDLE.hips[0], SADDLE.hips[1], SADDLE.hips[2], m.hips)
    // What the horse does to him: up and down bends the back, a spurt throws it back.
    const y = m.hips.y; const v = this.fresh || dt < 1e-5 ? 0 : (y - this.wasY) / dt; const a = this.fresh || dt < 1e-5 ? 0 : (v - this.vy) / Math.max(dt, 1e-3); this.wasY = y; this.vy = v; const spurt = this.fresh || dt < 1e-5 ? 0 : (s.speed - this.vf) / Math.max(dt, 1e-3); this.vf = s.speed
    const w = this.sway; const load = Math.max(-1, Math.min(1, a / 22)); w.pv += (-w.p * 90 - w.pv * 11 + load * 7 - Math.max(-1, Math.min(1, spurt / 9)) * 5) * d; w.p += w.pv * d; w.rv += (-w.r * 80 - w.rv * 9) * d; w.r += w.rv * d; w.tv += (-w.t * 80 - w.tv * 9) * d; w.t += w.tv * d
    w.p = Math.max(-0.95, Math.min(0.5, w.p)); w.r = Math.max(-0.7, Math.min(0.7, w.r))
    const fast = Math.min(1, s.speed / S / 5.7); const fwd = 0.05 + fast * 0.13 + L.b * 0.16; const side = L.l * 0.5 + w.r; const turn = L.c * 0.2 - L.l * 0.12 + w.t
    m.seat.copy(yaw).multiply(qa.setFromAxisAngle(X, pitch * 0.75 + w.p * 0.15)).multiply(qb.setFromAxisAngle(Z, roll * 0.6 + side * 0.12))
    m.waist.copy(yaw).multiply(qa.setFromAxisAngle(Y, turn * 0.45)).multiply(qb.setFromAxisAngle(X, pitch * 0.3 + fwd * 0.6 + w.p * 0.6)).multiply(qa.setFromAxisAngle(Z, side * 0.6))
    m.breast.copy(yaw).multiply(qa.setFromAxisAngle(Y, turn)).multiply(qb.setFromAxisAngle(X, pitch * 0.12 + fwd + w.p)).multiply(qa.setFromAxisAngle(Z, side))
    m.horse.copy(barrel); for (const h of [0, 1] as const) s.point('barrel', SADDLE.stirrup[0] * (h ? -1 : 1), SADDLE.stirrup[1], SADDLE.stirrup[2], m.ankles[h])
    // ── the shield and the fist behind it ──
    const k = L.s; const face = va.copy(CARRIED.face).lerp(RAISED.face, k).normalize().applyQuaternion(m.breast); face.y = Math.max(face.y, 0.18); face.normalize(); const chest = this.over(m, vb); const at = vc.copy(CARRIED.at).lerp(RAISED.at, k).multiplyScalar(S).applyQuaternion(m.breast).add(chest); const ground = m.hips.y - SADDLE.hips[1] * S; at.y = Math.max(at.y, ground + OVER.shield * S)
    m.rein.copy(at).addScaledVector(face, -0.075 * S)
    const up = new Vector3(0, 1, 0).applyQuaternion(m.breast).lerp(Y, 0.6); const right = new Vector3().crossVectors(up, face).normalize(); up.crossVectors(face, right); this.guard.makeBasis(right, up, face).scale(va.set(S, S, S)).setPosition(at)
    // ── the lance: upright at the walk, then down in one swing onto the opponent ──
    const c = ease(L.c); m.wrist.copy(UP).lerp(COUCHED, c).multiplyScalar(S).applyQuaternion(m.breast); const shoulder = this.shoulder(m, new Vector3()); m.wrist.y = Math.max(m.wrist.y, ground + OVER.lance * S - shoulder.y); const fist = shoulder.clone().add(m.wrist); const down = this.goal.clone().sub(fist).applyQuaternion(qa.copy(yaw).invert()); if (down.z > 0) { down.x = Math.max(down.x, down.z * ACROSS); down.y = Math.max(down.y, down.z * LEVEL) } down.applyQuaternion(yaw).normalize()
    const flat = new Vector3(down.x, 0, down.z).normalize(); const rise = 1.5 + (Math.asin(Math.max(-1, Math.min(1, down.y))) - 1.5) * c; this.way.copy(flat).multiplyScalar(Math.cos(rise)).addScaledVector(Y, Math.sin(rise)).normalize()
    // Upright the butt stands a little out, clear of the knee.
    if (c < 0.98) this.way.addScaledVector(va.set(1, 0, 0).applyQuaternion(yaw), 0.08 * (1 - c)).normalize()
    b.mount = m; b.x = s.x; b.y = s.y; b.z = s.z; b.yaw = s.yaw; b.update(dt)
    const grip = b.point('handR', -0.0228, -0.0661, 0, va); const lr = new Vector3().crossVectors(Y, this.way).normalize(); const lu = new Vector3().crossVectors(this.way, lr); this.lance.makeBasis(lr, lu, this.way).scale(vb.set(S, S, S * this.long)).setPosition(grip.addScaledVector(this.way, SLIDE * S * (1 - c * c * c)))
    this.fresh = false
  }
  /** The chest's joint, from the seat up (the same sums the skeleton does). */
  private over(m: Mount, out: Vector3): Vector3 { return out.copy(m.hips).add(va2.set(0, 0.08, 0).multiplyScalar(this.scale).applyQuaternion(m.seat)).add(va2.set(0, 0.095, 0).multiplyScalar(this.scale).applyQuaternion(m.waist)) }
  private shoulder(m: Mount, out: Vector3): Vector3 { return this.over(m, out).add(va2.set(-0.255, 0.11, 0).multiplyScalar(this.scale).applyQuaternion(m.breast)) }
}
const va2 = new Vector3()
