// 선생님 화면: 방 열기, 한 판 진행
const ROUNDS = 8;     // 한 판에 나오는 문제 수
const START = 48;     // 강철 폭군이 처음에 달고 있는 부품 수
const HIT = 5;        // 모두 맞혔을 때 떨어지는 부품 수
const KEEP = 3;       // 뿅망치로 뗄 부품은 이만큼 남겨요
const EVERY = 4;      // 문제를 이만큼 풀 때마다 필살기가 나와요
const PICK_SEC = 15, FIX_SEC = 15, JUDGE_SEC = 12, MAX_KIDS = 40;
const TAP_SEC = 20;   // 뿅망치 키우는 시간
const RATE = { 1: 4, 2: 5, 3: 5 }; // 한 명이 1초에 이만큼까지만 세요. 몇 명이 하든, 아주 빨리 두드려도 비슷하게 걸려요
const taps = n => Math.max(11, Math.min(15, 10 + n * .25)) * RATE[level]; // 망치를 다 키우려면 한 명이 눌러야 하는 횟수. 남은 것이 적을수록 쉬워요

const root = $('#root'), dlg = $('#dlg'), qs = new URLSearchParams(location.search);
const newCode = () => String(100000 + Math.random() * 900000 | 0);
// 다시 열어도 같은 방 번호를 써요. 아이들이 들고 있는 QR과 번호가 계속 맞아요
let code = /^#\d{6}$/.test(location.hash) ? location.hash.slice(1) : String(load('science-monster.code', '')), busy = 0, blocked = 0;
if (!/^\d{6}$/.test(code)) code = newCode();
let level = load('science-monster.level', 2), off = load('science-monster.off', []), used = [];
let players = [], guests = new Set(), peer = null, netOK = false, viaOK = false, viaCode = '', stepNo = 0, G = null, tickT, next = null, lock = 0;
const keepCode = () => { store('science-monster.code', code); history.replaceState(null, '', location.search + '#' + code); }; keepCode();
const GIFTS = ['빛', '힘', '물', '불', '달', '해', '별', '싹', '씨앗', '바람', '소리', '자석', '공기', '지구', '구름', '얼음'];
const on = p => p.bot || !!p.conn?.open, here = () => players.filter(on);

/* ---------- 접속 ---------- */
function openPeer() {
  const p = peer = new Peer(PEER_PREFIX + code, NET);
  p.on('open', () => { netOK = true; busy = 0; netLabel(); openRelay(); });
  p.on('connection', guest);
  p.on('disconnected', () => {
    netOK = false; netLabel();
    setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 2000);
  });
  p.on('error', e => {
    if (['peer-unavailable', 'webrtc'].includes(e.type)) return;
    if (e.type === 'unavailable-id' && ++busy > 5 && !G && !players.some(p => !p.bot)) { busy = 0; code = newCode(); keepCode(); lobby(); } // 같은 방이 다른 창에 열려 있으면 새 번호로
    netOK = false; netLabel(e.type === 'unavailable-id' ? '방을 다시 여는 중이에요. 같은 방이 다른 창에 열려 있으면 닫아 주세요.' : '');
    if (e.type === 'unavailable-id' || p.destroyed) setTimeout(() => { if (p === peer) { try { p.destroy(); } catch { } openPeer(); } }, 3000);
  });
}
// 와이파이가 막혀도 들어올 수 있는 길도 함께 열어요. 방 번호가 정해진 다음 한 번만
function openRelay() {
  if (viaCode === code) return; viaCode = code; const mine = code;
  Relay.host(code, guest, ok => { if (mine === code) { viaOK = ok; netLabel(); } }).catch(e => { console.warn('Firebase 길을 열지 못했어요:', e.code || e.message); if (viaCode !== mine) return; viaCode = '';
    if (/permission/i.test(e.code || e.message) && !G && !players.some(p => !p.bot)) { code = newCode(); keepCode(); lobby(); peer.destroy(); openPeer(); } }); // 이 번호를 다른 곳에서 쓰고 있으면 새 번호로
}
setTimeout(() => { if (!netOK && !busy) openRelay(); }, 9000);
function netLabel(t) { const n = $('#net'); if (n) n.textContent = viaOK ? '' : t || (!netOK ? '인터넷에 연결하는 중이에요.' : blocked ? '들어오려다 막힌 기기가 있어요. 이 와이파이가 기기끼리 연결하는 것을 막는 것 같아요.' : ''); }
function drop(c) { guests.delete(c); const p = players.find(p => p.conn === c); if (p) p.conn = null; roster(); }
function guest(c) {
  let id = null; c.seen = Date.now();
  setTimeout(() => { if (!c.open && !id) { blocked++; netLabel(); setTimeout(() => { blocked = Math.max(0, blocked - 1); netLabel(); }, 20000); } }, 11000);
  c.on('open', () => { if (guests.size > MAX_KIDS) return c.close(); guests.add(c); });
  c.on('data', m => {
    c.seen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return c.send({ t: 'pong' });
    if (m.t === 'hello') {
      if (m.g !== GAME) return c.close();
      if (id || typeof m.id !== 'string' || !/^[0-9a-f]{24}$/.test(m.id)) return;
      let p = players.find(p => p.id === m.id);
      if (!p) {
        if (here().filter(x => !x.bot).length >= MAX_KIDS) return c.send({ t: 'full' });
        p = addPlayer({ id: m.id }); Sound.fx('join');
      }
      id = m.id;
      if (p.conn && p.conn !== c) { const old = p.conn; p.conn = null; old.close(); }
      p.conn = c; blocked = 0; netLabel(); guests.delete(c); c.send({ t: 'me', g: GAME, color: p.color }); push(p); roster();
      return;
    }
    const p = players.find(p => p.id === id);
    if (p && p.conn === c) onAnswer(p, m);
  });
  c.on('close', () => drop(c)); c.on('error', () => drop(c));
}
setInterval(() => {
  for (const c of [...guests, ...players.map(p => p.conn)]) if (c && Date.now() - c.seen > 15000) { drop(c); c.close(); }
}, 4000);
function addPlayer(p) {
  const n = PENCILS.map((_, i) => players.filter(x => x.color === i).length);
  p.color = n.indexOf(Math.min(...n)); p.ans = null; p.view = waitView(); players.push(p); return p;
}
const waitView = () => G ? (G.view ? { ...G.view } : { v: 'wait', msg: '큰 화면을 봐요' }) : { v: 'wait', msg: '곧 시작해요' };

