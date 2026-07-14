import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, initDB } from './db.js';
import { isClean, findBadWords, rateLimit } from './moderation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json({ limit: '8mb' })); // 이미지 base64 허용
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public'))); // 로컬 정적 서빙 (Vercel은 정적 직접 서빙)

// 모든 API 요청 전에 저장소에서 최신 상태를 로드한다.
app.use(async (req, res, next) => {
  try { await initDB(); next(); }
  catch (e) { console.error('DB load error', e); res.status(500).json({ error: '데이터 로드 중 오류가 발생했어요.' }); }
});

// ---------- 유틸 ----------
const D = () => db.data;

function publicUser(u) {
  if (!u) return null;
  return { id: u.id, username: u.username, nickname: u.nickname };
}

function currentUser(req) {
  const token = req.cookies?.gm_token;
  if (!token) return null;
  const uid = D().sessions[token];
  if (!uid) return null;
  return D().users.find(u => u.id === uid) || null;
}

function requireAuth(req, res, next) {
  const u = currentUser(req);
  if (!u) return res.status(401).json({ error: '로그인이 필요합니다.' });
  req.user = u;
  next();
}

function getProgress(userId, hobbyId) {
  let p = D().progress.find(x => x.userId === userId && x.hobbyId === hobbyId);
  if (!p) {
    p = { userId, hobbyId, points: 0, completedMissionIds: [] };
    D().progress.push(p);
  }
  return p;
}

function isMaster(userId, hobbyId) {
  return D().masters.some(m => m.userId === userId && m.hobbyId === hobbyId);
}

function hallOfFame(hobbyId) {
  return D().masters
    .filter(m => m.hobbyId === hobbyId)
    .sort((a, b) => b.score - a.score || a.passedAt - b.passedAt)
    .map(m => {
      const u = D().users.find(u => u.id === m.userId);
      return { nickname: u?.nickname || '알수없음', score: m.score, passedAt: m.passedAt };
    });
}

// ---------- 인증(회원) ----------
app.post('/api/register', async (req, res) => {
  const { username, password, nickname } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: '아이디와 비밀번호를 입력하세요.' });
  if (String(password).length < 4) return res.status(400).json({ error: '비밀번호는 4자 이상이어야 합니다.' });
  if (D().users.some(u => u.username === username)) return res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
  const nick = (nickname || username).trim();
  if (!isClean(nick)) return res.status(400).json({ error: '닉네임에 부적절한 표현이 있어요.' });

  const user = {
    id: db.id(),
    username,
    nickname: nick,
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: Date.now()
  };
  D().users.push(user);
  const token = crypto.randomBytes(24).toString('hex');
  D().sessions[token] = user.id;
  await db.save();
  res.cookie('gm_token', token, { httpOnly: true, sameSite: 'lax' });
  res.json({ user: publicUser(user) });
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body || {};
  const user = D().users.find(u => u.username === username);
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  D().sessions[token] = user.id;
  await db.save();
  res.cookie('gm_token', token, { httpOnly: true, sameSite: 'lax' });
  res.json({ user: publicUser(user) });
});

app.post('/api/logout', async (req, res) => {
  const token = req.cookies?.gm_token;
  if (token) { delete D().sessions[token]; await db.save(); }
  res.clearCookie('gm_token');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  res.json({ user: publicUser(currentUser(req)) });
});

