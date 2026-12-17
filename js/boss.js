// 악당의 움직임: 맞으면 밀려나고 부품이 떨어지고, 점점 망가지다가 뿅망치에 와르르 무너져요.
// 과목마다 다른 것(그림 자리, 떨어지는 조각, 날아가는 것, 큰 글씨)은 js/skin.js에 있고, 이 파일은 모든 과목이 똑같이 써요
const Monster = (() => {
const W = 1600, H = 900, TAU = 6.2832, GROUND = SKIN.ground, FACES = ['smug', 'worn', 'panic', 'hit', 'win', 'flat']; // 멀쩡함, 망가짐, 겁먹음, 맞음, 으스댐, 무너짐
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const out = k => 1 - (1 - k) ** 3, back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, F = n => n / 60; // 격투 게임처럼 60분의 1초를 한 칸으로 세요
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = (...a) => Sound.fx(...a), stage = $('#stage');
const FONT = "'Black Han Sans','Malgun Gothic',sans-serif", TEXT = "'Noto Sans KR','Malgun Gothic',sans-serif", RED = '#e5310f', INK = '#0a0a0c', PAPER = '#f6eee2', NIGHT = '#1F262F', SLATE = '#A3AEBA';
const bg = $('#back').getContext('2d'), fx = $('#front').getContext('2d'), IMG = {};

/* ---------- 시간: 멈춤과 느린 화면은 모두 여기서 ---------- */
let now = 0, real = 0, freeze = 0, slow = 1, jobs = [], tweens = [];
const at = (s, f) => jobs.push({ t: now + s, f }), tween = (d, f, done) => tweens.push({ t0: now, d, f, done });
const stop = n => { freeze = Math.max(freeze, F(n)); };

/* ---------- 악당 그리기: 그림을 그물에 붙이고 그물을 휘어요 ---------- */
const cv = $('#boss'); let gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
const VS = `attribute vec2 p;attribute vec3 q;uniform vec4 box;uniform vec4 camv;uniform vec4 body;uniform vec2 tip;uniform vec4 hit[6];uniform vec2 dir[6];uniform float t;varying vec2 uv;varying vec2 at;varying float dim;
void main(){vec2 o=p;float up=max(0.,${GROUND}-p.y),low=step(${GROUND},p.y)*(p.y-${GROUND});
 o+=tip*smoothstep(${SKIN.tip[2].toFixed(3)},0.,distance(p,vec2(${SKIN.tip[0].toFixed(3)},${SKIN.tip[1].toFixed(3)})));  // 머리 장식은 한 박자 늦게 따라와요
 for(int i=0;i<6;i++){vec2 d=p-hit[i].xy;float r=length(d),a=hit[i].z,s=hit[i].w;
  o+=dir[i]*a*.5*exp(-r*r/.03)*exp(-s*9.)*cos(s*22.);}                           // 맞은 자리만 잠깐 움푹. 갑옷이라 물결치지는 않아요
 up=${GROUND}-o.y; o.x=.5+(o.x-.5)*body.y*(1.+(1.-body.x)*.25*(1.-up*1.2))+body.z*up*up*1.7+body.w; o.y=${GROUND}-up*body.x;
 vec2 s=(o-vec2(.5,${GROUND}))*box.z+box.xy; s=(s-vec2(800.,450.))*camv.z+vec2(800.,450.)+camv.xy;
 at=p;uv=q.xy;dim=q.z;gl_Position=vec4(s.x/800.-1.,1.-s.y/450.,0.,1.);}`;
const FS = `precision mediump float;uniform sampler2D tex;uniform float flash;varying vec2 uv;varying vec2 at;varying float dim;
void main(){vec4 c=texture2D(tex,uv);c.rgb*=c.a;c.rgb=mix(c.rgb,vec3(c.a),flash);gl_FragColor=c;}`;
let prog, U, LP, LQ, gridB; const TEX = {}, N = 56, grid = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { const u = (x + a) / N, v = (y + b) / N; grid.push(u, v, u, v, 1); }
function setup() {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  U = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(prog, k) }); LP = gl.getAttribLocation(prog, 'p'); LQ = gl.getAttribLocation(prog, 'q');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(LP); gl.enableVertexAttribArray(LQ);
  const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); return b; };
  gridB = buf(new Float32Array(grid));
  for (const f of FACES) TEX[f] = texture(IMG[f]);
}
function texture(src) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; }
const bind = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(LP, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(LQ, 3, gl.FLOAT, false, 20, 8); };

/* ---------- 훔쳐 간 조각 ---------- */
const CH = SKIN.chars, cell = {}; let atlas; // 조각 열여섯 개를 한 장에
function glyphs() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  CH.forEach((ch, i) => { const X = i % 4 * 256, Y = (i / 4 | 0) * 256; cell[ch] = [X, Y]; x.save(); x.translate(X, Y); SKIN.piece(x, ch, i); x.restore(); }); atlas = c;
}
let shown = 48, count = 48, goal = 48; // count 지금 남은 수, goal 이번 공격이 끝나면 남을 수

/* ---------- 악당의 몸과 표정 ---------- */
// 장면마다 악당이 서는 자리 [가로, 바닥, 크기]. 문제를 풀 때는 화면 밖에 있다가, 때릴 때 크게 가운데로 나와요
const SPOT = { grid: [1180, 800, 200], none: [2200, 872, 570], lobby: [440, 872, 600], ask: [2200, 872, 600], ans: [2200, 872, 600], hit: [860, 868, 880], tap: [860, 872, 720], fin: [370, 872, 450], ...SKIN.spot };
// 글을 읽는 어두운 밤 자리 [왼쪽, 아래]. 악당이 나오는 곳은 밝은 회청색으로 남겨서 검은 몸이 잘 보여요
const DARK = { lobby: [872, H], fin: [720, H], tap: [0, 208] }; let night = DARK.lobby;
let mode = 'lobby', quiet = 1, talkEnd = 0;
const B = { x: SPOT.lobby[0], y: SPOT.lobby[1], size: SPOT.lobby[2], grow: 1, s: 1, v: 0, to: 1, k: 210, c: 9, lean: 0, lv: 0, push: 0, pv: 0, tx: 0, ty: 0, tvx: 0, tvy: 0, flash: 0, h: 0, vh: 0 }; // h 바닥에서 튀어 오른 높이
let face = 'smug', faceEnd = 0, dents = [], worst = 0;
const RANK = ['smug', 'worn', 'panic'], rest = () => count > 32 ? 'smug' : count > 16 ? 'worn' : 'panic', look = (f, s) => { face = f; faceEnd = now + s; };
const toScreen = (x, y) => [B.x + (x - .5) * B.size * B.grow, B.y + (y - GROUND) * B.size * B.grow * B.s - B.h];