// 학생에게 보여 줄 화면. 끊겼다 돌아와도 같은 화면이 다시 가요
function setAll(v) { if (G) G.view = v; players.forEach(p => { p.ans = null; p.view = { ...v }; push(p); }); }
function push(p) {
  const v = p.view; if (p.bot) return bot(p, v);
  if (p.conn?.open) p.conn.send({ t: 'view', view: v.end ? { ...v, ms: Math.max(1, v.end - Date.now()) } : v });
}
function onAnswer(p, m) {
  if (m.t === 'tap') return onTap(p, m);
  if (!G || !G.open || m.n !== stepNo || p.ans != null) return;
  if (m.t === 'ans' && G.phase === 'ask') p.ans = [0, .6, 1].includes(m.s) ? m.s : 0;
  else if (m.t === 'pick' && G.phase === 'pick' && Number.isInteger(m.i) && m.i >= 0 && m.i < G.cands.length) p.ans = m.i;
  else if (m.t === 'judge' && G.phase === 'judge') p.ans = m.ok ? 1 : 0;
  else return;
  p.view = { v: 'done', kind: G.phase, s: p.ans, n: stepNo }; Sound.fx('ready'); roster();
}

/* 연습 친구: 선생님 혼자 미리 해 볼 때 */
function bot(p, v) {
  clearTimeout(p.tm); const n = stepNo;
  const say = (m, a, b) => { p.tm = setTimeout(() => onAnswer(p, { ...m, n }), a + Math.random() * b); };
  if (v.v === 'q') say({ t: 'ans', s: Math.random() < .62 ? 1 : Math.random() < .7 ? .6 : 0 }, 2500, 7000);
  if (v.v === 'pick') say({ t: 'pick', i: Math.random() * G.cands.length | 0 }, 1200, 4000);
  if (v.v === 'tap') { const f = () => { if (stepNo !== n || G?.phase !== 'tap') return; onTap(p, { n, c: (p.c = (p.c || 0) + 1) }); p.tm = setTimeout(f, 110 + Math.random() * 170); }; p.c = 0; p.tm = setTimeout(f, 300 + Math.random() * 600); }
  if (v.v === 'judge') say({ t: 'judge', ok: Math.random() < .7 ? G.ok : !G.ok }, 900, 2500);
}
function toggleBots() {
  if (players.some(p => p.bot)) { players.forEach(p => clearTimeout(p.tm)); players = players.filter(p => !p.bot); }
  else for (let i = 0; i < 12; i++) addPlayer({ bot: true, id: 'b' + i });
  roster();
}

