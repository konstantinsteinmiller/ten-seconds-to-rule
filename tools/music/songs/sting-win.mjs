// The crown is held: a fanfare in D major for trumpets, horns, choir and drums. Played once, never looped.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'sting-win', slot: 'sting', oneShot: 3, name: 'Long Live the Crown', bpm: 120, tonic: 'D', scale: 'major', seed: 9701, note: 'A court won.',
  sections: [
    { id: 'call', bars: 1, chords: ['D'], energy: 0.9, brass: true, field: 'march', timp: 'downbeats', crash: true },
    { id: 'rise', bars: 1, chords: ['Bb|C'], energy: 1, brass: true, choir: 'brass', ost: true, taiko: 'march', tuba: 'long', timp: 'half', timpRoll: true, cresc: 3 },
    { id: 'crown', bars: 1, chords: ['D'], energy: 1, crash: true, gong: true, brass: true, choir: 'brass', strings: 'pad', tuba: 'long', basses: 'long', bells: 'each', taiko: 'heart', timp: 'downbeats', glock: 'brass' }
  ],
  lines: { brass: { call: bars('w1', 'A4:3 A4:1 D5:4 F#5:4 A5:4'), rise: bars('w2', 'Bb5:8 C6:8'), crown: bars('w3', 'A5:16') } }
}
