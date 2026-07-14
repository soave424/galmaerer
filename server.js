// 로컬 개발용 실행 진입점. (Vercel 배포는 api/index.js 를 사용)
import app from './app.js';
import { usingRedis } from './store.js';

const PORT = process.env.PORT || 3100;
app.listen(PORT, () => {
  console.log(`\n  🐦 갈매러가 http://localhost:${PORT} 에서 날고 있어요!`);
  console.log(`  저장소: ${usingRedis ? 'Upstash Redis' : '로컬 data.json 파일'}\n`);
});