/* ---------- 화면 조각 ---------- */
const tools = () => `<div class="tools"><button id="snd">${Sound.mute ? '소리 켜기' : '소리 끄기'}</button><button id="full">크게 보기</button>${G ? '<button id="quit">처음으로</button>' : ''}</div><p id="net" role="status"></p>`;
function wire() {
  $('#snd').onclick = e => { Sound.mute = !Sound.mute; e.target.textContent = Sound.mute ? '소리 켜기' : '소리 끄기'; };
  $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  if ($('#quit')) $('#quit').onclick = () => { if (G.phase === 'end' || confirm('이 판을 그만하고 처음으로 갈까요? 학생들은 그대로 남아 있어요.')) lobby(); };
  netLabel();
}
// 글자를 자리에 꽉 차게. max에서 시작해 높이 h(화면 너비의 %)에 들어갈 때까지 줄여요
function fitText(el, max, h) {
  const k = $('#stage').clientWidth / 100, t = el.firstElementChild; let f = max;
  do { el.style.fontSize = f + 'cqw'; f -= .2; } while (f > 2.4 && (t.offsetHeight > h * k || t.scrollWidth > el.clientWidth + 1));
}
const say = s => { Monster.talk(900 + s.length * 130); Sound.say(s); };
// 한 장면: 왼쪽에 문장, 오른쪽에 세상 그림과 설명, 맨 아래 한 줄에 안내와 단추. picks가 있으면 선생님이 누를 답이 나와요
// pic: 그림이 있는 문제, cap: 그림 아래 설명. 그림이 없는 문제는 문장을 화면 가득, 설명은 문장 아래에
function page(m, { lead = '', text = '', html, why = '', pic, cap = '', btn, fn, picks = [] }) {
  const has = !!pic?.pic; if (!has && cap && !picks.length) why = `<p class="hint">${esc(cap)}</p>`;
  const v = root.dataset.v = m === 'tap' ? 'tap' : picks.length ? 'pick' : why ? 'two' : 'one', t = $('#sent'); root.dataset.pic = has ? 'yes' : 'no';
  Monster.scene(m); $('#msg').textContent = lead; $('#rest').textContent = `남은 부품 ${Monster.count}개`;
  $('#pic').innerHTML = has ? `<img src="${scenePic(pic, 'a')}" alt=""><img src="${scenePic(pic, 'b')}" alt="">` : ''; $('#pic').className = ''; $('#cap').textContent = has && v !== 'pick' ? cap : '';
  t.innerHTML = `<span>${html ?? esc(text)}</span>`; has ? fitText(t, 6, v === 'pick' ? 30.5 : 41.5) : fitText(t, { tap: 4.6, one: 9, two: 7.4, pick: 7.4 }[v], { tap: 10.4, one: 39, two: 24, pick: 24 }[v]);
  $('#why').innerHTML = why; $('#picks').innerHTML = picks.map(x => `<button>${esc(x)}</button>`).join('');
  const wide = Math.max(...picks.map(x => x.length)); $('#picks').style.fontSize = Math.max(2.4, Math.min(wide > 8 ? 3.7 : 4.3, (91 / picks.length - 4) / wide * (wide > 8 ? 1.45 : 1))) + 'cqw';
  next = fn || null; lock = Date.now() + 350; if (G) G.free = false;
  $('#act').innerHTML = btn ? `<p id="cnt" role="status"></p><div id="more"></div><button class="text" id="skip" hidden>그만 기다리기</button><button class="go" id="go" data-t="${btn}">${btn}</button>` : '';
  if (btn) { $('#go').onclick = go; $('#skip').onclick = skipWait; } roster();
}
const scenePic = (q, k) => `img/scene/${q.id}-${k}.webp`; // a 이상해진 세상, b 바로잡힌 세상
const warm = qs => qs.forEach(q => q.pic && ['a', 'b'].forEach(k => { new Image().src = scenePic(q, k); })); // 미리 불러와서 나올 때 안 끊기게
function go() { if (!next || Date.now() < lock || $('#go')?.disabled) return; const f = next; next = null; f(); }
addEventListener('keydown', e => {
  if (dlg.open || e.repeat || !G || e.target.closest?.('button,input')) return;
  if (['Enter', ' ', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(); }
});
function roster() {
  const now = here();
  if (!G) {
    const r = $('#kids'); if (!r) return;
    r.innerHTML = now.map(p => magnet(p.color)).join(''); r.classList.toggle('many', now.length > 13);
    $('#who').textContent = now.length ? `자석 ${now.length}개가 모였어요` : '들어온 학생이 아직 없어요';
    $('#start').disabled = !now.length;
    $('#bots').textContent = players.some(p => p.bot) ? '연습 친구 빼기' : '연습 친구 12명과 해 보기';
    return;
  }
  const c = $('#cnt'); if (!c) return;
  const b = $('#go'), skip = $('#skip'), gate = ok => { b.disabled = !ok; b.textContent = ok ? b.dataset.t : '기다리는 중'; b.classList.toggle('hot', ok && G.open); };
  if (!G.open) { c.textContent = ''; skip.hidden = true; return gate(true); }
  const done = players.filter(p => p.ans != null), all = new Set([...now, ...done]).size;
  c.textContent = `${all}명 중 ${done.length}명`;
  // 모두 고르거나 시간이 끝나야 선생님 단추가 열려요. 몇 명만 남았으면 그만 기다릴 수 있어요
  const ok = G.free || all > 0 && done.length >= all; gate(ok); skip.hidden = ok || !done.length || done.length < all * .8;
}
const timeUp = () => { G.free = true; roster(); $('#cnt').textContent = '시간이 끝났어요'; };
const skipWait = () => { G.free = true; roster(); lock = 0; go(); };
function clock(sec, end) {
  clearInterval(tickT); const el = $('#clock'); if (!el) return;
  if (!sec) { el.hidden = true; return; }
  const t1 = Date.now() + sec * 1000; let lastS = 99; el.hidden = false;
  const f = () => {
    const left = Math.max(0, t1 - Date.now()), s = Math.ceil(left / 1000);
    el.style.setProperty('--k', left / 1000 / sec); $('b', el).textContent = s; el.classList.toggle('hurry', s <= 5);
    if (s !== lastS && s <= 5 && s > 0) Sound.fx('clock'); lastS = s;
    if (!left) { clearInterval(tickT); end(); }
  };
  f(); tickT = setInterval(f, 200); return t1;
}

/* ---------- 들어오는 화면 ---------- */
const pool = () => BANK[level].filter(q => !off.includes(q.id));
function lobby() {
  clearInterval(tickT); Sound.hush(); G = null; next = null; stepNo++;
  Monster.reset(START); Monster.scene('lobby');
  players.forEach(p => { clearTimeout(p.tm); p.ans = null; p.view = waitView(); push(p); });
  const base = location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), url = base + '?c=' + code;
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const qr = q.createSvgTag({ scalable: true, margin: 2 });
  const local = /^(localhost|127\.|\[::1\])/.test(location.host) || location.protocol === 'file:';
  root.innerHTML = `<h1>과학 파괴 몬스터</h1><p class="intro">강철 폭군이 과학을 망쳤어요.<br>바르게 고쳐서 되돌려요.</p><button id="how">게임 방법</button>
    <aside class="sheet">
      <div class="join"><button class="qr" id="qr" aria-label="QR 코드 크게 보기">${qr}</button><div><p>카메라로 찍거나<br>방 번호를 써요</p><p class="code" aria-label="방 번호">${code}</p></div></div>
      ${local ? '<p class="warn">지금은 이 컴퓨터에서만 열려요. 인터넷 주소로 열어야 학생들이 들어올 수 있어요.</p>' : ''}
      <div class="lv" role="radiogroup" aria-label="단계">${Object.entries(LEVELS).map(([k, l]) => `<button role="radio" data-l="${k}" aria-checked="${+k === level}"><b>${l.grade}</b><span>${l.how}</span></button>`).join('')}</div>
      <button class="text" id="pickq"></button>
      <div id="kids" aria-hidden="true"></div><div class="row"><p id="who" role="status"></p><button class="text" id="bots"></button></div>
      <button class="go" id="start">시작하기</button>
    </aside>${tools()}`;
  const label = () => { $('#pickq').textContent = `나올 문제 고르기 (${BANK[level].length}개 중 ${pool().length}개)`; };
  label();
  $$('.lv button').forEach(b => b.onclick = () => {
    level = +b.dataset.l; store('science-monster.level', level);
    $$('.lv button').forEach(x => x.setAttribute('aria-checked', x === b)); label();
  });
  $('#qr').onclick = () => {
    dlg.className = 'bigqr'; dlg.innerHTML = `<div class="qr">${qr}</div><p class="code">${code}</p><button class="go">닫기</button>`;
    $('.go', dlg).onclick = () => dlg.close(); dlg.showModal();
  };
  $('#how').onclick = howTo;
  $('#pickq').onclick = () => pickQuestions(label);
  $('#start').onclick = start; $('#bots').onclick = toggleBots; wire(); roster();
}
// 게임 방법: 시작하기 전에 큰 화면에 띄워 놓고 같이 봐요
function howTo() {
  const answer = { 1: '내 화면에서 바른 말을 골라요.', 2: '내 화면에서 틀린 말을 누르고, 바른 말을 골라요.', 3: '내 화면에서 틀린 말을 누르고, 바른 말을 골라요.' }[level];
  const pic = f => `<img src="img/${f}.webp" alt="">`;
  const steps = [
    [[0, 1, 2, 3].map(i => magnet(i)).join(''), '들어와요', '카메라로 QR을 찍어요. 내 자석 색이 정해져요.'],
    [pic('boss-smug'), '고쳐요', answer + ' 빠르기는 상관없어요.'],
    [pic('boss-hit'), '공격해요', '맞히면 자석을 위로 밀어 장전해요. 많이 맞힐수록 부품이 많이 떨어져요.'],
    [pic('boss-worn'), '필살기', `문제 ${EVERY}개마다 선생님에게 틀린 과학을 쏴요. 선생님이 틀리면 알아채요.`],
    [pic('hammer'), '뿅망치', `${TAP_SEC}초 동안 화면을 마구 눌러 망치를 키워요. 다 키우면 이겨요.`]];
  dlg.className = 'howto';
  dlg.innerHTML = `<div><h2>게임 방법</h2><ol>${steps.map(([p, h, t], i) => `<li><div class="pic">${p}</div><h3>${i + 1}. ${h}</h3><p>${t}</p></li>`).join('')}</ol>
    <ul class="tip"><li>선생님은 노란 단추나 Enter 키로 넘어가요. 학생들이 모두 고르거나 시간이 끝나면 열려요.</li><li>필살기에서는 선생님이 ${FIX_SEC}초 안에 답을 눌러요. 일부러 틀려서 학생들을 속여 봐도 좋아요.</li><li>수업 전에 '연습 친구 12명과 해 보기'로 혼자 미리 해 볼 수 있어요.</li></ul><button class="go">알겠어요</button></div>`;
  $('.go', dlg).onclick = () => dlg.close(); dlg.showModal();
}
function pickQuestions(done) {
  dlg.className = 'list';
  dlg.innerHTML = `<h2>${LEVELS[level].grade} 문제</h2><p>표시한 문제 중에서 ${ROUNDS}개가 무작위로 나와요.</p>
    <ul>${BANK[level].map(x => `<li><label><input type="checkbox" value="${x.id}" ${off.includes(x.id) ? '' : 'checked'}><span>${esc(x.s)}</span><b>${esc(x.full)}</b></label></li>`).join('')}</ul>
    <div class="row"><button class="text" id="allq">모두 표시</button><button class="go">다 골랐어요</button></div>`;
  const boxes = $$('input', dlg), upd = () => { $('.go', dlg).disabled = !boxes.some(i => i.checked); };
  boxes.forEach(i => i.onchange = upd); upd();
  $('#allq').onclick = () => { boxes.forEach(i => i.checked = true); upd(); };
  $('.go', dlg).onclick = () => {
    off = [...off.filter(i => !i.startsWith(level + '-')), ...boxes.filter(i => !i.checked).map(i => i.value)];
    store('science-monster.off', off); dlg.close(); done();
  };
  dlg.showModal();
}