/* ---------- 카메라 ---------- */
let trauma = 0, zoom = 1, zoomTo = 1; const cam = { x: 0, y: 0, z: 1 };
const world = g => { const k = g.canvas.width / W; g.setTransform(k * cam.z, 0, 0, k * cam.z, k * (800 * (1 - cam.z) + cam.x), k * (450 * (1 - cam.z) + cam.y)); }, flatT = g => { const k = g.canvas.width / W; g.setTransform(k, 0, 0, k, 0, 0); };

/* ---------- 부스러기와 맞은 자리 ---------- */
let drops = [], blots = [];
function splash(x, y, dx, dy, n, power) {
  for (let i = 0; i < n; i++) { const a = Math.atan2(dy, dx) + rnd(-1, 1) * (i % 3 ? .75 : 2.6), v = rnd(260, 1150) * power; drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160 * power, r: (Math.random() < .25 ? rnd(13, 22) : rnd(5, 12)) * (.6 + power * .5), life: rnd(.45, 1), t: 0, a: rnd(0, TAU), w: rnd(-12, 12), color: SKIN.dust[i % SKIN.dust.length] }); }
  blots.push({ x, y, size: 120 * power + 70, r: rnd(0, TAU), t: 0, d: .22 });
}

/* ---------- 큰 글씨 ---------- */
let words = [];
const say = (txt, x, y, size, o = {}) => words.push({ txt, x, y, size, t: 0, d: .7, rot: rnd(-.16, .02), color: INK, ...o });

