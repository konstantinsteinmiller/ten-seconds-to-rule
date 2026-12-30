// Helpers for hand-written lines: a bar is exactly 16 sixteenths, checked when the song loads so a typo names its bar.
const len = txt => txt.trim().split(/\s+/).reduce((n, tok) => n + Number(/:(\d+(?:\.\d+)?)/.exec(tok)?.[1] ?? NaN), 0)
export function bars (name, ...bs) {
  bs.forEach((b, i) => { const l = len(b); if (l !== 16) throw new Error(`${name}: bar ${i + 1} is ${l} sixteenths, not 16: "${b}"`) })
  return bs.map(b => b.trim()).join('   ')
}