// ---------- 취미 페이지 ----------
app.get('/api/hobbies', (req, res) => {
  const q = (req.query.q || '').toString().trim().toLowerCase();
  let list = D().hobbies;
  if (q) {
    list = list.filter(h =>
      h.name.toLowerCase().includes(q) ||
      (h.description || '').toLowerCase().includes(q) ||
      (h.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }
  const result = list.map(h => ({
    id: h.id,
    name: h.name,
    icon: h.icon,
    description: h.description,
    tags: h.tags || [],
    missionCount: D().missions.filter(m => m.hobbyId === h.id).length,
    masterCount: D().masters.filter(m => m.hobbyId === h.id).length
  }));
  res.json({ hobbies: result });
});

app.get('/api/hobbies/:id', (req, res) => {
  const id = Number(req.params.id);
  const h = D().hobbies.find(x => x.id === id);
  if (!h) return res.status(404).json({ error: '취미 페이지를 찾을 수 없습니다.' });
  const host = D().users.find(u => u.id === h.hostId);
  const missions = D().missions.filter(m => m.hobbyId === id);
  const me = currentUser(req);
  let myProgress = null, unlocked = false, iAmMaster = false, myCompleted = [];
  if (me) {
    const p = getProgress(me.id, id);
    myProgress = p.points;
    myCompleted = p.completedMissionIds;
    unlocked = p.points >= h.quizThreshold;
    iAmMaster = isMaster(me.id, id);
  }
  res.json({
    hobby: {
      id: h.id, name: h.name, icon: h.icon, description: h.description,
      tags: h.tags || [], experienceLink: h.experienceLink || '',
      quizThreshold: h.quizThreshold, hostName: host?.nickname || '갈매러'
    },
    missions,
    hallOfFame: hallOfFame(id),
    questionCount: D().questions.filter(qq => qq.hobbyId === id).length,
    my: me ? { points: myProgress, unlocked, isMaster: iAmMaster, completedMissionIds: myCompleted } : null
  });
});

app.post('/api/hobbies', requireAuth, async (req, res) => {
  const { name, icon, description, experienceLink, quizThreshold, tags, missions, questions } = req.body || {};
  if (!name || !description) return res.status(400).json({ error: '취미 이름과 소개글을 입력하세요.' });
  if (!isClean(name) || !isClean(description)) return res.status(400).json({ error: '부적절한 표현이 포함되어 있어요.' });
  if (!Array.isArray(missions) || missions.length === 0) return res.status(400).json({ error: '미션을 1개 이상 추가하세요.' });
  if (!Array.isArray(questions) || questions.length < 3) return res.status(400).json({ error: '취미 시험 문제를 3개 이상 만들어 주세요.' });

  const hobby = {
    id: db.id(),
    name: name.trim(),
    icon: icon || '⭐',
    description: description.trim(),
    tags: (tags || []).map(t => t.trim()).filter(Boolean),
    experienceLink: (experienceLink || '').trim(),
    quizThreshold: Number(quizThreshold) > 0 ? Number(quizThreshold) : 30,
    hostId: req.user.id,
    createdAt: Date.now()
  };
  D().hobbies.push(hobby);

  for (const m of missions) {
    if (!m.title) continue;
    D().missions.push({
      id: db.id(), hobbyId: hobby.id,
      title: m.title.trim(),
      description: (m.description || '').trim(),
      points: Number(m.points) > 0 ? Number(m.points) : 10
    });
  }
  for (const qq of questions) {
    if (!qq.question || !Array.isArray(qq.options) || qq.options.length < 2) continue;
    D().questions.push({
      id: db.id(), hobbyId: hobby.id, authorId: req.user.id,
      question: qq.question.trim(),
      options: qq.options.map(o => String(o).trim()),
      correctIndex: Number(qq.correctIndex) || 0,
      source: 'host'
    });
  }
  await db.save();
  res.json({ hobby: { id: hobby.id } });
});

// ---------- 미션 인증 (= 취미인스타 게시물) ----------
app.post('/api/proofs', requireAuth, async (req, res) => {
  const { missionId, text, image, isPublic } = req.body || {};
  const mission = D().missions.find(m => m.id === Number(missionId));
  if (!mission) return res.status(404).json({ error: '미션을 찾을 수 없습니다.' });
  if (!text || String(text).trim().length < 2) return res.status(400).json({ error: '인증 내용을 적어주세요.' });

  const bad = findBadWords(text);
  if (bad.length) return res.status(400).json({ error: '부적절한 표현이 감지되었어요. 따뜻한 말로 남겨주세요.' });
  if (!rateLimit(req.user.id, 'proof', 3000)) return res.status(429).json({ error: '너무 빠르게 올리고 있어요. 잠시 후 다시 시도하세요.' });

  const p = getProgress(req.user.id, mission.hobbyId);
  let earned = 0;
  if (!p.completedMissionIds.includes(mission.id)) {
    p.completedMissionIds.push(mission.id);
    p.points += mission.points;
    earned = mission.points;
  }

  const proof = {
    id: db.id(),
    missionId: mission.id,
    hobbyId: mission.hobbyId,
    userId: req.user.id,
    text: String(text).trim(),
    image: image && String(image).startsWith('data:image') ? image : null,
    isPublic: isPublic !== false,
    createdAt: Date.now()
  };
  D().proofs.push(proof);
  await db.save();
  res.json({ ok: true, earned, totalPoints: p.points, unlocked: p.points >= (D().hobbies.find(h => h.id === mission.hobbyId)?.quizThreshold ?? 30) });
});

function decorateProof(pr, me) {
  const u = D().users.find(u => u.id === pr.userId);
  const hobby = D().hobbies.find(h => h.id === pr.hobbyId);
  const mission = D().missions.find(m => m.id === pr.missionId);
  const likeCount = D().likes.filter(l => l.proofId === pr.id).length;
  const comments = D().comments.filter(c => c.proofId === pr.id).map(c => {
    const cu = D().users.find(u => u.id === c.userId);
    return { id: c.id, nickname: cu?.nickname || '익명', text: c.text, createdAt: c.createdAt };
  });
  return {
    id: pr.id,
    nickname: u?.nickname || '익명',
    hobbyName: hobby?.name || '',
    hobbyIcon: hobby?.icon || '⭐',
    hobbyId: pr.hobbyId,
    missionTitle: mission?.title || '',
    text: pr.text,
    image: pr.image,
    isPublic: pr.isPublic,
    createdAt: pr.createdAt,
    likeCount,
    likedByMe: me ? D().likes.some(l => l.proofId === pr.id && l.userId === me.id) : false,
    mine: me ? pr.userId === me.id : false,
    comments
  };
}

// 취미인스타 피드 (공개글 + 내 글)
app.get('/api/insta', (req, res) => {
  const me = currentUser(req);
  const hobbyId = req.query.hobbyId ? Number(req.query.hobbyId) : null;
  let list = D().proofs.filter(p => p.isPublic || (me && p.userId === me.id));
  if (hobbyId) list = list.filter(p => p.hobbyId === hobbyId);
  list = list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  res.json({ posts: list.map(p => decorateProof(p, me)) });
});

app.post('/api/proofs/:id/like', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const pr = D().proofs.find(p => p.id === id);
  if (!pr) return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
  const existing = D().likes.find(l => l.proofId === id && l.userId === req.user.id);
  if (existing) {
    db.data.likes = D().likes.filter(l => !(l.proofId === id && l.userId === req.user.id));
  } else {
    D().likes.push({ proofId: id, userId: req.user.id });
  }
  await db.save();
  res.json({ likeCount: D().likes.filter(l => l.proofId === id).length, liked: !existing });
});

app.patch('/api/proofs/:id', requireAuth, async (req, res) => {
  const pr = D().proofs.find(p => p.id === Number(req.params.id));
  if (!pr) return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
  if (pr.userId !== req.user.id) return res.status(403).json({ error: '본인 게시물만 수정할 수 있어요.' });
  if (typeof req.body.isPublic === 'boolean') pr.isPublic = req.body.isPublic;
  await db.save();
  res.json({ ok: true, isPublic: pr.isPublic });
});

app.post('/api/proofs/:id/comments', requireAuth, async (req, res) => {
  const pr = D().proofs.find(p => p.id === Number(req.params.id));
  if (!pr) return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
  const text = (req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: '댓글 내용을 입력하세요.' });
  const bad = findBadWords(text);
  if (bad.length) return res.status(400).json({ error: '악플로 감지되어 등록할 수 없어요. 응원의 댓글을 남겨주세요! 💛' });
  if (!rateLimit(req.user.id, 'comment', 2000)) return res.status(429).json({ error: '잠시 후 다시 시도하세요.' });
  const c = { id: db.id(), proofId: pr.id, userId: req.user.id, text, createdAt: Date.now() };
  D().comments.push(c);
  await db.save();
  res.json({ comment: { id: c.id, nickname: req.user.nickname, text: c.text, createdAt: c.createdAt } });
});

