/** Dev only: the real horses and riders, one row a gait, a stride from left to right, to be held against Muybridge's plates. Fed by steed.mjs. */
import { Color, DirectionalLight, GridHelper, HemisphereLight, InstancedMesh, Mesh, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three'
import { Cast } from '@/game/stage/cast'
import { geometry, loadModels, paintMaterial, type ModelName } from '@/game/stage/models'
import { Body, loadMotion } from '@/game/stage/motion'
import { Rider } from '@/game/stage/rider'
interface Row { who: string; speed: number; couch?: number; shield?: number; lean?: number; struck?: number }
/** One thing by itself, on nothing: for the small signs of the HUD. */
;(window as never as { thing: unknown }).thing = async (name: string, turn: [number, number, number], long: number, w: number, at: [number, number]): Promise<void> => {
  await boot; const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); document.body.style.background = 'none'; r.setPixelRatio(1); r.setSize(896, 896); document.body.replaceChildren(r.domElement); const s = new Scene(); s.add(new HemisphereLight('#fff2dc', '#8a7468', 2.6)); const d = new DirectionalLight('#ffe9c4', 2.6); d.position.set(-2, 4, 5); s.add(d)
  const m = new Mesh(geometry(name as ModelName), paintMaterial()); m.scale.z = long; m.rotation.set(...turn); s.add(m); const cam = new OrthographicCamera(-w / 2, w / 2, w / 2, -w / 2, -30, 30); cam.position.set(at[0], at[1], 5); r.render(s, cam)
}
const boot = Promise.all([loadModels(() => {}), loadMotion()])
;(window as never as { show: unknown }).show = async (rows: Row[], cols: number, yaw: number, pitch: number, W: number, cell = [3.6, 3.7], at = [0, 0]): Promise<void> => {
  await boot; const [cw, ch] = cell as [number, number]; const H = Math.round((W * rows.length * ch) / (cols * cw)); const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.outputColorSpace = SRGBColorSpace; document.body.replaceChildren(r.domElement); r.setScissorTest(true)
  rows.forEach((row, j) => {
    const scale = { ruler: 1.5, vance: 1.62, gorgoroth: 1.9, regent: 1.74 }[row.who]!; const s = new Scene(); const clear = location.hash === '#clear'; if (clear) { r.setClearColor(0, 0); document.body.style.background = 'none' } if (!clear) s.background = new Color('#cfc3ae'); s.add(new HemisphereLight('#ffe9cc', '#6b5a58', 1.7)); const d = new DirectionalLight('#ffe2b4', 2.4); d.position.set(3, 6, 4); s.add(d)
    const cast = new Cast(s, 2); const body = new Body(scale, row.who === 'ruler' || row.who === 'regent'); const suit = cast.troupe(row.who as ModelName, 1); suit.rows.setX(0, cast.seat()); const mount = cast.troupe((`horse-${row.who}`) as ModelName, 1); mount.rows.setX(0, cast.seat()); const rider = new Rider(body, scale)
    const lance = new Mesh(geometry(`lance-${row.who}` as ModelName), paintMaterial()); const guard = new Mesh(geometry(`shield-${row.who}` as ModelName), paintMaterial()); for (const m of [lance, guard]) { m.matrixAutoUpdate = false; s.add(m) }
    const grid = new GridHelper(12, 12, '#8d7a60', '#a8967a'); if (!clear) s.add(grid); lance.visible = !clear; void InstancedMesh
    const st = rider.steed; st.speed = row.speed; rider.couch = row.couch ?? 1; rider.shield = row.shield ?? 0; rider.lean = row.lean ?? 0; body.gaze = 0.9
    const tick = (n: number): void => { for (let i = 0; i < n; i++) { st.z += st.speed / 120; rider.goal.set(st.x + 1.76, 1.95, st.z + 3.6); body.look.set(st.x + 1.7, 1.9, st.z + 6); rider.update(1 / 120) } }
    tick(240); const from = Math.floor(st.phase) + 1; while (st.phase < from) tick(1); if (row.struck) rider.struck(row.struck, 1, -2)
    const cam = new OrthographicCamera(-cw / 2, cw / 2, ch - 0.35, -0.35, -30, 30)
    for (let i = 0; i < cols; i++) { while (st.phase < from + i / cols) tick(1); cast.write(0, body); cast['data'].set(st.m, 1 * 31 * 12); cast.send(); lance.matrix.copy(rider.lance); guard.matrix.copy(rider.guard); lance.matrixWorldNeedsUpdate = guard.matrixWorldNeedsUpdate = true
      const c = new Vector3(st.x, 0, st.z); cam.position.copy(c).add(new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(10)); cam.lookAt(c); cam.position.x += (at[0] ?? 0) * Math.cos(yaw); cam.position.z -= (at[0] ?? 0) * Math.sin(yaw); cam.position.y += (at[1] ?? 0); cam.updateMatrixWorld()
      const x = Math.round((i * W) / cols); const w = Math.round(W / cols); const h = H / rows.length; const y = H - (j + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(s, cam) }
  })
  document.title = 'ready'
}
