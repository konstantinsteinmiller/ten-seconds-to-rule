/** Round limbs on the skeleton: what stands on stage until a figure's sculpt is there. */
import { BoxGeometry, CapsuleGeometry, Color, Quaternion, Vector3 } from 'three'
import type { Skinned } from './bake.ts'

const LIMBS: [string, string, number][] = [['hips', 'spine', 0.15], ['spine', 'chest', 0.155], ['chest', 'neck', 0.16], ...['L', 'R'].flatMap((s): [string, string, number][] => [[`arm${s}`, `fore${s}`, 0.062], [`fore${s}`, `hand${s}`, 0.078], [`hand${s}`, `fing${s}`, 0.055], [`fing${s}`, `tip${s}`, 0.045], [`leg${s}`, `shin${s}`, 0.085], [`shin${s}`, `foot${s}`, 0.08], [`foot${s}`, `toe${s}`, 0.05]])]
export const standIn = (name: string, rig: { bones: string[]; pivots: Record<string, number[]> }): Skinned => {
  const o: Skinned = { pos: [], nor: [], col: [], glow: [], skin: [], weight: [], idx: [] }; const hue = name.startsWith('ruler') ? '#2f76b4' : name.startsWith('vance') ? '#a72e2c' : name.startsWith('gorg') || name.startsWith('fiend') ? '#7d6296' : name.startsWith('regent') ? '#5b3a7a' : '#93a0b6'
  const add = (g: BoxGeometry | CapsuleGeometry, bone: string, c: string): void => { const k = new Color(c).getHex(); const n = o.pos.length / 3; const p = g.getAttribute('position'); const q = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { o.pos.push(p.getX(i), p.getY(i), p.getZ(i)); o.nor.push(q.getX(i), q.getY(i), q.getZ(i)); o.col.push((k >> 16) / 255, ((k >> 8) & 255) / 255, (k & 255) / 255); o.glow.push(0); o.skin.push(rig.bones.indexOf(bone), 0, 0, 0); o.weight.push(1, 0, 0, 0) } for (const i of g.index!.array) o.idx.push(n + i) }
  for (const [a, b, r] of LIMBS) { const A = new Vector3(...rig.pivots[a]!); const B = new Vector3(...rig.pivots[b]!); const g = new CapsuleGeometry(r, Math.max(0.01, A.distanceTo(B) - r * 0.5), 3, 8); g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.lerp(B, 0.5); g.translate(m.x, m.y, m.z); add(g, a, hue) }
  const h = new BoxGeometry(0.3, 0.38, 0.3); h.translate(0, 1.04, 0.01); add(h, 'head', '#d9b48a'); const n = new BoxGeometry(0.06, 0.08, 0.06); n.translate(0, 1.0, 0.18); add(n, 'head', '#7a3b2a')
  if (name === 'ruler' || name === 'vance' || name === 'regent') { const [x, y] = rig.pivots.handR!; const s = new BoxGeometry(0.1, 0.03, 0.95); s.translate(x! - 0.766 * 0.06 + 0.643 * 0.036, y! - 0.643 * 0.06 - 0.766 * 0.036, 0.45); add(s, 'handR', '#dfe6f0') }
  return o
}
