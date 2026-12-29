import { BufferGeometry, Color, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshDepthMaterial, NearestFilter, RGBADepthPacking, RGBAFormat, ShaderMaterial, type IUniform, type Object3D, type Scene, type WebGLProgramParametersWithUniforms } from 'three'
import { Blade, skinOf, WEAPONS } from './blade'
import { geometry, paintMaterial, type ModelName } from './models'
import { Body, BONES, COUNT } from './motion'

/** Everybody on stage shares one picture of bones: a row a body. The shader reads its own row, so a crowd is one draw. */
const HEAD = `uniform highp sampler2D uBones; attribute float aRow; attribute vec4 skinIndex; attribute vec4 skinWeight; varying float vRow;
mat4 oneBone(float b) { int x = int(b + 0.5) * 3; int y = int(aRow + 0.5); vec4 r0 = texelFetch(uBones, ivec2(x, y), 0); vec4 r1 = texelFetch(uBones, ivec2(x + 1, y), 0); vec4 r2 = texelFetch(uBones, ivec2(x + 2, y), 0); return mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0); }
mat4 posed() { mat4 m = oneBone(skinIndex.x) * skinWeight.x; if (skinWeight.y > 0.0) m += oneBone(skinIndex.y) * skinWeight.y; if (skinWeight.z > 0.0) m += oneBone(skinIndex.z) * skinWeight.z; if (skinWeight.w > 0.0) m += oneBone(skinIndex.w) * skinWeight.w; return m; }
`
const intoShader = (s: WebGLProgramParametersWithUniforms, bones: IUniform<DataTexture>, depth = false): void => {
  s.uniforms.uBones = bones
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <beginnormal_vertex>', depth ? '' : 'mat4 mB = posed(); vec3 objectNormal = mat3(mB) * normal;').replace('#include <begin_vertex>', `${depth ? 'mat4 mB = posed();' : ''} vec3 transformed = (mB * vec4(position, 1.0)).xyz; vRow = aRow;`)
}
export interface Actor { body: Body; row: number; mesh: Mesh; flash: Color; flashK: IUniform<number> }

export class Cast {
  readonly bones: IUniform<DataTexture>; private readonly data: Float32Array; private rows = 0
  constructor(private readonly scene: Scene, private readonly most: number) {
    this.data = new Float32Array(COUNT * 3 * 4 * most); const t = new DataTexture(this.data, COUNT * 3, most, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; this.bones = { value: t }
  }
  /** A row for one more body. */
  seat(): number { if (this.rows >= this.most) throw new Error('cast: no row left'); return this.rows++ }
  /** One draw of a model for up to `n` bodies. */
  troupe(model: ModelName, n: number, rim = 0.5): { mesh: Mesh; rows: InstancedBufferAttribute; geo: InstancedBufferGeometry; paint: ReturnType<typeof paintMaterial> } {
    const from: BufferGeometry = geometry(model); const g = new InstancedBufferGeometry(); g.index = from.index; for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k, a); const rows = new InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aRow', rows); g.instanceCount = n
    const paint = paintMaterial({ rim, flash: true, cast: s => intoShader(s, this.bones) }); const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); depth.onBeforeCompile = s => intoShader(s, this.bones, true); depth.customProgramCacheKey = () => 'cast'
    const mesh = new Mesh(g, paint); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.scene.add(mesh); return { mesh, rows, geo: g, paint }
  }
  solo(model: ModelName, scale: number, caped: boolean): Actor { const row = this.seat(); const t = this.troupe(model, 1, 0.55); t.rows.setX(0, row); const body = new Body(scale, caped); const arms = WEAPONS[model]; if (arms) body.blade = new Blade(arms, skinOf(geometry(model), BONES)); return { body, row, mesh: t.mesh, flash: t.paint.flash.value, flashK: t.paint.flashK } }
  /** Shadows of a figure as it stood a moment ago. */
  shades(model: ModelName, n: number): Shades { return new Shades(this, this.scene, model, n) }
  write(row: number, b: Body): void { this.data.set(b.m, row * COUNT * 12) }
  /** Bones that are not a person's (a horse's). */
  put(row: number, m: Float32Array): void { this.data.set(m, row * COUNT * 12) }
  send(): void { this.bones.value.needsUpdate = true }
}
/** After-images: the whole figure in one flat dark colour with a light edge, a moment long. One draw for all of them. */
export class Shades {
  private readonly rows: number[] = []; private readonly left: InstancedBufferAttribute; private readonly mesh: Mesh; private at = 0
  constructor(private readonly cast: Cast, scene: Scene, model: ModelName, n: number) {
    const from = geometry(model); const g = new InstancedBufferGeometry(); g.index = from.index; for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) { const a = from.attributes[k]; if (a) g.setAttribute(k, a) }
    for (let i = 0; i < n; i++) this.rows.push(cast.seat()); g.setAttribute('aRow', new InstancedBufferAttribute(new Float32Array(this.rows), 1)); this.left = new InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aLeft', this.left); g.instanceCount = n
    const m = new ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { uBones: cast.bones }, vertexShader: `#include <common>\n${HEAD} attribute float aLeft; varying float vLeft; varying float vEdge;
void main() { mat4 mB = posed(); vec4 p = viewMatrix * vec4((mB * vec4(position, 1.0)).xyz, 1.0); vec3 n = normalize(mat3(viewMatrix) * mat3(mB) * normal); vEdge = 1.0 - abs(dot(n, normalize(-p.xyz))); vLeft = aLeft; vRow = aRow; gl_Position = aLeft > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: 'varying float vLeft; varying float vEdge; varying float vRow; void main() { gl_FragColor = vec4(mix(vec3(0.05, 0.02, 0.16), vec3(0.42, 0.25, 0.95), smoothstep(0.35, 0.85, vEdge)), vLeft * 0.72); }' })
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; scene.add(this.mesh)
  }
  /** One more, as the figure stands now. */
  leave(b: Body): void { const i = this.at++ % this.rows.length; this.cast.write(this.rows[i]!, b); this.left.setX(i, 1); this.mesh.visible = true }
  update(dt: number, long = 0.3): void { if (!this.mesh.visible) return; let on = false; for (let i = 0; i < this.rows.length; i++) { const v = Math.max(0, this.left.getX(i) - dt / long); this.left.setX(i, v); on ||= v > 0 } this.left.needsUpdate = true; this.mesh.visible = on }
}
export type { Object3D }
