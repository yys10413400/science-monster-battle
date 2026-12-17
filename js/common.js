// 선생님 화면과 학생 화면이 함께 쓰는 것들
const PEER_PREFIX = 'science-monster-', GAME = 'science'; // GAME: 다른 과목 방에 잘못 들어가지 않게 서로 확인해요
// PeerJS에 들어 있던 무료 중계 서버가 없어져서(2026-12 확인) 주소 찾기 서버만 써요. 기기끼리 바로 이어져야 해요
const NET = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
const PENCILS = ['#F0301A', '#2F86FF', '#FFB800', '#1FB573', '#9257F0', '#FF6BA6', '#12B5CC', '#BD6A2C']; // 자석 색
const COLOR_NAMES = ['빨간', '파란', '노란', '초록', '보라', '분홍', '청록', '갈'];
const LEVELS = { 1: { grade: '1~2학년', how: '바른 말 고르기', sec: 35 }, 2: { grade: '3~4학년', how: '틀린 말 찾고 고르기', sec: 45 }, 3: { grade: '5~6학년', how: '틀린 말 찾고 넷 중에 고르기', sec: 55 } };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const ALL = Object.values(BANK).flat();
const byId = id => ALL.find(q => q.id === id);

// 문제 q의 문장에서 틀린 말 자리에 x를 넣고 tag로 감싸요. u 틀린 말 밑줄, b 바른 말, mark 선생님이 고른 말
const put = (q, x) => q.s.slice(0, q.at) + x + q.s.slice(q.at + q.w.length);
const mark = (q, x, tag, before = '') => esc(q.s.slice(0, q.at)) + before + `<${tag}>${esc(x)}</${tag}>` + esc(q.s.slice(q.at + q.w.length));
// 문장을 어절로 나누고, 틀린 말과 겹치는 어절에 표시해요
const words = q => [...q.s.matchAll(/\S+/g)].map(m => ({ t: m[0], hit: m.index < q.at + q.w.length && m.index + m[0].length > q.at }));

/* ---------- 학생이 던지는 자석 ---------- */
const MAGNET = 'M166 42H96A58 58 0 0 0 96 158H166V116H96A16 16 0 0 1 96 84H166Z';
const magnetArt = color => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><path d="${MAGNET}" fill="#0a0a0c" stroke="#0a0a0c" stroke-width="18" stroke-linejoin="round"/><path d="${MAGNET}" fill="${color}"/><path d="M136 42H166V84H136ZM136 116H166V158H136Z" fill="#dfe3e8"/><path d="M136 72H166V84H136ZM136 146H166V158H136Z" fill="#9aa3ad"/><path d="M122 55H98A45 45 0 0 0 54 92" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="9" stroke-linecap="round"/></svg>`);
const magnet = (i, cls = '') => `<img class="magnet ${cls}" src="${magnetArt(PENCILS[i])}" alt="">`; // 오른쪽을 보고 있어요

async function keepAwake() {
  const on = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', on); on();
}
