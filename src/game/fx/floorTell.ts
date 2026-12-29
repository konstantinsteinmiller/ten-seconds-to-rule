import { Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type IUniform } from 'three'
import { TELE_RED } from './teleRing'

/**
 * ─── Every mark on the floor ─────────────────────────────────────────────────
 *
 * Where something is about to strike, drawn in the language of the tell over
 * the attacker (`teleRing.ts`), so the two read as one:
 *
 *  - `danger`: a rim with teeth pointing in. Get out of it.
 *  - `block`: a rim of three smooth guards. It can be blocked.
 *  - `safe`: thin turning arcs, no fill. Go here, look here.
 *
 * The rim is the true reach; what is filled grows from the source out to it,
 * and the strike comes as they meet. A disc, a cone (a breath, a jet) or a
 * lane (a dash, a row of spikes) with arrows running its way.
 *
 * Flat colour with an ink line, crisp at any size: no glow, no blur, no
 * texture. (Light that is added burns out to pink on a pale floor.)
 * One quad and one program for all of them; nothing is built in a fight.
 * World: metres, y up, a yaw of 0 looks along +z. Another scale? Change the
 * metre constants (rim, teeth, ink), or every line comes out hair-thin or fat.
 */
export type TellKind = 'danger' | 'block' | 'safe'
const KIND: Record<TellKind, number> = { danger: 0, block: 1, safe: 2 }

const VERT = /* glsl */`
uniform vec4 uBox; // the quad: x half, z from, z to, spare
varying vec2 vP;
void main() {
  vP = vec2(position.x * uBox.x, mix(uBox.y, uBox.z, position.z * 0.5 + 0.5));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
}
`
/**
 * The marks' own pen, for whoever draws one with a shader of their own (a
 * boss's line, a curve): same rim, same ink,
 * same arrows, same front. Lengths in metres, colours straight (not yet
 * multiplied by their cover); `tellOut` writes one.
 */
