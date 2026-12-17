// 학생 화면
const app = $('#app');
let code = (new URLSearchParams(location.search).get('c') || '').replace(/\D/g, '').slice(0, 6);
let conn, lastPong = 0, retryT, timeT, tries = 0, why = '', color = 0, view = null, key = '';
const send = m => { if (!conn?.open) return false; conn.send(m); return true; };
const show = (html, cls = '') => { app.className = cls; app.innerHTML = html; };
// 왼쪽은 문제, 오른쪽은 누르는 곳. 작은 점은 내 색이에요
const two = (l, r, cls = '', over = '') => show(`<section class="l">${l}</section><section class="r">${r}</section>${over}`, cls);
const label = t => `<p class="g"><i class="me"></i>${esc(t)}</p>`;
const tell = (h, p, more = '') => two(`<h1>${h}</h1>`, `<p class="g">${p}</p>${more}`);
const ID = (() => {
  let i = sessionStorage.getItem('monster.id');
  if (!i) { i = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('monster.id', i); }
  return i;
})();

// 태블릿에서는 글자와 단추를 화면에 맞춰 키워요. 글자판이 올라와 높이만 줄었을 때는 그대로 둬요
let fw = 0, fh = 0;
function fitScreen() {
  const w = innerWidth, h = innerHeight; if (w === fw && h <= fh) return; fw = w; fh = h;
  const px = Math.min(w, h) < 560 ? 16 : w > h ? Math.min(w * .022, h * .037) : Math.min(w * .033, h * .026);
  document.documentElement.style.fontSize = Math.max(1, Math.min(2.8, px / 16)) * 100 + '%';
}
addEventListener('resize', fitScreen); fitScreen();

/* ---------- 접속 ---------- */
// 먼저 Firebase를 거쳐 들어가 보고, 안 되면 기기끼리 바로 이어 봐요
let link = null, direct1st = false; // direct1st: 저장소 길로는 들어갔는데 선생님이 대답이 없어서, 이번에는 바로 이어 봐요
function leave() { const l = link; link = null; conn = null; clearTimeout(retryT); l?.stop.forEach(f => { try { f(); } catch { } }); }
function connect() {
  leave(); const L = link = { stop: [] }, live = () => link === L;
  const again = w => { if (!live()) return; leave(); why = w || ''; tries++; offline(); retryT = setTimeout(connect, 2500); };
  const use = c => {
    if (!live()) return c.close();
    conn = c; tries = 0; why = ''; lastPong = Date.now(); document.body.classList.remove('off');
    let heard = false; c.on('data', m => { if (live()) { heard = true; lastPong = Date.now(); onMsg(m); } });
    if (c.relay) { const w = setTimeout(() => { if (live() && !heard) { direct1st = true; connect(); } }, 7000); L.stop.push(() => clearTimeout(w)); }
    c.on('close', () => again()); c.start?.(); c.send({ t: 'hello', g: GAME, id: ID });
  };
  if (direct1st) { direct1st = false; return direct(L, live, again, use); }
  let late = false; const t = setTimeout(() => { late = true; direct(L, live, again, use); }, 9000);
  L.stop.push(() => clearTimeout(t));
  Relay.join(code).then(c => { clearTimeout(t); if (late || !live()) return c.close(); L.stop.push(() => c.close()); use(c); },
    () => { clearTimeout(t); if (!late && live()) direct(L, live, again, use); });
}
function direct(L, live, again, use) {
  const p = new Peer(NET); let met = false, bad = '';
  const giveUp = setTimeout(() => again(met ? 'blocked' : 'net'), 12000);
  L.stop.push(() => { clearTimeout(giveUp); p.destroy(); });
  p.on('open', () => {
    if (met || !live()) return; met = true;
    const c = p.connect(PEER_PREFIX + code, { serialization: 'json', reliable: true });
    c.on('open', () => { clearTimeout(giveUp); use(c); });
    c.on('error', () => { if (!conn) bad = 'blocked'; });
    c.on('close', () => again(bad));
  });
  p.on('error', e => { if (conn?.open && e.type === 'network') return; again({ 'peer-unavailable': 'room', webrtc: 'blocked' }[e.type] || bad || 'net'); });
}
setInterval(() => { if (!conn?.open) return; send({ t: 'ping' }); if (Date.now() - lastPong > 12000) connect(); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && link && code.length === 6) conn?.open ? send({ t: 'ping' }) : connect(); });
const WHY = { // 왜 못 들어가는지. 계속 다시 해 보면서 보여 줘요
  room: ['이 번호의 방이 없어요', '큰 화면에 지금 나온 방 번호와 같은지 봐요.'],
  blocked: ['방은 찾았는데 길이 막혔어요', '이 와이파이가 기기끼리 연결하는 것을 막고 있어요. 선생님께 알려 주세요.'],
  net: ['인터넷에 연결이 안 돼요', '와이파이가 켜져 있는지 봐요.'],
};
function offline() {
  if (view) return document.body.classList.add('off'); // 놀이 중에는 화면을 그대로 두고 알려만 줘요
  const [a, b2] = tries && WHY[why] || ['방을 찾고 있어요', '잠깐만 기다려 주세요.'];
  tell(a, b2, (tries ? `<p class="sub">지금 찾는 방 번호 <b class="num">${code}</b></p><button class="btn">방 번호 다시 쓰기</button>` : ''));
  const b = $('.btn'); if (b) b.onclick = () => { leave(); askCode(); };
}
function askCode() {
  two('<h1 class="logo">과학 파괴<br> 몬스터</h1>', '<form><label class="g" for="c">큰 화면에 있는 방 번호를 써요</label><div class="write"><input id="c" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn" disabled>들어가기</button></div></form>', 'door');
  const i = $('#c'); i.oninput = () => { i.value = i.value.replace(/\D/g, ''); $('.btn').disabled = i.value.length !== 6; };
  $('form').onsubmit = e => { e.preventDefault(); if (i.value.length !== 6) return; code = i.value; history.replaceState(null, '', '?c=' + code); tries = 0; offline(); connect(); };
}
function onMsg(m) {
  if (m.t === 'full') { leave(); tell('자리가 꽉 찼어요', '이 방에는 40명까지 들어올 수 있어요.'); }
  else if (m.t === 'me' && m.g !== GAME) { leave(); tell('다른 놀이의 방이에요', '큰 화면에 있는 방 번호가 맞는지 봐요.', '<button class="btn">방 번호 다시 쓰기</button>'); $('.btn').onclick = askCode; }
  else if (m.t === 'me') { color = PENCILS[m.color] ? +m.color : 0; document.body.style.setProperty('--c', PENCILS[color]); }
  else if (m.t === 'power') grow(m.k);
  else if (m.t === 'view') draw(m.view);
}

