// Boss A: "Steel and Thunder". D harmonic minor, 144 BPM, 36 bars = 60 s; fight, scales, finisher, twice. Galloping band, brass, a chanting choir. Original melody.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'boss-a', slot: 'boss', name: 'Steel and Thunder', bpm: 144, tonic: 'D', scale: 'harmonic', seed: 9401,
  note: 'Galloping guitars and double kick, brass on the tune, the choir chanting under it. Drops to harp, bells and trembling strings for the scales, then storms the finisher.',
  sections: [
    { id: 'fight', bars: 6, chords: ['Dm', 'Dm', 'Bb', 'Gm', 'A', 'A'], energy: 0.92, drums: 'gallop', bass: 'gallop', gtr: 'gallop', brass: true, choir: 'chant', timp: 'downbeats' },
    { id: 'scales', bars: 6, chords: ['Dm', 'Gm', 'Bb', 'A', 'Dm', 'A'], energy: 0.55, drums: { style: 'intro', crash: false }, bass: 'long', trem: true, harp: 'eighths', choir: 'pad', vowel: 'oo', fiddles: true, bells: 'some', cresc: 6 },
    { id: 'finisher', bars: 6, chords: ['Bb', 'C', 'Dm', 'Bb', 'Gm', 'A'], energy: 1, drums: 'double', bass: 'sixteenths', gtr: 'open', brass: true, choir: 'brass', strings: 'spic', timp: 'half' },
    { id: 'fight2', bars: 6, chords: ['Dm', 'Dm', 'Bb', 'Gm', 'A', 'A'], energy: 0.95, drums: 'gallop', bass: 'gallop', gtr: 'chug16', lead: true, lead2: 'harm', choir: 'chant', strings: 'spic' },
    { id: 'scales2', bars: 6, chords: ['Gm', 'Dm', 'Bb', 'Gm', 'A', 'A'], energy: 0.6, drums: { style: 'half', crash: false }, bass: 'long', trem: true, harp: 'run', choir: 'pad', vowel: 'oh', fiddles: true, taiko: 'heart', cresc: 6 },
    { id: 'finisher2', bars: 6, chords: ['Bb', 'C', 'Dm', 'Bb', 'Gm', 'A'], line: { brass: 'finisher' }, energy: 1, drums: 'double', bass: 'gallop', gtr: 'push', brass: true, choir: 'brass', strings: 'spic', timp: 'half', tuba: 'long', taiko: 'march', bells: 'some' }
  ],
  lines: {
    brass: {
      fight: bars('A/fight', 'D5:6 F5:2 A5:8', 'G5:4 F5:4 E5:4 D5:4', 'Bb5:6 A5:2 F5:8', 'G5:4 Bb5:4 A5:4 G5:4', 'A5:6 E5:2 C#5:8', 'E5:4 G5:4 A5:8'),
      finisher: bars('A/finisher', 'D5:4 F5:4 Bb5:8', 'E5:4 G5:4 C6:8', 'A5:8 F5:8', 'Bb5:6 A5:2 F5:4 D5:4', 'G5:4 Bb5:4 G5:8', 'A5:8 E5:8')
    },
    lead: {
      fight2: bars('A/fight2', 'A5:2 G5:2 F5:2 E5:2 F5:4 D5:4', 'F5:2 G5:2 A5:2 Bb5:2 A5:8', 'D6:4 Bb5:2 A5:2 Bb5:8', 'G5:2 A5:2 Bb5:2 A5:2 G5:4 D5:4', 'A5:4 C#6:4 A5:4 G5:4', 'E5:4 A5:4 C#6:8'),
      scales: bars('A/scales', 'D5:8 F5:8', 'G5:12 Bb5:4', 'D6:8 F5:8', 'E5:8 C#5:8', 'D5:4 F5:4 A5:8', 'G5:8 E5:8'),
      scales2: bars('A/scales2', 'Bb5:8 G5:8', 'A5:12 F5:4', 'D5:8 F5:8', 'G5:8 Bb5:8', 'A5:12 G5:4', 'E5:8 C#5:8')
    }
  }
}