export const TELL_GLSL = /* glsl */`
const vec3 TELL_INK = vec3(0.007, 0.010, 0.033);
float tellCover(float d, float px) { return smoothstep(px, -px, d); }
// The fill f, the ink i over it, the shapes b over that
vec4 tellPaint(vec3 col, float f, float line, float i, float b, float hot) {
  vec3 c = mix(col, vec3(1.0), 0.04 + 0.40 * hot);
  vec3 lit = mix(col, c, line);
  float al = mix(f, 0.85, line);
  i *= 0.72;
  lit = (lit * al * (1.0 - i) + TELL_INK * i) / max(0.0001, al * (1.0 - i) + i);
  al = al * (1.0 - i) + i;
  return vec4(mix(lit, c, b), max(al, b * 0.96));
}
float tellFill(float full, float hot) { return 0.13 + 0.21 * full + 0.16 * hot; }
// q: how far off the middle, how far along. k: how near the strike is.
// plain 1: no arrows (it goes both ways)
vec4 tellLane(vec3 col, vec2 q, float wide, float long_, float k, float hot, float time, float plain) {
  float x = abs(q.x);
  vec2 e = vec2(x - wide, abs(q.y - long_ * 0.5) - long_ * 0.5) + 0.14;
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.14;
  float px = max(fwidth(d), 0.0005) * 0.55;
  float py = max(fwidth(q.y), 0.0005) * 0.55;
  float rim = 0.05 + 0.03 * wide;
  float edge = max(d, -d - rim);
  // Arrows the way it comes
  float gap = 0.55 + 0.45 * wide;
  float v = (fract((q.y + x * 0.75) / gap - time * 1.1) - 0.5) * gap;
  float room = max(x - wide * 0.55, d + rim + 0.10) + plain * 9.0;
  float chev = max(abs(v) - 0.09 * gap - 0.02, room);
  float cx = max(px, py);
  float inside = tellCover(d, px);
  float run = q.y - k * long_;
  float line = tellCover(abs(run + 0.03) - 0.03, py) * step(k, 0.985) * inside;
  float b = max(tellCover(edge - px * 0.35, px), tellCover(chev, cx) * 0.9);
  float i = max(tellCover(edge - 0.028 - px * 0.5, px), tellCover(chev - 0.022, cx));
  return tellPaint(col, inside * tellFill(tellCover(run, py), hot), line, i, b, hot);
}
// r out from the middle, t 0..1 through a sweep of span rad that starts at 0
vec4 tellSweep(vec3 col, float r, float t, float span, float from, float reach, float k, float hot, float time) {
  float side = min(t, 1.0 - t) * span * r;
  float d = max(max(r - reach, from - r), -side);
  float px = max(max(fwidth(r), fwidth(side)), 0.0005) * 0.55;
  float edge = max(d, -d - 0.05 - 0.022 * min(reach, 5.0));
  // The edge it starts from is the thick one
  edge = min(edge, max(d, t * span * r - 0.20));
  // Arrows round it, in three rows
  float row = (reach - from) / 3.0;
  float mid = abs(fract((r - from) / row) - 0.5) * row;
  float at = t * span * (from + (floor((r - from) / row) + 0.5) * row);
  float v = (fract((at + mid * 0.9) / 1.3 - time * 1.1) - 0.5) * 1.3;
  float chev = max(max(abs(v) - 0.13, mid - row * 0.24), 0.45 - side);
  float inside = tellCover(d, px);
  float run = (t - k) * span * r;
  float line = tellCover(abs(run + 0.03) - 0.03, px) * step(k, 0.985) * inside;
  float b = max(tellCover(edge - px * 0.35, px), tellCover(chev, px) * 0.9 * inside);
  float i = max(tellCover(edge - 0.028 - px * 0.5, px), tellCover(chev - 0.022, px) * inside);
  return tellPaint(col, inside * tellFill(tellCover(run, px), hot), line, i, b, hot);
}
void tellOut(vec4 c) {
  if (c.a < 0.004) discard;
  gl_FragColor = vec4(c.rgb, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
}
`
const FRAG = /* glsl */`
#define TAU 6.2831853
uniform vec3 uColor;
uniform vec4 uShape; // disc: reach, 1: arrows out of its middle. cone: reach, half angle, inner reach, sweep (0 none, ±1 the way it goes). lane: length, half width at the start, at the end, 1: no arrows
uniform float uForm; // 0 disc, 1 cone, 2 lane
uniform float uKind;
uniform float uK;
uniform float uHot;
uniform float uTime;
uniform float uShow;
varying vec2 vP;
${TELL_GLSL}
void main() {
  float reach = uShape.x;
  vec4 c;
  if (uForm > 1.5) {
    c = tellLane(uColor, vP, mix(uShape.y, uShape.z, clamp(vP.y / reach, 0.0, 1.0)), reach, uK, uHot, uTime, uShape.w);
  } else {
    float r = length(vP);
    float a = atan(vP.x, vP.y);
    if (abs(uShape.w) > 0.5) {
      c = tellSweep(uColor, r, a * uShape.w / uShape.y * 0.5 + 0.5, uShape.y * 2.0, uShape.z, reach, uK, uHot, uTime);
    } else {
      float d = r - reach; // metres outside the area
      if (uForm > 0.5) d = max(max(d, r * sin(clamp(abs(a) - uShape.y, -1.5, 1.5))), uShape.z - r);
      float px = max(fwidth(r), 0.0005) * 0.55;
      float rim = 0.05 + 0.022 * min(reach, 5.0);
      float s = max(d, -d - rim); // metres outside what is drawn
      if (uKind < 0.5) {
        // Teeth on the far edge, longer the nearer the strike
        float n = floor(6.0 + 2.6 * reach);
        float t = abs(fract(a / TAU * n + (uForm < 0.5 ? uTime * 0.12 : 0.5)) - 0.5) * 2.0;
        float bite = (0.10 + 0.075 * min(reach, 4.0)) * (0.7 + 0.3 * uK);
        s = min(s, max(d, (reach - rim - bite * max(0.0, 1.0 - t * 1.9) - r) * 0.72));
      } else if (uForm < 0.5) {
        // Three guards; a friendly mark's are shorter, and turn faster
        bool safe = uKind > 1.5;
        float x = abs(fract(a / TAU * 3.0 + uTime * (safe ? 0.16 : 0.05)) - 0.5) * 2.0;
        s = max(s, (x - (safe ? 0.66 : 0.86)) * r * TAU / 6.0);
      }
      float inside = tellCover(d, px);
      float front = mix(uForm > 0.5 ? uShape.z : 0.0, reach, uK);
      float line = tellCover(abs(r - front + 0.03) - 0.03, px) * step(uK, 0.985) * inside;
      float f = inside * tellFill(tellCover(r - front, px), uHot);
      if (uKind > 1.5) line = f = 0.0;
      float b = tellCover(s - px * 0.35, px);
      float i = tellCover(s - 0.028 - px * 0.5, px);
      if (uForm < 0.5 && uShape.y > 0.5) {
        // Rows of arrows run out of the middle, two to a row
        float n = floor(4.0 + reach);
        float x = abs(fract(a / TAU * n) - 0.5) / n * TAU * r;
        float gap = 0.42 * reach;
        float v = (fract((r + x * 0.8) / gap - uTime * (0.5 + uK)) - 0.5) * gap;
        float chev = max(max(abs(v) - 0.035 * reach, x - 0.085 * reach), max(r - 0.80 * reach, 0.26 * reach - r));
        b = max(b, tellCover(chev, px) * 0.9);
        i = max(i, tellCover(chev - 0.024, px));
      }
      c = tellPaint(uColor, f, line, i, b, uHot);
    }
  }
  c.a *= uShow;
  tellOut(c);
}
`

