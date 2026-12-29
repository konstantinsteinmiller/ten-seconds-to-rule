/** Dev only (not part of the build): the cast in their movements on a pale ground. ?m=ruler,vance&c=ready,cut1:0.3&t=0.6 — one row a model, one column a clip (clip:second) and turn. */
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three'
import { Cast } from './game/stage/cast'
import { inkView, loadModels, type ModelName } from './game/stage/models'
import { Body, type ClipName, loadMotion } from './game/stage/motion'

const q = new URLSearchParams(location.search); const names = (q.get('m') ?? 'ruler').split(',') as ModelName[]; const clips = (q.get('c') ?? 'ready:0').split(','); const turns = (q.get('t') ?? '0.6').split(',').map(Number)
const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); inkView.value.set(innerWidth, innerHeight); r.shadowMap.enabled = true
await Promise.all([loadModels(() => 0), loadMotion()])
const scene = new Scene(); scene.background = new Color('#b9b6b2'); scene.add(new HemisphereLight('#fff4e4', '#6b5a66', 1.9)); const sun = new DirectionalLight('#ffe6c0', 2.1); sun.position.set(-4, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); for (const [k, v] of Object.entries({ left: -14, right: 14, top: 14, bottom: -14 })) (sun.shadow.camera as unknown as Record<string, number>)[k] = v; sun.shadow.normalBias = 0.02; scene.add(sun)
const floor = new Mesh(new PlaneGeometry(80, 80), new MeshLambertMaterial({ color: '#a8a39d' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
const cols = clips.length * turns.length; const W = Number(q.get('w') ?? 1.7); const D = 2.2; const cast = new Cast(scene, names.length * cols)
names.forEach((n, i) => { const t = cast.troupe(n, cols); let k = 0; for (const c of clips) for (const turn of turns) { const [clip, at] = c.split(':') as [ClipName, string]; const b = new Body(1, !/gorg|fiend/.test(n)); b.x = (k - (cols - 1) / 2) * W; b.z = (i - (names.length - 1) / 2) * D; b.yaw = turn; b.play(clip); b.time = Number(at ?? 0); b.speed = 0; for (let s = 0; s < 40; s++) b.update(1 / 60); const row = cast.seat(); cast.write(row, b); t.rows.setX(k++, row) } })
cast.send()
const cam = new PerspectiveCamera(16, innerWidth / innerHeight, 0.1, 200); const pitch = Number(q.get('p') ?? 0.28); const wide = Math.max((cols * W) / cam.aspect, (names.length - 1) * D * Math.sin(pitch) + 1.7); const d = wide / 2 / Math.tan((8 * Math.PI) / 180) + D; cam.position.set(0, 0.62 + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, 0.62, 0)
r.render(scene, cam); document.title = 'ready'
