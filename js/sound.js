// 소리와 몬스터 목소리. 소리 파일 없이 그 자리에서 만들어요. 크기를 잴 때는 ac에 OfflineAudioContext를 넣어요
function makeSfx(ac) {
  const out = ac.createGain(), press = ac.createDynamicsCompressor(); out.gain.value = 2.6; press.threshold.value = -9; press.knee.value = 6; press.ratio.value = 14; press.attack.value = .001; press.release.value = .12;
  const master = ac.createGain(); master.gain.value = .8; out.connect(press).connect(master).connect(ac.destination);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const vary = v => v * (1 + (Math.random() - .5) * .08);
  function env(g, t, v, d, a = .003) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  // 음높이가 점점이 움직이는 소리. pts = [[시간, 주파수], ...]
  function tone(at, pts, d, v, type = 'sine', wob = 0, wobHz = 0, filter = null) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(pts[0][1], t); pts.slice(1).forEach(([x, f]) => o.frequency.exponentialRampToValueAtTime(f, t + x));
    if (wob) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = wobHz; lg.gain.setValueAtTime(wob, t); lg.gain.exponentialRampToValueAtTime(1, t + d); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + .05); }
    env(g, t, v, d); let n = o; if (filter) { const f = ac.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2] || 1; n = n.connect(f); }
    n.connect(g).connect(out); o.start(t); o.stop(t + d + .06);
  }
  function hiss(at, d, v, type, f0, f1, q = 1) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
    env(g, t, v * 3, d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .4, d + .1);
  }
  const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  return {
    throw() { hiss(0, .2, .12, 'bandpass', 700, 2600, 1); },
    // 과목마다 다른 공격: 붓이 종이를 쓱, 로켓이 슝 날아와 펑, 번개가 찌지직
    brush(p = .3) { hiss(0, .2 + p * .15, .32, 'bandpass', 700, 3200, .9); hiss(.1, .22, .2, 'lowpass', 1500, 260); },
    rocket() { hiss(0, .42, .16, 'bandpass', 420, 2000, .8); tone(0, [[0, 210], [.42, 820]], .42, .1, 'sawtooth', 0, 0, ['lowpass', 1100]); },
    boom(p = .3) { hiss(0, .05, .4, 'highpass', 1600, 800); tone(0, [[0, 210], [.22, 52]], .26 + p * .2, .45 + p * .4); hiss(.02, .26, .28, 'lowpass', 1700, 180); },
    zap(p = .3) { for (let i = 0; i < 4 + p * 5; i++) hiss(i * .045, .03, .26 + Math.random() * .14, 'highpass', vary(3600), vary(6800)); tone(0, [[0, 130], [.26, 92]], .26 + p * .2, .24, 'sawtooth', 60, 47, ['bandpass', 1900, 1.4]); },
    // 통! : 딱 소리 + 통통한 몸통 소리. 이어질수록 음이 올라가요
    bonk(combo = 0) {
      const f = PENTA[Math.min(combo, 9)] / 2;
      hiss(0, .03, .4, 'bandpass', 2400, 1500, 1.2);
      tone(0, [[0, vary(f * 1.5)], [.07, f * .62]], .17, .6);
    },
    // 부품이 부딪치는 소리: 나무는 딱딱, 블록은 달그락, 쇠는 깡
    clack(p = .5) {
      const kind = typeof SKIN === 'undefined' ? 'wood' : SKIN.kind, v = .16 + p * .22;
      if (kind === 'wood') { hiss(0, .025, v, 'bandpass', 1100, 700, 2); for (const [a, f] of [[0, 430], [.07, 350], [.13, 510]]) tone(a, [[0, vary(f)], [.05, f * .8]], .07, v); }
      if (kind === 'block') { hiss(0, .02, v, 'highpass', 3000, 2200); for (const [a, f] of [[0, 900], [.05, 1250], [.1, 760]]) tone(a, [[0, vary(f)], [.03, f * .85]], .05, v, 'triangle'); }
      if (kind === 'metal') { hiss(0, .03, v, 'highpass', 4200, 2600); for (const [m, g] of [[1, 1], [2.76, .5], [5.4, .25]]) tone(0, [[0, vary(310 * m)], [.4, 306 * m]], .2 + p * .3, v * g, 'triangle'); }
    },
    pop(i = 0) { const f = PENTA[i % 10] * 1.5; tone(0, [[0, f * .6], [.045, f * 1.25]], .09, .34); },
    tick() { tone(0, [[0, vary(1500)], [.03, 900]], .05, .16, 'triangle'); },
    charge(k) { const f = 260 * 2 ** (k * 2); tone(0, [[0, f], [.08, f * 1.3]], .12, .36, 'triangle'); hiss(0, .03, .07, 'highpass', 4000, 5000); },
    raise() { tone(0, [[0, 180], [.55, 780]], .55, .2, 'triangle', 14, 9); },
    swing() { hiss(0, .2, .5, 'bandpass', 400, 3200, 1.6); },
    // 뿅!! : 바람 빠지는 장난감 소리 두 겹 + 묵직한 바닥 소리
    squeak() {
      tone(0, [[0, 170], [.2, 44]], .3, .95); hiss(0, .07, .5, 'lowpass', 1800, 500);
      for (const [m, v] of [[1, .3], [1.51, .13]]) tone(.015, [[0, 620 * m], [.06, 1500 * m], [.16, 1180 * m], [.3, 640 * m]], .3, v, 'sawtooth', 26, 31, ['bandpass', 1500 * m, 2.2]);
      for (const [m, v] of [[1, .17], [1.5, .07]]) tone(.42, [[0, 700 * m], [.12, 1250 * m]], .13, v, 'sawtooth', 20, 34, ['bandpass', 1300 * m, 2.4]);
    },
    boing() { tone(0, [[0, 150], [.1, 430], [.6, 250]], .62, .5, 'triangle', 95, 17); },
    dizzy() { for (let i = 0; i < 6; i++) tone(i * .17, [[0, 1900 + (i % 2) * 380], [.05, 2500 + (i % 2) * 300], [.1, 2000]], .1, .07); },
    right(i = 0) { const f = [659, 784, 1047][i % 3]; tone(0, [[0, f], [.3, f]], .34, .26, 'triangle'); tone(.06, [[0, f * 1.5], [.3, f * 1.5]], .36, .16, 'triangle'); },
    fly() { tone(0, [[0, 420], [.75, 2300]], .8, .2, 'sine', 24, 11); },
    steal() { tone(0, [[0, 300], [.12, 620]], .14, .4, 'triangle'); for (const [i, f] of [[0, 196], [1, 156], [2, 131]]) tone(.14 + i * .13, [[0, f], [.12, f * .97]], .16, .34, 'sawtooth', 0, 0, ['lowpass', 900]); }, // 휙 낚아채고 흐흐흐
    join() { tone(0, [[0, 520], [.12, 800]], .16, .26, 'triangle'); },
    ready() { tone(0, [[0, vary(980)], [.05, 760]], .07, .15, 'triangle'); },
    clock() { tone(0, [[0, 1150], [.04, 1000]], .05, .2, 'triangle'); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(i * .13, [[0, f], [.4, f]], .42, .3, 'triangle')); },
    flee() { for (let i = 0; i < 7; i++) tone(i * .11, [[0, 620 - i * 50], [.07, 420 - i * 40]], .08, .3, 'triangle'); },
    // 쾅 : 낮게 떨어지는 북소리 + 찢어지는 앞머리 / 먹물이 종이에 철퍽
    heavy() { hiss(0, .05, .6, 'highpass', 1800, 900); tone(0, [[0, 150], [.35, 38]], .6, 1); hiss(.01, .3, .35, 'lowpass', 900, 120); },
    splash() { hiss(0, .12, .4, 'bandpass', 1600, 420, .8); hiss(.07, .3, .22, 'bandpass', 900, 260, .7); for (let i = 0; i < 4; i++) tone(.1 + i * .06, [[0, vary(380 + i * 90)], [.04, 900]], .06, .1); },
    star() { [2093, 2637, 3136, 4186].forEach((f, i) => tone(i * .055, [[0, f], [.5, f]], .55, .1)); },
  };
}

