// 인메모리 상태 + 저장소 연결. 각 요청 시작 시 initDB()로 최신 상태를 로드하고,
// 변경 후 db.save()로 저장한다. (로컬=파일, Vercel=Redis)
import { EMPTY, loadRaw, saveRaw } from './store.js';
import { applySeed } from './seed.js';

let state = null;

export const db = {
  get data() { return state; },
  id() { return state.seq++; },
  async save() { await saveRaw(state); }
};

// 요청마다 호출: 저장소에서 최신 상태를 읽어 온다. 비어 있으면 예시 데이터를 심는다.
export async function initDB() {
  const raw = await loadRaw();
  state = raw ? { ...structuredClone(EMPTY), ...raw } : structuredClone(EMPTY);
  if (!state.hobbies || state.hobbies.length === 0) {
    applySeed(db);
    await saveRaw(state);
  }
  return db;
}
