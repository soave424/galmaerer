// 악플 방지 모듈: 금칙어 필터 + 도배(레이트리밋) 방지
const BANNED = [
  '바보', '멍청', '병신', '죽어', '꺼져', '싫어죽', '못생', '한심', '쓰레기',
  '재수없', '짜증나', '닥쳐', '개새', '미친놈', '미친년', '씨발', '시발', '개소리',
  '븅신', 'ㅂㅅ', 'ㅄ', '지랄', 'ㅗ', 'fuck', 'shit', 'stupid', 'idiot', 'ugly', 'loser'
];

// 자모/공백/특수문자를 걷어내 우회를 어느 정도 차단
function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s._\-*~!@#$%^&()+=]/g, '');
}

export function findBadWords(text) {
  const norm = normalize(text);
  const raw = String(text || '').toLowerCase();
  const hits = [];
  for (const w of BANNED) {
    if (norm.includes(normalize(w)) || raw.includes(w.toLowerCase())) hits.push(w);
  }
  return hits;
}

export function isClean(text) {
  return findBadWords(text).length === 0;
}

// 사용자별 최근 작성 시각 기록 → 도배 방지
const lastAction = new Map();
export function rateLimit(userId, key = 'default', minGapMs = 3000) {
  const k = `${userId}:${key}`;
  const now = Date.now();
  const prev = lastAction.get(k) || 0;
  if (now - prev < minGapMs) return false;
  lastAction.set(k, now);
  return true;
}