/* ---------- 놓친 조각과 날아가는 것 ---------- */
let loose = [], pens = [];
const HOLD = SKIN.hold; let hold = [], poolN = 0; // 그림에서 들고 있던 조각부터 놓쳐요
function knock(n, hx, hy, dx, power) { // 수는 다 줄지만, 화면에는 몇 개만 크게 튀어나와요
  count = Math.max(0, count - n); const m = count ? Math.min(n, 3) : 12, out = hold.splice(0, m); while (out.length < m) out.push([CH[poolN++ % CH.length], clamp(hx, .25, .75) + rnd(-.1, .1), hy + rnd(-.08, .08)]);
  out.forEach(([ch, px, py], i) => { const [x, y] = toScreen(px, py); loose.push({ ch, x, y, vx: rnd(-420, 420) * power + dx * 160, vy: rnd(-1000, -560) * power, w: rnd(-5, 5), a: 0, size: rnd(.24, .28) * B.size, t: -i * .03 }); at(i * .05, () => S('pop', i)); });
}
const SPOTS = [[.36, .5], [.42, .3], [.34, .64], [.62, .42], [.4, .4], [.56, .6], [.46, .24], [.64, .55]]; let spot = 0;
// 맞는 순간. dx, dy: 맞은 쪽으로 밀리는 방향
function impact(o, hx, hy, dx, dy, done) {
  const P = o.power, [x, y] = toScreen(hx, hy);
  if (dents.length > 5) dents.shift(); dents.push({ x: hx, y: hy, p: .07 + P * .16, dx, dy, t: 0 });
  stop(o.stop); trauma = Math.min(1, trauma + .18 + P * .5); B.v -= .5 + P * 1.9; B.lv += dx * (.8 + P * 2.8); B.pv += dx * (.15 + P * 1.3); if (P > .25) B.vh = Math.max(B.vh, 170 + P * 430); B.tvx -= dx * (1 + P * 3); B.tvy += 1.5 + P * 4; B.flash = calm ? 0 : .25 + P * .35;
  look('hit', .42 + P * .7); S('bonk', o.note || 0); S('clack', P); splash(x, y, -dx * .6 + rnd(-.4, .4), -.8, 9 + P * 30 | 0, .5 + P * .75); if (o.drop) knock(o.drop, hx, hy, dx, .75 + P * .4);
  if (o.word) say(o.word, P > .8 ? 400 : 300, P > .8 ? 225 : 300, 90 + P * 135, { color: P > .8 ? RED : INK }); done?.(x, y);
}
/* ---------- 과목마다 다른 공격: 붓으로 긋기(ink), 로켓(rocket), 번개(bolt) ---------- */
let strokes = [], puffs = [], booms = [], zaps = [];
const PERCH = [[-.55, -.28], [.54, -.32], [-.58, .16], [.57, .14], [-.38, -.4], [.4, -.4], [-.6, -.06]]; // 번개 구슬이 떠 있는 자리
const bez = (a, b, c, d, k) => { const m = 1 - k; return m * m * m * a + 3 * m * m * k * b + 3 * m * k * k * c + k * k * k * d; };
const WAY = {
  // 붓이 날아와 악당 위로 먹물을 휙 그어요
  ink(o, p, hx, hy, hit) {
    const P = o.power, s = spot % 2 ? 1 : -1, v = spot % 3 ? 1 : -1, [tx, ty] = toScreen(hx, hy), L = 250 + P * 400, b = 50 + P * 70, dy = L * v * (.28 + spot % 4 * .12); let on = false, st;
    const a = [tx - s * L, ty - b - dy], c = [tx, ty + b], e = [tx + s * L, ty - b + dy], from = [s > 0 ? -300 : W + 300, a[1] - rnd(60, 260)]; p.z = 1 + P * .7;
    const q = (n, k) => (1 - k) * (1 - k) * a[n] + 2 * (1 - k) * k * c[n] + k * k * e[n], bang = () => { if (on) return; on = true; impact(o, hx, hy, s * .9, v * .4, hit); for (let i = 0; i < 8 + P * 22; i++) drops.push({ x: tx + rnd(-80, 80), y: ty, vx: s * rnd(60, 900), vy: rnd(-900, -100), r: rnd(6, 17), life: rnd(.4, .9), t: 0, a: 0, w: 0, color: INK, ink: true }); };
    tween((o.fly || .3) * 1.6, k => {
      if (k < .3) { const m = out(k / .3); p.x = lerp(from[0], a[0], m); p.y = lerp(from[1], a[1], m); }
      else { if (!st) { strokes.push(st = { a, c, e, w: 60 + P * 130, k: 0, t: 0, d: .34 + P * .7, seed: spot }); S('brush', P); } const m = (k - .3) / .7; st.k = m * m * (3 - 2 * m); p.x = q(0, st.k); p.y = q(1, st.k); if (st.k >= .5) bang(); }
      p.rot = Math.atan2(.86, -s * (.75 - k * .9)) + Math.PI;
    }, () => { bang(); p.gone = .32; p.v = [s * 620, -760]; p.w = s * 7; });
  },
  // 로켓이 연기를 뿜으며 휘어 날아와 펑 터져요
  rocket(o, p, hx, hy, hit) {
    const P = o.power, right = hx > .55, up = spot % 2 ? -1 : 1, sx = right ? W + 220 : -240, sy = rnd(420, 860), y1 = 450 - up * rnd(440, 620), y2 = 420 + up * rnd(260, 430), x1 = lerp(sx, 800, .45), x2 = right ? rnd(1250, 1500) : rnd(100, 380); p.z = 1 + P * 1.1; S('rocket');
    tween((o.fly || .3) * 1.7, k => {
      const [tx, ty] = toScreen(hx, hy), e = k * k * .45 + k * .55, x = bez(sx, x1, x2, tx, e), y = bez(sy, y1, y2, ty, e);
      if (p.x != null) { if (Math.hypot(x - p.x, y - p.y) > 1) p.rot = Math.atan2(y - p.y, x - p.x) + Math.PI; const c = Math.cos(p.rot), n = Math.sin(p.rot), w = SKIN.dartSize[0] * p.z * .86; for (let i = 0; i < 3; i++) puffs.push({ x: lerp(p.x, x, i / 3) + c * w, y: lerp(p.y, y, i / 3) + n * w, vx: c * 130 + rnd(-40, 40), vy: n * 130 + rnd(-40, 40), r: rnd(13, 24) * p.z, t: 0, d: rnd(.35, .65) }); }
      p.x = x; p.y = y;
    }, () => { const a = p.rot + Math.PI; p.gone = 9; booms.push({ x: p.x, y: p.y, s: 130 + P * 250, t: 0, d: .3 + P * .25, a: rnd(0, TAU) }); S('boom', P); impact(o, hx, hy, Math.cos(a), Math.sin(a), hit); });
  },
  // 구슬이 악당 둘레에 떠서 번개를 쏴요. 큰 공격에서는 모두 남아 있다가 마지막에 한꺼번에 쏴요
  bolt(o, p, hx, hy, hit) {
    const P = o.power, last = P > .8, [ax, ay] = last ? [-.08, -.42] : PERCH[spot % PERCH.length], gx = B.x + ax * B.size, gy = Math.max(120, B.y - B.size * .5 + ay * B.size), sx = last ? gx : ax < 0 ? -220 : W + 220, sy = last ? -240 : gy + rnd(-160, 160); p.z = last ? 1.45 : .85 + P * .3; S('throw');
    const leave = g => { g.v = [(g.x < B.x ? -1 : 1) * rnd(120, 300), -rnd(420, 640)]; g.w = rnd(-5, 5); }, zap = (g, w) => zaps.push({ g, hx: hx + rnd(-.05, .05), hy: hy + rnd(-.05, .05), w, t: 0, d: .34 + P * .4 });
    tween((o.fly || .3) * .95, k => { const e = back(k); p.x = lerp(sx, gx, e); p.y = lerp(sy, gy, e); p.rot = Math.PI + (1 - k) * (ax < 0 ? -1.6 : 1.6); }, () => {
      const [x, y] = toScreen(hx, hy), l = Math.hypot(x - p.x, y - p.y) || 1; S('zap', P); zap(p, 6 + P * 9); if (last) for (const g of pens) if (g !== p && g.keep) { zap(g, 8); at(.8, () => leave(g)); }
      p.keep = o.keep; impact(o, hx, hy, (x - p.x) / l, (y - p.y) / l, hit); if (!o.keep) at(.3 + P * .5, () => leave(p));
    });
  },
};
// 한 방. o: 세기(0~1), 멈춤(칸), 떨어질 조각, 큰 글씨
function hitAt(o, done) { const [hx, hy] = o.at || SPOTS[spot % SPOTS.length], p = { c: o.c || 0, rot: Math.PI, gone: 0, z: 1 }; spot++; pens.push(p); WAY[SKIN.way](o, p, hx, hy, done); }
// 번개 한 줄. 1초에 스무 번 모양이 바뀌어요
function jag(x0, y0, x1, y1, w, seed) {
  const n = 9, l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, r = i => { const v = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }, path = new Path2D(); path.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const k = i / n, d = r(i) * l * .075; path.lineTo(lerp(x0, x1, k) + nx * d, lerp(y0, y1, k) + ny * d); } path.lineTo(x1, y1); fx.lineJoin = 'miter'; fx.lineCap = 'round';
  for (const [c, m] of [['rgba(18,120,230,.5)', 4.2], ['#39c6ff', 2.1], ['#f4feff', 1]]) { fx.strokeStyle = c; fx.lineWidth = w * m; fx.stroke(path); }
}
function trails() { // 쏜 것이 남기는 자국
  for (const s of strokes) {
    const n = 15, g = clamp((s.t / s.d - .45) / .55, 0, 1), l = Math.hypot(s.e[0] - s.a[0], s.e[1] - s.a[1]) || 1, nx = -(s.e[1] - s.a[1]) / l, ny = (s.e[0] - s.a[0]) / l; fx.strokeStyle = INK; fx.lineCap = 'round';
    for (let i = 0; i < n; i++) { // 붓털 한 가닥씩. 끝은 들쭉날쭉하고, 마르면서 가늘어져요
      const r = Math.abs(Math.sin((i + 3) * 78.2 + s.seed * 13.7) * 43758.5) % 1, u = i / (n - 1) - .5, edge = Math.abs(u) * 2, o = u * s.w, k = Math.max(.001, s.k * (1 - r * .12)), w = s.w / n * (2.1 - edge * .7) * clamp(1 - g * (1 + r * .8), 0, 1); if (w < .6) continue;
      const m = [0, 1].map(j => lerp(s.a[j], s.c[j], k)), z = [0, 1].map(j => (1 - k) * (1 - k) * s.a[j] + 2 * (1 - k) * k * s.c[j] + k * k * s.e[j]), q = .55 + r * .25; fx.lineWidth = w; fx.beginPath(); fx.moveTo(s.a[0] + nx * o * q + (s.e[0] > s.a[0] ? 1 : -1) * r * 46, s.a[1] + ny * o * q); fx.quadraticCurveTo(m[0] + nx * o * 1.1, m[1] + ny * o * 1.1, z[0] + nx * o * (s.k < 1 ? .8 : .9), z[1] + ny * o * .9); fx.stroke();
    }
  }
  for (const p of puffs) { const k = p.t / p.d; fx.globalAlpha = .85 * (1 - k); fx.fillStyle = k < .16 ? '#ffc24d' : '#f6f3ec'; fx.beginPath(); fx.arc(p.x, p.y, p.r * (.6 + k * 1.1), 0, TAU); fx.fill(); } fx.globalAlpha = 1;
}
function blasts() {
  for (const b of booms) { const k = b.t / b.d, e = out(clamp(k * 1.6, 0, 1)), g = clamp((k - .55) / .45, 0, 1); fx.save(); fx.translate(b.x, b.y); fx.rotate(b.a); fx.globalAlpha = 1 - g; for (const [c, m, q] of [['#ee5a12', 1, .62], ['#ffb52e', .78, .6], ['#fff6da', .46, .62]]) { fx.fillStyle = c; fx.beginPath(); for (let i = 0; i < 22; i++) { const r = b.s * m * e * (i % 2 ? q : 1 - (i % 3) * .1), a = i / 22 * TAU; fx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } fx.fill(); } fx.restore(); }
  for (const z of zaps) { if (z.g.x == null) continue; const [x, y] = toScreen(z.hx, z.hy), l = Math.hypot(x - z.g.x, y - z.g.y) || 1, r = SKIN.dartSize[0] * z.g.z * .36, f = calm ? 1 : real * 20 | 0, w = z.w * (1 - clamp((z.t / z.d - .6) / .4, 0, 1)), x0 = z.g.x + (x - z.g.x) / l * r, y0 = z.g.y + (y - z.g.y) / l * r; if (w < .5) continue; jag(x0, y0, x, y, w, f + z.hx * 9); const a = Math.atan2(y - y0, x - x0); for (const d of [-.9, .8]) jag(x, y, x + Math.cos(a + d) * l * .3, y + Math.sin(a + d) * l * .3, w * .45, f + d * 7); }
}

