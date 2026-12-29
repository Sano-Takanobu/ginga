import * as G from './shaders.js';
import { Sound } from './audio.js';
import { makeRide, plan, distance, rail, U } from './ride.js';
import { GLASS, WIN, BAY } from './car.js';

const $ = id => document.getElementById(id), canvas = $('view');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mix: (a, b, k) => a.map((x, i) => mix(x, b[i], k)), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); } };
let seed = 20261226; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COUNT = coarse ? 64000 : 200000, DPR = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
const AXIS = [0, 0, -7], END = [0, 5.2, 38], WATER = -1.2;

if (!gl) $('no').hidden = false; else start().catch(e => { console.error(e); $('no').textContent = '読み込めませんでした。時間をおいて、もう一度開いてください。'; $('no').hidden = false; });

async function start() {
  const [D, bmp] = await Promise.all([fetch('./assets/type.json').then(r => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = './assets/type.webp'; })]);
  const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');

  // ---- story clock: when each character is read, when it lifts, when it breaks into stars
  const tx = D.text, at = (s, from = 0) => { const i = tx.indexOf(s, from); if (i < 0) throw Error('phrase not found: ' + s); return i; };
  const p1 = at('そして'), p2 = at('するとどこかで'), v1 = at('銀河ステーション', p2), v2 = at('銀河ステーション', v1 + 1), to = at('と云う声'), fl = at('ぱっと明るく'), ma = at('まるで億万'), sc = at('撒いた'), aft = at('眼の前がさあっと');
  const TF = 16.9, TB = 21.2, TEND = TB + 15, RP = plan(TB), { TW, TV } = RP, seg = [[0, p1, 1.3, 2.1], [p1, p2, 2.5, 10.2], [p2, v1, 10.5, 11.7], [v1, v2, 12.6, 13.7], [v2, to, 14.5, 15.6], [to, fl, 15.8, 16.8], [fl, ma, TF, TF + .5], [ma, aft, 17.6, TB]];
  const readAt = i => { for (const [a, b, s, e] of seg) if (i < b) return mix(s, e, (i - a) / (b - a)); return 1e3; };
  const N = D.chars.length, data = new Float32Array(N * 4 * 3), scatter = D.chars.find(c => c[4] === sc), kPeka = at('ぺかぺか'), kPekaE = at('しているのを見ました');
  const read = [];                                               // [time, x, z] of the running text, for the camera and the reading light
  D.chars.forEach((c, n) => {
    const [g, x, z, size, o] = c, i = Math.floor(o), s = rnd(), b = TB + Math.hypot(x - scatter[1], z - scatter[2]) / 15 + rnd() * .5; let r = o < 0 ? 1e3 : readAt(i); if (r > b) r = b - .5;
    const lift = Math.min(r + .3 + Math.pow(rnd(), 1.5) * 5.2, b - .3), kind = o >= 0 && ((i >= v1 && i < v1 + 8) || (i >= v2 && i < v2 + 8)) ? 1 : i >= kPeka && i < kPekaE ? 2 : 0;
    data.set([x, z, size, o], n * 4); data.set([r, lift, b, s], (N + n) * 4); data.set([g % D.cols, Math.floor(g / D.cols), kind, 0], (2 * N + n) * 4);
    if (o >= 0 && o === i && r < TB) read.push([r, x, z]);
  });
  read.sort((a, b) => a[0] - b[0]);
  const focus = t => { let X = 0, Z = 0, W = 1e-6; for (const [r, x, z] of read) { const d = (r - t) / 1.1; if (d < -3) continue; if (d > 3) break; const w = Math.exp(-d * d); X += x * w; Z += z * w; W += w; } return W > 1e-3 ? [X / W, 1, Z / W] : null; };
  const cursor = t => { let k = 0; while (k < read.length - 1 && read[k + 1][0] <= t) k++; const a = read[k], b = read[Math.min(k + 1, read.length - 1)], j = clamp((t - a[0]) / Math.max(.02, b[0] - a[0])); return Math.abs(b[1] - a[1]) > .1 ? [a[1], 1.3, a[2]] : [a[1], 1.3, mix(a[2], b[2], j)]; };

  // ---- GL plumbing
  const begin = (vs, fs) => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, x]) => { const h = gl.createShader(t); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return { p, s }; };
  const prog = (vs, fs) => prog.finish(begin(vs, fs)), kp = gl.getExtension('KHR_parallel_shader_compile'); prog.start = begin;
  prog.ready = async l => { for (let i = 0; kp && i < 600 && !l.every(q => gl.getProgramParameter(q.p, kp.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 50)); };
  prog.finish = ({ p, s }) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(s.map(h => gl.getShaderInfoLog(h)).join('') + gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  let cur; const use = P => { gl.useProgram(P.p); cur = P.u; }, set = (n, ...v) => { const l = cur[n]; if (!l) return; if (Array.isArray(v[0])) v = v[0]; if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else gl['uniform' + v.length + 'f'](l, ...v); }, seti = (n, v) => cur[n] && gl.uniform1i(cur[n], v), tex = (n, unit, t) => { if (!cur[n]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(cur[n], unit); };
  const texture = (w, h, ifmt, fmt, type, src, filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); src instanceof HTMLImageElement ? gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, fmt, type, src) : gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const target = (w, h, half = hdr, depth = false) => { const t = half ? texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR, gl.REPEAT) : texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.REPEAT), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { t, f, w, h, d }; };
  const into = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null); gl.viewport(0, 0, r ? r.w : canvas.width, r ? r.h : canvas.height); }, full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const vao = (list, div = 0) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); list.forEach(([arr, n], i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }); return v; };
  const empty = gl.createVertexArray();
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const tType = texture(0, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bmp), tG = texture(N, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT, data, gl.NEAREST);
  const P = { sky: prog(G.QUAD_VS, G.SKY_FS), world: prog(G.QUAD_VS, G.WORLD_FS), page: prog(G.PAGE_VS, G.PAGE_FS), type: prog(G.TYPE_VS, G.TYPE_FS), star: prog(G.STAR_VS, G.STAR_FS), down: prog(G.QUAD_VS, G.DOWN_FS), up: prog(G.QUAD_VS, G.UP_FS), out: prog(G.QUAD_VS, G.OUT_FS) };
  const at4 = [D.cols, D.rows, D.cell / D.em, D.spread / D.em], maxP = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];

  // ---- bake the sky, then scatter the stars where it is bright
  const A = V.norm([-.30, 0, -1]), B0 = V.norm([.40, .88, -.10]), pole = V.norm(V.cross(A, B0)), B = V.cross(pole, A);
  const bake = r => { into(r); use(P.sky); set('uA', A); set('uB', B); set('uP', pole); full(); };
  const sky = target(coarse ? 1536 : 2560, coarse ? 768 : 1280); bake(sky);
  const small = target(512, 256, false); bake(small); const px = new Uint8Array(512 * 256 * 4); gl.readPixels(0, 0, 512, 256, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const cdf = new Float64Array(512 * 128); let acc = 0; for (let y = 0; y < 128; y++) { const la = (y + .5) / 256 * Math.PI, c = Math.cos(la); for (let x = 0; x < 512; x++) { acc += Math.pow(px[((y + 128) * 512 + x) * 4 + 3] / 255, 1.12) * c; cdf[y * 512 + x] = acc; } }
  const skyDir = () => { const r = rnd() * acc; let a = 0, b = cdf.length - 1; while (a < b) { const m = a + b >> 1; cdf[m] < r ? a = m + 1 : b = m; } const lo = ((a % 512 + rnd()) / 512 - .5) * 2 * Math.PI, la = (Math.floor(a / 512) + rnd()) / 256 * Math.PI; return [Math.cos(la) * Math.sin(lo), Math.sin(la) + .004, -Math.cos(la) * Math.cos(lo)]; };

  // ---- grains sit exactly on the strokes of their glyph
  const cv = document.createElement('canvas'); cv.width = bmp.naturalWidth; cv.height = bmp.naturalHeight; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0); const im = cx.getImageData(0, 0, cv.width, cv.height).data;
  const inkOf = D.cover.map((_, g) => { const ox = g % D.cols * D.cell, oy = Math.floor(g / D.cols) * D.cell, l = []; for (let y = 0; y < D.cell; y++) for (let x = 0; x < D.cell; x++) if (im[((oy + y) * cv.width + ox + x) * 4] > 132) l.push(x, y); return l; });
  const aA = new Float32Array(COUNT * 4), aB = new Float32Array(COUNT * 4), aC = new Float32Array(COUNT * 4), wt = D.chars.map(c => c[3] * c[3] * Math.pow(D.cover[c[0]] + .004, .62)), sum = wt.reduce((a, b) => a + b), stars = [], mainIdx = D.chars.map((c, i) => c[4] >= 0 && c[4] % 1 === 0 && !'、。'.includes(tx[c[4]]) ? i : -1).filter(i => i >= 0);
  for (let i = mainIdx.length; i-- > 1;) { const j = Math.floor(rnd() * (i + 1)); [mainIdx[i], mainIdx[j]] = [mainIdx[j], mainIdx[i]]; } const LETTERS = Math.min(mainIdx.length, coarse ? 300 : 440), put = []; let q = LETTERS; const grain = (n, i, letter) => {
    const l = inkOf[D.chars[i][0]], k = Math.floor(rnd() * l.length / 2) * 2; aA.set([i, (l[k] + rnd()) / D.cell - .5, (l[k + 1] + rnd()) / D.cell - .5, rnd()], n * 4);
    if (letter) { let a, r, y, k = 0; do { if (rnd() < .80) { const u = Math.pow(rnd(), .8), s = rnd() + rnd() + rnd() - 1.5; r = 11 + 190 * Math.pow(u, 1.9); a = -.30 + (1 - u) * (.62 * Math.sin(u * 5.6 + .5) + .10) + s * (.20 * (1 - u) + .035); y = WATER + 1 + (.5 + 3.6 * rnd() * rnd()) * (1 + r * .012); } else { a = (rnd() - .5) * 6.283; r = 14 + 70 * rnd(); y = WATER + 1.5 + 20 * Math.pow(rnd(), 1.6); } } while (++k < 40 && put.some(o => Math.hypot(a - o[0], (y - END[1]) / r - o[1]) < .85 * (1 / r + o[2]))); put.push([a, (y - END[1]) / r, 1 / r]);   // no two letters on top of each other
      aB.set([END[0] + Math.sin(a) * r, y, END[2] - Math.cos(a) * r, 1], n * 4); }
    else { const d = skyDir(), r = 260 + 520 * rnd(); aB.set([END[0] + d[0] * r, END[1] + d[1] * r, END[2] + d[2] * r, 0], n * 4); }
    aC.set([Math.pow(rnd(), 6.5), rnd(), rnd(), rnd() < (letter ? .17 : coarse ? .05 : .017) ? 1 : 0], n * 4); if (letter) stars.push(n);
  };
  for (let n = 0; n < LETTERS; n++) grain(n, mainIdx[n], true);
  let e = 0; for (let i = 0; i < N; i++) { e += wt[i] / sum * (COUNT - LETTERS); while (q < Math.min(COUNT, LETTERS + Math.round(e))) grain(q++, i, false); }
  const grains = q, vStar = vao([[aA, 4], [aB, 4], [aC, 4]]), vQuad = vao([[new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), 2]]);
  const book = (() => { const xs = [-26], zs = [-18, -17, 17, 18], v = [], top = []; for (let i = 0; i <= 64; i++) { const k = i / 32 - 1; xs.push(Math.sign(k) * Math.pow(Math.abs(k), 1.7) * 25); } xs.push(26); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < 3; j++) { const [a, b, c, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]]; (i === 0 || i === xs.length - 2 || j !== 1 ? v : top).push(a, c, b, c, a, d, b, c, b, d, a, d); } v.push(...top); return { v: vao([[new Float32Array(v), 2]]), n: v.length / 2 }; })();

  // ---- render targets
  let scale = 1, S, chain = [], W = 0, H = 0;
  const size = (w, h) => { if (w === W && h === H) return; W = w; H = h; for (const r of [S, ...chain]) if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); r.d && gl.deleteRenderbuffer(r.d); } S = target(w, h, hdr, true); chain = []; let a = w, b = h; for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(target(a, b)); } for (const r of [S, ...chain]) { gl.bindTexture(gl.TEXTURE_2D, r.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); } };

  // ---- camera, as a function of story time
  let yaw = 0, pitch = 0, yaw2 = 0, pitch2 = 0, px0 = 0, py0 = 0;
  const lens = (pos, F, tx, ty, n, fa, roll = 0) => {
    let R = V.norm(V.cross(F, [0, 1, 0])), U = V.cross(R, F); if (roll) { const a = Math.cos(roll), b = Math.sin(roll), Q = V.add(R.map(x => x * a), U, b); U = V.add(U.map(x => x * a), R, -b); R = Q; }
    const m = [R[0] / tx, U[0] / ty, 0, F[0], R[1] / tx, U[1] / ty, 0, F[1], R[2] / tx, U[2] / ty, 0, F[2], -V.dot(R, pos) / tx, -V.dot(U, pos) / ty, 0, -V.dot(F, pos)], za = (fa + n) / (fa - n), zb = -2 * fa * n / (fa - n); for (let i = 0; i < 4; i++) m[i * 4 + 2] = m[i * 4 + 3] * za + (i === 3 ? zb : 0); return { pos, F, R, U, tx, ty, m };
  };
  const camera = (t, asp, live) => {
    const land = asp > 1, th = Math.tan(38 / 2 * Math.PI / 180), wide = Math.max((land ? 28.5 : 14.5) / (th * asp), 21 / th), f = focus(clamp(t, 1.5, TB - 1.5)) || [0, 1, 0];
    let look = [land ? 0 : 12, .6, .8], pos = V.add(look, V.norm([.02, .92, .38]), wide), fov = 38, k;
    const go = (kk, p, l, fv) => { pos = V.mix(pos, p, kk); look = V.mix(look, l, kk); fov = mix(fov, fv, kk); }, rig = (l, d, r) => [V.add(l, V.norm(d), r), l];
    const call = V.mix([land ? -5.6 : -3.4, 1.2, 2.2], [land ? -6.4 : -4.6, 1.2, -.6], sm(13.6, 15.4, t)), rl = [f[0] * (land ? .72 : 1), .8, f[2] * (land ? .45 : .62)]; k = sm(1.6, 6.4, t); { const [p, l] = rig(rl, [.10, .80, .56], land ? 29 : 25); go(k, p, l, 38); }
    k = sm(10.4, 13.6, t); { const [p, l] = rig(call, [-.16, .74, .66], land ? 25 : 27); go(k, p, l, 38); }
    k = sm(TF - .15, TF + 3.2, t); { const [p, l] = rig([land ? -5 : -11, 1.2, .5], [.05, .70, .70], land ? 38 : 40); go(k, p, l, 40); }
    k = sm(TB - .6, TB + 4.6, t); go(k, [0, 6.2, 34], [0, land ? 9.5 : 12, -7], land ? 48 : 60);
    k = sm(TB + 4.6, TB + 13.5, t); go(k, END, [0, land ? 16.5 : 21, -7], land ? 58 : 72);
    const kw = sm(TW - 3, TW + 8, t), yb = land ? -.21 : mix(-.20, -.42, sm(TW + 30, TW + 37, t)); go(kw, END, V.add(END, [Math.sin(yb) * 40, land ? .9 : 2.0, -Math.cos(yb) * 40]), land ? 56 : 64);
    if (!calm) { const s = (1 - .5 * ss(TB, TB + 8, t)) * (1 - kw); pos = V.add(pos, [Math.sin(live * .23) * .35 * s, Math.sin(live * .31) * .16 * s, Math.cos(live * .19) * .3 * s]); }
    let F = V.norm(V.sub(look, pos)); const free = ss(TB + 7, TB + 11, t) * (1 - ss(TW - 5, TW + 2, t)), f2 = ss(TW + 3, TW + 7, t), y0 = Math.atan2(F[0], -F[2]) + yaw * free + yaw2 * f2 + px0 * .05, p0 = clamp(Math.asin(F[1]) + pitch * free + pitch2 * f2 + py0 * .03, -1.45, 1.35), dir = (y, p) => [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]; F = dir(y0, p0);
    const ty = Math.tan(fov / 2 * Math.PI / 180), tx = ty * asp, foc = V.dot(V.sub(t < TF + 1 ? V.mix(rl, call, sm(10.4, 13.6, t)) : look, pos), F);
    if (t < TW - 3) return { ...lens(pos, F, tx, ty, .15, 4000), foc };
    // on the train: the same eyes, once in the carriage (metres) and once in the world it runs through
    const b = calm ? 0 : rail(t, TW), sway = calm ? 0 : ss(TW, TW + 8, t), e0 = [.20, 1.22, -GLASS + .06], eye = V.mix(e0, land ? [.20, 1.22, -.27] : [.17, 1.22, -.06], sm(TW, TW + 9, t)), out = V.add(pos, V.sub(eye, e0), U); eye[1] += b * .0024; eye[2] += Math.sin(live * .83) * .004 * sway; out[1] += b * .035;
    const inn = lens(eye, F, tx, ty, .02, 40); inn.eye = eye; return { ...lens(out, dir(y0, p0 + b * .0011 + Math.sin(live * 1.27) * .0016 * sway), tx, ty, .15, 4000, (Math.sin(live * .83) * .0065 + Math.sin(live * 2.13) * .0022) * sway + b * .0016), foc, inn };
  };

  // ---- one frame at story time t
  let last = null, ptr = [0, 0], ptrA = 0;
  const draw = (t, live, w, h) => {
    canvas.width !== w && (canvas.width = w); canvas.height !== h && (canvas.height = h); const sc = t > TW - 4.5 ? Math.min(scale, Math.sqrt(7e6 / (w * h))) : scale; size(Math.round(w * sc), Math.round(h * sc));      // the carriage costs more than the sky: very large screens get it slightly coarser
    const c = last = camera(t, w / h, live), cold = ss(11.2, 13.2, t), fli = 1 + .035 * Math.sin(live * 9.1) * Math.sin(live * 3.7) + .02 * Math.sin(live * 23), lamp = ss(.15, 1.9, t) * fli * (1 - .52 * ss(2.6, 8.5, t)) * (1 - .94 * ss(10.7, 12.7, t)) * (1 - ss(TF - .2, TF + .3, t));
    const voice = ss(12.4, 13, t) * (1 - ss(TF, TF + 1.5, t)), flash = t > TF ? Math.exp(-(t - TF) * 1.5) * ss(TF, TF + .12, t) : 0, glow = .10 * voice + ss(TF, TF + .25, t) * (.42 + 2.1 * flash) + .75 * ss(TB - 1.2, TB + .8, t) * (1 - ss(TB + 2.5, TB + 9, t)) - .36 * ss(TB + 3, TB + 9, t);
    const skyA = .05 * ss(TF, TF + 1, t) + .95 * sm(TB + .4, TB + 9, t), gone = ss(TB + 1.8, TB + 6.2, t), front = t < TB ? 1e5 : 2600 * Math.exp(-(t - TB) * 1.55) - 9, sail = t - TB - 11.5, cu = cursor(t);
    const bank = ss(TW - 3, TW + 5, t), far = distance(t, TW), edge = Math.min(far - distance(TW + 5, TW), 400), riding = !!(ride && c.inn), rs = riding && { t, TW, TV, ride: far, edge, eng: ss(TW - 2, TW + 6, t), on: ss(TW + 1.5, TW + 8, t) * (1 + .018 * Math.sin(live * 13.1) * Math.sin(live * 5.3)), sky: 1, boy: ss(TW + 30, TW + 35, t) * (1 - ss(TV, TV + .45, t)), turn: sm(TW + 39.5, TW + 44, t), smile: sm(TW + 43.7, TW + 45, t), dark: ss(TW + 28, TW + 34, t) * (1 - ss(TV + 7, TV + 15, t)), land: w > h, lines: RP.lines };
    const common = () => { set('uT', t); set('uVP', c.m); set('uCam', c.pos); set('uLamp', -17, 27, -17); set('uLampC', 1.42 * lamp, .98 * lamp, .58 * lamp); set('uGlow', 0, mix(7, 16, ss(TB, TB + 4, t)), -4); set('uGlowC', .62 * glow, .86 * glow, 1.25 * glow); set('uRead', cu); set('uReadA', ss(1.2, 2, t) * (1 - ss(10.9, 12.4, t)) * .85); set('uSkyA', skyA); set('uGone', gone); set('uCold', cold); set('uAt', at4); set('uFront', front); set('uPix', c.ty / S.h); set('uSign', ss(TB + 6, TB + 11, t)); set('uTrain', (w > h ? .95 : .62) - sail * .075, ss(0, 3, sail) * (1 - ss(TW - 3, TW, t))); set('uRide', far); set('uBank', bank); set('uEdge', edge); tex('uG', 0, tG); tex('uType', 1, tType); tex('uSky', 2, sky.t); };
    into(S); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); if (riding) { ride.inside(c.inn, rs, S); gl.depthRange(1, 1); } gl.depthMask(false);
    use(P.world); common(); set('uR', c.R); set('uU', c.U); set('uF', c.F); set('uTan', c.tx, c.ty); full(); gl.enable(gl.BLEND);
    const points = mirror => { gl.blendFunc(gl.ONE, gl.ONE); use(P.star); common(); set('uAxis', AXIS); set('uProj', S.h / 2 / c.ty); set('uDpr', DPR * sc * h / Math.max(1, innerHeight * DPR)); set('uMirror', mirror); set('uMaxP', maxP); set('uPtr', ptr); set('uPtrA', ptrA); set('uRes', S.w, S.h); gl.bindVertexArray(vStar); gl.drawArrays(gl.POINTS, 0, mirror ? Math.round(grains * .5) : grains); };
    if (t > TB + 1.2) points(1); if (riding) ride.bank(c, rs, true);
    if (gone < 1) { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.page); common(); gl.bindVertexArray(book.v); gl.drawArrays(gl.TRIANGLES, 0, book.n); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      use(P.type); common(); set('uFocus', c.foc); set('uAper', .30 * (1 - ss(TF, TF + 2, t))); set('uVoice', voice); gl.bindVertexArray(vQuad); for (const m of [0, 1, 2]) { seti('uMode', m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N); } }
    if (t > 3) points(0);
    if (riding) { ride.bank(c, rs, false); ride.grass(c, rs); ride.pane(c.inn, rs); if (rs.dark > 0) ride.bank(c, rs, false, true); gl.depthRange(0, 1); ride.ink(c.inn, rs); gl.disable(gl.DEPTH_TEST); gl.colorMask(true, true, true, true); }
    gl.disable(gl.BLEND); use(P.down); let src = S; for (const r of chain) { into(r); tex('uX', 0, src.t); set('uPx', 1 / src.w, 1 / src.h); full(); src = r; }
    use(P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length - 1; i > 0; i--) { into(chain[i - 1]); tex('uX', 0, chain[i].t); set('uPx', 1 / chain[i].w, 1 / chain[i].h); set('uK', .92); full(); } gl.disable(gl.BLEND);
    into(null); use(P.out); tex('uX', 0, S.t); tex('uBl', 1, chain[0].t); set('uT', live % 10); set('uExp', 1.12); set('uBloom', .052 + .10 * flash); set('uFade', ss(0, 1.4, t)); set('uAsp', w / h); set('uAA', riding ? 1 : 0); set('uPx', 1 / S.w, 1 / S.h); full();
  };

  // ---- reading: it goes on by itself; scrolling or stroking the page moves the story either way
  const sound = new Sound({ TF, TB, TW, TV, v1: 12.6, v2: 14.5 }), hint = $('hint'), word = $('word'); const WAIT = 1.25; let T = 0, push = 0, hold = 0, touched = false, picked = -1, found = false, frozen = null, hintNow = '';
  const say = s => { if (s === hintNow) return; hintNow = s; if (s) hint.textContent = s; hint.style.opacity = s ? .86 : 0; }, scrub = d => { push = clamp(push + d, -5, 5); touched = true; if (d < 0) hold = 2.2; }, galaxy = () => T > TB + 9 && T < TW - 3, aboard = () => T > TW + 5, turn = (a, b) => { if (aboard()) { yaw2 = clamp(yaw2 + a, -3, 3); pitch2 = clamp(pitch2 + b, -.75, .55); } else { yaw += a; pitch = clamp(pitch + b, -.55, .95); } }; let ride = null;
  addEventListener('wheel', ev => { ev.preventDefault(); if (!begun) return; const d = ev.deltaY * (ev.deltaMode === 1 ? 18 : 1) - ev.deltaX * .6; if (aboard() && d > 0) return; if (aboard() && T > RP.end) T = RP.end; scrub(d * .0052); }, { passive: false });
  addEventListener('keydown', ev => { if (!begun || ev.target.closest?.('button,a')) return; const k = ev.key; if ((galaxy() || aboard()) && /^Arrow(Left|Right)$/.test(k)) turn(k === 'ArrowLeft' ? -.12 : .12, 0); else if (['ArrowDown', 'PageDown', ' ', 'ArrowLeft'].includes(k)) scrub(1.2); else if (['ArrowUp', 'PageUp', 'ArrowRight'].includes(k)) scrub(-1.6); else return; ev.preventDefault(); });
  let drag = null; const toPtr = ev => { ptr = [ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2]; if (ev.pointerType !== 'touch') { px0 = ptr[0]; py0 = ptr[1]; } };
  let over = false; canvas.addEventListener('pointerdown', ev => { drag = [ev.clientX, ev.clientY]; over = true; toPtr(ev); canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener('pointermove', ev => { toPtr(ev); over = true; if (!drag) return; const dx = ev.clientX - drag[0], dy = ev.clientY - drag[1]; drag = [ev.clientX, ev.clientY]; if (galaxy() || aboard()) turn(-dx * .0028, dy * .0024); else scrub((-dy + dx) * .011); });
  const up = ev => { drag = null; if (ev.pointerType === 'touch') setTimeout(() => { if (!drag) over = false; }, 2800); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); document.addEventListener('pointerleave', () => { over = false; });
  $('again').onclick = () => { T = 0; push = 0; hold = 0; yaw = pitch = yaw2 = pitch2 = 0; turned = false; sound.jump(0); $('again').blur(); };
  // the first picture waits for a press: only then may a browser sound. The button in the corner says beforehand whether it will
  let begun = false, want = true, heard = false; const enter = $('enter'), label = () => { $('sound').textContent = want ? '音を消す' : '音を出す'; $('sound').setAttribute('aria-pressed', want); enter.lastElementChild.textContent = want ? '押すと始まります。音が出ます。' : '押すと始まります。'; };
  sound.ready().catch(e => console.error('sound:', e)).finally(() => { heard = true; }); setTimeout(() => { heard = true; }, 6000);
  const invite = () => { if (heard && !enter.className) { enter.className = 'on'; if (document.activeElement === document.body) enter.focus({ preventScroll: true }); } };
  enter.onclick = () => { if (begun) return; begun = true; if (want) sound.toggle(T); enter.className = 'gone'; enter.blur(); setTimeout(() => enter.remove(), 700); };
  $('sound').onclick = () => { want = !want; label(); if (begun) sound.toggle(T); };
  $('info').onclick = ev => { const a = $('about'); a.hidden = !a.hidden; ev.currentTarget.setAttribute('aria-expanded', !a.hidden); };

  const phrase = i => { if (i < p1) return tx.slice(0, p1); let a = i, b = i; while (a > p1 && !'、。'.includes(tx[a - 1])) a--; while (b < tx.length - 1 && !'、。'.includes(tx[b])) b++; return tx.slice(a, b + 1); };
  const pick = t => {                                             // the star letter under the pointer, and the words it came from
    let best = -1, bd = 46, bx = 0, by = 0, open = galaxy(); const m = last.m, far = distance(t, TW), bank = ss(TW - 3, TW + 5, t);
    if (aboard() && last.inn) { const c = last.inn, d = V.add(V.add(c.F, c.R, ptr[0] * c.tx), c.U, ptr[1] * c.ty), k = (-GLASS - c.eye[2]) / d[2], x = c.eye[0] + d[0] * k; open = d[2] < 0 && Math.abs(x - BAY * Math.round(x / BAY)) < WIN.x && c.eye[1] + d[1] * k > WIN.y0 && c.eye[1] + d[1] * k < WIN.y1; }
    if (open && over) for (const n of stars) { const a1 = aC[n * 4 + 1], a2 = aC[n * 4 + 2]; let x = aB[n * 4] + Math.sin(t * .21 + a1 * 30) * 1.3; const y = aB[n * 4 + 1] + Math.sin(t * .33 + a2 * 40) * .45, z1 = aB[n * 4 + 2] + Math.cos(t * .18 + a1 * 50) * 1.3 - END[2], z = END[2] + (bank ? mix(z1, Math.sign(z1) * Math.max(Math.abs(z1), 8.5), bank) : z1); if (bank) x = ((x + far + (a1 - .5) * 190 * bank + 115) % 230 + 230) % 230 - 115; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 3 || w > 62) continue; const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * innerWidth, sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * innerHeight, d = Math.hypot(sx - (ptr[0] * .5 + .5) * innerWidth, sy - (.5 - ptr[1] * .5) * innerHeight) + w * .18; if (d < bd) { bd = d; best = n; bx = sx; by = sy; } }
    if (best >= 0) { word.style.transform = `translate(${clamp(bx + 26, 8, innerWidth - 60)}px,${clamp(by - 40, 60, innerHeight * .55)}px)`; if (best !== picked) { word.textContent = phrase(Math.floor(D.chars[aA[best * 4]][4])); sound.ping(ptr[0], aC[best * 4 + 1]); found = true; } }
    word.style.opacity = best >= 0 ? 1 : 0; picked = best;
  };
  let turned = false; const SEAT = V.norm([-.86, -.20, -.23]); let prev = performance.now(), slow = 0, seen = 0; const loop = now => {
    requestAnimationFrame(loop); const dt = Math.min(.05, (now - prev) / 1000), raw = now - prev; prev = now; if (frozen) return;
    hold = Math.max(0, hold - dt); const was = T, mv = push * Math.min(1, dt * 7); push -= mv; T += mv + (hold > 0 || Math.abs(push) > .6 ? 0 : dt); if (T < 0) { T = 0; push = 0; } if (!begun && T >= WAIT) { T = WAIT; invite(); } ptrA = mix(ptrA, over && (galaxy() || aboard()) ? 1 : 0, Math.min(1, dt * 5));
    if (!turned && last?.inn && T > TW + 34 && T < TV && V.dot(last.inn.F, SEAT) > .84) { turned = true; T = TV; push = 0; }          // he looks round, and the seat is empty
    if (!ride && T > TW - 4) T = TW - 4; sound.tick(was, T);
    draw(T, now / 1000, Math.round(innerWidth * DPR), Math.round(innerHeight * DPR)); pick(T);
    $('again').hidden = !(galaxy() || aboard()); say(!touched && T > 3.4 && T < 9 ? (coarse ? 'なぞると 読みすすみます' : 'スクロールで 読みすすみます') : galaxy() && T > TB + 12 && T < TW - 5 && !found ? '星に触れると もとの言葉に もどります' : T > TW + 9.5 && T < TW + 13.5 && !yaw2 ? '車室の中も 見まわせます' : '');
    if (++seen > 40) { slow = raw > 24 ? slow + 1 : Math.max(0, slow - .25); if (slow > 45 && scale > .55) { scale *= .85; slow = 0; seen = 0; } }
  };
  requestAnimationFrame(t => { prev = t; loop(t); });

  makeRide({ gl, hdr, prog, use, set, seti, tex, target, full, into }, D, tType, at4, coarse).then(r => { ride = r; }).catch(e => console.error(e));

  // ---- for checking: draw any moment at any size
  window.ginga = { TF, TB, TW, TV, TEND, grains, get ready() { return !!ride; }, get ride() { return ride; }, get view() { return (last.inn || last).F; }, bench(t, n = 12) { const px = new Uint8Array(4), w = canvas.width, h = canvas.height, a = []; for (let i = 0; i < n + 3; i++) { const p = performance.now(); draw(t + i * .016, 9 + i * .016, w, h); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 2) a.push(performance.now() - p); } a.sort((x, y) => x - y); return +a[n >> 1].toFixed(2); }, set yaw2(v) { yaw2 = v; }, set pitch2(v) { pitch2 = v; }, get T() { return T; }, set T(v) { T = v; push = 0; }, get scale() { return scale; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, freeze(v) { frozen = v; }, point(x, y, a = 1) { ptr = [x, y]; ptrA = a; over = a > 0; },
    async sheet(name, times, cols, w, h) { frozen = true; const s0 = scale; scale = 1; const c = document.createElement('canvas'); c.width = cols * w; c.height = Math.ceil(times.length / cols) * h; const g = c.getContext('2d'); times.forEach((t, i) => { draw(t, t, w, h); g.drawImage(canvas, i % cols * w, Math.floor(i / cols) * h); }); scale = s0; const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); await fetch('/save?name=' + name + '.jpg', { method: 'POST', body: b }); frozen = false; return b.size; } };
}
