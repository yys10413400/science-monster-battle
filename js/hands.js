// 학생이 하는 동작. 과학은 빙글빙글 문질러 번개를 모으고, 손잡이를 펌프질해요. 게임마다 이 파일만 달라요
const HANDS = {
  name: '번개 구슬', load: '빙글빙글 문질러 번개를 모아요', aim: '번개 구슬 장전하기',
  // 세 바퀴쯤 문지르면 다 모여요
  charge(svg, n, lock) {
    const R = 172, L = Math.PI * 2 * R, NEED = Math.PI * 5.5;
    svg.innerHTML = `<circle class="rail" cx="200" cy="200" r="${R}"/><circle class="full" cx="200" cy="200" r="${R}" transform="rotate(-90 200 200)" stroke-dasharray="0 ${L}"/><image class="globe" href="${shotArt(color)}" x="65" y="89" width="270" height="222"/><path class="spark b"/><path class="spark"/><g class="spin"><path d="M186 5 214 28 186 51"/></g>`;
    const full = $('.full', svg), globe = $('.globe', svg), sp = $$('.spark', svg); let sum = 0, last = null;
    const draw = () => {
      const k = Math.min(1, sum / NEED); full.style.strokeDasharray = `${L * k} ${L}`; globe.style.transform = `rotate(${Math.sin(sum * 3) * 5 * k}deg) scale(${1 + k * .08})`;
      let path = ''; for (let i = 0; i < 1 + k * 6; i++) { const a = Math.random() * 7; let r = 30; path += `M${200 + Math.cos(a) * r} ${200 + Math.sin(a) * r}`; while (r < 92 + k * 58) { r += 22; const b = a + (Math.random() - .5) * .5; path += `L${200 + Math.cos(b) * r} ${200 + Math.sin(b) * r}`; } } sp.forEach(s => s.setAttribute('d', sum ? path : ''));
    };
    return (x, y, how) => {
      const a = Math.atan2(y - 200, x - 200); if (how === 'down' || last === null) { last = a; return; } if (how === 'up') { last = null; return; }
      let d = a - last; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); last = a; if (d < .01) return;
      sum += Math.min(d, 1.2); svg.classList.add('on'); draw(); if (sum >= NEED) lock(); // 어느 쪽으로 돌려도 돼요
    };
  },
  tap: '손잡이를 잡고<br>위아래로 밀어요', power: 1.5,
  pads: `<button class="pump" aria-label="손잡이를 위아래로 밀기"><svg viewBox="0 0 200 420" aria-hidden="true"><g class="rod"><rect x="89" y="96" width="22" height="190" rx="8" fill="#c3ccd6"/><rect x="24" y="66" width="152" height="46" rx="23" fill="var(--y)"/><path class="dir" d="M82 81 100 98l18-17"/></g><rect x="54" y="226" width="92" height="156" rx="16" fill="#39485a"/><rect x="66" y="238" width="14" height="132" rx="7" fill="#5d7088"/><rect x="46" y="216" width="108" height="26" rx="10" fill="#8796a8"/><rect x="30" y="372" width="140" height="28" rx="12" fill="#2b3541"/></svg></button>`,
  // 한 번 밀 때마다(내려갈 때도, 올라갈 때도) 세요
  play(app, hit) {
    const b = $('.pump', app), rod = $('.rod', b); let id = null, y0 = 0, base = 0, y = 0, lo = 0, hi = 0, want = 0;
    const put = v => { y = Math.max(0, Math.min(112, v)); rod.style.transform = `translateY(${y}px)`; lo = Math.min(lo, y); hi = Math.max(hi, y); if (want <= 0 && y - lo > 44) { want = 1; hi = y; hit(); } else if (want >= 0 && hi - y > 44) { want = -1; lo = y; hit(); } b.classList.toggle('lift', want > 0); };
    b.onpointerdown = e => { e.preventDefault(); id = e.pointerId; b.setPointerCapture(id); y0 = e.clientY; base = y; };
    b.onpointermove = e => { if (e.pointerId === id) { const k = 420 / b.firstChild.getBoundingClientRect().height, v = base + (e.clientY - y0) * k; put(v); if (v < 0 || v > 112) { y0 = e.clientY; base = y; } } }; // 끝까지 밀었으면 거기서부터 다시 재요
    b.onpointerup = b.onpointercancel = e => { if (e.pointerId === id) id = null; };
    const flip = () => put(y > 56 ? 0 : 112); b.onclick = e => { if (!e.detail) flip(); }; // 키보드로 할 때
  },
};
