import { Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, MeshLambertMaterial, Skeleton, SkinnedMesh, type IUniform, type Material, type WebGLProgramParametersWithUniforms, Mesh, ShapeGeometry, Shape, Vector2, TextureLoader, SRGBColorSpace, MeshBasicMaterial } from 'three'
import { has, ui } from '@/plates'
import court from './court.json'

/** The sculpted cast and hall (scripts/models). Colour and painted light live in the vertices. */
export type ModelName = keyof typeof court.models
interface Entry { at: number; verts: number; tris: number; min: number[]; size: number; skinned?: boolean }

let bin: ArrayBuffer | null = null
export const loadModels = async (onBytes: (k: number) => void): Promise<void> => {
  const r = await fetch('./models/court.bin')
  if (!r.ok || !r.body) throw new Error(`models: ${r.status}`)
  const total = Object.values(court.models as Record<string, Entry>).reduce((s, m) => s + m.verts * (m.skinned ? 24 : 16) + m.tris * (m.verts > 65535 ? 12 : 6), 0)
  const parts: Uint8Array[] = []; let n = 0
  for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onBytes(Math.min(1, n / total)) }
  const all = new Uint8Array(n); let at = 0
  for (const p of parts) { all.set(p, at); at += p.length }
  bin = all.buffer
}
/** For tests without a browser. */
export const setModels = (b: ArrayBuffer): void => { bin = b }

const cache = new Map<string, BufferGeometry>()
export const geometry = (name: ModelName): BufferGeometry => {
  const have = cache.get(name); if (have) return have
  const m = (court.models as Record<string, Entry>)[name]!; const b = bin!; let at = m.at; const n = m.verts
  const take = (bytes: number): number => { const a = at; at += Math.ceil(bytes / 4) * 4; return a }
  const raw = new Uint16Array(b, take(n * 8), n * 4); const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = m.min[a]! + (raw[i * 4 + a]! / 65535) * m.size
  const nor = new Int8Array(b, take(n * 4), n * 4); const col = new Uint8Array(b, take(n * 4), n * 4); const skin = m.skinned ? new Uint8Array(b, take(n * 4), n * 4) : null; const share = m.skinned ? new Uint8Array(b, take(n * 4), n * 4) : null
  const idx = n > 65535 ? new Uint32Array(b, take(m.tris * 12), m.tris * 3) : new Uint16Array(b, take(m.tris * 6), m.tris * 3)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true))
  // The bytes are sRGB; the light works in linear.
  const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  const c16 = new Uint16Array(n * 4); const bone = skin ?? new Uint8Array(n * 4); const weight = share ?? new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) c16[i * 4 + a] = Math.round(lin[col[i * 4 + a]!]! * 65535); c16[i * 4 + 3] = m.skinned ? col[i * 4 + 3]! * 257 : 65535; if (!skin) { bone[i * 4] = col[i * 4 + 3]!; weight[i * 4] = 255 } }
  g.setAttribute('color', new BufferAttribute(c16, 4, true)); g.setAttribute('skinIndex', new BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4, true))
  g.setIndex(new BufferAttribute(idx, 1)); g.computeBoundingSphere()
  cache.set(name, g); return g
}

/** The ruler's places of corners while seated: the skirt of the tunic hugs the thighs instead of standing off them, and the cape is gathered on the cushion. */
export const seated = (name: ModelName): BufferAttribute => {
  const g = geometry(name); const p = (g.getAttribute('position') as BufferAttribute).clone(); const bone = g.getAttribute('skinIndex'); const w = g.getAttribute('skinWeight'); const at = court.rig.bones; const legs = [at.indexOf('legL'), at.indexOf('legR')]; const cape = ['cape', 'cape2', 'cape3'].map(b => at.indexOf(b)); const top = 0.78; let hem = top
  const hangs = (i: number): number => { let s = 0; for (let k = 0; k < 4; k++) if (cape.includes(bone.getComponent(i, k))) s += w.getComponent(i, k); return s }
  for (let i = 0; i < p.count; i++) if (hangs(i) > 0.5) hem = Math.min(hem, p.getY(i))
  const gather = (top - 0.385) / (top - hem)
  for (let i = 0; i < p.count; i++) {
    const c = hangs(i); if (c > 0) { const y = p.getY(i); if (y < top) p.setY(i, y + (top - (top - y) * gather - y) * c); continue }
    let leg = 0; let side = 0; for (let k = 0; k < 4; k++) { const j = legs.indexOf(bone.getComponent(i, k)); if (j >= 0) { leg += w.getComponent(i, k); side += w.getComponent(i, k) * (j ? -1 : 1) } }
    if (leg < 0.05) continue
    const y = p.getY(i); const x0 = 0.108 * Math.sign(side || p.getX(i)); const dx = p.getX(i) - x0; const dz = p.getZ(i); const r = Math.hypot(dx, dz); const thigh = 0.108; if (r < thigh) continue
    const k = Math.min(1, leg / 0.6) * Math.max(0, Math.min(1, (0.47 - y) / 0.09)); const to = r + (thigh + (r - thigh) * 0.3 - r) * k; p.setX(i, x0 + (dx / r) * to); p.setZ(i, (dz / r) * to)
  }
  return p
}

