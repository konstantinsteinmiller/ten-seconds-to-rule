// The court's own players, beside the band in compose.mjs: a sampled choir, lyre, harp, flute, plucked and trembling strings,
// double basses, tuba, war drums, field snare, tambourine, gong and rolling cymbals. Each part is asked for by a section's own keys.
import { harmonyBelow, inRange } from './lib/theory.mjs'

const CHOIR = { S: [60, 80], A: [57, 77], T: [48, 68], B: [45, 64] }
const TAIKO = { // X accent, x hit, o small drum
  pulse: 'X.......x.......', march: 'X...x...X..x..x.', war: 'X..x..x.X..xoxxx', drive: 'X.ox.oX.ox.oX.oo', halves: 'X.....oox...o.oo', heart: 'X..x............', gallop: 'X.oxX.oxX.oxX.ox', build: 'X.x.X.x.X.x.XxXx',
}
const FIELD = { march: 'x..gx.g.x..gx.gg', roll: 'xgggxgggxgggxxxx', back: '....x.......x.gg', light: '....x.......x...' }

export function orchestra ({ s, song, E, N, CC, P, chordAt, chordAtBeat, line, fitPhrase, fitOct, scale, tonicPc }) {
  const last = s.from + s.bars - 1
  const each = fn => { for (let bar = s.from; bar <= last; bar++) for (const half of [0, 1]) { const c = chordAt(bar, half); if (half && chordAt(bar, 0).sym === c.sym) continue; const whole = !half && chordAt(bar, 1).sym === c.sym; fn(c, bar * 4 + half * 2, whole ? 4 : 2, bar) } }

  // ── choir ──
  if (s.choir) {
    const vow = s.vowel ?? 'ah'; const name = v => `choir${v}_${vow}`; const how = typeof s.choir === 'string' ? { style: s.choir } : s.choir
    const dyn = Math.round(how.cc ?? 34 + 78 * E); for (const v of 'SATB') CC(name(v), s.from * 4, 1, dyn)
    if (how.swell) for (const v of 'SATB') for (let i = 0; i <= 24; i++) CC(name(v), (s.from + s.bars * i / 24) * 4, 1, Math.round(dyn * (0.45 + 0.55 * i / 24)))
    if (how.style === 'pad') {
      let top = null
      each((c, t, d) => {
        const cand = c.pcs.slice(0, 3).flatMap(pc => [inRange(pc, 64), inRange(pc, 76)]).filter(p => p >= 65 && p <= 78); top = top === null ? Math.max(...cand.filter(p => p <= 75)) : cand.sort((a, b) => Math.abs(a - top) - Math.abs(b - top))[0]
        const rest = c.pcs.filter(pc => pc !== top % 12); const long = d - 0.06; const v = 78 + 24 * E
        N(name('S'), top, t, long, v, { jit: 14, vj: 3 }); N(name('A'), fitOct(inRange(rest[rest.length - 1], top - 11), CHOIR.A), t, long, v - 4, { jit: 16, vj: 3 })
        N(name('T'), fitOct(inRange(c.pcs[2] ?? c.root, 53), CHOIR.T), t, long, v - 2, { jit: 16, vj: 3 }); N(name('B'), fitOct(inRange(c.root, 45), CHOIR.B), t, long, v, { jit: 14, vj: 3 })
      })
    } else if (how.style === 'chant') { // the court speaks in blocks: short held chords on a rhythm
      const beat = how.beat ?? 'x...x...x.x.x...'
      for (let bar = s.from; bar <= last; bar++) for (let g = 0; g < 16; g++) if (beat[g] === 'x') {
        const t = bar * 4 + g / 4; const c = chordAtBeat(t + 0.01); const rest = 1 + beat.slice(g + 1).search(/x|$/); const d = Math.min(rest / 4, 1) * 0.86; const v = (g % 4 ? 92 : 106) + 14 * E
        N(name('S'), inRange(c.pcs[2] ?? c.root, 65), t, d, v, { jit: 9 }); N(name('A'), inRange(c.pcs[1], 60), t, d, v - 3, { jit: 9 }); N(name('T'), fitOct(inRange(c.pcs[2] ?? c.root, 53), CHOIR.T), t, d, v, { jit: 9 }); N(name('B'), fitOct(inRange(c.root, 45), CHOIR.B), t, d, v + 4, { jit: 9 })
      }
    } else { // the tune: sopranos and tenors in octaves, altos in harmony, basses on the root
      const src = line(how.style, s); const top = fitPhrase(src, CHOIR.S); const v = 88 + 26 * E
      top.forEach((n, i) => {
        const next = top[i + 1]; const d = Math.max(0.2, (next && next.s - n.s - n.d < 0.02 ? n.d : n.d * 0.95) - 0.03)
        N(name('S'), n.p, n.s, d, v, { jit: 10, vj: 3 }); N(name('T'), fitOct(n.p - 12, CHOIR.T), n.s, d, v - 3, { jit: 12, vj: 3 }); if (n.d >= 0.75) N(name('A'), fitOct(harmonyBelow(n.p, chordAtBeat(n.s + 0.01), scale, tonicPc), CHOIR.A), n.s, d, v - 6, { jit: 12, vj: 3 })
      })
      each((c, t, d) => N(name('B'), fitOct(inRange(c.root, 45), CHOIR.B), t, d - 0.06, v, { jit: 12, vj: 3 }))
    }
  }

  // ── plucked ──
  if (s.lyre) for (let bar = s.from; bar <= last; bar++) {
    const cell = { arp: [0, 2, 3, 2, 4, 3, 2, 3], roll: [0, 1, 2, 3, 4, 3, 2, 1], dance: [0, 3, 2, 3, 0, 3, 4, 2] }[s.lyre] ?? null
    for (let k = 0; k < 8; k++) { const t = bar * 4 + k / 2; const c = chordAtBeat(t + 0.01); const tones = [inRange(c.root, 52), ...c.pcs.map(pc => inRange(pc, 59))].sort((a, b) => a - b); tones.push(fitOct(tones[1] + 12, [52, 72])); if (cell) N('lyre', tones[cell[k] % tones.length], t, 1.2, (k % 4 ? 72 : 94) + 16 * E, { jit: 7 }); if (cell && k === 0) N('lyre', inRange(c.root, 52), t, 2, 88, { jit: 7 }) }
    if (s.lyre === 'strum') for (const [g, soft] of [[0, 0], [4, 1], [6, 1], [8, 0], [12, 1], [14, 1]]) { const t = bar * 4 + g / 4; const c = chordAtBeat(t + 0.01); [inRange(c.root, 52), ...c.pcs.map(pc => inRange(pc, 60)).sort((a, b) => a - b)].forEach((p, i) => N('lyre', p, t + i * 0.022, 0.9, (soft ? 70 : 96) + 14 * E - i * 2, { jit: 3 })) }
  }
  if (s.harp) for (let bar = s.from; bar <= last; bar++) {
    const step = s.harp === 'run' ? 0.25 : 0.5; for (let k = 0; k < 4 / step; k++) { const t = bar * 4 + k * step; const c = chordAtBeat(t + 0.01); const tones = [48, 60, 72].flatMap(o => c.pcs.slice(0, 3).map(pc => inRange(pc, o))).sort((a, b) => a - b); const n = 4 / step; const i = k < n / 2 ? k : n - k; N('harp', tones[Math.min(tones.length - 1, i)], t, 1.6, (k ? 66 : 88) + 18 * E, { jit: 6 }) }
  }
  if (s.pizz) for (let bar = s.from; bar <= last; bar++) for (let b = 0; b < 4; b++) {
    const t = bar * 4 + b; const c = chordAtBeat(t + 0.01); const low = fitOct(inRange(b % 2 ? c.pcs[2] ?? c.root : c.root, 38), [38, 55]); N('vcPizz', low, t, 0.5, 96 + 14 * E, { jit: 6 }); if (s.pizz === 'full') N('cbPizz', fitOct(low - 12, [28, 46]), t, 0.6, 92 + 12 * E, { jit: 6 })
    for (const pc of c.pcs.slice(1, 3)) N('vlnPizz', inRange(pc, 62), t + 0.5, 0.4, 78 + 16 * E, { jit: 7 })
  }

  // ── the tune on a flute, with a bassoon or a horn an octave or two below ──
  if (s.flute) { const src = fitPhrase(line(s.flute === true ? 'flute' : s.flute, s), [67, 91], 0); for (const n of src) { N('flute', n.p, n.s, n.d * 0.95, 88 + 18 * E, { jit: 8 }); if (s.under) N(s.under, fitOct(n.p - (s.under === 'bassoon' ? 24 : 12), s.under === 'bassoon' ? [40, 64] : [52, 76]), n.s, n.d * 0.9, 80 + 16 * E, { jit: 9 }) } }
  if (s.fiddles) for (const n of fitPhrase(line(s.fiddles === true ? 'lead' : s.fiddles, s), [62, 91], 0)) { N('vln', n.p, n.s, n.d * 0.97, 92 + 20 * E, { jit: 9 }); N('vla', fitOct(n.p - 12, [50, 79]), n.s, n.d * 0.97, 86 + 18 * E, { jit: 10 }) }

  // ── bowed ground ──
  if (s.basses) each((c, t, d) => { const r = inRange(c.root, 26); if (s.basses === 'long') N('cb', r + (r < 28 ? 12 : 0), t, d - 0.05, 84 + 24 * E, { jit: 12 }); else for (let k = 0; k < d * 2; k++) N('cbSpic', r + (r < 28 ? 12 : 0), t + k / 2, 0.24, (k % 2 ? 84 : 104) + 14 * E, { jit: 5 }) })
  if (s.trem) each((c, t, d) => { const v = 58 + 40 * E; N('vlnTrem', fitOct(inRange(c.pcs[2] ?? c.root, 67), [60, 84]), t, d - 0.04, v, { jit: 8 }); N('vlnTrem', fitOct(inRange(c.pcs[1], 62), [57, 80]), t, d - 0.04, v - 4, { jit: 8 }); N('vcTrem', fitOct(inRange(c.root, 43), [38, 62]), t, d - 0.04, v, { jit: 8 }) })
  if (s.ost) for (let bar = s.from; bar <= last; bar++) { // a running figure for cellos, violas and violins
    const step = s.ostStep ?? 0.25; const cell = s.ost === true ? [0, 2, 3, 2, 4, 2, 3, 2] : s.ost
    for (let k = 0; k < 4 / step; k++) { const t = bar * 4 + k * step; const c = chordAtBeat(t + 0.01); const r = fitOct(inRange(c.root, 48), [43, 59]); const third = r + ((c.pcs[1] - c.root + 12) % 12); const tones = [r, third, r + 7, r + 12, third + 12, r + 19]; const p = tones[cell[k % cell.length]]; const v = (k % (1 / step) === 0 ? 104 : 80) + 16 * E; N('vcSpic', p, t, step * 0.8, v, { jit: 4 }); N('vlaSpic', fitOct(p + 12, [52, 79]), t, step * 0.8, v - 6, { jit: 5 }); if (E > 0.8 && k % 2 === 0) N('vlnSpic', fitOct(p + 24, [64, 86]), t, step * 0.8, v - 8, { jit: 5 }) }
  }
  if (s.tuba) each((c, t, d) => N(s.tuba === 'short' ? 'tubaStac' : 'tuba', fitOct(inRange(c.root, 29), [29, 46]), t, s.tuba === 'short' ? 0.5 : d - 0.1, 88 + 22 * E, { jit: 9 }))

  // ── drums of the court ──
  if (s.taiko) { const pat = TAIKO[s.taiko]; if (!pat) throw new Error(`${song.id}/${s.id}: taiko ${s.taiko}`); for (let bar = s.from; bar <= last; bar++) for (let g = 0; g < 16; g++) { const x = pat[g]; const t = bar * 4 + g / 4; if (x === 'X') { N('taiko', 36, t, 1, 112 + 12 * E, { jit: 3 }); N('taiko', 65, t, 0.6, 108 + 10 * E, { jit: 4 }) } else if (x === 'x') N('taiko', 36, t, 0.6, 82 + 16 * E, { jit: 4 }); else if (x === 'o') N('taiko', g % 2 ? 61 : 63, t, 0.3, 70 + 24 * E, { jit: 5 }) } }
  if (s.field) { const pat = FIELD[s.field]; for (let bar = s.from; bar <= last; bar++) for (let g = 0; g < 16; g++) { const x = pat[g]; if (x !== '.') N('field', x === 'x' ? 38 : 37, bar * 4 + g / 4, 0.3, (x === 'x' ? 88 : 48) + 18 * E, { jit: 4, vj: 7 }) } }
  if (s.tamb) for (let bar = s.from; bar <= last; bar++) for (let k = 0; k < 8; k++) if (s.tamb === 'eighths' || k % 2 === 1) N('tamb', k % 4 === 2 || s.tamb !== 'eighths' ? 54 : 53, bar * 4 + k / 2, 0.3, (k % 4 === 2 ? 92 : 62) + 14 * E, { jit: 6 })
  if (s.gong) N('gong', 49, s.from * 4, 8, 110, { jit: 1 })
  if (s.crash) { N('gong', 50, s.from * 4, 6, 100 + 20 * E, { jit: 1 }) }
  if (s.cresc) { const beats = s.cresc === true ? 4 : s.cresc; N('swell', beats > 5 ? 50 : beats > 2.5 ? 48 : 47, (last + 1) * 4 - beats, beats, 96, { jit: 1 }) }
  if (s.anvil) for (let bar = s.from; bar <= last; bar++) for (let g = 0; g < 16; g++) if (s.anvil[g] === 'x') N('anvil', 60, bar * 4 + g / 4, 1, 84 + 20 * E, { jit: 3 })
  if (s.bells) each((c, t, d, bar) => { if ((bar - s.from) % (s.bells === 'each' ? 1 : 2) === 0) N('bells', fitOct(inRange(c.root, 62), [60, 79]), t, 4, 92, { jit: 3 }) })
}
