import type { Phase } from './game/sim/bus'
import type { TrialId } from './game/sim/trial'
import type { Court, DecreeId, Ending, Outcome, RelicId } from './game/sim/data'

/** Every word on screen. (The Herald's words: src/game/audio/lines.ts.) */
export const T = {
  title: 'Ten Seconds to Rule',
  start: 'Take the throne', resume: 'Return to court', tale: 'Hear the tale again', skip: 'Skip', herald: 'The Herald',
  phase: { OATH: 'The law', TRIAL: 'Trial', P0_DECREE: 'Decree', P1_SATCHEL: 'Satchel', P2_CLASH: 'Clash', P3_VERDICT: 'Verdict', P4_FINISHER: 'Sentence', P5_CORONATION: 'Coronation' } satisfies Record<Phase, string>,
  mockery: 'Mockery',
  court: { 1: 'The Tax of Iron', 2: 'The Horned Petition', 3: 'The Eleventh Hour Coup' } satisfies Record<Court, string>,
  champion: { 1: 'Captain Vance', 2: 'Gorgoroth the Kneeler', 3: 'The Usurper Regent' } satisfies Record<Court, string>,
  decree: {
    forgive: ['Forgive the Tithe', 'Every parry heals 10'], levy: ['Double the Levy', 'Cleaves hit 35% harder'], ignore: ['Ignore the Herald', 'No battle calls. Score +30%'],
    sanctuary: ['Grant Sanctuary', 'Parried embers fly back'], ember: ['Trial by Ember', 'Dash returns 45% sooner, blows land 20% sooner. Score +30%'], vault: ['Seize the Vault', 'One more relic this court'],
    ash: ['Crown of Ash', 'Cleaves +70%, wounds +50%'], stone: ['Stone Mandate', 'Blows no longer throw you'], mercy: ['True Mercy', 'Spare the Regent for another ending'],
    silence: ['Arrogant Silence', 'Faster, harder blows. One relic chained'],
  } satisfies Record<DecreeId, [string, string]>,
  /** What each of them wants, and what they answer to a ruling: the reason for the fight that follows. */
  plea: { 1: 'Three winters of iron tax. My knights go hungry.', 2: 'My people froze outside your gate. Give them a home.', 3: 'I ran this hall for ten years. Get out of my chair.' } satisfies Record<Court, string>,
  answer: {
    forgive: 'Forgiven? My dead are not. Draw!', levy: 'Then I take the crown, and the tax with it!', ignore: 'Look at me when I draw!',
    sanctuary: 'First show me you can keep what you promise!', ember: 'Fire? Good. I was born in it!', vault: 'You took our bread. I take your crown!',
    ash: 'Burn, then. I will sweep up.', stone: 'Stone breaks.', mercy: 'Keep your pity. I want the chair.', silence: 'No answer? Then the blade will answer!',
  } satisfies Record<DecreeId, string>,
  /** The same rulings and relics where the duel is ridden. */
  ridden: {
    levy: 'Your lance hits 35% harder', sanctuary: 'A parried lance cracks his guard', ember: 'You can lean 45% sooner, his lance comes 20% sooner. Score +30%', ash: 'Your lance +70%, wounds +50%', stone: 'Your lance no longer sways',
    seal: 'Longer shield, −15 max health', spurs: 'Every charge starts with one spur', horn: 'Once: he opens his guard', whetstone: 'Your lance hits 30% harder', phial: 'Once: his horse shies',
  } as Partial<Record<DecreeId | RelicId, string>>,
  lists: 'Joust', spur: 'Spur', shield: 'Shield', lean: 'Lean', steer: 'Steer', knock: 'Knock him off his horse!', aimLance: 'Hold your lance on the golden mark', shieldNow: 'Raise your shield!', leanNow: 'Lean away!',
  thrust: { perfect: 'Full on the mark!', good: 'A clean hit', glance: 'Glanced off', miss: 'Past him' }, thrown: 'Off his horse!', thrownLine: 'The joust is yours',
  /** After a charge that did not throw him: what is still to do. */
  rest: (hits: number, charges: number): string => charges < 1 ? 'He stayed in the saddle' : hits > charges ? 'His guard is still strong: hit the golden mark' : `${hits === 1 ? 'One more clean hit' : `${hits} more clean hits`} and he falls`,
  greet: 'Greet whoever cheers', fend: 'Fend off the fruit', vow: 'Swear it', left: 'Left', right: 'Right',
  challenge: 'By the Law of Ten: win in ten seconds, keep the crown', aim: 'Break the guard before the dial runs out',
  trial: {
    tithe: ['Tribute', 'Catch the gold, dodge the tomatoes'], traitors: ['Traitors', 'Point at the one who does not join in'], petitions: ['Petitions', 'Stamp the golden crown, burn all others'],
  } satisfies Record<TrialId, [string, string]>,
  stamp: 'Stamp', burn: 'Burn', accuse: 'Point', look: 'Look',
  tyranny: 'Tyranny', noTyranny: 'No tyranny',
  choose: 'Choose, then press again to seal', sealed: 'Sealed', seal: 'Seal it',
  relic: {
    seal: ["Bannerman's Seal", 'Longer parry, −15 max health'], flask: ['Hearth Flask', 'Heals 35 at the verdict if below half'], spurs: ['Gilded Spurs', 'Dash 25% further, leaves embers'],
    horn: ['War Horn', 'Once: staggers the champion'], whetstone: ['Whetstone', 'Cleaves hit 30% harder'], phial: ['Brazier Phial', 'Once: fire under the champion'],
  } satisfies Record<RelicId, [string, string]>,
  chained: 'Chained', close: 'Close the lid', locked: 'Locked', take: 'Take what you need', empty: 'Empty slot', full: 'No free slot',
  move: 'Move', cleave: 'Cleave', parry: 'Parry', dash: 'Dash', dance: 'Sword dance', holdOn: 'Hold the attack for a heavy blow', dances: 'Five hits unhurt: the sword dance is yours', broken: 'Broken', posture: 'Guard', health: 'Health',
  outcome: { flawless: 'Flawless', bloodied: 'Bloodied', cornered: 'Cornered', fallen: 'Fallen' } satisfies Record<Outcome, string>,
  outcomeLine: { flawless: 'Not one wound', bloodied: 'Wounded, and standing', cornered: 'His guard held', fallen: 'One last stand' } satisfies Record<Outcome, string>,
  scales: { task: 'Keep the scales level', full: 'A steady hand', press: { left: 'Press your pan down', right: 'Press the other pan down' } },
  interrupt: 'Raise the crown', taken: 'Sovereign sigil',
  execute: 'Blade', spare: 'Flat of the blade', needs: (n: number): string => (n > 1 ? `Land ${n} blows` : 'Land a blow when the ring closes'),
  grade: { perfect: 'Perfect', good: 'Struck', miss: 'Missed' },
  won: 'The hall roars', mercy: 'Spared', botched: 'A botched sentence', lost: 'The hall jeers',
  ending: { TRUE_SOVEREIGN: ['True Sovereign', 'They kneel because they want to'], IRON_TYRANT: ['Iron Tyrant', 'They kneel because they must'], SHATTERED_CROWN: ['Shattered Crown', 'Nobody kneels at all'] } satisfies Record<Ending, [string, string]>,
  tally: { tyranny: 'Tyranny', parries: 'Parries', clutches: 'Buzzer clutches', score: 'Crown score', best: 'Best' }, record: 'New best',
  retry: 'Hold court again', again: 'Begin a new reign', endings: 'Endings found',
  pause: 'Court is paused', goOn: 'Go on', music: 'Music', sfx: 'Effects', voice: 'Herald', calm: 'Less shaking', abdicate: 'Start the reign over', sure: 'Press again to start over', controls: 'Controls',
  stuck: 'The hall is slow to open. Reload the page if nothing moves.', failed: 'The hall did not open. Reload the page to try again.', noGl: 'This browser cannot draw the hall (WebGL 2 is off).',
  score: { early: 'Decisive', hit: '', parry: 'Parry', perfect: 'Perfect parry', broken: 'Guard broken', clutch: 'Buzzer clutch', outcome: 'Verdict', sigil: 'Sigil', beat: 'Sentence', win: 'Court held', trial: 'Trial', scales: 'Level', thrust: 'Lance', acclaim: 'Acclaim' },
}
