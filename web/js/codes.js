// Room codes, the same for both ways of connecting (server/rooms.js and web/js/peer.js).
export const MAX_PEERS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0
export const newCode = (random = Math.random) => Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