// ---------- 취미 시험 (문제은행 + 랜덤 10문제) ----------
app.get('/api/hobbies/:id/quiz', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const h = D().hobbies.find(x => x.id === id);
  if (!h) return res.status(404).json({ error: '취미를 찾을 수 없습니다.' });
  const p = getProgress(req.user.id, id);
  if (p.points < h.quizThreshold) {
    return res.status(403).json({ error: `아직 잠겨 있어요. ${h.quizThreshold}포인트가 필요합니다. (현재 ${p.points}점)` });
  }
  const pool = D().questions.filter(q => q.hobbyId === id);
  if (pool.length < 1) return res.status(400).json({ error: '아직 등록된 문제가 없어요.' });
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(10, pool.length));
  const questions = shuffled.map(q => ({ id: q.id, question: q.question, options: q.options }));
  res.json({ questions, passLine: Math.ceil(questions.length * 0.7) });
});

app.post('/api/hobbies/:id/quiz', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const h = D().hobbies.find(x => x.id === id);
  if (!h) return res.status(404).json({ error: '취미를 찾을 수 없습니다.' });
  const answers = req.body?.answers || [];
  if (!Array.isArray(answers) || answers.length === 0) return res.status(400).json({ error: '답안이 없습니다.' });

  let correct = 0;
  for (const a of answers) {
    const q = D().questions.find(qq => qq.id === Number(a.questionId));
    if (q && Number(a.choice) === q.correctIndex) correct++;
  }
  const total = answers.length;
  const passLine = Math.ceil(total * 0.7);
  const passed = correct >= passLine;

  if (passed) {
    const already = isMaster(req.user.id, id);
    const score = Math.round((correct / total) * 100);
    if (!already) {
      D().masters.push({ userId: req.user.id, hobbyId: id, score, passedAt: Date.now() });
    } else {
      const m = D().masters.find(m => m.userId === req.user.id && m.hobbyId === id);
      if (m && score > m.score) { m.score = score; m.passedAt = Date.now(); }
    }
    await db.save();
  }
  res.json({ correct, total, passLine, passed, becameMaster: passed && isMaster(req.user.id, id) });
});