/* ---------- 한 판 ---------- */
function start() {
  const P = pool(), fresh = shuffle(P.filter(q => !used.includes(q.id))), old = shuffle(P.filter(q => used.includes(q.id)));
  const list = [...fresh, ...old].slice(0, ROUNDS); warm(list); // 지난 판에 안 나온 문제부터
  used = fresh.length <= ROUNDS ? list.map(q => q.id) : [...used, ...list.map(q => q.id)];
  G = { list, i: -1, log: [], phase: '', shot: 0, seen: list.map(q => q.id), open: false, win: false };
  Monster.reset(START);
  root.innerHTML = `<p id="prog"></p><p id="rest"></p><p id="sent"></p><div id="pic" aria-hidden="true"></div><p id="cap"></p><section id="why"></section><div id="picks"></div><div id="low"><p id="msg" role="status"></p><div id="clock" hidden><span></span><b></b></div><div id="act"></div></div><p id="left" aria-hidden="true">남은 부품<b id="num"></b></p>${tools()}`;
  wire(); ask();
}
const bar = t => { $('#prog').textContent = t; };
// 먼저 이상해진 세상을 같이 보고, 그다음에 학생들이 고쳐요
function ask() {
  G.i++; stepNo++; const q = G.q = G.list[G.i]; G.phase = 'watch'; G.open = false; clock(0);
  bar(`${G.i + 1}번째 문제, 모두 ${G.list.length}개`); setAll({ v: 'wait', msg: '큰 화면을 봐요' });
  page('ask', { lead: '세상이 이상해졌어요. 무엇이 틀렸을까요?', html: level === 1 ? mark(q, q.w, 'u') : esc(q.s), pic: q, cap: q.odd, btn: '고치러 가기', fn: () => { stepNo++; G.phase = 'ask'; openAsk(LEVELS[level].sec); } });
  say(q.s);
}
// 학생들이 태블릿에서 할 일
const todo = () => level === 1 ? '태블릿에서 바른 말을 골라요' : '태블릿에서 틀린 말을 눌러 고쳐요';
function openAsk(sec, more) {
  const q = G.q; G.open = true; G.free = false;
  const end = clock(sec, () => {
    G.open = false; G.view = { v: 'wait', msg: '시간이 끝났어요. 큰 화면을 봐요' };
    players.forEach(p => { if (p.ans == null) { p.view = { ...G.view }; push(p); } });
    timeUp();
  });
  const v = { v: 'q', id: q.id, n: stepNo, end };
  if (more) { G.view = v; players.forEach(p => { if (p.ans == null) { p.view = { ...v }; push(p); } }); return roster(); }
  setAll(v); page('ask', { lead: todo(), html: level === 1 ? mark(q, q.w, 'u') : esc(q.s), pic: q, cap: q.odd, btn: '공격하기', fn: strike });
  $('#more').innerHTML = '<button class="text" id="again">다시 듣기</button><button class="text" id="time">15초 더</button>';
  $('#again').onclick = () => say(q.s);
  $('#time').onclick = () => openAsk((+$('#clock b').textContent || 0) + 15, true);
}
const shots = () => Math.ceil(G.list.length / EVERY), isShot = () => (G.i + 1) % EVERY === 0 || G.i + 1 >= G.list.length;
// 이번에 뗄 수 있는 가장 많은 수. 남은 공격마다 적어도 하나씩은 떨어지게 남겨 둬요
const spare = () => Math.max(0, Monster.count - KEEP - (G.list.length - 1 - G.i) - (shots() - G.shot));
function ratio() {
  const ps = players.filter(p => on(p) || p.ans != null);
  return ps.length ? ps.reduce((a, p) => a + (p.ans || 0), 0) / ps.length : 0;
}
// 공격 장면. 문장은 잠깐 숨고 악당만 커져요. 끝나면 done
function attack(o, done) {
  next = null; clock(0); Sound.hush(); $('#act').innerHTML = ''; const g = G, s = stepNo;
  Monster.strike({ from: $('#sent u') || $('#sent'), ...o }, () => { if (G === g && stepNo === s) done(); });
}
function strike() {
  const q = G.q, r = ratio(), colors = players.filter(p => p.ans > 0).map(p => p.color);
  stepNo++; G.open = false; G.phase = 'show'; G.log.push({ q, r });
  setAll({ v: 'wait', msg: '큰 화면을 봐요', fire: true });
  const ate = r < .5, k = Math.min(Math.round(HIT * r), spare()), power = isShot();
  attack({ r, k, colors, eat: ate && q.w }, () => reveal(q, q.w, {
    lead: ate ? '폭군이 부품 2개를 빼앗아 갔어요. 바른 말을 같이 봐요' : `부품 ${k}개를 떼어 냈어요. ${Monster.count}개 남았어요`,
    btn: power ? '필살기 쓰기' : '다음 문제', fn: !power ? ask : G.shot ? shot : finale }, !ate));
}
// 정답 장면: 바른 말이 문장에 들어가고, 세상 그림도 바르게 돌아와요
function reveal(q, w, o, won) {
  page('ans', { html: mark(q, q.r, 'b', `<s>${esc(w)}</s> `), pic: q, cap: q.why, ...o });
  const b = $('#sent b'), y = [$('#why'), $('#cap')], heal = () => { b.classList.remove('wait'); y.forEach(x => x.classList.remove('wait')); $('#pic').classList.add('fixed'); if (q.pic) Sound.fx('star'); };
  b.classList.add('wait'); y.forEach(x => x.classList.add('wait')); const s = stepNo;
  if (!won) return setTimeout(() => { if (G && stepNo === s) heal(); }, 700);
  Monster.give(q.r, b, Math.min(parseFloat(getComputedStyle(b).fontSize) * 1600 / $('#stage').clientWidth, 1100 / q.r.length), () => { if (b.isConnected) heal(); });
}