const Sound = (() => {
  let ac, box, mute = load('monster.mute', false), voice = null;
  const pick = () => { voice = window.speechSynthesis?.getVoices().find(v => v.lang.startsWith('ko')) || null; };
  pick(); window.speechSynthesis?.addEventListener?.('voiceschanged', pick);
  return {
    fx(name, ...a) { // 화면을 한 번 누르기 전에는 브라우저가 소리를 막아요. 쌓였다가 한꺼번에 나오지 않게 건너뛰어요
      if (mute || navigator.userActivation?.hasBeenActive === false) return;
      try { if (!ac) { ac = new AudioContext(); box = makeSfx(ac); } if (ac.state === 'suspended') ac.resume(); box[name](...a); } catch (e) { console.warn(e); }
    },
    say(text) { // 낮고 굵은 목소리. 한국어 목소리가 없는 컴퓨터에서는 입만 움직여요
      if (mute || !window.speechSynthesis) return;
      speechSynthesis.cancel(); if (!voice) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR'; u.voice = voice; u.pitch = .35; u.rate = .85; speechSynthesis.speak(u);
    },
    hush: () => window.speechSynthesis?.cancel(),
    get mute() { return mute; },
    set mute(v) { mute = v; store('monster.mute', v); if (v) window.speechSynthesis?.cancel(); },
  };
})();
