// 파일 기반 초경량 데이터베이스 (네이티브 컴파일 불필요)
// data.json 하나에 모든 컬렉션을 담고, 변경 시 임시파일 → rename 으로 안전하게 저장한다.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');

const EMPTY = {
  users: [],
  hobbies: [],
  missions: [],
  proofs: [],       // 미션 인증 (취미인스타 게시물)
  questions: [],    // 취미별 문제은행
  progress: [],     // { userId, hobbyId, points, completedMissionIds:[] }
  masters: [],      // { userId, hobbyId, score, passedAt }  = 명예의 전당
  comments: [],     // 인증글 댓글
  likes: [],        // { userId, proofId }
  sessions: {},     // token -> userId
  seq: 1
};

let cache = null;

function load() {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    cache = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    cache = JSON.parse(JSON.stringify(EMPTY));
  }
  return cache;
}

let saveTimer = null;
function save() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

// 잦은 쓰기를 모아서 저장 (디바운스) + 즉시 저장 옵션
function persist(immediate = false) {
  if (immediate) {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    save();
    return;
  }
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; save(); }, 200);
}

export const db = {
  get data() { return load(); },
  id() {
    const d = load();
    return d.seq++;
  },
  save: persist
};

export function resetForSeed() {
  cache = JSON.parse(JSON.stringify(EMPTY));
  save();
  return cache;
}
