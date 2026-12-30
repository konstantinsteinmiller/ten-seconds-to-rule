// Play A: "The Crown Road". D minor, 96 BPM, 24 bars = 60 s; every 4 bars is one phase of the game. Cinematic: war drums, timpani, running strings, horns, choir, a lyre. Original melody.
import { bars } from '../lib/songkit.mjs'
export default {
  id: 'play-a', slot: 'play', name: 'The Crown Road', bpm: 96, tonic: 'D', scale: 'minor', seed: 9101,
  note: 'Cinematic. War drums and running strings under a horn theme; a lyre and plucked strings for the satchel; brass and full choir for the coronation.',
  sections: [
    { id: 'decree', bars: 4, chords: ['Dm', 'Bb', 'F', 'C'], energy: 0.62, taiko: 'heart', timp: 'downbeats', lyre: 'arp', strings: 'pad', basses: 'long', flute: true, under: 'hornSus' },
    { id: 'satchel', bars: 4, chords: ['Gm', 'Dm', 'Bb', 'A'], energy: 0.58, taiko: 'pulse', pizz: 'full', lyre: 'dance', tamb: 'offs', flute: true, under: 'bassoon', harp: 'eighths', cresc: 4 },
    { id: 'crown', bars: 4, chords: ['Bb', 'C', 'D', 'D|A'], energy: 0.92, crash: true, taiko: 'march', field: 'march', timp: 'half', ost: true, brass: true, choir: 'brass', tuba: 'long', basses: 'eighths', cresc: 3 },
    { id: 'decree2', bars: 4, chords: ['Dm', 'Bb', 'Gm', 'A'], energy: 0.78, taiko: 'pulse', timp: 'pulse', ost: true, choir: 'pad', fiddles: true, basses: 'eighths', field: 'light', lyre: 'arp' },
    { id: 'satchel2', bars: 4, chords: ['Gm', 'C', 'F', 'A'], energy: 0.66, taiko: 'pulse', pizz: 'full', lyre: 'dance', harp: 'run', tamb: 'eighths', flute: true, under: 'hornSus', strings: 'pad', cresc: 4 },
    { id: 'crown2', bars: 4, chords: ['Bb', 'C', 'Dm', 'A'], energy: 1, crash: true, taiko: 'war', field: 'march', timp: 'half', timpRoll: true, ost: true, brass: true, choir: 'brass', tuba: 'long', basses: 'eighths', bells: 'some', cresc: 4 }
  ],
  lines: {
    flute: {
      decree: bars('a/decree', 'D5:6 E5:2 F5:4 A5:4', 'Bb5:6 A5:2 F5:8', 'A5:6 G5:2 F5:4 C5:4', 'G5:8 E5:8'),
      satchel: bars('a/satchel', 'D5:2 G5:2 Bb5:2 A5:2 G5:4 D5:4', 'F5:2 A5:2 D6:2 C6:2 A5:4 F5:4', 'D5:2 F5:2 Bb5:2 A5:2 G5:2 F5:2 D5:4', 'E5:4 A5:4 C#6:4 E6:4'),
      satchel2: bars('a/satchel2', 'G5:2 Bb5:2 D6:2 C6:2 Bb5:4 G5:4', 'E5:2 G5:2 C6:2 Bb5:2 G5:4 E5:4', 'F5:2 A5:2 C6:2 D6:2 C6:4 A5:4', 'C#6:4 E6:4 A5:4 G5:4')
    },
    lead: { decree2: bars('a/decree2', 'D5:6 E5:2 F5:4 A5:4', 'Bb5:6 A5:2 F5:4 D5:4', 'G5:6 A5:2 Bb5:4 G5:4', 'A5:8 E5:8') },
    brass: {
      crown: bars('a/crown', 'F5:6 D5:2 Bb5:8', 'G5:6 E5:2 C6:8', 'A5:6 F#5:2 D5:4 F#5:4', 'A5:6 G5:2 E5:8'),
      crown2: bars('a/crown2', 'D5:4 F5:4 Bb5:8', 'E5:4 G5:4 C6:8', 'A5:4 D5:4 F5:4 A5:4', 'G5:4 E5:4 A5:8')
    }
  }
}
