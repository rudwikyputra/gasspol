// Every track in the game. To add one: make a folder next to this file with track.js (rules and names,
// no DOM) and scenery.js (see docs/lintasan.md), then add it to this list. Menu, minimap and
// multiplayer read from here.
import { makeCut } from '../path.js';
import beku from './beku/track.js';
import teluk from './teluk/track.js';
import merapi from './merapi/track.js';
import sawah from './sawah/track.js';
import jakarta from './jakarta/track.js';

export const TRACKS = [beku, teluk, merapi, sawah, jakarta];
// shortcuts are written as points; the race needs them measured against their road
for (const t of TRACKS) t.rules.cuts = (t.shortcuts || []).map((c) => makeCut(c.points, t.F, t.rules.len, c.ground));
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
