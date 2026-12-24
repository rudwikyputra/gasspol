// Every track in the game. To add one: make a folder next to this file with track.js (rules and names,
// no DOM) and scenery.js (see docs/lintasan.md), then add it to this list. Menu, minimap and
// multiplayer read from here.
import beku from './beku/track.js';
import teluk from './teluk/track.js';

export const TRACKS = [beku, teluk];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