/* ---------- 필살기: 학생들이 틀린 말을 쏘고 선생님이 고쳐요 ---------- */
function finale() {
  stepNo++; G.phase = 'intro'; G.open = false; bar('');
  setAll({ v: 'wait', msg: '이번에는 우리가 틀린 말을 쏠 차례예요' });
  page('ask', { lead: '필살기가 나왔어요', text: '이제 선생님이 고칠 차례', why: `<p class="hint">틀린 과학을 골라 선생님에게 쏘세요.<br>선생님이 틀렸을 때 알아채면 폭군이 크게 맞아요.</p>`, btn: '필살기 시작', fn: shot });
}
function shot() {
  G.shot++; stepNo++; G.phase = 'pick'; G.open = true;
  const rest = [...shuffle(BANK[level].filter(q => !G.seen.includes(q.id))), ...shuffle(BANK[level].filter(q => G.seen.includes(q.id)))];
  G.cands = rest.slice(0, 3).map(q => ({ id: q.id, s: q.s })); warm(rest.slice(0, 3));
  bar(`필살기 ${G.shot}번째, 모두 ${shots()}번`);
  const end = clock(PICK_SEC, () => { if (G?.phase === 'pick') players.some(p => p.ans != null) ? fix() : timeUp(); });
  setAll({ v: 'pick', n: stepNo, end, cands: G.cands });
  page('ask', { lead: '태블릿에서 골라요', text: '어떤 틀린 과학을 쏠까요?', why: '<p class="hint">선생님이 못 고칠 것 같은 걸로 골라요.</p>', btn: '쏘기', fn: fix });
}
// 선생님이 큰 화면에서 답을 눌러요. 일부러 틀려서 학생들을 속여도 돼요
function fix() {
  next = null;
  const votes = G.cands.map((_, i) => players.filter(p => p.ans === i).length);
  const c = G.cands[shuffle(votes.map((v, i) => [v, i])).sort((a, b) => b[0] - a[0])[0][1]], q = byId(c.id);
  G.colors = players.filter(p => p.ans != null).map(p => p.color);
  stepNo++; G.phase = 'fix'; G.open = false; G.c = c; G.q = q; G.pick = null; G.ok = false; G.seen.push(c.id);
  setAll({ v: 'wait', msg: '선생님이 고치는 중이에요. 쉿!' });
  const list = shuffle([q.r, ...shuffle(q.o).slice(0, 2)]);
  page('ask', { lead: '선생님, 바른 말을 눌러 주세요', html: mark(q, q.w, 'u'), pic: q, picks: list });
  $$('#picks button').forEach((b, i) => b.onclick = () => { if (G?.phase === 'fix' && Date.now() > lock) judge(list[i]); });
  say(q.s); clock(FIX_SEC, () => { if (G?.phase === 'fix') hit(); });
}
function judge(x) {
  const s = put(G.q, x);
  stepNo++; G.phase = 'judge'; G.open = true; G.pick = x; G.ok = x === G.q.r; clock(0); Sound.hush();
  const end = clock(JUDGE_SEC, timeUp); setAll({ v: 'judge', n: stepNo, end, id: G.q.id, x });
  page('ask', { lead: '맞게 고쳤을까요? 태블릿에서 골라요', html: mark(G.q, x, 'mark'), pic: G.q, cap: '선생님이 이렇게 고쳤어요.', btn: '정답 보기', fn: hit }); say(s);
}
// 학생들이 맞게 알아챘는지 저마다 알려 줘요
function tell() {
  G.view = { v: 'wait', msg: '큰 화면을 봐요' };
  players.forEach(p => { const a = p.ans; p.ans = null; p.view = { ...G.view, ...(a != null && { msg: !!a === G.ok ? '잘 알아챘어요!' : '앗, 속았어요!' }) }; push(p); });
}
// 선생님이 틀린 것을 반 이상이 알아채면 크게 맞아요. 시간 안에 못 골랐을 때도 크게 맞아요
function hit() {
  const yes = players.filter(p => p.ans === 1).length, no = players.filter(p => p.ans === 0).length, late = G.pick === null;
  const big = late || !G.ok && no > 0 && no >= yes, k = Math.min(spare(), big ? 4 : 1);
  next = null; stepNo++; G.phase = 'hit'; G.open = false; tell();
  const last = G.i + 1 >= G.list.length, why = late ? '선생님이 시간 안에 못 고쳤어요!' : G.ok ? '선생님이 맞게 고쳤어요.' : big ? `선생님이 틀렸어요! ${no}명이 알아챘어요.` : '선생님이 틀렸는데 속았어요.';
  attack({ r: big ? .7 : .2, k, colors: G.colors.length ? G.colors : [0] }, () => reveal(G.q, G.pick && !G.ok ? G.pick : G.q.w, {
    lead: `${why} 부품 ${k}개가 떨어졌어요`, btn: last ? '뿅망치 꺼내기' : '다음 문제', fn: last ? hammer : ask }));
}

