import { Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Object3D } from 'three'

/**
 * ─── The tell over an attacker ─────── ──────────────────────────────────────
 *
 * It closes as the attack comes, and says what to do about it, by its colour
 * and by its shape:
 *
 *  - orange, three smooth guards that turn and close to a whole ring: block it;
 *  - white, the guards locked onto the mark, a glint and a ring of light out of
 *    them: block it NOW, a perfect block;
 *  - red, a ring with teeth pointing in, like jaws: no block, get out of the way.
 *
 * A thin mark shows from the start where it will close, so the moment can be
 * read ahead. An ink line round the shapes keeps them readable before a bright
 * sky, where light alone was lost. One draw, worked out in the shader.
 */
export const TELE_ORANGE = new Color('#ffa21f')
export const TELE_RED = new Color('#ff2d3f')
export const TELE_WHITE = new Color('#ffffff')

/** The closed ring's radius for a ring of `size` 1 (m), and how much wider it opens. */
const CLOSED = 0.42
const OPEN = 1.8
/** Room round the ring for its glow and the glint, in closed radii. */
const ROOM = 0.6
/** The closed ring's largest radius on screen, and how high its top may stand (1: half the screen's height, its top edge). */
const CAP = 0.2
const TOP = 0.74

const VERT = /* glsl */`
uniform float uSize;
varying vec2 vP;
uniform float uHalf;
void main() {
  vP = position.xy * uHalf;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float d = max(0.3, -mv.z);
  float up = projectionMatrix[1][1] / d;
  // Close up it stays small enough to read whole...
  float size = min(uSize, ${CAP.toFixed(2)} / up);
  // ...and in view, under the top edge, however tall the attacker stands over him
  if (mv.z < 0.0) mv.y = min(mv.y, (${TOP.toFixed(2)} / up) - size);
  mv.xy += vP * size;
  gl_Position = projectionMatrix * mv;
}
`
const FRAG = /* glsl */`
#define TAU 6.2831853
uniform vec3 uColor;
uniform float uK;
uniform float uRed;
uniform float uHit;
varying vec2 vP;
void main() {
  float r = length(vP);
  float a = atan(vP.y, vP.x);
  float px = fwidth(r) * 0.6;
  float open = 1.0 - uK;
  float R = 1.0 + open * ${OPEN.toFixed(1)};
  float now = step(0.0, uHit);
  float d; // how far outside the shape
  if (uRed < 0.5) {
    // Three guards, thick in their middle; the gaps between them shut as they close
    float x = (fract(a / TAU * 3.0 + open * 0.55 + 0.25) - 0.5) * 2.0;
    float arc = 1.0 - 0.34 * smoothstep(0.0, 0.45, open);
    float along = abs(x) / arc;
    float w = (0.062 + 0.055 * (1.0 - along * along * smoothstep(0.0, 0.2, open))) * (1.0 + 0.25 * now);
    d = max(abs(r - R) - w, (abs(x) - arc) * r * TAU / 6.0);
  } else {
    // A thin ring and eight teeth pointing in, longer the nearer the bite
    float t = abs(fract(a / TAU * 8.0 - open * 0.3) - 0.5) * 2.0;
    float bite = 0.24 + 0.14 * uK;
    float inner = R - 0.05 - bite * max(0.0, 1.0 - t * 2.1);
    d = max(r - R - 0.05, (inner - r) * 0.72);
  }
  float body = smoothstep(px, -px, d);
  float ink = smoothstep(px, -px, d - 0.045 - 0.025 * now);
  float glow = exp(-max(0.0, d - 0.04) * 9.0) * (0.22 + 0.18 * uK) * (1.0 - now) * (1.0 - 0.85 * ink) * smoothstep(${(1 + ROOM).toFixed(1)}, 1.0, r / R);
  // Lit along its spine
  vec3 c = mix(uColor * 0.85, mix(uColor, vec3(1.0), 0.1), smoothstep(-0.02, -0.07, d));
  // The mark where it will close
  float mark = smoothstep(px, -px, abs(r - 1.0) - 0.014) * smoothstep(0.02, 0.2, open) * 0.9;
  ink = max(ink, smoothstep(px, -px, abs(r - 1.0) - 0.034) * smoothstep(0.02, 0.2, open) * 0.55);
  if (now > 0.5) {
    // Block now: a glint on the four points, a ring of light thrown out
    float g = 1.0 - uHit;
    vec2 q = abs(vP);
    float star = max(0.0, 1.0 - max(q.x, q.y) / 1.55) * smoothstep(0.11 * (1.55 - max(q.x, q.y)), 0.0, min(q.x, q.y)) * smoothstep(0.35, 0.8, r);
    glow += star * (0.35 + 0.65 * g) * 2.6 + smoothstep(0.05, 0.0, abs(r - 1.0 - uHit * 0.45)) * g * 0.8;
    // Its ink goes round the glint too, or white is lost on snow and sky
    float m2 = max(q.x, q.y);
    float spike = smoothstep(0.11 * (1.55 - m2) + 0.07, 0.11 * (1.55 - m2), min(q.x, q.y)) * step(m2, 1.55) * step(1.0, r);
    ink = max(ink, spike);
    body = max(body, smoothstep(px, -px, min(q.x, q.y) - 0.10 * (1.5 - m2)) * step(m2, 1.5) * step(1.0, r));
  }
  float show = 0.7 + 0.3 * uK;
  float cover = max(body, max(ink * 0.85, max(mark * 0.8, min(0.75, glow)))) * show;
  vec3 light = c * body + uColor * (mark + glow * (1.0 - body)) ;
  gl_FragColor = vec4(min(light, vec3(1.0)), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * show, cover);
  if (gl_FragColor.a < 0.004 && max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) < 0.004) discard;
}
`
const quad = new PlaneGeometry(2, 2)
type Ring = Mesh<PlaneGeometry, ShaderMaterial>

export const makeTeleRing = (): Object3D => {
  const m: Ring = new Mesh(quad, new ShaderMaterial({
    uniforms: { uColor: { value: TELE_ORANGE.clone() }, uK: { value: 0 }, uRed: { value: 0 }, uHit: { value: -1 }, uSize: { value: 1 }, uHalf: { value: 1 } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor
  }))
  // (The shader turns it to the eye: its box says nothing.)
  m.frustumCulled = false
  m.renderOrder = 20
  m.visible = false
  return m
}

/** Update a tell: `k` = 0 at the start … 1 at the impact; the last `parryWindow01` of it is the perfect block. */
export const setTeleRing = (ring: Object3D, k: number, red: boolean, parryWindow01: number, size: number): void => {
  const u = (ring as Ring).material.uniforms
  const closing = Math.min(1, Math.max(0, k))
  const inParry = !red && closing >= 1 - parryWindow01
  ;(u.uColor!.value as Color).copy(inParry ? TELE_WHITE : red ? TELE_RED : TELE_ORANGE)
  u.uK!.value = closing
  u.uRed!.value = red ? 1 : 0
  u.uHit!.value = inParry ? (parryWindow01 > 0 ? (closing - 1 + parryWindow01) / parryWindow01 : 1) : -1
  u.uSize!.value = size * CLOSED
  u.uHalf!.value = 1 + (1 - closing) * OPEN + ROOM
  ring.visible = true
}
