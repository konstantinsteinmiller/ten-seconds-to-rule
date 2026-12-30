// Boss B: "The Iron Judgement". D minor with the dark E flat, 96 BPM, 24 bars = 60 s; fight, scales, finisher, twice. No band: a huge orchestra, war drums and full choir. Original melody.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'boss-b', slot: 'boss', name: 'The Iron Judgement', bpm: 96, tonic: 'D', scale: 'harmonic', seed: 9502,
  note: 'No band at all. War drums, a relentless string figure, low brass and the full choir chanting. The darkest and widest of the three.',
  sections: [
    { id: 'fight', bars: 4, chords: ['Dm', 'Bb', 'Gm', 'A'], energy: 0.9, gong: true, crash: true, taiko: 'war', field: 'march', ost: true, choir: { style: 'chant', beat: 'x...x.x.x...x...' }, brass: true, brassOct: -12, tuba: 'short', basses: 'eighths', timp: 'pulse' },
    { id: 'scales', bars: 4, chords: ['Dm', 'Eb', 'Dm', 'A'], energy: 0.55, trem: true, choir: { style: 'pad', swell: true }, vowel: 'oo', harp: 'eighths', fiddles: true, basses: 'long', bells: 'some', taiko: 'heart', cresc: 5 },
    { id: 'finisher', bars: 4, chords: ['Bb', 'C', 'Dm', 'A'], energy: 1, crash: true, taiko: 'gallop', field: 'march', ost: true, brass: true, choir: 'brass', tuba: 'long', basses: 'eighths', timp: 'half', timpRoll: true, cresc: 3 },
    { id: 'fight2', bars: 4, chords: ['Dm', 'F', 'Gm', 'A'], energy: 0.95, crash: true, taiko: 'war', field: 'back', ost: [0, 3, 2, 3, 4, 3, 5, 3], fiddles: true, choir: { style: 'chant', beat: 'x..x..x.x..x..x.' }, tuba: 'short', basses: 'eighths', timp: 'pulse', stabs: ['X.......', 'x..x....'] },
    { id: 'scales2', bars: 4, chords: ['Bb', 'Gm', 'Eb', 'A'], energy: 0.6, trem: true, choir: { style: 'pad', swell: true }, vowel: 'oh', harp: 'run', fiddles: true, basses: 'long', taiko: 'pulse', cresc: 5 },
    { id: 'finisher2', bars: 4, chords: ['Dm', 'Bb', 'Eb', 'A'], energy: 1, gong: true, crash: true, taiko: 'war', field: 'march', ost: true, brass: true, choir: 'brass', tuba: 'long', basses: 'eighths', timp: 'half', timpRoll: true, bells: 'each', cresc: 4 }
  ],
  lines: {
    brass: {
      fight: bars('B/fight', 'D5:8 F5:8', 'D5:6 F5:2 Bb5:8', 'G5:8 D5:4 Bb4:4', 'C#5:8 E5:8'),
      finisher: bars('B/finisher', 'D5:4 F5:4 Bb5:8', 'E5:4 G5:4 C6:8', 'A5:6 F5:2 D5:4 A5:4', 'G5:4 E5:4 A5:8'),
      finisher2: bars('B/finisher2', 'A5:6 F5:2 D5:4 F5:4', 'Bb5:6 F5:2 D5:4 F5:4', 'G5:4 Bb5:4 Eb5:8', 'A5:4 G5:4 E5:8')
    },
    lead: {
      scales: bars('B/scales', 'A5:8 F5:8', 'G5:8 Bb5:8', 'A5:6 G5:2 F5:4 D5:4', 'E5:8 C#5:8'),
      fight2: bars('B/fight2', 'A5:6 G5:2 F5:4 D5:4', 'C6:6 A5:2 F5:8', 'Bb5:6 A5:2 G5:4 D5:4', 'E5:4 A5:4 G5:4 E5:4'),
      scales2: bars('B/scales2', 'D5:8 F5:8', 'G5:8 Bb5:8', 'Bb5:6 G5:2 Eb5:8', 'E5:8 A5:8')
    }
  }
}