/** What every painted surface shares: the hall's mood and the lit seconds. */
export const mood: Record<string, IUniform> = {
  uTime: { value: 0 }, uLeft: { value: 10 }, uHeat: { value: 0 }, /** outside: how much the stands are on their feet */ uCheer: { value: 0.3 },
}
/** Banners hang from their rod and stir the more the lower they are: those on the back wall towards the hall, those on the columns likewise. */
const HANG = `
  if (abs(vBone - 21.0) < 0.5) { bool side = abs(position.x) > 6.0; float sw = clamp(((side ? 4.05 : 7.4) - position.y) / 3.2, 0.0, 1.0); float ph = position.z * 1.7 + (side ? sign(position.x) : floor(position.x)); sw *= sw;
    float a = (0.5 + 0.35 * sin(uTime * 1.1 + ph + position.y * 1.3) + 0.15 * sin(uTime * 1.9 + ph)) * 0.16 * sw; if (side) transformed.x -= sign(position.x) * a; else transformed.z += a; }`
/** The people in the stands: they rock, jump and throw up their arms, each in their own time. */
const FOLK = `
  { float who = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453); float wild = clamp(uCheer * (0.65 + who * 0.8) - 0.12, 0.0, 1.0); float beat = uTime * (4.6 + who * 2.6) + who * 40.0; float b = skinIndex.x;
    if (b > 0.5 && b < 2.5) { float side = b < 1.5 ? 1.0 : -1.0; float up = side * (wild * 2.35 + 0.12 * sin(uTime * 1.7 + who * 20.0) + wild * 0.38 * sin(beat * 1.6 + side)); vec2 j = vec2(0.2 * side, 0.62); vec2 q = transformed.xy - j; transformed.xy = j + mat2(cos(up), sin(up), -sin(up), cos(up)) * q; transformed.z *= 1.0 - wild * 0.7; }
    if (b > 2.5) transformed.z += 0.02 * sin(uTime * 1.3 + who * 30.0); float lean = 0.05 * sin(uTime * 1.1 + who * 25.0); transformed.x += transformed.y * lean; transformed.y += abs(sin(beat)) * 0.16 * wild; }`
/** Flags stream, hangings stir. */
const FLAGS = `
  if (abs(skinIndex.x - 1.0) < 0.5) { float ph = position.x * 2.1 + position.z * 0.7; transformed.z += sin(uTime * 3.4 - ph) * 0.085; transformed.y += sin(uTime * 2.6 - ph) * 0.03; }`
/** The arena's ten inlaid bars go out with the seconds; so do the ten studs of the dial over the throne. */
const LIT = `
        if (vBone > 0.5 && vBone < 10.5) { float on = clamp(uLeft - (vBone - 1.0), 0.0, 1.0); float hot = step(uLeft, 3.0); outgoingLight = mix(diffuseColor.rgb * 0.16, mix(vec3(1.0, 0.43, 0.06), vec3(1.0, 0.14, 0.03), hot) * (1.15 + 0.35 * hot * sin(uTime * 14.0)), on); }
        if (vBone > 10.5 && vBone < 20.5) { float on = clamp(uLeft - (vBone - 11.0), 0.0, 1.0); outgoingLight = mix(vec3(0.05, 0.03, 0.03), mix(vec3(2.0, 1.45, 0.6), vec3(2.1, 0.5, 0.2), step(uLeft, 3.0)), on); }
        if (vBone > 21.5 && vBone < 24.5) outgoingLight += diffuseColor.rgb * 0.25;`
