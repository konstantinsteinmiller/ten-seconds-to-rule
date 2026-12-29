import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Scene } from 'three'
import type { Effects } from '../fx/effects'
import { FLIGHT, type Scales } from '../sim/scales'
import { geometry, paintMaterial } from './models'

/** Where the golden scales of the verdict stand, the edge the beam rocks on, half its length, how far it tips. */
export const SCALES = { x: 0, z: -1.05, edge: 2.72, arm: 1.3, tip: 0.3 } as const
const GOLD = ['#ffd45e', '#ffb02e', '#fff0b0']
/** Six places in a pan: three on its floor, three on top of those. */
const SLOTS = Array.from({ length: 6 }, (_, i) => { const a = (i % 3) / 3 * Math.PI * 2 + (i > 2 ? 1.05 : 0); const r = i > 2 ? 0.12 : 0.19; return new Vector3(Math.sin(a) * r, -1.15 + (i > 2 ? 0.25 : 0), Math.cos(a) * r) })
const NONE = new Matrix4().makeScale(0, 0, 0)

/** The scales as a picture: stand and beam, two pans that swing, and the weights the court throws. Five draws, about 2,100 triangles. */
export class ScalesAct {
  private readonly stand: Mesh; private readonly beam: Mesh; private readonly pans: InstancedMesh; private readonly weights: Record<1 | -1, InstancedMesh>
  private readonly swing = [{ a: 0, v: 0 }, { a: 0, v: 0 }]; private readonly from = new Map<number, Vector3>(); private readonly hooks: [Vector3, Vector3] = [new Vector3(), new Vector3()]; private last = 0; private mote = 0; private shine = 0
  private readonly gold: ReturnType<typeof paintMaterial>[]
  constructor(scene: Scene) {
    const mats = [paintMaterial({ glow: 0.12 }), paintMaterial({ glow: 0.16 }), paintMaterial({ glow: 0.16 })]; this.gold = mats
    this.stand = new Mesh(geometry('scale-stand'), mats[0]); this.beam = new Mesh(geometry('scale-beam'), mats[1]); this.pans = new InstancedMesh(geometry('scale-pan'), mats[2], 2)
    this.weights = { [-1]: new InstancedMesh(geometry('weight-gold'), paintMaterial({ glow: 0.2 }), 6), 1: new InstancedMesh(geometry('weight-iron'), paintMaterial({ glow: 0.25 }), 6) } as Record<1 | -1, InstancedMesh>
    this.stand.position.set(SCALES.x, 0, SCALES.z); this.beam.position.set(SCALES.x, SCALES.edge, SCALES.z)
    for (const i of [0, 1]) this.pans.setColorAt(i, WHITE)
    for (const m of this.all) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; if (m instanceof InstancedMesh) m.instanceMatrix.setUsage(DynamicDrawUsage); scene.add(m) }
  }
  private get all(): Mesh[] { return [this.stand, this.beam, this.pans, this.weights[-1], this.weights[1]] }
  show(on: boolean): void { for (const m of this.all) m.visible = on }
  begin(): void { this.from.clear(); for (const s of this.swing) s.a = s.v = 0; this.last = 0; this.shine = 0 }
  /** A weight leaves this hand. */
  heave(id: number, at: Vector3): void { this.from.set(id, at.clone()) }
  /** The middle of a pan: 0 the ruler's, 1 the challenger's. */
  pan(i: 0 | 1, out: Vector3): Vector3 { return out.copy(this.hooks[i]!).setY(this.hooks[i]!.y - 1.05) }
  knock(i: 0 | 1, k: number): void { this.swing[i]!.v += k }

  update(dt: number, s: Scales, fx: Effects): void {
    const turn = -s.tilt * SCALES.tip; this.beam.rotation.z = turn; const speed = (turn - this.last) / Math.max(dt, 1e-3); this.last = turn
    const c = Math.cos(turn); const q = Math.sin(turn); const m = new Matrix4(); const rot = new Quaternion(); const one = new Vector3(1, 1, 1); const seat = [new Matrix4(), new Matrix4()]
    const near = s.weights.find(w => w.thrown && !w.down)
    for (const i of [0, 1] as const) {
      const x = (i ? 1 : -1) * SCALES.arm; this.hooks[i].set(SCALES.x + x * c + 0.02 * q, SCALES.edge + x * q - 0.02 * c, SCALES.z)
      const w = this.swing[i]!; w.v += (-w.a * 38 - w.v * 2.6 + speed * (i ? 1 : -1) * 0.5) * dt; w.a += w.v * dt
      rot.setFromEuler(new Euler(w.a * 0.35, 0, w.a)); m.compose(this.hooks[i], rot, one); seat[i]!.copy(m); this.pans.setMatrixAt(i, m)
      const pushed = s.push * (i ? 1 : -1) > 0.1; const due = near && (near.side > 0) === (i === 1); this.pans.setColorAt(i, pushed ? PRESSED : due ? DUE : WHITE)
    }
    this.pans.instanceMatrix.needsUpdate = true; if (this.pans.instanceColor) this.pans.instanceColor.needsUpdate = true
    // Level: gold wakes up.
    this.shine += ((s.full ? 0.3 : s.level ? 0.17 : 0) - this.shine) * (1 - Math.exp(-dt * 9)); for (const g of this.gold) { g.flash.value.set('#ffcf5a'); g.flashK.value = this.shine }
    if (s.level && (this.mote -= dt) < 0) { this.mote = s.full ? 0.05 : 0.09; const p = this.pan(Math.random() < 0.5 ? 0 : 1, AT); fx.bits.burst(1, p.x + (Math.random() - 0.5) * 0.8, p.y, p.z + (Math.random() - 0.5) * 0.8, GOLD, 2.2, { up: 1.5, speed: 0.4, g: -0.6, long: 0.9, size: 0.035 }) }
    const used = { [-1]: 0, 1: 0 } as Record<1 | -1, number>
    for (const w of s.weights) {
      const slot = used[w.side]++; const mesh = this.weights[w.side]; if (!w.thrown) { mesh.setMatrixAt(slot, NONE); continue }
      const size = 0.82 + w.mass * 0.62; const to = SLOT.copy(SLOTS[slot]!).applyMatrix4(seat[w.side > 0 ? 1 : 0]!)
      if (w.down) { rot.setFromRotationMatrix(seat[w.side > 0 ? 1 : 0]!) } else { const k = Math.min(1, Math.max(0, 1 - (w.at - s.time) / FLIGHT)); const a = this.from.get(w.id) ?? AT.set(w.side * 5, 1.8, 0); to.lerpVectors(a, to, k); to.y += Math.sin(k * Math.PI) * 1.5; rot.setFromEuler(new Euler((1 - k) * 7, w.id, (1 - k) * 4)) }
      m.compose(to, rot, one.setScalar(size)); one.setScalar(1); mesh.setMatrixAt(slot, m)
    }
    for (const side of [-1, 1] as const) { const mesh = this.weights[side]; mesh.count = used[side]; mesh.instanceMatrix.needsUpdate = true }
    // Who throws next: guards close over the pan until the weight is in it.
    if (near) { const p = this.pan(near.side > 0 ? 1 : 0, AT); fx.over(p.x, p.y + 0.3, p.z + 0.3, 1 - (near.at - s.time) / FLIGHT, false, 0.2, 1.05) } else fx.tell.visible = false
  }
}
const WHITE = new Color(1, 1, 1); const PRESSED = new Color(1.55, 1.4, 1.15); const DUE = new Color(1.25, 1.1, 0.95); const AT = new Vector3(); const SLOT = new Vector3()
