// What one hears follows what one sees: the same time, the same beat of the wheels. It begins with the visitor's first press; before that a browser lets nothing sound.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, any = n => Math.floor(Math.random() * n), side = () => Math.random() * 1.7 - .85;
const FILES = ['shots', 'beds', 'wheels'], STARS = 10;          // cut from recordings by tools/sound.py; whose they are: assets/sound/CREDITS.txt
export class Sound {
  constructor(k) { this.k = k; this.on = false; this.t = 0; }
  async load(c) {
    const get = async f => { const r = await fetch(new URL(`./assets/sound/${f}`, import.meta.url)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
    const [map, ...files] = await Promise.all([get('map.json').then(r => r.json()), ...FILES.map(async f => c.decodeAudioData(await (await get(f + '.m4a')).arrayBuffer()))]); return { map, files };
  }
  // fetched and decoded while the first picture waits, so that the story begins with its sound
  ready() { return this.data ??= this.load(new OfflineAudioContext(1, 1, 48000)).catch(e => { this.data = null; throw e; }); }
  // c: a context, offline for the tests
  build(c, { map, files }) {
    this.c = c; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const shift = files.map(b => { const d = b.getChannelData(0), n = Math.floor(.4 * b.sampleRate); let k = 0; for (let i = 1; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; return k / b.sampleRate - .2; });      // every file begins with a click at 0.2 s: how far has this decoder moved it?
    this.P = Object.fromEntries(Object.entries(map).map(([k, [f, at, len]]) => [k, { buf: files[f], at: at + shift[f], len }])); this.run = {};
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .2; lim.connect(c.destination); this.main = G(0, lim);
    const { buf, at, len } = this.P.sky, k = Math.round(at * buf.sampleRate), n = Math.floor(len * buf.sampleRate), ir = c.createBuffer(2, n, buf.sampleRate); for (const i of [0, 1]) ir.copyToChannel(buf.getChannelData(i).slice(k, k + n), i); this.sky = c.createConvolver(); this.sky.normalize = false; this.sky.buffer = ir; this.sky.connect(this.main);
    const bed = name => { const P = this.P[name], s = c.createBufferSource(), g = G(0, this.main); s.buffer = P.buf; s.loop = true; s.loopStart = P.at; s.loopEnd = P.at + P.len; s.connect(g); s.start(0, P.at); return g.gain; };
    this.g = { room: bed('room'), water: bed('water'), ring: bed('ring') }; this.when = -1;
  }
  toggle(t) {
    this.t = t; if (!this.c) { const c = this.c = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); c.resume(); document.addEventListener('visibilitychange', this.hush ||= () => { if (this.c && this.on) document.hidden ? this.c.suspend() : this.c.resume(); }); this.ready().then(d => { this.build(c, d); this.fade(); }).catch(e => { console.error('sound:', e); c.close(); this.c = null; }); }      // after a failure the next press tries again
    this.on = !this.on; this.fade(); return this.on;
  }
  fade() { const c = this.c; if (!c || !this.main) return; if (this.on) c.resume(); this.main.gain.cancelScheduledValues(c.currentTime); this.main.gain.setTargetAtTime(this.on ? 1 : 0, c.currentTime, this.on ? .5 : .12); }
  get now() { return this.at ?? this.c.currentTime; }

  play(name, v, pan = 0, at = 0, rate = 1, wet = true) { const c = this.c, P = this.P[name], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = P.buf; s.playbackRate.value = rate; g.gain.value = v; p.pan.value = clamp(pan, -1, 1); s.connect(g).connect(p).connect(this.main); if (wet) p.connect(this.sky); s.start(this.now + at, P.at, P.len); }
  star(i, v, pan, at = 0, rate = 1) { this.play('star' + i, v * .7, pan, at, rate); }
  // a loop of wheels that keeps to the beat of the picture, u seconds after the first joint
  roll(name, u, v, pan, held) {
    const c = this.c, P = this.P[name], now = this.now, stop = q => { q.g.gain.cancelScheduledValues(now); q.g.gain.setTargetAtTime(0, now, .04); q.s.stop(now + .4); this.run[name] = null; }; let q = this.run[name];
    if (q && (held || v < .001 || Math.abs(now - q.t0 - u) > .09)) { stop(q); q = null; } if (held || v < .001) return;
    if (!q) { const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = P.buf; s.loop = true; s.loopStart = P.at; s.loopEnd = P.at + P.len; g.gain.value = 0; s.connect(g).connect(p).connect(this.main); s.start(now, P.at + (u % P.len + P.len) % P.len); q = this.run[name] = { s, g, p, t0: now - u }; }
    q.g.gain.setTargetAtTime(v, now, .06); q.p.pan.setTargetAtTime(pan, now, .1);
  }
  ping(pan, r) { if (this.on && this.main) this.star(Math.floor(r * STARS), .35, pan); }
  jump(t) { this.t = t; if (this.main) this.tick(t, t); }

  // from a to b in the story's time. at: the context's time, only when it is not running by itself
  tick(a, b, at) {
    if (!this.main || !this.on) return; this.at = at; const { TF, TB, TW, TV, v1, v2 } = this.k, now = this.now, held = b <= a, leap = b - a > .6, x = k => !leap && a < k && b >= k, ride = ss(TW - 2, TW + 6, b), gone = ss(TV, TV + .4, b) * (1 - ss(TV + 4, TV + 14, b)), dark = ss(TW + 27, TW + 34, b) * (1 - ss(TV + 7, TV + 15, b));
    if (now - this.when > .035 || now < this.when) {
      this.when = now; const set = (g, v) => g.setTargetAtTime(v, now, .15); set(this.g.room, .034 * (1 - ss(11, 13, b))); set(this.g.water, .56 * ss(TB + 4, TB + 11, b) * (1 - .75 * ride));
      set(this.g.ring, .56 * (.12 * ss(12.2, 14, b) * (1 - ss(TF - .4, TF, b)) + ss(TF, TF + .5, b) * (.37 + .63 * ss(TB, TB + 5, b)) * (1 - .42 * ride) * (1 - .62 * dark) * (1 - .97 * gone)));
      // goto-goto, goto-goto: a train far away; and when one notices, it has been under one's own feet all along
      this.roll('far', b - TW, .30 * ss(TB + 11.5, TB + 18.5, b) * (1 - ss(TW - 1, TW + 4, b)), .95 - (b - TB - 11.5) * .07, held); this.roll('coach', b - TW, ride * (1 - .72 * gone), 0, held);
    }
    if (held) return; const often = r => Math.random() < Math.min(b - a, .1) * r;
    if (x(1.8)) this.star(2, .20, .35);                            // the first letters glow: one hears at once that there is sound
    if (b > 2.6 && b < 10.5 && often(.8)) this.star(any(6), .16, side());
    if (x(v1) || x(v2)) [.5, .375].forEach((r, i) => this.star(0, x(v1) ? .28 : .20, x(v1) ? -.35 : .35, i * .55, r));               // a voice, far away
    if (x(TF)) { this.play('deep', .45, 0, 0, 1, false); for (let i = 0; i < 4; i++) this.star(i * 2, .16, i / 2 - .75, .05 + i * .09); }
    if (b > TF && b < TB && often(5)) this.star(3 + any(7), .06 + .10 * ss(TF, TB, b), side());
    if (x(TB)) this.play('scatter', 1, 0, 0, 1, false);
    if (b > TW && Math.floor((b - TV + 1.3) / 10) > Math.floor((a - TV + 1.3) / 10) && !leap) this.play('air', Math.abs(b - TV) < 3 ? .50 : .14, 0, 0, 1, false);
    if (x(TW + 31)) [.25, .375].forEach((r, i) => this.star(0, .28, -.4, i * .9, r));
    if (x(TW + 37)) [.375, .5].forEach((r, i) => this.star(0, .24, -.2, i * 1.1, r));
    if (a < TV && b >= TV) this.play('deep', .55, 0, 0, 1, false);
    if (x(TV + 5)) [.63, .5].forEach((r, i) => this.star(0, .26, 0, i * 1.6, r));
    if (b > TB + 8 && (b < TW + 28 || b > TV + 9) && often(b > TW ? .22 : .45)) this.star(any(STARS), .10, side());
  }
}