const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial => new ShaderMaterial({
  uniforms, vertexShader, fragmentShader,
  transparent: true, depthWrite: false, toneMapped: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor
})
const laid = (mat: ShaderMaterial): Mesh<PlaneGeometry, ShaderMaterial> => {
  const m = new Mesh(flat, mat)
  // (The shader sizes it: its box says nothing.)
  m.frustumCulled = false
  m.renderOrder = 1
  m.visible = false
  return m
}
/** Room round a shape for its ink (m). */
const PAD = 0.07

/** One mark. Place its `mesh` yourself: its middle (a disc) or its source (a
 *  cone, a lane, which run out along +z, the game's yaw 0). */
export class FloorTell {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly u: Record<string, IUniform>

  constructor() {
    this.u = {
      uBox: { value: [1, -1, 1, 0] }, uShape: { value: [1, 0, 0, 0] }, uForm: { value: 0 }, uKind: { value: 0 },
      uColor: { value: TELE_RED.clone() }, uK: { value: 0 }, uHot: { value: 0 }, uTime: { value: 0 }, uShow: { value: 1 }
    }
    this.mesh = laid(material(VERT, FRAG, this.u))
  }

  private form(form: number, shape: number[], box: number[]): this {
    this.u.uForm!.value = form
    this.u.uShape!.value = shape
    this.u.uBox!.value = box
    return this
  }

  /** Round the mesh, `r` m. `out`: a blast from its middle, with arrows. */
  disc(r: number, out = false): this {
    const e = r + PAD
    return this.form(0, [r, out ? 1 : 0, 0, 0], [e, -e, e, 0])
  }

  /** From `from` m out to `r`, `half` rad to each side of +z. `sweep`: it is
   *  hosed from one side to the other (1: towards +x), not all at once. */
  cone(r: number, half: number, from = 0, sweep: -1 | 0 | 1 = 0): this {
    const e = r + PAD
    return this.form(1, [r, half, from, sweep], [half < Math.PI / 2 ? r * Math.sin(half) + PAD : e, half < Math.PI / 2 ? -PAD : -e, e, 0])
  }

  /** `long` m along +z, `half` m to each side (at its end `halfEnd`).
   *  `plain`: without arrows, for what goes both ways. */
  lane(long: number, half: number, halfEnd = half, plain = false): this {
    return this.form(2, [long, half, halfEnd, plain ? 1 : 0], [Math.max(half, halfEnd) + PAD, -PAD, long + PAD, 0])
  }

