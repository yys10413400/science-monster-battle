// 강철 폭군: 과학판 악당에게만 있는 것. 움직임은 js/boss.js
const SKIN = {
  name: '강철 폭군', kind: 'metal', ground: .965,
  tip: [.57, .1, .2],                         // 머리의 안테나
  hand: [.14, .14],                           // 빼앗은 말이 들어가는 집게손
  spot: {}, stealAt: [290, 560],
  hold: { smug: [['철판', .84, .36], ['볼트', .4, .3]], worn: [['톱니', .74, .42], ['너트', .46, .62]], panic: [] },
  word: { tap: '찌릿', mid: '와장창!', last: '번쩍!', steal: '내 것이다!' },
  dust: ['#c8201c', '#8e8a92', '#5d5a62', '#ffb52e'],
  chars: ['톱니', '너트', '철판', '볼트', '스프링', '계기판', '작은 톱니', '관', '톱니2', '너트2', '철판2', '볼트2', '스프링2', '전구', '작은 톱니2', '관2'],
  piece(x, ch, i) { // 로봇 부품 한 개. 무광 장난감처럼 위는 밝고 아래는 어둡게
    const GREY = ['#b9b5bd', '#77737c', '#45424a'], RED = ['#f0473c', '#c3211c', '#74100e'], BLUE = ['#7fe0ff', '#1b8fe6', '#0b4a8c'], GOLD = ['#ffd76a', '#f0a21e', '#8f5a08'];
    const solid = (p, [a, b, c], rule) => { x.save(); x.translate(0, 13); x.fillStyle = c; x.fill(p, rule); x.restore(); const g = x.createLinearGradient(0, 40, 0, 215); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fill(p, rule); };
    const ring = (n, r1, r2, hole, c) => { const p = new Path2D(); for (let k = 0; k < n * 4; k++) { const a = (k + .5) / (n * 4) * 6.2832, r = k % 4 < 2 ? r1 : r2; p[k ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 122 + Math.sin(a) * r); } p.closePath(); p.moveTo(128 + hole, 122); p.arc(128, 122, hole, 0, 6.2832); solid(p, c, 'evenodd'); };
    const dot = (X, Y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 6.2832); x.fill(); };
    const round = (X, Y, w, h, r, c) => { const p = new Path2D(); p.roundRect(X, Y, w, h, r); solid(p, c); };
    const k = ch.replace('2', ''), alt = ch.endsWith('2');
    if (k === '톱니') ring(9, 100, 78, 32, alt ? RED : GREY);
    else if (k === '작은 톱니') ring(7, 78, 58, 24, alt ? GOLD : RED);
    else if (k === '너트') { const p = new Path2D(); for (let j = 0; j < 6; j++) p[j ? 'lineTo' : 'moveTo'](128 + Math.cos(j * 1.0472) * 88, 122 + Math.sin(j * 1.0472) * 88); p.closePath(); p.moveTo(168, 122); p.arc(128, 122, 40, 0, 6.2832); solid(p, alt ? GOLD : GREY, 'evenodd'); }
    else if (k === '볼트') { round(104, 96, 48, 110, 10, GREY); x.strokeStyle = 'rgba(40,36,46,.5)'; x.lineWidth = 7; for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(104, 126 + j * 22); x.lineTo(152, 118 + j * 22); x.stroke(); } round(70, 44, 116, 58, 20, alt ? GOLD : RED); }
    else if (k === '철판') { const p = new Path2D('M44 70Q44 46 70 46H176Q214 50 214 92L200 178Q196 200 172 200H84Q60 198 56 176Z'); solid(p, alt ? GREY : RED); for (const [X, Y] of [[78, 80], [180, 84], [90, 170], [168, 172]]) dot(X, Y, 11, alt ? '#e4e1e8' : '#d9d4dc'); }
    else if (k === '스프링') { for (const [w, c] of [[30, '#45424a'], [20, alt ? '#f0a21e' : '#b9b5bd']]) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(78, 44); for (let j = 0; j < 6; j++) x.lineTo(j % 2 ? 78 : 178, 64 + j * 27); x.stroke(); } }
    else if (k === '관') { round(40, 88, 176, 66, 14, alt ? RED : GREY); round(30, 74, 40, 94, 12, GREY); round(186, 74, 40, 94, 12, GREY); }
    else { const p = new Path2D(); p.arc(128, 122, 92, 0, 6.2832); solid(p, GREY); dot(128, 122, 66, k === '전구' ? '#ffcf4a' : '#1b8fe6'); dot(110, 100, 20, 'rgba(255,255,255,.65)'); if (k !== '전구') { x.strokeStyle = '#c9f3ff'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(128, 122, 40, .4, 3.6); x.stroke(); } }
  },
  way: 'bolt', dartSize: [235, 193], flash: '#d5f4ff', // 번개 구슬. 그림은 img/shot-색번호
};
