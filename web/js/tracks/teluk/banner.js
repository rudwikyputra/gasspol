export function drawBanner(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#ee3a22'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#fff0d2' : '#18a8a6'; for (const y of [0, h]) { g.beginPath(); g.moveTo(i * w / 24, y); g.lineTo((i + 1) * w / 24, y); g.lineTo((i + .5) * w / 24, y ? h - 30 : 30); g.fill(); } }
  g.font = `${h * .60}px "Lilita One", "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 22; g.strokeStyle = '#7c1420'; g.strokeText('TELUK LAYANG', w / 2, h * .53); g.fillStyle = '#ffd34d'; g.fillText('TELUK LAYANG', w / 2, h * .53);
}
