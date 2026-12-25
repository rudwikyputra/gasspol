// The soundtrack, written out as notes. No DOM and no sound here; music.js plays it.
// One bar is 16 steps. Melody numbers are steps of the song's scale (0 = home note), '.' is a rest.
// Bass: r = the bar's chord note, f = its fifth, o = an octave up. Drums: x (kendang also k = slap).
// A new track gets its own tune by adding an entry under its id.

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], PELOG = [0, 1, 3, 7, 8], SLENDRO = [0, 2, 5, 7, 9];

export const SONGS = {
  // the garage: unhurried
  menu: {
    bpm: 96, root: 53, scale: MAJOR, lead: 'marimba', pad: true,
    A: { chords: [0, 5, 3, 4], melody: [
      '4 . . . . . 7 . . . 9 . . . . .', '9 . . . . . 7 . . . 5 . . . . .', '5 . . . . . 7 . . . 10 . . . . .', '8 . . . . . 6 . . . 4 . . . . .'] },
    B: { chords: [0, 5, 3, 4], melody: [
      '7 . 9 . . . 11 . . . 9 . 7 . . .', '5 . 7 . . . 9 . . . . . . . . .', '10 . 9 . . . 7 . . . 5 . . . . .', '8 . . . 6 . . . 4 . . . . . . .'] },
    bass: 'r . . . . . . . f . . . . . . .',
    drums: { kick: 'x.......x.......', hat: '..x...x...x...x.' },
  },
  // Puncak Beku: quick and glittering, bells and sleigh bells over a minor key
  beku: {
    bpm: 134, root: 52, scale: MINOR, lead: 'bell', pad: true,
    A: { chords: [0, 5, 2, 6], melody: [
      '7 . . 9 . . 11 . . . 9 . 7 . . .', '9 . . 7 . . 5 . . . 7 . 9 . . .', '11 . . 9 . . 6 . . . 9 . 11 . . .', '10 . . . 8 . . . 6 . 8 . 10 . 11 .'] },
    B: { chords: [3, 5, 0, 6], melody: [
      '10 . 10 . 12 . . . 10 . 7 . . . . .', '9 . 9 . 12 . . . 9 . 5 . . . . .', '11 . 9 . 7 . 9 . 11 . . . 14 . . .', '13 . . . 10 . . . 8 . . . 13 . 10 .'] },
    bass: 'r . r . r . r o r . r . r . f .',
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', sleigh: 'x.x.x.x.x.x.x.xx' },
  },
  // Lereng Merapi: urgent, gamelan colours (a pelog-like scale) and kendang
  merapi: {
    bpm: 146, root: 50, scale: PELOG, lead: 'gamelan', answer: '. . x . . . x . . . x . . . x .',
    A: { chords: [0, 0, 3, 0], melody: [
      '5 . 6 . 7 . 8 . 7 . 6 . 5 . . .', '5 5 . 7 . . 8 . . . 7 . 6 . 5 .', '8 . 9 . 10 . 9 . 8 . 7 . 8 . . .', '7 . 6 . 5 . 3 . 5 . . . . . . .'] },
    B: { chords: [1, 1, 3, 0], melody: [
      '10 . . 10 . . 9 . . 8 . . 7 . . .', '6 . . 8 . . 10 . . 11 . . 10 . . .', '8 8 . 9 . . 8 . 7 7 . 8 . . . .', '7 . 6 . 5 . . . 3 . 4 . 5 . . .'] },
    bass: 'r . . r . . r . r . . r . . f .',
    drums: { kick: 'x.....x.x.......', snare: '....x.......x...', kendang: 'x..k..x.x.k..x.k', hat: '..x...x...x...x.' },
  },
  // Teluk Layang: sunny and bouncy, marimba with offbeat chords
  teluk: {
    bpm: 118, root: 55, scale: MAJOR, lead: 'marimba', stab: '..x...x...x...x.',
    A: { chords: [0, 3, 4, 0], melody: [
      '4 . . 4 . 2 . . 4 . . 7 . . . .', '5 . . 5 . 3 . . 5 . . 7 . . . .', '6 . . 6 . 4 . . 8 . 6 . . 4 . .', '7 . . . 4 . 2 . 0 . . . . . . .'] },
    B: { chords: [5, 1, 4, 0], melody: [
      '9 . 7 . . 9 . . 7 . 5 . . . . .', '10 . 8 . . 10 . . 8 . 5 . . . . .', '11 . . 8 . . 11 . . 13 . . 11 . . .', '9 . . . 7 . . . 4 . 2 . 0 . . .'] },
    bass: 'r . . f . . o . r . . f . . o .',
    drums: { kick: 'x.....x...x.....', snare: '....x.......x...', shaker: 'xxxxxxxxxxxxxxxx' },
  },
  // Sawah Terasering: a bright morning, notes shaken twice like an angklung, a five-note scale
  sawah: {
    bpm: 126, root: 57, scale: SLENDRO, lead: 'marimba', pad: true, answer: '. . . . . . . x . . . . . . . x',
    A: { chords: [0, 3, 4, 0], melody: [
      '5 5 . 7 . . 8 . 7 7 . 5 . . . .', '8 8 . 9 . . 10 . 9 9 . 8 . . . .', '10 10 . 9 . . 8 . 9 9 . 7 . . . .', '8 . 7 . 5 . 4 . 5 5 5 5 . . . .'] },
    B: { chords: [2, 3, 1, 4], melody: [
      '7 . . 9 . . 10 . . . 12 12 10 . . .', '8 8 . . 10 . 9 . 8 . . . . . . .', '6 . . 8 . . 9 . . . 11 11 9 . . .', '9 9 . 8 . . 7 . 5 . 4 . 5 . . .'] },
    bass: 'r . . . f . . . r . . o . . f .',
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', kendang: '..x..k....x.k.x.', hat: 'x.x.x.x.x.x.x.x.' },
  },
  // Jakarta Malam: city pop over a dangdut kendang
  jakarta: {
    bpm: 126, root: 53, scale: MAJOR, lead: 'marimba', stab: '..x...x...x..x..',
    A: { chords: [0, 5, 1, 4], melody: [
      '7 . . 9 . . 11 . 9 . 7 . . . . .', '9 . . 7 . . 5 . 7 . 9 . . . . .', '8 . . 10 . . 12 . 10 . 8 . . . 7 .', '8 . 8 . 6 . 4 . . . 6 . 8 . . .'] },
    B: { chords: [3, 4, 2, 5], melody: [
      '10 . 10 10 . . 9 . 10 . 12 . . . . .', '11 . 11 11 . . 9 . 8 . 11 . . . . .', '9 . 11 . 13 . . . 11 . 9 . . . . .', '12 . . 9 . . 7 . . . 9 . 7 . 5 .'] },
    bass: 'r . . r . . o . r . . f . . o .',
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', kendang: '..x...k...x.x.k.', hat: '..x...x...x...x.' },
  },
  hutan: {
    // Hutan Kalimantan: a plucked five-note tune over hand drums, unhurried but moving
    bpm: 118, root: 50, scale: SLENDRO, lead: 'marimba', pad: true,
    A: { chords: [0, 3, 1, 4], melody: [
      '5 . . 7 . 8 . . 10 . 8 . 7 . . .', '8 . . 7 . 5 . . 3 . 5 . . . . .', '5 . . 7 . 8 . . 10 . 12 . 10 . . .', '9 . 8 . 7 . . . 5 . . . . . . .'] },
    B: { chords: [3, 4, 2, 0], melody: [
      '10 . 10 . 12 . 10 . 8 . . . 7 . . .', '11 . 11 . 13 . 11 . 9 . . . 8 . . .', '9 . . 12 . . 9 . 7 . . 9 . . 7 .', '5 . . . 8 . 7 . 5 . . . . . . .'] },
    bass: 'r . . r . . f . r . . o . . f .',
    drums: { kick: 'x.....x.x.......', hat: '..x..x....x..x..' },
  },
  // Savana Sumba: a galloping plucked tune under a wide sky, hand drums like hooves
  sumba: {
    bpm: 132, root: 55, scale: SLENDRO, lead: 'marimba', stab: '..x.....x.x.....',
    A: { chords: [0, 2, 3, 1], melody: [
      '5 . 5 7 . . 9 . 10 . 9 . 7 . . .', '7 . 7 9 . . 10 . 12 . . . 10 . . .', '8 . 8 10 . . 12 . 10 . 8 . 7 . . .', '6 . 7 . 9 . 7 . 5 . . . . . . .'] },
    B: { chords: [3, 0, 4, 2], melody: [
      '10 . . 10 12 . 10 . . 9 . 7 . . . .', '9 . . 9 10 . 9 . . 7 . 5 . . . .', '11 . . 13 . . 11 . 9 . . 8 . . 9 .', '10 . 9 . 7 . 9 . 10 . . . . . . .'] },
    bass: 'r . . r r . f . r . . r r . o .',
    drums: { kick: 'x..x..x.x..x..x.', kendang: '..x..k....x.x.k.', hat: '.x.x.x.x.x.x.x.x' },
  },
};
export const FORM = ['A', 'A', 'B', 'A'];
export const songFor = (id) => (SONGS[id] ? id : 'beku');