/* ---------- 화면 ---------- */
function draw(v) {
  timer(v);
  const k = JSON.stringify([v.v, v.n, v.id, v.msg, v.s, v.kind, v.win, v.ch, v.x]);
  if (k === key) return; // 다시 연결됐을 때 풀던 문제가 처음으로 돌아가지 않게
  key = k; view = v; scrollTo(0, 0);
  const go = v.fire && armed; armed = false;
  if (go) fire(v.msg);
  else if (v.v === 'wait') rest(v.msg, v.msg === '곧 시작해요' ? `내 자석은 ${COLOR_NAMES[color]}색이에요` : '');
  else if (v.v === 'done') v.kind === 'ask' ? done(v.s, v.n) : rest('골랐어요', '큰 화면을 봐요');
  else if (v.v === 'q') question(v);
  else if (v.v === 'pick') pick(v);
  else if (v.v === 'judge') judge(v);
  else if (v.v === 'tap') tapping(v);
  else if (v.v === 'end') v.ch ? gift(v.ch) : rest(v.win ? '물리쳤어요!' : '강철 폭군이 버텼어요', v.win ? '참 잘했어요' : '다음에는 꼭 잡아요');
}
function timer(v) {
  clearInterval(timeT); const b = document.body; b.classList.toggle('timed', !!v.ms); if (!v.ms) return;
  const end = Date.now() + v.ms, all = v.ms, f = () => b.style.setProperty('--k', Math.max(0, (end - Date.now()) / all));
  f(); timeT = setInterval(f, 250);
}
// 내 자석이 화면 아래에 꽂혀 있는 화면. 장전하면 올라오고, 선생님이 공격하면 위로 날아가요
const bay = (a, b, cls = '', more = '') => { timer({}); two(`${label('내 자석')}<h1>${esc(a)}</h1><p class="sub" id="sub">${esc(b)}</p>`, `<svg class="arrow" viewBox="0 0 40 60" aria-hidden="true"><path d="M5 26 20 9l15 17M5 50l15-17 15 17"/></svg>${magnet(color, 'mine')}`, 'bay ' + cls, more); };
const rest = (a, b = '') => bay(a, b);
let armed = false, loadedN = 0; // armed: 맞혀서 이번 공격에 내 자석이 날아가요
const READY = ['장전 완료!', '선생님이 공격하면 날아가요'];
function done(s, n) {
  armed = !!s;
  if (!s) return bay('다음 문제에서 또 도전해요', '바른 말은 큰 화면에서 같이 봐요');
  if (loadedN === n) return bay(...READY, 'loaded');
  // 답은 이미 보냈어요. 장전은 기다리는 동안 하는 손놀이라서 안 해도 공격에 들어가요
  bay(s === 1 ? '정답!' : '고쳤어요!', '자석을 위로 밀어서 장전해요', 'ready', '<button class="pull" id="pull" aria-label="자석 장전하기"></button>');
  const b = $('#pull'), p = $('.mine'); let y0 = null, d = 0;
  const move = v => { d = v; p.style.setProperty('--d', d + 'px'); };
  const lock = () => {
    if (!b.isConnected) return; loadedN = n; b.remove(); p.style.removeProperty('--d');
    app.className = 'bay loaded'; $('h1', app).textContent = READY[0]; $('#sub').textContent = READY[1]; navigator.vibrate?.([20, 40, 60]);
  };
  b.onpointerdown = e => { y0 = e.clientY; b.setPointerCapture(e.pointerId); app.classList.add('drag'); };
  b.onpointermove = e => { if (y0 !== null) move(Math.max(-innerHeight * .34, Math.min(20, e.clientY - y0))); };
  b.onpointerup = b.onpointercancel = () => { if (y0 === null) return; y0 = null; app.classList.remove('drag'); d < -60 ? lock() : move(0); };
  b.onclick = e => { if (!e.detail) lock(); }; // 키보드나 화면 읽기 기능으로 누를 때
}
const fire = t => { bay('발사!', t, 'loaded'); void app.offsetWidth; app.classList.add('fire'); navigator.vibrate?.(80); };
const note = t => { const n = $('#note'); n.textContent = t; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); };

