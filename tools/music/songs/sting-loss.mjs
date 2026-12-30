// The court laughs: a slipping tune for bassoon, flute and tuba. Played once, never looped.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'sting-loss', slot: 'sting', oneShot: 2, name: 'The Fool on the Throne', bpm: 96, tonic: 'D', scale: 'harmonic', seed: 9702, note: 'A court lost: the hall mocks.',
  sections: [
    { id: 'slip', bars: 1, chords: ['Dm|A'], energy: 0.7, flute: true, under: 'bassoon', pizz: 'full' },
    { id: 'thud', bars: 1, chords: ['Dm'], energy: 0.8, flute: true, under: 'bassoon', tuba: 'short', taiko: 'heart', timp: 'downbeats' }
  ],
  lines: { flute: { slip: bars('l1', 'A5:3 F5:1 G#5:3 F5:1 G5:3 E5:1 E5:2 C#5:2'), thud: bars('l2', 'D5:3 r:13') } }
}
