import type { ClashInput } from './sim/clash'

export type Verb = 'cleave' | 'parry' | 'dash'
/** Keys by their place on the keyboard, so WASD sits under the same fingers on every layout. */
const MOVE: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const VERB: Record<string, Verb> = { Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyJ: 'cleave', KeyK: 'parry' }
export interface Commands { any(): void; press(v: Verb): void; number(i: number): void; strike(mercy: boolean, mouse?: boolean): void; confirm(code: string): void; /** a step to the left or right, up or down, once a press */ steer(x: number, y: number): void; point(x: number, y: number, press: boolean, mouse: boolean): void; pause(): void; touch(on: boolean): void }

export class Input {
  /** the joystick, −1..1 */
  readonly stick = { x: 0, z: 0 }
  private readonly down = new Set<string>(); private pressed: Partial<Record<Verb, boolean>> = {}; private relic: number | undefined
  /** letters on this keyboard, by key code */
  readonly caps = new Map<string, string>()

  constructor(canvas: HTMLElement, private readonly to: Commands, private readonly open: () => boolean) {
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.length === 1 && /\p{L}/u.test(e.key)) this.caps.set(e.code, e.key.toUpperCase())
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) to.pause(); e.preventDefault(); return }
      // An open dialog keeps its own keys (Tab, Space, arrows).
      if (open()) return
      if (e.code === 'Tab') return
      const onButton = e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space') && e.target.matches(':focus-visible')
      if (onButton) return
      if (MOVE[e.code] || VERB[e.code] || /^(Digit|Numpad)[1-6]$/.test(e.code) || ['KeyE', 'KeyF', 'KeyL', 'KeyQ', 'Enter'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      to.touch(false); to.any(); this.down.add(e.code)
      const v = VERB[e.code]; if (v) this.press(v)
      if (e.code === 'KeyE' || e.code === 'KeyL') this.dance()
      const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (n) to.number(Number(n[1]) - 1)
      if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'KeyJ') to.strike(false)
      if (e.code === 'KeyQ' || e.code === 'KeyK') to.strike(true)
      const m = MOVE[e.code]; if (m) to.steer(m[0], -m[1])
      // Shift seals: a ruling, the satchel, whatever is chosen.
      if (['Enter', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) to.confirm(e.code)
    })
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.holding = false })
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) this.holding = false }); addEventListener('pointercancel', () => { this.holding = false })
    addEventListener('pointerdown', e => { to.touch(e.pointerType !== 'mouse'); if (!open()) to.any() }, { capture: true })
    // Touch only counts as a gesture when the finger lifts.
    addEventListener('pointerup', () => { if (!open()) to.any() }, { capture: true })
    canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || open()) return; const right = e.button === 2; if (e.button === 0 || right) { if (!right) this.holding = true; this.press(right ? 'parry' : 'cleave'); to.strike(right, true) } })
    const at = (e: PointerEvent, press: boolean): void => { if (open()) return; const b = canvas.getBoundingClientRect(); to.point(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, press, e.pointerType === 'mouse') }
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') at(e, false) }); canvas.addEventListener('pointerdown', e => at(e, true))
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    const map = (navigator as unknown as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard
    map?.getLayoutMap?.().then(m => m.forEach((v, k) => this.caps.set(k, v.toUpperCase())), () => undefined)
  }
  press(v: Verb): void { this.pressed[v] = true; this.to.press(v) }
  /** The attack held down with the mouse or a finger. */
  holding = false; private whirl = false
  dance(): void { this.whirl = true }
  fire(slot: number): void { this.relic = slot }
  cap(code: string): string { return this.caps.get(code) ?? code.replace(/^(Key|Digit)/, '') }
  clear(): void { this.pressed = {}; this.relic = undefined; this.whirl = false }
  /** Held and pressed since the last step, turned with the camera so "right" is right on the screen. */
  take(yaw: number): ClashInput {
    let { x, z } = this.stick; for (const c of this.down) { const m = MOVE[c]; if (m) { x += m[0]; z += m[1] } }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l }
    const out: ClashInput = { x: x * Math.cos(yaw) + z * Math.sin(yaw), z: -x * Math.sin(yaw) + z * Math.cos(yaw), ...this.pressed, hold: this.holding || this.down.has('KeyJ'), dance: this.whirl, relic: this.relic }
    this.clear(); return out
  }
}
