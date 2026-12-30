// Play C: "The Jester's Market". D dorian, 120 BPM, 30 bars = 60 s; every 5 bars is one phase. A town band: lyre, harp, flute, bassoon, tambourine, plucked strings, growing into brass and choir. Original melody.
import { bars } from '../lib/songkit.mjs'
const M = bars('c/decree', 'D5:4 F5:2 G5:2 A5:4 F5:4', 'G5:4 E5:2 F5:2 G5:4 C5:4', 'A5:4 B5:2 A5:2 F5:4 D5:4', 'G5:4 B5:2 A5:2 G5:4 D5:4', 'F5:4 E5:2 D5:2 A5:8')
const S = bars('c/satchel', 'A5:2 G5:2 F5:2 E5:2 F5:4 D5:4', 'E5:2 F5:2 E5:2 C5:2 A4:8', 'F5:2 G5:2 A5:2 D6:2 A5:4 F5:4', 'G5:2 F5:2 E5:2 D5:2 C5:4 E5:4', 'A5:4 C6:4 E6:8')
export default {
  id: 'play-c', slot: 'play', name: "The Jester's Market", bpm: 120, tonic: 'D', scale: 'dorian', seed: 9303,
  note: 'Medieval and light on its feet: lyre, harp, flute, bassoon and tambourine, growing into brass and choir. The most playful of the three.',
  sections: [
    { id: 'decree', bars: 5, chords: ['Dm', 'C', 'Dm', 'G', 'Dm|Am'], energy: 0.6, lyre: 'strum', tamb: 'eighths', taiko: 'pulse', flute: true, under: 'bassoon', basses: 'long' },
    { id: 'satchel', bars: 5, chords: ['Dm', 'Am', 'Dm', 'C', 'Am'], energy: 0.55, pizz: 'full', harp: 'eighths', lyre: 'dance', tamb: 'offs', flute: true, taiko: 'heart', cresc: 4 },
    { id: 'crown', bars: 5, chords: ['F', 'C', 'G', 'Dm', 'C'], energy: 0.88, crash: true, lyre: 'strum', tamb: 'eighths', taiko: 'march', field: 'march', timp: 'half', brass: true, choir: 'brass', basses: 'eighths', strings: 'pad' },
    { id: 'decree2', bars: 5, chords: ['Dm', 'C', 'Dm', 'G', 'Dm|Am'], line: { flute: 'decree', lead: 'decree' }, energy: 0.75, lyre: 'strum', tamb: 'eighths', taiko: 'drive', field: 'light', flute: true, fiddles: 'flute', ost: [0, 2, 3, 2], ostStep: 0.5, basses: 'eighths' },
    { id: 'satchel2', bars: 5, chords: ['Dm', 'Am', 'Dm', 'C', 'Am'], line: { flute: 'satchel' }, energy: 0.64, pizz: 'full', harp: 'run', lyre: 'dance', tamb: 'eighths', flute: true, under: 'bassoon', choir: 'pad', vowel: 'oo', taiko: 'pulse', cresc: 4 },
    { id: 'crown2', bars: 5, chords: ['F', 'C', 'G', 'Dm', 'A'], energy: 1, crash: true, lyre: 'strum', tamb: 'eighths', taiko: 'war', field: 'march', timp: 'half', timpRoll: true, brass: true, choir: 'brass', tuba: 'long', ost: true, basses: 'eighths', glock: 'brass', cresc: 4 }
  ],
  lines: {
    flute: { decree: M, satchel: S },
    brass: {
      crown: bars('c/crown', 'C5:4 F5:4 A5:8', 'G5:6 F5:2 E5:8', 'D5:4 G5:4 B5:8', 'A5:6 G5:2 F5:8', 'E5:4 G5:4 C6:8'),
      crown2: bars('c/crown2', 'C5:4 F5:4 A5:8', 'C6:6 A5:2 G5:8', 'B5:4 A5:2 G5:2 D5:8', 'F5:4 A5:4 F5:4 D5:4', 'E5:4 A5:4 E5:8')
    }
  }
}