/* ---------- 장면 ---------- */
let burst = null, dark = 0, ham = null, baby = null, gulp = null, prize = null;
function scene(m) {
  mode = m; stage.dataset.m = m; prize = null; if (m !== 'hit') night = DARK[m] || [0, H]; // 공격할 때만 부스러기와 쏜 것이 보여요
  if (m !== 'hit') { strokes = []; puffs = []; booms = []; zaps = []; loose = []; pens = []; drops = []; blots = []; words = []; dark = 0; }
  if (m !== 'tap' && m !== 'hit') ham = null;
}
// 화면 속 글자 자리를 악당이 사는 1600×900 자리로 바꿔요
const spotOf = el => { const a = el?.getBoundingClientRect(), b = stage.getBoundingClientRect(), k = W / b.width; return a?.width ? { x: (a.x + a.width / 2 - b.x) * k, y: (a.y + a.height / 2 - b.y) * k } : { x: 800, y: 290 }; };

/* ---------- 공격 ---------- */
let acting = 0;
// 움직임이 끝나면 done을 한 번만 불러요. 창이 가려져 화면이 멈춰도 max초 뒤에는 다음으로 넘어가요
function act(max, f, done) {
  const id = ++acting, end = () => { if (id !== acting) return; acting++; clearTimeout(tm); count = goal; freeze = 0; slow = zoomTo = 1; dark = 0; burst = null; done?.(); }, tm = setTimeout(() => { jobs = []; tweens = []; gulp = ham = null; if (!goal) face = 'flat'; end(); }, max * 1000); f(end);
}
const share = (k, n, i) => Math.floor((i + 1) * k / n) - Math.floor(i * k / n); // 떨어질 조각 k개를 n번에 나눠요
const COLORS = c => { const u = shuffle([...new Set(c)]), o = [...u, ...shuffle(c)]; return i => o[i % o.length] || 0; }; // 맞힌 학생의 것이 색깔마다 먼저 한 번씩 날아가요
const A = {
  small(k, c, end) { for (let i = 0; i < 2; i++) at(i * .55, () => hitAt({ power: .12, stop: 4, drop: share(k, 2, i), c: c(i), note: i, word: i ? '' : SKIN.word.tap, at: [[.36, .55], [.4, .4]][i] })); at(1.5, () => { S('tick'); B.v += 1.6; B.tvx += 2; }); at(1.9, end); }, // 간지럽다는 듯 으쓱
  mid(k, c, end) { const n = 5; for (let i = 0; i < n; i++) at(i * .27, () => hitAt({ power: .3 + i * .06, stop: 5, drop: share(k, n, i), c: c(i), note: i * 2, word: i === n - 1 ? SKIN.word.mid : '' })); at(n * .27 + 1.1, end); },
  big(k, c, end) { // 연속 공격이 쏟아지다가 → 숨 고르기 → 마지막 한 방
    const n = 7, last = Math.ceil(k / 2); for (let i = 0; i < n; i++) at(i * .13, () => hitAt({ power: .2, stop: 2, drop: share(k - last, n, i), c: c(i), note: i, fly: .24, keep: true }));
    at(n * .13 + .42, () => { dark = 1; zoomTo = 1.07; S('raise'); look('panic', 1); hold = [...HOLD.panic]; });
    at(n * .13 + .95, () => hitAt({ power: 1, stop: 13, drop: last, c: c(n), at: [.4, .36], fly: .26, note: 0, word: SKIN.word.last }, (x, y) => { dark = 0; S('heavy'); burst = { x: x + 60, y, t: 0, d: 1.07, red: false }; zoom = 1.22; zoomTo = 1.13; slow = .22; B.pv += 1; B.lv += 2;
      jobs.push({ r: real + 1.07, f: () => { slow = 1; zoomTo = 1; splash(x, y, -.7, -.7, 26, 1.1); S('pop', 6); } }); }));
    at(n * .13 + 2.2, end);
  },
  eat(word, from, end) { // 틀린 답을 빼앗아 가며 으스대요
    look('win', 2.2); B.v += 1.2; gulp = { t: 0, txt: word, ...from }; tween(.75, k => { gulp.t = k; }, () => { gulp = null; S('steal'); count += 2; B.v += 2; B.tvy -= 4; trauma = .3; say(SKIN.word.steal, ...SKIN.stealAt, 120, { d: 1.1 }); }); at(2.1, end);
  },
};
// r: 맞힌 비율, k: 떨어질 조각 수, colors: 맞힌 학생의 색, eat: 악당이 빼앗는 틀린 답과 그것이 있던 곳
function strike({ r, k, colors, eat, from }, done) {
  const pos = eat && spotOf(from), c = COLORS(colors); goal = count - k + (eat ? 2 : 0); hold = [...HOLD[rest()]]; scene('hit');
  act(9, end => at(.4, () => { const fin = () => eat ? A.eat(eat, pos, end) : end(); colors.length ? A[r >= .85 ? 'big' : r >= .5 ? 'mid' : 'small'](k, c, fin) : fin(); }), done);
}
// 악당이 훔쳐 간 바른 답이 문제의 빈자리로 돌아와요
function give(txt, el, size, done) {
  const p = spotOf(el), [x, y] = toScreen(.46, .42), me = prize = { txt, x, y, X: p.x, Y: p.y, size, k: 0, z: .3 }; S('pop', 3); look('hit', .5);
  act(2.5, end => tween(.75, k => { me.k = k; me.z = lerp(.3, 1, out(k)); }, end), () => { if (prize !== me) return; prize = null; S('right', 2); done(); });
}