  look(kind: TellKind, color: Color): this {
    this.u.uKind!.value = KIND[kind]
    ;(this.u.uColor!.value as Color).copy(color)
    return this
  }

  /** `k` 0 → 1: how near the strike is. `time`: any steady clock (s).
   *  In the last fifth it beats (not a `calm` one: something that is always
   *  there), and `show` 0..1 fades it (0: hidden). */
  set(k: number, time: number, show = 1, calm = false): void {
    const at = Math.min(1, Math.max(0, k))
    this.u.uK!.value = at
    this.u.uHot!.value = at > 0.8 && !calm ? 0.5 + 0.5 * Math.sin(time * 26) : 0
    this.u.uTime!.value = time % 1000
    this.u.uShow!.value = this.mesh.material.opacity = show
    this.mesh.visible = show > 0.004
  }

  hide(): void {
    this.mesh.visible = false
  }
}

// ─── The rings that run out ──────────────────────────────────────────────────

const RING_VERT = /* glsl */`
uniform float uHalf;
varying vec2 vP;
void main() {
  vP = position.xz * uHalf;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
}
`
const RING_FRAG = /* glsl */`
#define TAU 6.2831853
uniform vec3 uColor;
uniform float uR;      // metres: the front, now
uniform float uK;
uniform float uHazard; // 1: it hurts where it is
varying vec2 vP;
${TELL_GLSL}
void main() {
  float r = length(vP);
  float a = atan(vP.x, vP.y);
  float px = max(fwidth(r), 0.0005) * 0.55;
  float wide = uHazard > 0.5 ? 0.20 : (0.05 + 0.05 * uR) * (1.0 - 0.75 * uK);
  float d = max(r - uR, uR - wide - r);
  float n = floor(5.0 + 1.5 * uR);
  if (uHazard > 0.5) {
    // Teeth the way it runs, and a broken line in its wake
    float t = abs(fract(a / TAU * n * 2.0) - 0.5) * 2.0;
    d = min(d, max(uR - wide - r, (r - uR - 0.16 * max(0.0, 1.0 - t * 1.6)) * 0.7));
    float dash = (abs(fract(a / TAU * n + 0.25) - 0.5) * 2.0 - 0.6) * r * 3.14159 / n;
    d = min(d, max(max(r - uR + wide + 0.16, uR - wide - 0.24 - r), dash));
  } else {
    // It breaks up as it spends itself
    float x = abs(fract(a / TAU * n + 0.15) - 0.5) * 2.0;
    d = max(d, (x - 1.15 + 0.75 * uK) * r * 3.14159 / n);
  }
  float body = tellCover(d - px * 0.35, px);
  float ink = tellCover(d - 0.03 - px * 0.5, px) * 0.72;
  float show = uHazard > 0.5 ? 1.0 - 0.4 * uK * uK : 1.0 - uK * uK * uK;
  tellOut(vec4(mix(TELL_INK, mix(uColor, vec3(1.0), 0.05), body), max(ink, body * 0.96) * show));
}
`

/** A ring running out over the floor: a landing's, or (`hazard`) one that hurts where it is. */
export class FloorRing {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly u: Record<string, IUniform> = {
    uColor: { value: new Color('#ffffff') }, uR: { value: 1 }, uK: { value: 0 }, uHazard: { value: 0 }, uHalf: { value: 1 }
  }

  constructor() {
    this.mesh = laid(material(RING_VERT, RING_FRAG, this.u))
  }

  look(color: string, hazard: boolean): void {
    ;(this.u.uColor!.value as Color).set(color)
    this.u.uHazard!.value = hazard ? 1 : 0
  }

  /** Its front `r` m out, `k` 0 → 1 of its life gone. */
  set(r: number, k: number): void {
    this.u.uR!.value = r
    this.u.uK!.value = k
    this.u.uHalf!.value = r + 0.26
  }
}
