// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Copied from Lanternmarch (https://github.com/bboxy450/lanternmarch), the game this one shares an engine with.
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.

// All sound is synthesised: square/triangle blips, noise bursts and a slow generative tune.

let ctx = null, master = null, musicGain = null, noiseBuf = null, musicTimer = null;
export const audio = { muted: localStorage.getItem('lm-mute') === '1', mode: 'title' }; // 'title' (no music: the page may sit open), 'map' or 'battle'

function boot() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; }
  master = ctx.createGain(); master.gain.value = audio.muted ? 0 : 0.5; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  musicTimer = setInterval(tune, 430);
  return true;
}
// Browsers only allow sound after a gesture.
export function unlockAudio() { if (boot() && ctx.state === 'suspended') ctx.resume(); }
export function setMuted(m) { audio.muted = m; localStorage.setItem('lm-mute', m ? '1' : '0'); if (master) master.gain.value = m ? 0 : 0.5; }

function tone(freq, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0, out = master } = {}) {
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.2, freq = 1200, q = 0.8, delay = 0, slide = 1 } = {}) {
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide !== 1) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(660, 0.05, { vol: 0.1 }),
  step: () => noise(0.05, { vol: 0.07, freq: 500 }),
  coin: () => { tone(988, 0.07, { vol: 0.12 }); tone(1319, 0.16, { vol: 0.12, delay: 0.07 }); },
  card: () => noise(0.08, { vol: 0.12, freq: 2600, slide: 0.5 }),
  draw: () => noise(0.04, { vol: 0.06, freq: 3400 }),
  hit: () => { noise(0.12, { vol: 0.3, freq: 700, slide: 0.3 }); tone(160, 0.12, { type: 'triangle', vol: 0.3, slide: 0.4 }); },
  hurt: () => { noise(0.16, { vol: 0.3, freq: 400, slide: 0.4 }); tone(110, 0.2, { type: 'sawtooth', vol: 0.16, slide: 0.5 }); },
  block: () => { tone(420, 0.08, { type: 'triangle', vol: 0.2 }); noise(0.06, { vol: 0.12, freq: 4200 }); },
  burn: () => noise(0.25, { vol: 0.14, freq: 1800, slide: 2.4 }),
  buff: () => { tone(440, 0.08, { vol: 0.1 }); tone(660, 0.08, { vol: 0.1, delay: 0.07 }); tone(880, 0.14, { vol: 0.1, delay: 0.14 }); },
  debuff: () => { tone(330, 0.1, { vol: 0.1 }); tone(220, 0.2, { vol: 0.1, delay: 0.09 }); },
  die: () => { noise(0.3, { vol: 0.24, freq: 900, slide: 0.2 }); tone(220, 0.3, { vol: 0.12, slide: 0.25 }); },
  turn: () => tone(523, 0.12, { type: 'triangle', vol: 0.14 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { vol: 0.13, delay: i * 0.11 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.18, delay: i * 0.2 })),
  fight: () => { tone(110, 0.4, { type: 'sawtooth', vol: 0.14, slide: 0.5 }); noise(0.4, { vol: 0.18, freq: 300, slide: 3 }); },
  day: () => [392, 494, 587].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.12, delay: i * 0.12 })),
  boom: () => { noise(0.5, { vol: 0.5, freq: 260, slide: 0.25, q: 0.5 }); tone(70, 0.45, { type: 'sawtooth', vol: 0.3, slide: 0.4 }); noise(0.12, { vol: 0.3, freq: 2400 }); },
  zap: () => { for (let i = 0; i < 4; i++) tone(1400 - i * 260 + Math.random() * 200, 0.05, { type: 'sawtooth', vol: 0.14, delay: i * 0.04, slide: 0.5 }); noise(0.16, { vol: 0.16, freq: 5200 }); },
  freeze: () => { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.1, delay: i * 0.05 })); noise(0.2, { vol: 0.08, freq: 6400 }); },
  shatter: () => { noise(0.22, { vol: 0.32, freq: 4800, slide: 0.4 }); [2637, 2093, 1568].forEach((f, i) => tone(f, 0.08, { type: 'triangle', vol: 0.1, delay: i * 0.03 })); },
  steam: () => noise(0.45, { vol: 0.16, freq: 3600, slide: 0.5, q: 0.4 }),
  splash: () => noise(0.18, { vol: 0.14, freq: 1100, slide: 2.2, q: 0.6 }),
  heal: () => [659, 784, 988].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.12, delay: i * 0.06 })),
};

// A wandering minor-pentatonic tune over a slow bass. Faster and lower in battle.
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
let beat = 0, last = 3;
function tune() {
  if (!ctx || audio.muted || ctx.state !== 'running' || audio.mode === 'title') return; // the tune starts with the journey, not on the title screen
  const battle = audio.mode === 'battle', root = battle ? 98 : 110;
  beat++;
  if (beat % 8 === 1) tone(root * [1, 0.8909, 0.75, 0.8909][(beat >> 3) % 4], 3.2, { type: 'triangle', vol: 0.5, out: musicGain });
  if (battle ? beat % 2 === 0 : beat % 4 === 0) tone(root / 2, 0.16, { type: 'square', vol: 0.22, out: musicGain });
  if (Math.random() < (battle ? 0.7 : 0.42)) {
    last = Math.max(0, Math.min(SCALE.length - 1, last + Math.floor(Math.random() * 5) - 2));
    tone(root * 2 * Math.pow(2, SCALE[last] / 12), battle ? 0.22 : 0.5, { type: battle ? 'square' : 'triangle', vol: battle ? 0.22 : 0.4, out: musicGain });
  }
}