/* ---------- 뿅망치: 다 같이 화면을 두드려 키워요 ---------- */
function hammer() {
  stepNo++; G.phase = 'ready'; G.open = false; clock(0); bar('다 같이 뿅망치'); setAll({ v: 'wait', msg: '준비! 곧 화면을 마구 눌러요' });
  page('tap', { text: '화면을 마구 눌러 뿅망치를 키워요', btn: '시작', fn: tapping });
  Monster.hammer(); say('내 몸은 강철이다!');
}
function tapping() {
  stepNo++; G.phase = 'tap'; G.need = taps(Monster.count); G.power = G.told = 0; players.forEach(p => { p.taps = p.tapOld = p.tapNow = 0; });
  G.t0 = Date.now(); const end = clock(TAP_SEC, slam); setAll({ v: 'tap', n: stepNo, end });
  page('tap', { text: '1단계! 다 같이 두드려요!', html: '<span id="grow">1단계! 다 같이 두드려요!</span><span class="gauge" role="img" aria-label="뿅망치 크기"><i></i><b></b><b></b></span>' });
}
function onTap(p, m) { // 학생 기기는 지금까지 누른 횟수를 보내요. 새로고침해서 0부터 다시 세도 이어서 더해요
  if (G?.phase !== 'tap' || m.n !== stepNo || !Number.isFinite(m.c) || m.c < 0) return;
  if (m.c < p.tapNow) p.tapOld += p.tapNow;
  p.tapNow = m.c; const c = Math.min(p.tapOld + m.c, (Date.now() - G.t0) / 1000 * RATE[level] + 2); if (!(c > (p.taps || 0))) return;
  p.taps = c; const kids = new Set([...here(), ...players.filter(x => x.taps)]).size; // 한 명이 너무 많이 채우지는 못해요
  const was = G.power, step = k => Math.min(3, Math.floor(k * 3) + 1);
  G.power = Math.min(1, players.reduce((a, x) => a + (x.taps || 0), 0) / (G.need * kids));
  if (G.power - G.told >= .05 || G.power >= 1) { G.told = G.power; players.forEach(x => { if (x.conn?.open) x.conn.send({ t: 'power', k: G.told }); }); } // 학생 화면의 망치도 같이 커져요
  if (step(G.power) > step(was) && $('#grow')) $('#grow').textContent = ['', '', '2단계! 더 크게!', '3단계! 조금만 더!'][step(G.power)];
  Monster.power(G.power, Date.now() - (G.beep || 0) > 90 && (G.beep = Date.now()));
  $('.gauge i')?.style.setProperty('--k', G.power);
  if (G.power >= 1) slam();
}
function slam() {
  if (G?.phase !== 'tap') return;
  next = null; clock(0); stepNo++; G.phase = 'slam'; const full = G.win = G.power >= 1, n = Monster.count, k = full ? n : Math.min(n - 1, Math.round(n * G.power * .6)), g = G, s = stepNo;
  setAll({ v: 'wait', msg: '큰 화면을 봐요!' }); $('#act').innerHTML = '';
  Monster.slam(full, k, () => { if (G === g && stepNo === s) finish(); });
}
function finish() {
  stepNo++; G.phase = 'end'; G.open = false; clearInterval(tickT);
  const n = Monster.count, win = G.win; setAll({ v: 'end', win });
  players.forEach(p => { if (win) { p.view.ch = GIFTS[Math.random() * GIFTS.length | 0]; push(p); } }); // 되찾은 과학을 하나씩 나눠 줘요
  Monster.scene('fin'); if (win) Sound.fx('win'); else say('두고 보자!');
  const list = [...G.log].sort((a, b) => a.r - b.r).slice(0, 3); // 많이 틀린 말부터
  root.innerHTML = `<div class="fin"><h1>${win ? '강철 폭군을 물리쳤어요' : '강철 폭군이 버텼어요'}</h1><p class="intro">${win ? '세상이 제대로 돌아왔어요.' : `부품이 ${n}개 남았어요.<br>한 판 더 하면 잡을 수 있어요.`}</p></div>
    <section class="review"><h2>다 같이 크게 읽어요</h2>${list.map(x => `<p>${mark(x.q, x.q.r, 'b')}</p>`).join('')}<button class="go" id="one">한 판 더</button></section>${tools()}`;
  $('#one').onclick = start; wire();
  const rv = $('.review'); for (let f = 3.8; f > 2.2 && rv.scrollHeight > rv.clientHeight + 1; f -= .1) rv.style.setProperty('--f', f + 'cqw');
}

addEventListener('beforeunload', e => { if (G && G.phase !== 'end' && players.some(p => p.conn?.open)) e.preventDefault(); });
addEventListener('pagehide', () => peer?.destroy());
if (!BANK[level]) level = 2;
Monster.ready.catch(e => { netLabel(e.message + ' 화면을 새로 고쳐 주세요.'); }); lobby(); openPeer(); keepAwake();
