// 저장소 추상화: 환경변수에 Redis 정보가 있으면 Upstash Redis(=Vercel 배포용),
// 없으면 로컬 data.json 파일을 사용한다. 앱 코드는 이 둘을 구분하지 않는다.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');
const KEY = 'galmaerer:db';

export const EMPTY = {
  users: [],
  hobbies: [],
  missions: [],
  proofs: [],
  questions: [],
  progress: [],
  masters: [],
  comments: [],
  likes: [],
  sessions: {},
  seq: 1
};

// Upstash/Vercel KV 둘 다의 환경변수 이름을 지원
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const usingRedis = !!(REDIS_URL && REDIS_TOKEN);

// Redis 클라이언트는 필요할 때 한 번만 초기화(지연 로딩) → 번들러 호환성 안전
let redisPromise = null;
function getRedis() {
  if (!usingRedis) return null;
  if (!redisPromise) {
    redisPromise = import('@upstash/redis').then(m => new m.Redis({ url: REDIS_URL, token: REDIS_TOKEN }));
  }
  return redisPromise;
}

export async function loadRaw() {
  const rp = getRedis();
  if (rp) {
    const redis = await rp;
    const data = await redis.get(KEY); // Upstash가 JSON 자동 역직렬화
    return data || null;
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return null;
  }
}

export async function saveRaw(data) {
  const rp = getRedis();
  if (rp) {
    const redis = await rp;
    await redis.set(KEY, data);
    return;
  }
  try {
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, DATA_FILE);
  } catch (e) {
    // 서버리스에서 Redis 없이 실행되면 파일쓰기가 불가하다 → 경고만 남기고 진행
    console.warn('⚠️  데이터를 저장하지 못했어요. Vercel 배포라면 Upstash Redis 연결이 필요합니다.', e.message);
  }
}
