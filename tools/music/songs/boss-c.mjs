// Boss C: "Lances Down". D harmonic minor, 192 BPM, 48 bars = 60 s; fight, scales, finisher, twice. A fast ride: strings and band racing, brass calls, choir. Original melody.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'boss-c', slot: 'boss', name: 'Lances Down', bpm: 192, tonic: 'D', scale: 'harmonic', seed: 9603,
  note: 'The fastest. Fiddles and guitars race each other over a riding kit, brass calls answer, the choir lifts the finisher. A charge down the lists.',
  sections: [
    { id: 'fight', bars: 8, chords: ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'A', 'A'], energy: 0.9, drums: 'ride', bass: 'eighths', gtr: 'chug8', fiddles: true, stabs: ['x..x....', '........'], timp: 'downbeats' },
    { id: 'scales', bars: 8, chords: ['Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'Bb', 'A', 'A'], energy: 0.58, drums: { style: 'halfride', crash: false }, bass: 'long', lyre: 'dance', pizz: true, choir: 'pad', vowel: 'oo', flute: true, under: 'hornSus', cresc: 7 },
    { id: 'finisher', bars: 8, chords: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'], energy: 1, drums: 'drive', bass: 'octaves', gtr: 'open', brass: true, choir: 'brass', strings: 'spic', timp: 'downbeats' },
    { id: 'fight2', bars: 8, chords: ['Dm', 'Dm', 'Gm', 'Gm', 'C', 'C', 'F', 'A'], energy: 0.94, drums: 'drive', bass: 'eighths', gtr: 'chug8', lead: true, lead2: 'harm', strings: 'pad', stabs: ['........', '....x..x'] },
    { id: 'scales2', bars: 8, chords: ['Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'Bb', 'A', 'A'], line: { flute: 'scales' }, energy: 0.64, drums: { style: 'half', crash: false }, bass: 'long', harp: 'eighths', choir: 'pad', vowel: 'oh', trem: true, flute: true, under: 'hornSus', cresc: 7 },
    { id: 'finisher2', bars: 8, chords: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'], line: { brass: 'finisher' }, energy: 1, drums: 'push', bass: 'push', gtr: 'push', brass: true, choir: 'brass', strings: 'spic', timp: 'half', tuba: 'long', taiko: 'halves', glock: 'brass' }
  ],
  lines: {
    lead: {
      fight: bars('C/fight', 'D5:4 F5:4 A5:8', 'G5:4 F5:4 E5:4 D5:4', 'C5:4 E5:4 G5:8', 'F5:4 E5:4 D5:4 C5:4', 'Bb4:4 D5:4 F5:8', 'Bb5:4 A5:4 F5:4 D5:4', 'C#5:4 E5:4 A5:8', 'A5:4 G5:4 E5:4 C#5:4'),
      fight2: bars('C/fight2', 'D5:2 E5:2 F5:2 G5:2 A5:4 D5:4', 'A5:2 G5:2 F5:2 E5:2 F5:4 D5:4', 'G5:2 A5:2 Bb5:2 C6:2 D6:4 G5:4', 'Bb5:2 A5:2 G5:2 F5:2 G5:8', 'E5:2 F5:2 G5:2 A5:2 Bb5:4 G5:4', 'C6:4 G5:4 E5:8', 'A5:2 Bb5:2 C6:2 A5:2 F5:8', 'E5:4 A5:4 C#6:8')
    },
    flute: { scales: bars('C/scales', 'D5:8 G5:8', 'Bb5:12 A5:4', 'A5:8 F5:8', 'D5:16', 'F5:8 Bb5:8', 'D6:12 Bb5:4', 'C#6:8 A5:8', 'E5:16') },
    brass: { finisher: bars('C/finisher', 'F5:8 D5:8', 'G5:8 E5:8', 'A5:12 F5:4', 'D5:8 A5:8', 'Bb5:8 F5:8', 'C6:8 G5:8', 'A5:12 G5:4', 'E5:16') }
  }
}
