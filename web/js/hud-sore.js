// The slanted race screen of the afternoon track (hud-sore.css): turned on by a track with `look: 'sore'`.
// It only restyles what is already there, plus a speed readout.
const $ = (id) => document.getElementById(id);
const BARS = 12;
let box = null, num = null, bars = [], on = false;

function build() {
  for (const href of ['https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,700;1,800&display=swap', 'hud-sore.css']) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; document.head.append(link);
  }
  box = document.createElement('div'); box.id = 'speed'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div class="bars">' + '<i></i>'.repeat(BARS) + '</div><div><b>0</b><span>KM/J</span></div>';
  $('hud').append(box); num = box.querySelector('b'); bars = [...box.querySelectorAll('i')];
}

export function setSore(v, id) {
  if (v) $('garage').style.setProperty('--pit', `url(img/pit-${id}.webp)`); // the street behind the garage is the chosen track's
  if (v === on) return;
  on = v; if (v && !box) build();
  $('app').classList.toggle('sore', v);
  // the lap moves next to the clock, and back for the other tracks
  if (v) $('clock').prepend($('lap')); else $('rank').insertBefore($('lap'), $('fps'));
}

/** speed of the player's kart in metres per second */
export function speedo(v) {
  if (!on) return;
  const kmh = Math.round(Math.abs(v) * 3.6), lit = Math.min(BARS, Math.round((Math.abs(v) / 31) * BARS));
  if (num.textContent !== String(kmh)) num.textContent = kmh;
  bars.forEach((b, i) => b.classList.toggle('on', i < lit));
}
