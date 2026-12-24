import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, FORM } from '../web/js/songs.js';
import { TRACKS } from '../web/js/tracks/index.js';

test('every track and the garage have their own tune', () => {
  for (const id of ['menu', ...TRACKS.map((t) => t.id)]) assert.ok(SONGS[id], id);
});

test('every bar of every tune is 16 steps, with notes that exist', () => {
  for (const [name, song] of Object.entries(SONGS)) {
    for (const part of new Set(FORM)) {
      const { chords, melody } = song[part];
      assert.equal(chords.length, 4, `${name} ${part}`); assert.equal(melody.length, 4, `${name} ${part}`);
      for (const bar of melody) { const steps = bar.split(' '); assert.equal(steps.length, 16, `${name} ${part}: ${bar}`); for (const s of steps) assert.match(s, /^(\.|\d+)$/); }
    }
    assert.equal(song.bass.split(' ').length, 16, name);
    if (song.answer) assert.equal(song.answer.split(' ').length, 16, name);
    if (song.stab) assert.equal(song.stab.length, 16, name);
    for (const [drum, pattern] of Object.entries(song.drums)) assert.equal(pattern.length, 16, `${name} ${drum}`);
  }
});
