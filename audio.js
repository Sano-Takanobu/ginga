// Everything is synthesised. Nothing sounds until the visitor asks for it.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], hz = n => 392 * 2 ** (n / 12), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class Sound {
  constructor(k) { this.k = k; this.on = false; this.next = 0; }
  toggle(t) { if (!this.c) this.build(); this.on = !this.on; this.c.resume(); this.main.gain.setTargetAtTime(this.on ? 1.35 : 0, this.c.currentTime, .25); this.level(t); return this.on; }
  build() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), sr = c.sampleRate; this.main = c.createGain(); this.main.gain.value = 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; this.main.connect(lim).connect(c.destination);
    const ir = c.createBuffer(2, sr * 5, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (.75 - .6 * x); d[i] = lp * (1 - x) ** 3.2 * Math.min(1, i / 400); } }
    this.wet = c.createConvolver(); this.wet.buffer = ir; const wg = c.createGain(); wg.gain.value = .9; this.wet.connect(wg).connect(this.main);
    const nb = this.noise = c.createBuffer(1, sr * 4, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const bed = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.main); s.start(); return g; };
    this.room = bed('lowpass', 210, .3); this.river = bed('bandpass', 720, .5); this.rumble = bed('lowpass', 105, .8); this.wind = bed('bandpass', 1500, .35); this.pad = c.createGain(); this.pad.gain.value = 0; this.pad.connect(this.wet); this.pad.connect(this.main);
    [-24, -17, -12, -8, -5, 2, 7].forEach((n, i) => { for (const d of [-3.5, 3.5]) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = hz(n); o.detune.value = d; g.gain.value = .030; l.frequency.value = .03 + .017 * i; lg.gain.value = .018; l.connect(lg).connect(g.gain); o.connect(g).connect(this.pad); o.start(); l.start(); } });
  }
  level(t) { if (!this.c) return; const n = this.c.currentTime, { TF, TB, TW, TV } = this.k, ride = ss(TW - 2, TW + 7, t), gone = ss(TV, TV + .5, t) * (1 - ss(TV + 4, TV + 14, t)), dark = ss(TW + 27, TW + 34, t) * (1 - ss(TV + 7, TV + 15, t)), set = (g, v) => g.gain.setTargetAtTime(v, n, .3); set(this.room, .17 * (1 - ss(11, 13, t))); set(this.river, .022 * ss(TB + 4, TB + 11, t) * (1 - .75 * ride)); set(this.rumble, .52 * ride * (1 - .55 * gone)); set(this.wind, .012 * ride * (1 - .5 * dark)); set(this.pad, .10 * ss(12.2, 14, t) * (1 - ss(TF - .4, TF, t)) + ss(TF, TF + .5, t) * (.32 + .55 * ss(TB, TB + 5, t)) * (1 - .42 * ride) * (1 - .62 * dark) * (1 - .97 * gone)); }
  bell(f, v, pan, at = 0, len = 3.2) { const c = this.c, n = c.currentTime + at, p = c.createStereoPanner(), g = c.createGain(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(this.wet); const dry = c.createGain(); dry.gain.value = .35; p.connect(dry).connect(this.main); for (const [r, a, d] of [[1, 1, 1], [2.76, .32, .45], [5.4, .12, .2]]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * r; e.gain.setValueAtTime(0, n); e.gain.linearRampToValueAtTime(v * a, n + .006); e.gain.exponentialRampToValueAtTime(1e-4, n + len * d); o.connect(e).connect(g); o.start(n); o.stop(n + len * d + .05); } }
  // one wheel over one joint, under the floor: a push of air, wood that answers, a click of steel
  knock(v, second) {
    const c = this.c, n = c.currentTime, hit = (type, f, q, a, len) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(a * v, n + .004); g.gain.exponentialRampToValueAtTime(1e-4, n + len); s.connect(b).connect(g).connect(this.main); s.start(n, Math.random() * 3, len + .02); };
    const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(second ? 84 : 96, n); o.frequency.exponentialRampToValueAtTime(second ? 44 : 50, n + .13); e.gain.setValueAtTime(0, n); e.gain.linearRampToValueAtTime(.30 * v, n + .008); e.gain.exponentialRampToValueAtTime(1e-4, n + .26); o.connect(e).connect(this.main); o.start(n); o.stop(n + .3);
    hit('lowpass', 240, .7, .55, .16); hit('bandpass', second ? 520 : 610, 3, .22, .07); hit('bandpass', 2700, 2, .030, .035); if (Math.random() < .3) hit('bandpass', 4200, 9, .035, .05);
  }
  // a tower of light going by, from the left to the right
  pass(v) { const c = this.c, n = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(420, n); b.frequency.linearRampToValueAtTime(980, n + 1.3); b.frequency.linearRampToValueAtTime(380, n + 2.8); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + 1.3); g.gain.linearRampToValueAtTime(0, n + 2.8); p.pan.setValueAtTime(-.8, n); p.pan.linearRampToValueAtTime(.8, n + 2.8); s.connect(b).connect(g).connect(p); p.connect(this.wet); p.connect(this.main); s.start(n, 0, 2.9); }
  ping(pan, r) { if (this.on) this.bell(hz(SCALE[Math.floor(r * SCALE.length)] + 12), .055, pan); }
  jump(t) { this.next = 0; this.level(t); }
  tick(a, b) {
    if (!this.on) return; this.level(b); const { TF, TB, TW, TV, v1, v2 } = this.k, x = k => a < k && b >= k; if (b <= a) return;
    if (b > 2.6 && b < 10.5 && Math.random() < (b - a) * 1.5) this.bell(hz(SCALE[Math.floor(Math.random() * 7)]), .055, Math.random() * 1.4 - .7);
    if (x(v1) || x(v2)) [7, 12, 9, 16].forEach((n, i) => this.bell(hz(n - 12), .075, x(v1) ? -.35 : .35, i * .26, 4.2));
    if (x(TF)) { this.bell(hz(-24), .30, 0, 0, 6); for (let i = 0; i < 9; i++) this.bell(hz(SCALE[i + 1]), .040, i / 4 - 1, i * .035, 4); }
    if (b > TF && b < TB && Math.random() < (b - a) * 9) this.bell(hz(SCALE[Math.floor(Math.random() * SCALE.length)] + 12), .020, Math.random() * 2 - 1, 0, 1.8);
    if (x(TB)) { this.bell(hz(-29), .55, 0, 0, 8); for (let i = 0; i < 90; i++) this.bell(hz(SCALE[Math.floor(Math.random() * SCALE.length)] + (Math.random() < .5 ? 12 : 24)), .026 * (1 - i / 130), Math.random() * 2 - 1, Math.pow(i / 90, 1.3) * 6.5, 2.4); }
    // goto-goto, goto-goto: a train far away; and when one notices, it has been under one's own feet all along
    const near = ss(TW - 2, TW + 6, b) * (1 - .8 * ss(TV, TV + .3, b) * (1 - ss(TV + 3, TV + 12, b))), far = .20 * ss(TB + 11.5, TB + 18.5, b) * (1 - ss(TW - 1, TW + 4, b));
    for (const o of [0, .19]) if (Math.floor((b - TW - o) / 1.06) > Math.floor((a - TW - o) / 1.06)) { if (far > .002) this.bell(o ? 58 : 66, far * (o ? .7 : 1), .95 - (b - TB - 11.5) * .07, 0, .30); if (near > .01) this.knock(near * (o ? .72 : 1), o > 0); }
    if (b > TW && Math.floor((b - TV + 1.3) / 10) > Math.floor((a - TV + 1.3) / 10)) this.pass(Math.abs(b - TV) < 3 ? .11 : .030);
    if (x(TW + 31)) [-12, -5, 2].forEach((n, i) => this.bell(hz(n), .060, -.4, i * .5, 6));
    if (x(TW + 37)) [7, 12, 9, 16].forEach((n, i) => this.bell(hz(n - 12), .050, -.2, i * .62, 5));
    if (x(TV)) { this.bell(hz(-24), .34, 0, 0, 7); for (let i = 0; i < 16; i++) this.bell(hz(SCALE[10 - (i % 11)] + 12), .022, Math.random() * 1.6 - .8, i * .09, 3); }
    if (x(TV + 5)) [4, 2, -3, -5].forEach((n, i) => this.bell(hz(n - 12), .055, 0, i * 1.1, 6));
    if (b > TB + 8 && (b < TW + 28 || b > TV + 9) && Math.random() < (b - a) * (b > TW ? .30 : .55)) this.bell(hz(SCALE[Math.floor(Math.random() * SCALE.length)] + 12), .016, Math.random() * 2 - 1, 0, 4);
  }
}
