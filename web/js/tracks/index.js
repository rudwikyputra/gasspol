// Every track in the game. To add one: make a folder next to this file with track.js (rules and names,
// no DOM) and scenery.js (see docs/lintasan.md), then add it to this list. Menu, minimap and
// multiplayer read from here.
import beku from './beku/track.js';
import teluk from './teluk/track.js';
import merapi from './merapi/track.js';
import jakarta from './jakarta/track.js';

export const TRACKS = [beku, teluk, merapi, jakarta];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