const longest = a => Math.max(...a.map(t => t.length));
// 문장 글자 크기는 가장 긴 어절에 맞춰요
const sent = (s, html) => `<p class="sent" style="--w:${longest(s.split(' '))}">${html}</p>`;
// 누르는 칸. 다섯 개부터는 두 줄로, 문장처럼 긴 것은 작은 글자로
const opts = a => { const n = longest(a); return `<div class="opts${a.length > 4 ? ' many' : ''}${n > 11 ? ' long' : ''}" style="--n:${n};--rows:${Math.ceil(a.length / (a.length > 4 ? 2 : 1))}">${a.map(t => `<button class="opt">${esc(t)}</button>`).join('')}</div>`; };
const NOTE = '<p id="note" role="status"></p>';

/* ---------- 문제 ---------- */
function question(v) {
  const q = byId(v.id); if (!q) return rest('화면을 새로 고쳐 주세요', '새 문제가 들어왔어요');
  const L = +q.id[0], ws = words(q); let miss = 0;     // 한 번 틀리면 힌트, 두 번 틀리면 이번 공격은 쉬어요
  const live = () => view === v;                       // 시간이 끝나 화면이 바뀌었으면 아무것도 안 해요
  const fin = s => { if (!live()) return; if (!send({ t: 'ans', n: v.n, s })) { key = ''; return; } key = ''; done(s, v.n); };
  function choose(found) {
    two(label('문제') + sent(q.s, mark(q, q.w, 'mark')), `<p class="g">${found ? '찾았어요! 바르게 고친 말을 골라요' : '노란 말이 틀렸어요. 바른 말을 골라요'}</p>${opts(shuffle([q.r, ...q.o]))}${NOTE}`);
    if (miss) note(q.hint);
    const all = $$('.opt'), stop = () => all.forEach(x => x.disabled = true);
    all.forEach(b => b.onclick = () => {
      if (b.textContent === q.r) { stop(); b.classList.add('ok'); return setTimeout(() => fin(miss ? .6 : 1), 450); }
      b.disabled = true; b.classList.add('no'); if (miss++) { stop(); setTimeout(() => fin(0), 600); } else note('아직 아니에요. 한 번 더!\n' + q.hint);
    });
  }
  if (L === 1) return choose();
  two(label('문제') + sent(q.s, esc(q.s)), `<p class="g">틀린 말을 찾아 눌러요</p>${opts(ws.map(w => w.t))}${NOTE}`);
  const bs = $$('.opt'), lit = () => bs.forEach((x, j) => { x.disabled = true; if (ws[j].hit) x.classList.add('hit'); });
  bs.forEach((b, i) => b.onclick = () => {
    if (ws[i].hit) { lit(); return setTimeout(() => live() && choose(true), 400); }
    b.disabled = true; b.classList.add('no');
    if (!miss) { miss = 1; note(`'${ws[i].t.replace(/[.,!?]+$/, '')}' 이 말은 그대로 두고 고쳐요.\n${q.hint}`); } // 곳을 못 찾아도 고칠 기회는 남아요
    else { lit(); note('틀린 말은 여기예요. 이제 고쳐 봐요'); setTimeout(() => live() && choose(), 1500); }
  });
}

