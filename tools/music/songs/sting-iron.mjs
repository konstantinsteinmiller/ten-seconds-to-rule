// The iron crown: the tyrant's ending. Dark choir, gong and low brass. Played once, never looped.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'sting-iron', slot: 'sting', oneShot: 4, name: 'The Iron Crown', bpm: 96, tonic: 'D', scale: 'harmonic', seed: 9703, note: 'A tyrant is crowned.',
  sections: [
    { id: 'toll', bars: 1, chords: ['Dm'], energy: 0.85, gong: true, choir: 'pad', vowel: 'oh', trem: true, tuba: 'long', basses: 'long', taiko: 'heart', timp: 'downbeats', bells: 'each' },
    { id: 'shadow', bars: 1, chords: ['Eb'], energy: 0.95, brass: true, choir: 'pad', vowel: 'oh', trem: true, tuba: 'long', basses: 'long', taiko: 'march', timp: 'half', timpRoll: true, cresc: 4 },
    { id: 'crown', bars: 1, chords: ['Dm'], energy: 1, gong: true, crash: true, brass: true, choir: 'pad', strings: 'swell', tuba: 'long', basses: 'long', taiko: 'heart', timp: 'downbeats', bells: 'each' }
  ],
  lines: { brass: { shadow: bars('i1', 'G5:8 Bb5:8'), crown: bars('i2', 'A5:8 D5:8') } }
}