// 마스터(또는 호스트)가 문제은행에 문제 추가
app.post('/api/hobbies/:id/questions', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const h = D().hobbies.find(x => x.id === id);
  if (!h) return res.status(404).json({ error: '취미를 찾을 수 없습니다.' });
  if (!isMaster(req.user.id, id) && h.hostId !== req.user.id) {
    return res.status(403).json({ error: '시험을 통과한 마스터만 문제를 낼 수 있어요.' });
  }
  const { question, options, correctIndex } = req.body || {};
  if (!question || !Array.isArray(options) || options.length < 2) return res.status(400).json({ error: '문제와 보기 2개 이상을 입력하세요.' });
  if (!isClean(question) || options.some(o => !isClean(o))) return res.status(400).json({ error: '부적절한 표현이 포함되어 있어요.' });
  const q = {
    id: db.id(), hobbyId: id, authorId: req.user.id,
    question: question.trim(),
    options: options.map(o => String(o).trim()),
    correctIndex: Number(correctIndex) || 0,
    source: h.hostId === req.user.id ? 'host' : 'master'
  };
  D().questions.push(q);
  await db.save();
  res.json({ ok: true, questionCount: D().questions.filter(x => x.hobbyId === id).length });
});

// ---------- 마이페이지: 배지 & 인증서 ----------
app.get('/api/me/achievements', requireAuth, (req, res) => {
  const uid = req.user.id;
  const badges = D().progress
    .filter(p => p.userId === uid && p.completedMissionIds.length > 0)
    .map(p => {
      const h = D().hobbies.find(h => h.id === p.hobbyId);
      return {
        hobbyId: p.hobbyId,
        hobbyName: h?.name || '',
        icon: h?.icon || '⭐',
        points: p.points,
        completedCount: p.completedMissionIds.length
      };
    });
  const certificates = D().masters
    .filter(m => m.userId === uid)
    .map(m => {
      const h = D().hobbies.find(h => h.id === m.hobbyId);
      return { hobbyId: m.hobbyId, hobbyName: h?.name || '', icon: h?.icon || '🏅', score: m.score, passedAt: m.passedAt };
    });
  res.json({ nickname: req.user.nickname, badges, certificates });
});

// SPA fallback (로컬 실행용; Vercel은 vercel.json 라우팅이 처리)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

export default app;
