// 와이파이가 기기끼리 연결하는 것을 막을 때 쓰는 길. Firebase(빼꼼과 같은 저장소의 monster 칸)를 거쳐 글을 주고받아요.
// 만든 연결은 PeerJS 연결과 똑같이 써요: c.open, c.send(m), c.on('open' | 'data' | 'close', f), c.close()
const Relay = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const CONFIG = 'https://yys10413400.github.io/help-note/config.js'; // 설정값은 빼꼼 것을 그대로 읽어 와요
  let ready = null, stopHost = null;

  async function firebase() {
    const [{ firebaseConfig }, { initializeApp }, { getAuth, signInAnonymously }, d] = await Promise.all([import(CONFIG), import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
    const app = initializeApp(firebaseConfig, 'monster'), { user } = await signInAnonymously(getAuth(app)); // 이름도 계정도 없이 들어가요
    const db = d.getDatabase(app), at = p => d.ref(db, p);
    return {
      uid: user.uid, now: d.serverTimestamp,
      get: async p => (await d.get(at(p))).val(), set: (p, v) => d.set(at(p), v), push: (p, v) => d.push(at(p), v), remove: p => d.remove(at(p)),
      value: (p, f, bad) => d.onValue(at(p), s => f(s.val()), bad), added: (p, f, bad) => d.onChildAdded(at(p), s => f(s.key, s.val()), bad), gone: (p, f) => d.onChildRemoved(at(p), s => f(s.key), () => { }),
      clean: p => d.onDisconnect(at(p)).remove(),
    };
  }
  const open = () => ready ||= (Relay.mock || firebase)().catch(e => { ready = null; throw e; });

  // 글 한 통씩 쌓고, 받은 쪽이 읽고 지워요
  function pipe(db, out, shut) {
    const on = { open: [], data: [], close: [], error: [] }, c = {
      open: false, relay: true,
      on(k, f) { on[k].push(f); }, fire(k, v) { on[k].forEach(f => f(v)); },
      send(m) { if (c.open) db.push(out, JSON.stringify(m)).catch(() => c.close()); },
      close() { if (c.done) return; c.done = true; c.open = false; shut(); c.fire('close'); },
    };
    return c;
  }
  const take = (c, text) => { let m; try { m = JSON.parse(text); } catch { return; } if (!c.done) c.fire('data', m); };

  // 선생님: 방을 열고, 학생이 올 때마다 guest(연결)
  async function host(code, guest, state) {
    stopHost?.(); let off = [], dead = false; stopHost = () => { dead = true; off.forEach(f => f()); };
    const db = await open(); if (dead) return;
    const room = 'monster/' + code, kids = new Map();
    let hear = [];
    const listen = () => { // 방이 사라지면 듣기도 끊겨요. 방을 열 때마다 처음부터 다시 들어요
      hear.forEach(f => f()); [...kids.values()].forEach(c => c.close());
      hear = [db.added(room + '/up', kid => {
        if (kids.has(kid)) return;
        const up = room + '/up/' + kid, down = room + '/down/' + kid;
        let stop = null;
        const c = pipe(db, down, () => { stop?.(); kids.delete(kid); db.remove(up).catch(() => { }); });
        kids.set(kid, c); guest(c); c.open = true; c.fire('open');
        if (!c.done) stop = db.added(up, (k, text) => { if (k === 'in') return; db.remove(up + '/' + k).catch(() => { }); take(c, text); });
      }), db.gone(room + '/up', kid => kids.get(kid)?.close())];
    };
    const claim = async () => { await db.set(room + '/own', { host: db.uid, t: db.now() }); await db.clean(room); /* 내 방이 된 다음에야 뒷정리를 맡길 수 있어요 */ if (!dead) listen(); };
    await claim(); if (dead) return;
    off.push(() => { hear.forEach(f => f()); [...kids.values()].forEach(c => c.close()); });
    let again = 0;
    off.push(db.value(room + '/own', v => { // 인터넷이 끊겼다 돌아오면 방을 다시 열어요
      state(v?.host === db.uid); clearTimeout(again);
      if (!v && !dead) { const go = () => claim().catch(() => { if (!dead) again = setTimeout(go, 3000); }); again = setTimeout(go, 500); }
    }, () => state(false)));
    off.push(() => clearTimeout(again));
  }

  // 학생: 방에 들어가요. 방이 없으면 오류 'room'
  async function join(code) {
    const db = await open(), room = 'monster/' + code;
    if (!(await db.get(room + '/own/host'))) throw Error('room');
    const kid = db.uid + '-' + Math.random().toString(36).slice(2, 10), up = room + '/up/' + kid, down = room + '/down/' + kid, off = [];
    const c = pipe(db, up, () => { off.forEach(f => f()); db.remove(up).catch(() => { }); db.remove(down).catch(() => { }); });
    await Promise.all([db.clean(up), db.clean(down)]);
    await db.set(up + '/in', '1'); c.open = true;
    c.start = () => { // 받을 준비가 된 다음에 듣기 시작해요
      off.push(db.added(down, (k, text) => { db.remove(down + '/' + k).catch(() => { }); take(c, text); }, () => c.close()));
      off.push(db.value(up + '/in', v => { if (!v) c.close(); }, () => c.close())); // 선생님이 방을 닫거나 나를 내보냈을 때
    };
    return c;
  }
  return { host, join, mock: null };
})();
