// Play B: "Banners High". D minor, 144 BPM, 36 bars = 60 s; every 6 bars is one phase. The band (kit, bass, two guitars) with the orchestra and choir on top. Original melody.
import { bars } from '../lib/songkit.mjs'
const D = bars('b/decree', 'D5:6 E5:2 F5:4 G5:4', 'F5:12 D5:4', 'A5:6 G5:2 F5:4 A5:4', 'G5:12 E5:4', 'F5:6 E5:2 D5:4 A5:4', 'G5:8 C5:8')
export default {
  id: 'play-b', slot: 'play', name: 'Banners High', bpm: 144, tonic: 'D', scale: 'minor', seed: 9202,
  note: 'The band plus the orchestra: driving kit, bass and guitars, trumpets and horns on the tune, choir for the coronation. The most forward of the three.',
  sections: [
    { id: 'decree', bars: 6, chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'C'], energy: 0.78, drums: 'half', bass: 'halfdrive', gtr: 'halfdrive', brass: true, strings: 'pad', timp: 'downbeats' },
    { id: 'satchel', bars: 6, chords: ['Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'A'], energy: 0.62, drums: { style: 'rock', crash: false }, bass: 'push', mallet: 'arp16', pizz: true, flute: true, lyre: 'arp', cresc: 4 },
    { id: 'crown', bars: 6, chords: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C'], energy: 0.92, drums: 'drive', bass: 'eighths', gtr: 'open', brass: true, choir: 'brass', strings: 'spic', timp: 'downbeats' },
    { id: 'decree2', bars: 6, chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'C'], energy: 0.86, drums: 'drive', bass: 'octaves', gtr: 'chug8', lead: true, lead2: 'harm', strings: 'pad', choir: 'pad' },
    { id: 'satchel2', bars: 6, chords: ['Gm', 'C', 'F', 'Bb', 'Gm', 'A'], energy: 0.7, drums: 'march', bass: 'push', mallet: 'arp8', strings: 'spic', flute: true, under: 'hornSus', harp: 'eighths', cresc: 4 },
    { id: 'crown2', bars: 6, chords: ['Bb', 'C', 'Dm', 'F', 'Bb', 'A'], energy: 1, drums: { style: 'drive', crash4: true }, bass: 'eighths', gtr: 'push', brass: true, choir: 'brass', strings: 'spic', timp: 'half', tuba: 'long', glock: 'brass' }
  ],
  lines: {
    lead: { decree2: D },
    flute: {
      satchel: bars('b/satchel', 'G5:3 A5:3 Bb5:2 A5:4 G5:4', 'D5:4 G5:4 Bb5:4 D6:4', 'A5:3 Bb5:3 A5:2 F5:4 D5:4', 'F5:4 A5:4 D6:8', 'D6:3 C6:3 Bb5:2 F5:4 Bb5:4', 'A5:4 C#6:4 E6:8'),
      satchel2: bars('b/satchel2', 'G5:3 A5:3 Bb5:2 D6:8', 'C6:3 Bb5:3 G5:2 E5:8', 'A5:3 Bb5:3 C6:2 F6:8', 'D6:3 C6:3 Bb5:2 F5:8', 'G5:4 Bb5:4 D6:8', 'E6:4 C#6:4 A5:8')
    },
    brass: {
      decree: D,
      crown: bars('b/crown', 'Bb4:4 D5:4 F5:8', 'C5:4 E5:4 G5:8', 'A5:6 G5:2 F5:4 D5:4', 'F5:4 E5:4 D5:8', 'D5:4 F5:4 Bb5:8', 'C6:6 Bb5:2 G5:8'),
      crown2: bars('b/crown2', 'D5:4 F5:4 Bb5:8', 'E5:4 G5:4 C6:8', 'A5:4 F5:4 D5:4 F5:4', 'A5:4 C6:4 A5:8', 'Bb5:6 A5:2 F5:4 D5:4', 'E5:8 A5:8')
    }
  }
}