/* ---------- 필살기 ---------- */
function pick(v) {
  two(label('필살기') + '<h1>선생님을<br>맞혀 봐요</h1><p class="sub end">가장 많이 고른 것이 날아가요.</p>', `<p class="g">선생님이 헷갈릴 틀린 과학을 골라요</p>${opts(v.cands.map(c => c.s))}`);
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'pick', n: v.n, i })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}
function judge(v) {
  const q = byId(v.id); if (!q) return rest('큰 화면을 봐요');
  two(label('선생님이 고친 말') + sent(put(q, v.x), mark(q, v.x, 'mark')), `<p class="g">노란 말, 바르게 고쳤을까요?</p>${opts(['맞았어요', '틀렸어요'])}`);
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'judge', n: v.n, ok: i === 0 })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}

/* ---------- 뿅망치: 마구 누르기 ---------- */
let tapN = 0, tapC = 0, tapT, big = 0;
// 반 전체가 키운 만큼. 선생님 화면이 알려 줘요
function grow(k) {
  big = k; const now = Math.min(3, Math.floor(k * 3) + 1), t = $('#stage3'); if (!t) return;
  $$('.bar i').forEach((b, i) => b.style.setProperty('--k', Math.max(0, Math.min(1, k * 3 - i))));
  app.style.setProperty('--s2', .55 + k * .45); t.textContent = now;
}
function tapping(v) {
  if (tapN !== v.n) { tapN = v.n; tapC = 0; big = 0; }
  const end = Date.now() + (v.ms || 0), left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  two(`${label('뿅망치')}<h1>망치를<br>두드려요</h1><div class="bar" aria-hidden="true"><i></i><i></i><i></i></div><p class="sub end" aria-live="off">지금 <span id="stage3">1</span>단계, <span id="secs">${left()}</span>초 남았어요</p>`, '<img class="ham" src="img/hammer.webp" alt="">', 'tapping', '<button class="pull" id="tap" aria-label="망치 두드리기"></button>');
  const b = $('#tap'), hit = () => { if (view !== v) return; tapC++; app.classList.toggle('a', tapC % 2); app.classList.toggle('b', !(tapC % 2)); navigator.vibrate?.(12); };
  b.onpointerdown = e => { e.preventDefault(); hit(); }; // 여러 손가락으로 눌러도 다 세요
  b.onkeydown = e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hit(); } };
  grow(big); clearInterval(tapT); let sent = 0;
  tapT = setInterval(() => { if (view !== v) return clearInterval(tapT); $('#secs').textContent = left(); if (tapC !== sent && send({ t: 'tap', n: v.n, c: tapC })) sent = tapC; }, conn?.relay ? 350 : 150);
}
const gift = ch => { timer({}); two(`${label('내가 되찾은 과학')}<h1>물리쳤어요!</h1><p class="sub">참 잘했어요</p>`, `<div class="gift" style="--n:${ch.length}">${esc(ch)}</div>`, 'prize'); };

addEventListener('pagehide', leave);
addEventListener('pageshow', e => { if (e.persisted && code.length === 6) connect(); });
keepAwake(); if (code.length === 6) { offline(); connect(); } else askCode();