/* ---------- 뿅망치: 누를수록 커져요 ---------- */
let hamTo = .42;
function hammer() { scene('tap'); look('panic', 999); hamTo = .42; ham = { a: -.5, s: .3, y: 0, sq: 1, x: 0, hold: true }; S('raise'); B.v -= 2; }
function power(k, beep) { hamTo = .42 + k * .58; if (beep) { S('charge', k); B.tvx += 1.2; trauma = Math.max(trauma, .12 + k * .22); } }
function slam(full, k, done) { // 내려치기 5칸 → 멈춤 → 붉은 화면 → 납작. 덜 컸으면 튕겨 나와요
  goal = count - k; hold = [...HOLD.panic]; scene('hit'); look('panic', 9); ham.hold = false; const a0 = ham.a, s0 = ham.s;
  act(11, end => { if (full) dark = 1; zoomTo = .96; B.to = 1.08;
    tween(.4, t => { ham.a = lerp(a0, -1.5, out(t)); ham.s = lerp(s0, full ? 1 : .62, out(t)); ham.x = full ? 0 : out(t) * 270; }, () => at(.12, () => { S('swing'); tween(F(5), t => { ham.a = lerp(-1.5, full ? 0 : -.42, t * t); }, () => {
      dark = 0; zoomTo = 1; B.to = 1; S('squeak'); ham.sq = .55; B.h = B.vh = 0;
      const lift = () => tween(.45, t => { ham.a = -1.6 * back(t); ham.s = (full ? 1 : .62) * (1 - t * .4); ham.sq = lerp(.55, 1, back(t)); ham.y = -t * t * 700; }, () => { ham = null; });
      if (!full) { stop(7); trauma = .6; B.v -= 4; B.tvy += 4; look('hit', .9); knock(k, .5, .3, 0, 1); say('뿅', 420, 240, 170, { color: RED, d: .9 }); splash(B.x, B.y - 560, 0, -1, 16, .8); at(.3, lift); at(1.9, () => { S('tick'); B.v += 2; }); return at(2.4, end); }
      stop(15); trauma = 1; S('heavy'); face = 'flat'; faceEnd = now + 1e9; B.s = 1.5; B.v = 0; B.k = 260; B.c = 13; B.flash = calm ? 0 : .8;
      const x = B.x, y = B.y - 120; knock(count, .5, .5, 0, 1.35); burst = { x, y, t: 0, d: 1.25, red: true }; zoom = 1.25; zoomTo = 1.1; slow = .22; say('뿅!!', 800, 290, 360, { color: PAPER, d: 1.2, rot: -.14, edge: INK });
      splash(x - 240, y, -1, -.5, 34, 1.4); splash(x + 240, y, 1, -.5, 34, 1.4);
      jobs.push({ r: real + 1.25, f: () => { slow = 1; zoomTo = 1; S('pop', 6); lift(); for (let i = 0; i < 4; i++) at(.25 + i * .4, () => { splash(rnd(600, 1200), rnd(690, 800), 0, -1, 7, .7); S('pop', i); }); at(.5, () => S('dizzy')); for (let i = 0; i < 5; i++) at(i * .09, () => S('clack', .9 - i * .15));
        at(2.1, () => { S('boing'); loose = []; baby = { x: 440, y: 850, t: 0 }; splash(440, 820, -.5, -1, 14, .6); at(.5, () => say('두고 보자~!', 330, 570, 110, { d: 1.4, rot: -.05, color: RED })); at(.9, () => S('flee')); }); at(4.6, end); } });
    }); })); }, done);
}
function reset(n) {
  acting++; jobs = []; tweens = []; dents = []; baby = gulp = prize = burst = ham = null; spot = freeze = dark = trauma = poolN = 0; slow = zoom = zoomTo = 1; face = 'smug'; faceEnd = 0; B.grow = 1; worst = 0; scene('ask');
  Object.assign(B, { s: 1, v: 0, to: 1, k: 210, c: 9, lean: 0, lv: 0, push: 0, pv: 0, tx: 0, ty: 0, tvx: 0, tvy: 0, flash: 0, h: 0, vh: 0 }); count = shown = goal = n;
}

