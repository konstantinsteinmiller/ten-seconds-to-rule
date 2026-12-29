import painted from './painted.json'
/** The HUD's plates: painted ones where there are some (nine-part squares, public/images/ui/plate-*.webp), else one chamfered shape with an ink edge, a metal line and a flat face. */
const plate = (face: string, line: string, top: string): string => {
  const cut = (i: number): string => `M${22 + i * 0.4} ${i}H${98 - i * 0.4}L${120 - i} ${22 + i * 0.4}V${98 - i * 0.4}L${98 - i * 0.4} ${120 - i}H${22 + i * 0.4}L${i} ${98 - i * 0.4}V${22 + i * 0.4}Z`
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 120 120'><path d='${cut(0)}' fill='#17100f'/><path d='${cut(5)}' fill='${line}'/><path d='${cut(10)}' fill='#17100f'/><path d='${cut(12)}' fill='${face}'/><path d='M26.800 12H93.200L98 17H22Z' fill='${top}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
const PLATES = {
  'iron': plate('#241a17', '#c08c3c', '#3d2d27'), 'iron-on': plate('#5b3a1d', '#ffd15a', '#7a5128'),
  'vellum': plate('#f3e4c2', '#a67a3a', '#fff3d6'), 'vellum-on': plate('#fff6dd', '#c2342f', '#ffffff'),
  'crimson': plate('#7c1c1d', '#f2b63d', '#98292a'), 'crimson-on': plate('#a82a28', '#ffd15a', '#c04340'), 'cobalt': plate('#1f4468', '#f2b63d', '#2f5d86'), 'leather': plate('#4a2e20', '#a67a3a', '#623f2d'),
}
export const ui = (name: string): string => `./images/ui/${name}.webp`
export const has = (name: string): boolean => (painted as string[]).includes(name)
for (const [k, v] of Object.entries(PLATES)) document.documentElement.style.setProperty(`--plate-${k}`, has(`plate-${k}`) ? `url("${new URL(ui(`plate-${k}`), document.baseURI).href}")` : v)
/** All painted pictures decoded behind the loader, so no plate pops in late. */
export const loadArt = async (): Promise<void> => { await Promise.race([Promise.all((painted as string[]).map(n => { const i = new Image(); i.src = ui(n); return i.decode().catch(() => undefined) })), new Promise(r => setTimeout(r, 6000))]) }