/** No two of the court wear quite the same dye; eyes keep their light in the shade. */
const CAST = `
        if (vRow > 7.5) { float h = fract(sin(vRow * 12.9898) * 43758.5453); outgoingLight *= mix(vec3(0.86, 0.82, 0.8), vec3(1.1, 1.06, 1.0), h); }
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.05, vColor.a);`
/** Matte paint, soft light with a warm wrap and a cool rim that lifts figures off the dark hall. */
export const paintMaterial = (o: { rim?: number; flash?: boolean; hall?: boolean; folk?: boolean; lists?: boolean; side?: boolean; glow?: number; cast?: (s: WebGLProgramParametersWithUniforms) => void } = {}): MeshLambertMaterial & { flash: IUniform<Color>; flashK: IUniform<number> } => {
  const m = new MeshLambertMaterial({ vertexColors: true, ...(o.side && { side: DoubleSide }) }) as MeshLambertMaterial & { flash: IUniform<Color>; flashK: IUniform<number> }
  m.flash = { value: new Color('#ffffff') }; m.flashK = { value: 0 }
  const kind = o.hall ? 'hall' : o.cast ? 'cast' : o.folk ? 'folk' : o.lists ? 'lists' : ''; const own = { uRim: { value: o.rim ?? 0.35 }, uGlow: { value: o.glow ?? 0 } }
  m.customProgramCacheKey = () => kind
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, mood, own, { uFlash: m.flash, uFlashK: m.flashK })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${o.hall ? 'varying float vBone;' : ''}${o.folk || o.lists ? 'attribute vec4 skinIndex; uniform float uCheer;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.hall ? `vBone = skinIndex.x;${HANG}` : o.folk ? FOLK : o.lists ? FLAGS : ''}`)
    o.cast?.(s)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uFlash; uniform float uFlashK, uLeft, uTime, uHeat, uRim, uGlow;\n${o.hall ? 'varying float vBone;' : ''}${o.cast ? 'varying float vRow;' : ''}`)
      .replace('#include <opaque_fragment>', `
        float rimK = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += diffuseColor.rgb * rimK * uRim * vec3(1.25, 1.0, 0.95) + rimK * uRim * 0.09 * vec3(0.55, 0.7, 1.0);
        outgoingLight += diffuseColor.rgb * uGlow;
        ${o.hall ? LIT : ''}${o.cast ? CAST : ''}
        outgoingLight = mix(outgoingLight, uFlash, uFlashK);
        #include <opaque_fragment>`)
  }
  return m
}
/** CSS pixels of the canvas: the ink keeps its weight on every screen. */
export const inkView: IUniform<{ x: number; y: number; set(x: number, y: number): unknown }> = { value: { x: 1280, y: 720, set(x: number, y: number) { this.x = x; this.y = y } } }

/** The whole hall in one draw: what moves hangs on bones, and only its first part (what stands on the floor) is drawn into the shadows. */
/** The painted window behind the throne, hung into the outline the hall leaves open for it. It shines by itself. */
export const makeWindow = (crisp: number): Mesh | null => {
  if (!has('glass')) return null
  const line = court.hall.glass as [number, number][]; const g = new ShapeGeometry(new Shape(line.map(([x, y]) => new Vector2(x, y)))); const at = g.getAttribute('position'); const uv = g.getAttribute('uv'); const w = 3.68; const share = (4.9 / w) / (910 / 512)
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, 1 - share * (1 - (at.getY(i) - 2.7) / 4.9))
  const map = new TextureLoader().load(ui('glass')); map.colorSpace = SRGBColorSpace; map.anisotropy = crisp
  const m = new Mesh(g, new MeshBasicMaterial({ map, color: new Color(1.15, 1.08, 1), fog: false })); m.position.z = -10.79; return m
}
export const makeHall = (): { mesh: SkinnedMesh; bones: Record<string, Bone> } => {
  const pivots = court.hall.pivots as unknown as Record<string, { p: [number, number, number]; ry?: number }>; const list = court.hall.bones.map(n => { const b = new Bone(); b.name = n; return b }); const by = Object.fromEntries(list.map(b => [b.name, b]))
  for (const b of list) { if (b.name === 'root') continue; const h = pivots[b.name]; const inDial = b.name === 'hand' || b.name === 'orbit' || /^d\d$/.test(b.name); (inDial ? by.clock! : by.root!).add(b); if (h && !inDial) { b.position.set(...h.p); b.rotation.y = h.ry ?? 0 } }
  const g = geometry('hall'); const mesh = new SkinnedMesh(g, paintMaterial({ rim: 0.08, hall: true }) as Material); mesh.add(by.root!); mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(list))
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const all = g.index!.count
  mesh.onBeforeShadow = () => { g.setDrawRange(0, court.hall.casts * 3) }; mesh.onAfterShadow = () => { g.setDrawRange(0, all) }
  return { mesh, bones: by }
}