/* ---------- 매 순간 ---------- */
function step(rt) {
  rt = Math.min(rt, .05); real += rt; let dt = rt * slow; if (freeze > 0) { freeze -= rt; dt = 0; } now += dt;
  for (const j of jobs.filter(j => j.r ? j.r <= real : j.t <= now)) { const i = jobs.indexOf(j); if (i < 0) continue; jobs.splice(i, 1); j.f(); }
  for (const w of [...tweens]) { if (!tweens.includes(w)) continue; const k = clamp((now - w.t0) / w.d, 0, 1); w.f(k); if (k === 1) { tweens.splice(tweens.indexOf(w), 1); w.done?.(); } }
  for (let i = 0; i < 4; i++) { const h = dt / 4; B.v += (-(B.s - B.to) * B.k - B.v * B.c) * h; B.s = clamp(B.s + B.v * h, face === 'flat' ? .5 : .74, 1.6); B.lv += (-B.lean * 130 - B.lv * 6) * h; B.lean = clamp(B.lean + B.lv * h, -.2, .2); B.pv += (-B.push * 60 - B.pv * 9) * h; B.push = clamp(B.push + B.pv * h, -.12, .12);
    B.tvx += (-B.tx * 90 - B.tvx * 4.5) * h; B.tx = clamp(B.tx + B.tvx * h, -.12, .12); B.tvy += (-B.ty * 90 - B.tvy * 4.5) * h; B.ty = clamp(B.ty + B.tvy * h, -.12, .16); }
  if (B.h > 0 || B.vh > 0) { B.vh -= 2600 * dt; B.h += B.vh * dt; if (B.h <= 0) { if (B.vh < -260) { S('tick'); B.v -= .7; trauma = Math.max(trauma, .22); } B.h = B.vh = 0; } } // 튀어 올랐다가 쿵
  if (mode === 'hit' && face !== 'flat' && RANK.indexOf(rest()) > worst) { worst = RANK.indexOf(rest()); const [x, y] = toScreen(.5, .45); splash(x, y, 0, -1, 24, 1); S('clack', 1); } // 한 단계 더 망가지는 순간
  if (face !== 'flat') { B.grow += (lerp(.84, 1, clamp(count / 48, 0, 1.1)) - B.grow) * (1 - Math.exp(-dt * 3.5)); if (now > faceEnd) face = rest(); }
  { const g = SPOT[mode], e = 1 - Math.exp(-rt * 9); B.x = lerp(B.x, g[0], e); B.y = lerp(B.y, g[1], e); B.size = lerp(B.size, g[2], e); quiet = lerp(quiet, mode === 'hit' ? 0 : 1, e); }
  if (ham?.hold) { const e = 1 - Math.exp(-rt * 7); ham.s = lerp(ham.s, hamTo, e); ham.a = lerp(ham.a, -1.15 + Math.sin(real * 3) * .05, e); }
  if (real < talkEnd && !freeze) B.s += Math.sin(real * 26) * .0035;
  B.flash = Math.max(0, B.flash - rt * 11); dents = dents.filter(d => (d.t += dt) < 1.4);
  for (const d of drops) { d.t += dt; d.vy += 1700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.w * dt; } drops = drops.filter(d => d.t < d.life && d.y < 960);
  blots = blots.filter(b => (b.t += dt) < b.d); for (const s of strokes) if (s.k > .98) s.t += dt; strokes = strokes.filter(s => s.t < s.d); for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.t < p.d); booms = booms.filter(b => (b.t += rt) < b.d); zaps = zaps.filter(z => (z.t += rt) < z.d); words = words.filter(w => (w.t += rt) < w.d);
  for (const l of loose) { l.t += dt; if (l.t < 0) continue; l.vy += 2300 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.w * dt; const g = 872 - l.size * .27; if (l.y > g && l.vy > 0) { l.y = g; if (l.vy > 420) S('tick'); l.vy *= -.42; l.vx *= .72; l.w *= .5; if (Math.abs(l.vy) < 60) l.vy = 0; } } loose = loose.filter(l => l.t < 1.5);
  for (const p of pens) if (p.v) { p.gone += dt; p.v[1] += 2000 * dt; p.x += p.v[0] * dt; p.y += p.v[1] * dt; p.rot += p.w * dt; } pens = pens.filter(p => p.gone < .75);
  if (burst && (burst.t += rt) > burst.d) burst = null; if (baby) { baby.t += dt; if (baby.t > 3) baby = null; }
  shown += (count - shown) * (1 - Math.exp(-dt * 12)); { const t = String(Math.round(shown)), c = $('#num'); if (c && c.textContent !== t) c.textContent = t; stage.classList.toggle('boom', !!burst); }
  trauma = Math.max(0, trauma - rt * 1.5); zoom += (zoomTo - zoom) * (1 - Math.exp(-rt * 9)); const t2 = calm ? 0 : trauma * trauma; cam.x = Math.sin(real * 71) * 13 * t2; cam.y = Math.sin(real * 83) * 10 * t2; cam.z = calm ? 1 : zoom;
}
const dress = () => Promise.all(PENCILS.map((c, i) => new Promise((ok, no) => { const m = new Image(); m.onload = () => { IMG['shot-' + i] = m; ok(); }; m.onerror = () => no(Error('그림을 못 불러왔어요: ' + i)); m.src = shotArt(i); }))); // 학생이 쏘는 것
function dart(p) { // 앞머리가 맞은 자리에 닿게 그려요. 오른쪽을 보는 그림이에요
  if (p.x == null) return; const [w, h] = SKIN.dartSize.map(v => v * p.z); fx.save(); fx.translate(p.x, p.y); fx.rotate(p.rot + Math.PI); fx.globalAlpha = 1 - clamp((p.gone - .45) / .3, 0, 1); fx.drawImage(IMG['shot-' + p.c], SKIN.way === 'bolt' ? -w / 2 : -w * .92, -h / 2, w, h); fx.restore();
}
function type(g, txt, x, y, size, color, k = 1) { g.save(); g.translate(x, y); g.transform(1, -.1, -.14, 1, 0, 0); g.scale(k, k); g.font = `${size}px ${FONT}`; g.fillStyle = color; g.fillText(txt, 0, 0); g.restore(); }
function slab(g, x, y, w, h, color) { g.fillStyle = color; g.beginPath(); g.moveTo(x + h * .3, y - 6); g.lineTo(x + w, y - 18); g.lineTo(x + w - h * .3, y + h - 12); g.lineTo(x, y + h); g.fill(); }
const pose = () => ({ shiver: freeze > 0 && !calm ? Math.sin(real * 190) * .011 : face === 'panic' ? Math.sin(real * 60) * .0022 : 0, flat: face === 'flat', sc: B.s * (1 + Math.sin(real * 2.2) * .006), lean: B.lean + (freeze > 0 ? 0 : Math.sin(real * 1.3) * .006) }); // 멈춘 동안 악당만 부르르 떨어요
function body3() {
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const { shiver, flat, sc, lean } = pose();
  gl.uniform4f(U.box, B.x, B.y - B.h, B.size * B.grow * (flat ? 1.12 : 1), 0); gl.uniform4f(U.camv, cam.x, cam.y, cam.z, 0); gl.uniform4f(U.body, sc, flat ? 1 + (1 - sc) * .35 : 1 / Math.sqrt(Math.max(.4, sc)), flat ? 0 : lean, B.push + shiver); gl.uniform2f(U.tip, flat ? 0 : B.tx, flat ? 0 : B.ty); gl.uniform1f(U.t, real); gl.uniform1f(U.flash, B.flash);
  const h = new Float32Array(24), d2 = new Float32Array(12); dents.forEach((d, i) => { h.set([d.x, d.y, flat ? 0 : d.p, d.t], i * 4); d2.set([d.dx, d.dy], i * 2); }); gl.uniform4fv(U.hit, h); gl.uniform2fv(U.dir, d2);
  bind(gridB); gl.bindTexture(gl.TEXTURE_2D, TEX[face]); gl.drawArrays(gl.TRIANGLES, 0, grid.length / 5);
}
// WebGL을 못 쓰는 컴퓨터에서는 물결 없이 그림만 늘이고 줄여요
function body2() {
  const { shiver, flat, sc, lean } = pose(), z = B.size * B.grow * (flat ? 1.12 : 1); bg.save(); bg.translate(B.x + (B.push + shiver) * z, B.y - B.h); bg.transform(flat ? 1 : 1 / Math.sqrt(Math.max(.4, sc)), 0, flat ? 0 : -lean, sc, 0, 0); bg.drawImage(IMG[face], -z / 2, -z * GROUND, z, z);
  bg.restore();
}
function draw() {
  // 뒤: 종이와 붓자국
  flatT(bg); bg.fillStyle = SLATE; bg.fillRect(0, 0, W, H); world(bg); bg.drawImage(IMG.paper, -20, -11, W + 40, H + 22);
  flatT(bg); bg.globalAlpha = quiet; bg.fillStyle = SLATE; bg.fillRect(0, 0, W, H); bg.fillStyle = NIGHT; bg.fillRect(night[0], 0, W, night[1]); bg.globalAlpha = 1; // 글을 읽을 때는 종이를 덮어요
  if (!burst) { if (dark) { bg.fillStyle = 'rgba(10,10,12,.28)'; bg.fillRect(0, 0, W, H); }
  } else { // 맞는 순간: 배경이 통째로 붓자국으로
    flatT(bg); bg.fillStyle = burst.red ? RED : SKIN.flash; bg.fillRect(0, 0, W, H); const f = calm ? 0 : (burst.t * 12 | 0) % 3, z = 1.12 + out(clamp(burst.t / .18, 0, 1)) * .18; bg.save(); bg.translate(burst.x + cam.x, burst.y + cam.y); bg.scale(f === 1 ? -z : z, f === 2 ? -z : z); bg.drawImage(IMG.burst, -W * .85, -H * .95, W * 1.7, H * 1.9); bg.rotate(.35); bg.scale(-.72, -.8); bg.drawImage(IMG.burst, -W * .85, -H * .95, W * 1.7, H * 1.9); bg.restore();
  }
  world(bg); { const z = B.size * B.grow, w = z * (face === 'flat' ? .5 : .38) / (1 + B.h / 260); bg.fillStyle = 'rgba(20,26,40,.26)'; bg.beginPath(); bg.ellipse(B.x + B.push * z, B.y - z * .006, w, z * .026, 0, 0, TAU); bg.fill(); } // 바닥 그림자
  gl ? body3() : body2();
  // 앞: 쏜 것, 조각, 부스러기, 망치, 큰 글씨
  flatT(fx); fx.clearRect(0, 0, W, H); world(fx); fx.textAlign = 'center'; fx.textBaseline = 'middle';
  trails();
  for (const l of loose) { if (l.t < 0) continue; const [cx, cy] = cell[l.ch], k = 1 - clamp((l.t - 1.1) / .4, 0, 1); fx.save(); fx.translate(l.x, l.y); fx.rotate(l.a); fx.globalAlpha = k; fx.drawImage(atlas, cx, cy, 256, 256, -l.size / 2, -l.size / 2, l.size, l.size); fx.restore(); }
  pens.forEach(dart); blasts();
  for (const d of drops) { const k = 1 - (d.t / d.life) ** 3; fx.save(); fx.translate(d.x, d.y); fx.rotate(d.a); fx.fillStyle = d.color; if (d.ink) { fx.beginPath(); fx.arc(0, 0, d.r * k, 0, TAU); fx.fill(); } else fx.fillRect(-d.r * k, -d.r * k * .8, d.r * k * 2, d.r * k * 1.6); fx.restore(); }
  for (const b of blots) { const k = out(b.t / b.d); fx.save(); fx.translate(b.x, b.y); fx.rotate(b.r); fx.strokeStyle = PAPER; fx.lineCap = 'round'; fx.lineWidth = 15 * (1 - k) + 2; fx.beginPath(); for (let i = 0; i < 8; i++) { const c = Math.cos(i * TAU / 8), n = Math.sin(i * TAU / 8); fx.moveTo(c * b.size * (.35 + k * .5), n * b.size * (.35 + k * .5)); fx.lineTo(c * b.size * (.6 + k * .55), n * b.size * (.6 + k * .55)); } fx.stroke(); fx.restore(); } // 맞은 자리에서 번쩍
  if (prize) { const k = prize.k, e = k * k * (3 - 2 * k), x = lerp(prize.x, prize.X, e), y = lerp(prize.y, prize.Y, e) - Math.sin(k * Math.PI) * 120; fx.save(); fx.translate(x, y); fx.scale(prize.z, prize.z); fx.font = `900 ${prize.size}px ${TEXT}`; fx.lineJoin = 'round'; fx.lineWidth = prize.size * .14; fx.strokeStyle = NIGHT; fx.strokeText(prize.txt, 0, 0); fx.fillStyle = '#F9D684'; fx.fillText(prize.txt, 0, 0); fx.restore(); }
  if (gulp) { const k = gulp.t, [mx, my] = toScreen(...SKIN.hand), e = k * k; const q = lerp(1, .15, e); fx.save(); fx.translate(lerp(gulp.x, mx, e), lerp(gulp.y, my, e) - Math.sin(k * Math.PI) * 60); fx.scale(q, q); fx.font = `900 ${Math.min(150, 1300 / gulp.txt.length)}px ${TEXT}`; fx.fillStyle = RED; fx.fillText(gulp.txt, 0, 0); fx.restore(); }
  if (ham) { fx.save(); fx.translate(B.x - 640 + ham.x, B.y - 60 + ham.y); fx.rotate(ham.a + Math.PI / 2); fx.scale(ham.s, ham.s); fx.translate(0, -640); fx.scale(ham.sq, 1); fx.drawImage(IMG.mallet, -420, -60, 840, 840); fx.restore(); }
  if (baby) { const t = Math.max(0, baby.t - .9), x = baby.x - out(clamp(baby.t / .5, 0, 1)) * 230 - t * t * 520, hop = Math.abs(Math.sin(baby.t * 11)) * (t > 0 ? 46 : 14) + Math.sin(clamp(baby.t / .5, 0, 1) * Math.PI) * 100, s = 250 * back(clamp(baby.t / .3, 0, 1)), q = 1 + Math.sin(baby.t * 22) * .12; fx.save(); fx.translate(x, baby.y - hop); fx.rotate(t > 0 ? -.16 : 0); fx.scale(1 / q, q); fx.drawImage(IMG.panic, -s / 2, -s * GROUND, s, s); fx.restore(); }
  for (const w of words) { const k = w.t < .1 ? lerp(1.7, 1, out(w.t / .1)) : 1, g = clamp((w.t / w.d - .75) / .25, 0, 1); fx.save(); fx.globalAlpha = 1 - g; fx.translate(w.x, w.y - g * 20); fx.rotate(w.rot); fx.transform(1, 0, -.16, 1, 0, 0); fx.scale(k, k); fx.font = `${w.size}px ${FONT}`; fx.lineJoin = 'round'; fx.lineWidth = w.size * .16; fx.strokeStyle = w.edge || PAPER; fx.strokeText(w.txt, 0, 0); fx.fillStyle = w.color; fx.fillText(w.txt, 0, 0); fx.restore(); }
}

/* ---------- 시작 ---------- */
function fit() { const r = stage.getBoundingClientRect(), w = Math.max(320, Math.min(1920, Math.round(r.width * Math.min(devicePixelRatio, 1.5)))); for (const c of [bg.canvas, fx.canvas, cv]) { c.width = w; c.height = Math.round(w * 9 / 16); } }
let last = 0; function loop(t) { requestAnimationFrame(loop); step(Math.max(0, (t - last) / 1000)); last = t; draw(); }
const ART = [...FACES, 'mallet', 'burst', 'paper'];
const ready = (async () => {
  await dress();
  await Promise.all(ART.map(k => new Promise((ok, no) => { const i = IMG[k] = new Image(); i.onload = ok; i.onerror = () => no(Error('그림을 못 불러왔어요: ' + k)); i.src = `img/${FACES.includes(k) ? 'boss-' : ''}${k}.webp`; })));
  await Promise.race([document.fonts.load(`60px 'Black Han Sans'`, CH.join('') + '뿅두고보자~!' + SKIN.word.tap + SKIN.word.last + SKIN.word.mid + SKIN.word.steal), new Promise(r => setTimeout(r, 3000))]).catch(() => { });
  glyphs(); try { if (gl) setup(); } catch (e) { console.warn(e); gl = null; } // 파일로 바로 열면 WebGL이 그림을 못 써요
  if (!gl) cv.hidden = true; else cv.addEventListener('webglcontextlost', () => { gl = null; cv.hidden = true; });
  { const c = document.createElement('canvas'); c.width = IMG.paper.naturalWidth; c.height = IMG.paper.naturalHeight; const x = c.getContext('2d'); x.drawImage(IMG.paper, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#B4C0CC'; x.fillRect(0, 0, c.width, c.height); IMG.paper = c; } // 공격할 때 눈부시지 않게 종이를 회청색으로
  fit(); addEventListener('resize', fit); requestAnimationFrame(t => { last = t; loop(t); });
})();
return { ready, scene, stand(x, y, size) { SPOT.grid = [x, y, size]; }, snap() { [B.x, B.y, B.size] = SPOT[mode]; }, taunt() { look('smug', 2); B.v += 2.4; B.tvx += 3; }, flinch() { look('panic', .9); }, reset, strike, give, hammer, power, slam, talk(ms) { talkEnd = real + ms / 1000; }, get count() { return goal; } };
})();
