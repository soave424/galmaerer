// ===== 갈매러 프론트엔드 SPA =====
const app = document.getElementById('app');
const authSlot = document.getElementById('auth-slot');
let me = null;

// ---------- 공통 유틸 ----------
async function api(method, path, body) {
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const res = await fetch(path, opt);
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || '문제가 발생했어요.');
  return data;
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function toast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show ' + type;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = 'toast', 2600);
}
function ago(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return '방금 전';
  if (s < 3600) return Math.floor(s / 60) + '분 전';
  if (s < 86400) return Math.floor(s / 3600) + '시간 전';
  return Math.floor(s / 86400) + '일 전';
}
function go(hash) { location.hash = hash; }

// ---------- 인증 상태 ----------
async function refreshMe() {
  try { const d = await api('GET', '/api/me'); me = d.user; } catch { me = null; }
  renderAuthSlot();
}
function renderAuthSlot() {
  if (me) {
    authSlot.innerHTML = `<span class="badge-mini" style="margin-left:6px">👋 ${esc(me.nickname)}</span> <button class="btn ghost sm" id="logout-btn">로그아웃</button>`;
    document.getElementById('logout-btn').onclick = async () => { await api('POST', '/api/logout'); me = null; renderAuthSlot(); toast('로그아웃 했어요'); route(); };
  } else {
    authSlot.innerHTML = `<a href="#/login" class="btn sm" data-nav>로그인</a>`;
  }
}

// ---------- 로그인 게이트 ----------
function needLogin(msg) {
  toast(msg || '로그인이 필요해요', 'err');
  go('#/login?next=' + encodeURIComponent(location.hash));
}

// ==================================================================
// 뷰: 홈
// ==================================================================
async function viewHome() {
  app.innerHTML = `
  <section class="hero">
    <h1>좋아하는 걸로 나를 증명해요</h1>
    <p class="tag">성적이 아닌 <b>매력</b>을 인증하는 곳, 갈매러 🐦</p>
    <div class="search-wrap">
      <input id="search" type="text" placeholder="🔍 관심 있는 취미를 검색해요 (예: 그림, 동물, 줄넘기)" />
      <button class="btn" id="search-btn">검색</button>
    </div>
    <p class="hint">마음에 드는 취미를 눌러 도전 미션을 시작해 보세요!</p>
  </section>
  <div id="hobby-grid" class="grid"></div>`;

  const gridEl = document.getElementById('hobby-grid');
  const input = document.getElementById('search');
  async function load(q) {
    const d = await api('GET', '/api/hobbies' + (q ? '?q=' + encodeURIComponent(q) : ''));
    if (d.hobbies.length === 0) {
      gridEl.innerHTML = `<div class="empty" style="grid-column:1/-1">검색 결과가 없어요. 새 취미를 만들어 볼까요?</div>`;
    } else {
      gridEl.innerHTML = d.hobbies.map(h => `
        <div class="hobby-card" data-id="${h.id}">
          <span class="ic">${esc(h.icon)}</span>
          <div class="nm">${esc(h.name)}</div>
          <div class="meta">미션 ${h.missionCount} · 🏅 ${h.masterCount}명</div>
        </div>`).join('');
    }
    gridEl.innerHTML += `<div class="hobby-card add" id="add-card"><span class="ic">➕</span><div class="nm">취미 만들기</div><div class="meta">호스트가 되어보세요</div></div>`;
    gridEl.querySelectorAll('.hobby-card[data-id]').forEach(c => c.onclick = () => go('#/hobby/' + c.dataset.id));
    document.getElementById('add-card').onclick = () => go('#/create');
  }
  document.getElementById('search-btn').onclick = () => load(input.value.trim());
  input.addEventListener('keydown', e => { if (e.key === 'Enter') load(input.value.trim()); });
  input.addEventListener('input', () => load(input.value.trim()));
  load('');
}

// ==================================================================
// 뷰: 취미 상세
// ==================================================================
async function viewHobby(id) {
  app.innerHTML = `<div class="loading">불러오는 중…</div>`;
  let d;
  try { d = await api('GET', '/api/hobbies/' + id); } catch (e) { app.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const h = d.hobby;

  const hall = d.hallOfFame.length
    ? d.hallOfFame.map((m, i) => `
      <div class="hall-row">
        <span class="rank">${i === 0 ? '<span class="crown">👑</span>' : (i + 1)}</span>
        <span class="nick">${esc(m.nickname)}</span>
        <span class="sc">${m.score}점</span>
      </div>`).join('')
    : `<div class="hall-empty">아직 명예의 전당이 비어 있어요.<br/>첫 번째 마스터가 되어보세요! 🏅</div>`;

  const my = d.my;
  const pct = my ? Math.min(100, Math.round(my.points / h.quizThreshold * 100)) : 0;

  const missions = d.missions.map(m => {
    const done = my && my.completedMissionIds.includes(m.id);
    return `
    <div class="mission ${done ? 'done' : ''}">
      <div class="m-body">
        <div class="m-title">${done ? '✅ ' : ''}${esc(m.title)}</div>
        ${m.description ? `<div class="m-desc">${esc(m.description)}</div>` : ''}
      </div>
      <span class="pts">+${m.points}P</span>
      <button class="btn sm ${done ? 'mint' : ''}" data-mission="${m.id}" data-title="${esc(m.title)}" data-points="${m.points}">${done ? '다시 인증' : '미션 인증'}</button>
    </div>`;
  }).join('');

  app.innerHTML = `
    <div class="card">
      <div class="hobby-head">
        <div class="big-ic">${esc(h.icon)}</div>
        <div>
          <h1>${esc(h.name)}</h1>
          <div class="small">호스트: ${esc(h.hostName)} · 문제은행 ${d.questionCount}문제</div>
          <div class="chips">${(h.tags || []).map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</div>
        </div>
      </div>
      <p class="mt">${esc(h.description)}</p>
    </div>

    <div class="card">
      <div class="section-title">🏆 명예의 전당</div>
      <div class="hall">${hall}</div>
    </div>

    <div class="card">
      <div class="section-title">🎯 도전 미션 · 미션별 포인트</div>
      ${missions || '<div class="empty">아직 미션이 없어요.</div>'}
    </div>

    <div class="card progress-box">
      <div class="section-title" style="justify-content:center">🎓 취미 시험 도전</div>
      ${my ? `
        <p>내 포인트 <b style="color:var(--coral);font-family:Jua">${my.points}P</b> / 필요 <b>${h.quizThreshold}P</b></p>
        <div class="bar"><span style="width:${pct}%"></span></div>
        ${my.isMaster ? `<p class="pill-info">🎉 당신은 이미 이 취미의 <b>마스터</b>예요! 문제를 출제할 수 있어요.</p>` : ''}
        <button class="btn ${my.unlocked ? 'sun' : ''}" id="quiz-btn" ${my.unlocked ? '' : 'disabled'}>
          ${my.unlocked ? '🎲 랜덤 10문제 도전하기' : `🔒 ${h.quizThreshold}P 모으면 열려요`}
        </button>
        ${(my.isMaster || false) ? `<button class="btn ghost mt" id="add-q-btn">✏️ 문제 출제하기</button>` : ''}
      ` : `<p class="pill-info">로그인하면 미션을 인증하고 시험에 도전할 수 있어요.</p><button class="btn" onclick="location.hash='#/login'">로그인 하러 가기</button>`}
    </div>

    ${h.experienceLink ? `<div class="card"><div class="section-title">🌏 관련 체험 프로그램</div><a class="link-out" href="${esc(h.experienceLink)}" target="_blank" rel="noopener">${esc(h.experienceLink)} ↗</a></div>` : ''}

    <div class="card">
      <div class="section-title">📸 이 취미 인증 모아보기</div>
      <div id="hobby-feed" class="feed"></div>
      <div class="center mt"><a href="#/insta" class="link-out">취미인스타 전체 보기 →</a></div>
    </div>`;

  // 미션 인증 버튼
  app.querySelectorAll('[data-mission]').forEach(b => {
    b.onclick = () => {
      if (!me) return needLogin('미션 인증은 로그인 후 가능해요');
      openProofModal({ id: b.dataset.mission, title: b.dataset.title, points: b.dataset.points, hobbyId: id });
    };
  });
  const quizBtn = document.getElementById('quiz-btn');
  if (quizBtn) quizBtn.onclick = () => { if (!me) return needLogin(); go('#/quiz/' + id); };
  const addQ = document.getElementById('add-q-btn');
  if (addQ) addQ.onclick = () => openAddQuestion(id);

  // 이 취미의 인증 피드
  try {
    const f = await api('GET', '/api/insta?hobbyId=' + id);
    renderFeed(document.getElementById('hobby-feed'), f.posts.slice(0, 6));
  } catch {}
}

// ---------- 미션 인증 모달 ----------
function openProofModal(mission) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-back';
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(20,40,55,.5);display:flex;align-items:center;justify-content:center;z-index:80;padding:16px';
  wrap.innerHTML = `
    <div class="card" style="max-width:440px;width:100%;margin:0">
      <h2>🎯 미션 인증</h2>
      <p class="small">${esc(mission.title)} · <b>+${mission.points}P</b></p>
      <label>인증 사진 (선택)</label>
      <input type="file" id="proof-img" accept="image/*" />
      <div id="preview"></div>
      <label>어떻게 도전했나요?</label>
      <textarea id="proof-text" placeholder="오늘 줄넘기 100개 했어요! 처음엔 힘들었는데 뿌듯해요 :)"></textarea>
      <label class="priv-toggle"><input type="checkbox" id="proof-public" checked style="width:auto"> 취미인스타에 공개하기 (체크 해제 시 나만 보기)</label>
      <div class="row mt">
        <button class="btn ghost" id="proof-cancel">취소</button>
        <button class="btn coral" id="proof-submit">인증 완료 🎉</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  let imgData = null;
  const fileInput = wrap.querySelector('#proof-img');
  fileInput.onchange = () => {
    const file = fileInput.files[0]; if (!file) return;
    if (file.size > 4 * 1024 * 1024) { toast('사진은 4MB 이하로 올려주세요', 'err'); fileInput.value = ''; return; }
    const reader = new FileReader();
    reader.onload = e => { imgData = e.target.result; wrap.querySelector('#preview').innerHTML = `<img src="${imgData}" style="width:100%;border-radius:12px;margin-top:8px"/>`; };
    reader.readAsDataURL(file);
  };
  wrap.querySelector('#proof-cancel').onclick = () => wrap.remove();
  wrap.onclick = e => { if (e.target === wrap) wrap.remove(); };
  wrap.querySelector('#proof-submit').onclick = async () => {
    const text = wrap.querySelector('#proof-text').value.trim();
    const isPublic = wrap.querySelector('#proof-public').checked;
    if (text.length < 2) return toast('인증 내용을 적어주세요', 'err');
    try {
      const r = await api('POST', '/api/proofs', { missionId: mission.id, text, image: imgData, isPublic });
      wrap.remove();
      if (r.earned > 0) toast(`+${r.earned}P 획득! 🎉 (총 ${r.totalPoints}P)`, 'ok');
      else toast('인증 완료! (이미 포인트를 받은 미션이에요)', 'ok');
      viewHobby(mission.hobbyId);
    } catch (e) { toast(e.message, 'err'); }
  };
}

// ---------- 문제 출제 모달 (마스터) ----------
function openAddQuestion(hobbyId) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(20,40,55,.5);display:flex;align-items:center;justify-content:center;z-index:80;padding:16px';
  wrap.innerHTML = `
    <div class="card" style="max-width:460px;width:100%;margin:0">
      <h2>✏️ 문제 출제하기</h2>
      <p class="small">내가 낸 문제가 문제은행에 쌓여 다음 도전자에게 랜덤 출제돼요.</p>
      <label>문제</label>
      <textarea id="q-text" placeholder="예: 줄넘기 전에 가장 먼저 하는 것은?"></textarea>
      <label>보기 (정답 옆 ● 를 눌러 표시)</label>
      <div id="opts"></div>
      <button class="btn ghost sm mt" id="add-opt">+ 보기 추가</button>
      <div class="row mt">
        <button class="btn ghost" id="q-cancel">취소</button>
        <button class="btn mint" id="q-submit">문제 등록</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  let correct = 0;
  const opts = ['', ''];
  function renderOpts() {
    wrap.querySelector('#opts').innerHTML = opts.map((o, i) => `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
        <button data-correct="${i}" class="btn sm ${correct === i ? 'mint' : 'ghost'}" title="정답으로 지정">${correct === i ? '● 정답' : '○'}</button>
        <input type="text" data-opt="${i}" value="${esc(o)}" placeholder="보기 ${i + 1}"/>
      </div>`).join('');
    wrap.querySelectorAll('[data-correct]').forEach(b => b.onclick = () => { correct = +b.dataset.correct; syncOpts(); renderOpts(); });
    wrap.querySelectorAll('[data-opt]').forEach(inp => inp.oninput = () => { opts[+inp.dataset.opt] = inp.value; });
  }
  function syncOpts() { wrap.querySelectorAll('[data-opt]').forEach(inp => opts[+inp.dataset.opt] = inp.value); }
  renderOpts();
  wrap.querySelector('#add-opt').onclick = () => { syncOpts(); if (opts.length < 5) opts.push(''); renderOpts(); };
  wrap.querySelector('#q-cancel').onclick = () => wrap.remove();
  wrap.querySelector('#q-submit').onclick = async () => {
    syncOpts();
    const question = wrap.querySelector('#q-text').value.trim();
    const clean = opts.map(o => o.trim()).filter(Boolean);
    if (!question) return toast('문제를 입력하세요', 'err');
    if (clean.length < 2) return toast('보기를 2개 이상 입력하세요', 'err');
    try {
      await api('POST', `/api/hobbies/${hobbyId}/questions`, { question, options: opts.map(o => o.trim()), correctIndex: correct });
      wrap.remove(); toast('문제가 문제은행에 등록됐어요! 🎉', 'ok'); viewHobby(hobbyId);
    } catch (e) { toast(e.message, 'err'); }
  };
}

// ==================================================================
// 뷰: 퀴즈
// ==================================================================
async function viewQuiz(id) {
  if (!me) return needLogin();
  app.innerHTML = `<div class="loading">문제를 뽑는 중…</div>`;
  let d;
  try { d = await api('GET', `/api/hobbies/${id}/quiz`); }
  catch (e) { app.innerHTML = `<div class="card center"><h2>🔒 아직 도전할 수 없어요</h2><p>${esc(e.message)}</p><button class="btn" onclick="location.hash='#/hobby/${id}'">취미 페이지로</button></div>`; return; }

  const answers = {};
  function render() {
    app.innerHTML = `
      <div class="card">
        <h2>🎲 취미 시험 (${d.questions.length}문제)</h2>
        <p class="small">${d.passLine}문제 이상 맞히면 명예의 전당에 올라 <b>마스터</b>가 돼요!</p>
      </div>
      <div class="card">
        ${d.questions.map((q, qi) => `
          <div class="quiz-q" data-qid="${q.id}">
            <div class="q-text">${qi + 1}. ${esc(q.question)}</div>
            ${q.options.map((o, oi) => `<button class="quiz-opt ${answers[q.id] === oi ? 'sel' : ''}" data-q="${q.id}" data-o="${oi}">${esc(o)}</button>`).join('')}
          </div>`).join('')}
        <button class="btn coral" id="submit-quiz">제출하기</button>
      </div>`;
    app.querySelectorAll('.quiz-opt').forEach(b => b.onclick = () => { answers[+b.dataset.q] = +b.dataset.o; render(); });
    document.getElementById('submit-quiz').onclick = submit;
  }
  async function submit() {
    if (Object.keys(answers).length < d.questions.length) return toast('모든 문제에 답해주세요!', 'err');
    const payload = { answers: Object.entries(answers).map(([questionId, choice]) => ({ questionId: +questionId, choice })) };
    try {
      const r = await api('POST', `/api/hobbies/${id}/quiz`, payload);
      app.innerHTML = `
        <div class="card big-result">
          <div class="em">${r.passed ? '🏅' : '💪'}</div>
          <h2>${r.passed ? '축하해요, 마스터가 됐어요!' : '아쉬워요, 조금만 더!'}</h2>
          <p style="font-size:1.2rem">${r.correct} / ${r.total} 정답 <span class="small">(통과 ${r.passLine}문제)</span></p>
          ${r.passed ? `<p class="pill-info">명예의 전당에 이름이 올랐어요! 이제 이 취미의 문제도 출제할 수 있어요. 🎉</p>` : `<p>미션을 더 해보고 다시 도전해봐요. 문제는 매번 랜덤으로 바뀌어요!</p>`}
          <div class="row mt" style="max-width:320px;margin:16px auto 0">
            <button class="btn ghost" onclick="location.hash='#/hobby/${id}'">취미 페이지로</button>
            ${!r.passed ? `<button class="btn" id="retry">다시 도전</button>` : `<button class="btn sun" onclick="location.hash='#/mypage'">내 인증서 보기</button>`}
          </div>
        </div>`;
      const retry = document.getElementById('retry');
      if (retry) retry.onclick = () => viewQuiz(id);
    } catch (e) { toast(e.message, 'err'); }
  }
  render();
}

// ==================================================================
// 뷰: 취미인스타
// ==================================================================
async function viewInsta() {
  app.innerHTML = `
    <div class="card">
      <h2>📸 취미인스타</h2>
      <p class="small">친구들의 도전을 구경하고 응원해요. 악플은 자동으로 차단돼요 💛</p>
    </div>
    <div id="feed" class="feed"><div class="loading">불러오는 중…</div></div>`;
  const d = await api('GET', '/api/insta');
  if (d.posts.length === 0) { document.getElementById('feed').innerHTML = `<div class="empty" style="column-span:all">아직 인증이 없어요. 첫 인증의 주인공이 되어보세요!</div>`; return; }
  renderFeed(document.getElementById('feed'), d.posts);
}

function renderFeed(container, posts) {
  if (!container) return;
  if (!posts.length) { container.innerHTML = `<div class="empty" style="column-span:all">아직 인증이 없어요.</div>`; return; }
  container.innerHTML = posts.map(p => `
    <div class="post" data-id="${p.id}">
      ${p.image ? `<img src="${p.image}" alt="인증 사진"/>` : ''}
      <div class="body">
        <div class="who">
          <b>${esc(p.nickname)}</b>
          <span class="badge-mini">${esc(p.hobbyIcon)} ${esc(p.hobbyName)}</span>
          <span class="small">· ${ago(p.createdAt)}</span>
        </div>
        <div class="small" style="color:var(--coral);margin-bottom:4px">🎯 ${esc(p.missionTitle)}</div>
        <div class="txt">${esc(p.text)}</div>
        <div class="actions">
          <button class="like ${p.likedByMe ? 'on' : ''}" data-like="${p.id}">${p.likedByMe ? '❤️' : '🤍'} <span>${p.likeCount}</span></button>
          <button class="cmt-toggle" data-c="${p.id}">💬 ${p.comments.length}</button>
          ${p.mine ? `<button class="priv" data-priv="${p.id}" data-cur="${p.isPublic}">${p.isPublic ? '🌐 공개' : '🔒 비공개'}</button>` : ''}
        </div>
        <div class="comments" data-comments="${p.id}" style="display:none">
          ${p.comments.map(c => `<div class="comment"><b>${esc(c.nickname)}</b> ${esc(c.text)}</div>`).join('')}
          <div class="comment-form">
            <input type="text" placeholder="응원 댓글 남기기" data-cinput="${p.id}"/>
            <button class="btn sm" data-csend="${p.id}">등록</button>
          </div>
        </div>
      </div>
    </div>`).join('');

  container.querySelectorAll('[data-like]').forEach(b => b.onclick = async () => {
    if (!me) return needLogin('좋아요는 로그인 후 가능해요');
    try { const r = await api('POST', `/api/proofs/${b.dataset.like}/like`); b.className = 'like ' + (r.liked ? 'on' : ''); b.innerHTML = `${r.liked ? '❤️' : '🤍'} <span>${r.likeCount}</span>`; } catch (e) { toast(e.message, 'err'); }
  });
  container.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const box = container.querySelector(`[data-comments="${b.dataset.c}"]`);
    box.style.display = box.style.display === 'none' ? 'block' : 'none';
  });
  container.querySelectorAll('[data-csend]').forEach(b => b.onclick = async () => {
    if (!me) return needLogin('댓글은 로그인 후 가능해요');
    const id = b.dataset.csend;
    const input = container.querySelector(`[data-cinput="${id}"]`);
    const text = input.value.trim(); if (!text) return;
    try {
      const r = await api('POST', `/api/proofs/${id}/comments`, { text });
      const box = container.querySelector(`[data-comments="${id}"]`);
      const div = document.createElement('div'); div.className = 'comment'; div.innerHTML = `<b>${esc(r.comment.nickname)}</b> ${esc(r.comment.text)}`;
      box.insertBefore(div, box.querySelector('.comment-form'));
      input.value = '';
    } catch (e) { toast(e.message, 'err'); }
  });
  container.querySelectorAll('[data-priv]').forEach(b => b.onclick = async () => {
    const id = b.dataset.priv; const cur = b.dataset.cur === 'true';
    try { const r = await api('PATCH', `/api/proofs/${id}`, { isPublic: !cur }); b.dataset.cur = r.isPublic; b.textContent = r.isPublic ? '🌐 공개' : '🔒 비공개'; toast(r.isPublic ? '공개로 바꿨어요' : '나만 보기로 바꿨어요', 'ok'); } catch (e) { toast(e.message, 'err'); }
  });
}

// ==================================================================
// 뷰: 취미 만들기 (호스트)
// ==================================================================
function viewCreate() {
  if (!me) return needLogin('취미 페이지는 로그인 후 만들 수 있어요');
  const missions = [{ title: '', description: '', points: 15 }];
  const questions = [{ question: '', options: ['', ''], correctIndex: 0 }];

  function render() {
    app.innerHTML = `
      <div class="card">
        <h2>➕ 나만의 취미 페이지 만들기</h2>
        <p class="small">내가 호스트가 되어 미션과 취미 시험 문제를 세팅해요. 학생들이 도전하고 마스터가 됩니다!</p>
        <label>취미 이름</label><input type="text" id="c-name" placeholder="예: 사진 찍기" />
        <div class="row">
          <div><label>아이콘(이모지)</label><input type="text" id="c-icon" placeholder="📷" maxlength="4" /></div>
          <div><label>시험 잠금해제 포인트</label><input type="number" id="c-thresh" value="30" min="10" /></div>
        </div>
        <label>소개글</label><textarea id="c-desc" placeholder="이 취미의 매력을 소개해 주세요!"></textarea>
        <label>태그 (쉼표로 구분)</label><input type="text" id="c-tags" placeholder="풍경, 인물, 스마트폰" />
        <label>관련 체험 프로그램 링크 (선택)</label><input type="text" id="c-link" placeholder="https://..." />
      </div>

      <div class="card">
        <div class="section-title">🎯 도전 미션 · 포인트</div>
        <div id="mission-list"></div>
        <button class="btn ghost sm" id="add-mission">+ 미션 추가</button>
      </div>

      <div class="card">
        <div class="section-title">🎓 취미 시험 문제 (최소 3개)</div>
        <p class="small">호스트가 낸 문제로 시작하고, 이후 마스터들이 문제를 더 쌓아가요.</p>
        <div id="q-list"></div>
        <button class="btn ghost sm" id="add-q">+ 문제 추가</button>
      </div>

      <div class="center"><button class="btn coral" id="create-submit">취미 페이지 만들기 🎉</button></div>`;

    // 미션 목록
    const ml = document.getElementById('mission-list');
    ml.innerHTML = missions.map((m, i) => `
      <div class="builder-item">
        ${missions.length > 1 ? `<button class="del" data-delm="${i}">✕</button>` : ''}
        <input type="text" data-m-title="${i}" value="${esc(m.title)}" placeholder="미션 이름 (예: 내가 찍은 풍경 3장)" />
        <div class="row" style="margin-top:6px">
          <input type="text" data-m-desc="${i}" value="${esc(m.description)}" placeholder="설명 (선택)" style="flex:3"/>
          <input type="number" data-m-pts="${i}" value="${m.points}" min="1" style="flex:1" title="포인트"/>
        </div>
      </div>`).join('');

    // 문제 목록
    const ql = document.getElementById('q-list');
    ql.innerHTML = questions.map((q, i) => `
      <div class="builder-item">
        ${questions.length > 1 ? `<button class="del" data-delq="${i}">✕</button>` : ''}
        <input type="text" data-q-text="${i}" value="${esc(q.question)}" placeholder="문제 ${i + 1}" />
        <div style="margin-top:6px">
          ${q.options.map((o, oi) => `
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px">
              <input type="radio" name="correct-${i}" data-correct="${i}-${oi}" ${q.correctIndex === oi ? 'checked' : ''} title="정답"/>
              <input type="text" data-q-opt="${i}-${oi}" value="${esc(o)}" placeholder="보기 ${oi + 1}"/>
            </div>`).join('')}
          <button class="btn ghost sm" data-addopt="${i}">+ 보기</button>
        </div>
      </div>`).join('');

    bind();
  }

  function syncFromDom() {
    document.querySelectorAll('[data-m-title]').forEach(el => missions[+el.dataset.mTitle].title = el.value);
    document.querySelectorAll('[data-m-desc]').forEach(el => missions[+el.dataset.mDesc].description = el.value);
    document.querySelectorAll('[data-m-pts]').forEach(el => missions[+el.dataset.mPts].points = +el.value);
    document.querySelectorAll('[data-q-text]').forEach(el => questions[+el.dataset.qText].question = el.value);
    document.querySelectorAll('[data-q-opt]').forEach(el => { const [qi, oi] = el.dataset.qOpt.split('-').map(Number); questions[qi].options[oi] = el.value; });
    document.querySelectorAll('[data-correct]').forEach(el => { if (el.checked) { const [qi, oi] = el.dataset.correct.split('-').map(Number); questions[qi].correctIndex = oi; } });
  }

  function bind() {
    document.getElementById('add-mission').onclick = () => { syncFromDom(); missions.push({ title: '', description: '', points: 10 }); render(); };
    document.getElementById('add-q').onclick = () => { syncFromDom(); questions.push({ question: '', options: ['', ''], correctIndex: 0 }); render(); };
    document.querySelectorAll('[data-delm]').forEach(b => b.onclick = () => { syncFromDom(); missions.splice(+b.dataset.delm, 1); render(); });
    document.querySelectorAll('[data-delq]').forEach(b => b.onclick = () => { syncFromDom(); questions.splice(+b.dataset.delq, 1); render(); });
    document.querySelectorAll('[data-addopt]').forEach(b => b.onclick = () => { syncFromDom(); const qi = +b.dataset.addopt; if (questions[qi].options.length < 5) questions[qi].options.push(''); render(); });
    document.getElementById('create-submit').onclick = submit;
  }

  async function submit() {
    syncFromDom();
    const name = document.getElementById('c-name').value.trim();
    const description = document.getElementById('c-desc').value.trim();
    const icon = document.getElementById('c-icon').value.trim() || '⭐';
    const quizThreshold = +document.getElementById('c-thresh').value || 30;
    const tags = document.getElementById('c-tags').value.split(',').map(s => s.trim()).filter(Boolean);
    const experienceLink = document.getElementById('c-link').value.trim();
    const validMissions = missions.filter(m => m.title.trim());
    const validQuestions = questions.filter(q => q.question.trim() && q.options.filter(o => o.trim()).length >= 2);

    if (!name || !description) return toast('취미 이름과 소개글을 입력하세요', 'err');
    if (validMissions.length === 0) return toast('미션을 1개 이상 추가하세요', 'err');
    if (validQuestions.length < 3) return toast('취미 시험 문제를 3개 이상 만들어 주세요', 'err');

    try {
      const r = await api('POST', '/api/hobbies', { name, description, icon, quizThreshold, tags, experienceLink, missions: validMissions, questions: validQuestions });
      toast('취미 페이지가 만들어졌어요! 🎉', 'ok');
      go('#/hobby/' + r.hobby.id);
    } catch (e) { toast(e.message, 'err'); }
  }

  render();
}

// ==================================================================
// 뷰: 마이페이지 (배지 & 인증서)
// ==================================================================
async function viewMypage() {
  if (!me) return needLogin();
  app.innerHTML = `<div class="loading">불러오는 중…</div>`;
  const d = await api('GET', '/api/me/achievements');
  app.innerHTML = `
    <div class="card center">
      <h2>🎒 ${esc(d.nickname)} 님의 성장 기록</h2>
      <p class="small">교과 성적이 아닌, 내가 도전하고 성장한 매력의 기록이에요.</p>
    </div>

    <div class="card">
      <div class="section-title">🏅 인증서 (마스터)</div>
      ${d.certificates.length ? d.certificates.map(c => `
        <div class="certificate">
          <div class="seal">${esc(c.icon)}</div>
          <h3>${esc(c.hobbyName)} 마스터 인증서</h3>
          <p>${esc(d.nickname)} 님은 <b>${esc(c.hobbyName)}</b> 취미 시험을 <b>${c.score}점</b>으로 통과하여<br/>명예의 전당에 올랐음을 인증합니다.</p>
          <p class="small">갈매러 🐦 · ${new Date(c.passedAt).toLocaleDateString('ko-KR')}</p>
        </div>`).join('') : `<div class="empty">아직 인증서가 없어요. 미션을 모아 취미 시험에 도전해봐요!</div>`}
    </div>

    <div class="card">
      <div class="section-title">🎖️ 도전 배지</div>
      ${d.badges.length ? `<div class="badge-grid">${d.badges.map(b => `
        <div class="badge" style="cursor:pointer" onclick="location.hash='#/hobby/${b.hobbyId}'">
          <div class="b-ic">${esc(b.icon)}</div>
          <div class="b-nm">${esc(b.hobbyName)}</div>
          <div class="small">미션 ${b.completedCount}개 · ${b.points}P</div>
        </div>`).join('')}</div>` : `<div class="empty">아직 배지가 없어요. 취미를 골라 미션에 도전해보세요!</div>`}
    </div>`;
}

// ==================================================================
// 뷰: 로그인 / 회원가입
// ==================================================================
function viewLogin() {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const next = params.get('next') || '#/';
  let mode = 'login';
  function render() {
    app.innerHTML = `
      <div class="card" style="max-width:420px;margin:20px auto">
        <h2>${mode === 'login' ? '🐦 로그인' : '🐦 회원가입'}</h2>
        <label>아이디</label><input type="text" id="username" placeholder="아이디" />
        ${mode === 'register' ? `<label>닉네임</label><input type="text" id="nickname" placeholder="화면에 보일 이름" />` : ''}
        <label>비밀번호</label><input type="password" id="password" placeholder="비밀번호 (4자 이상)" />
        <button class="btn mt" id="submit" style="width:100%">${mode === 'login' ? '로그인' : '가입하고 시작하기'}</button>
        <p class="center mt small">
          ${mode === 'login' ? '처음이신가요? <a class="link-out" id="to-reg">회원가입</a>' : '이미 계정이 있나요? <a class="link-out" id="to-login">로그인</a>'}
        </p>
        ${mode === 'login' ? `<p class="center small">체험 계정: <b>galmaerer</b> / <b>galmaerer</b></p>` : ''}
      </div>`;
    const submit = async () => {
      const username = document.getElementById('username').value.trim();
      const password = document.getElementById('password').value;
      if (!username || !password) return toast('아이디와 비밀번호를 입력하세요', 'err');
      try {
        if (mode === 'login') await api('POST', '/api/login', { username, password });
        else await api('POST', '/api/register', { username, password, nickname: document.getElementById('nickname').value.trim() });
        await refreshMe();
        toast('환영해요! 🎉', 'ok');
        go(next);
      } catch (e) { toast(e.message, 'err'); }
    };
    document.getElementById('submit').onclick = submit;
    app.querySelector('#password').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    const toReg = document.getElementById('to-reg'); if (toReg) toReg.onclick = () => { mode = 'register'; render(); };
    const toLogin = document.getElementById('to-login'); if (toLogin) toLogin.onclick = () => { mode = 'login'; render(); };
  }
  render();
}

// ==================================================================
// 라우터
// ==================================================================
function setActiveNav() {
  const path = '#' + (location.hash.replace('#', '').split('?')[0] || '/');
  document.querySelectorAll('.nav a[data-nav]').forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === path);
  });
}
function route() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const path = raw.split('?')[0];
  setActiveNav();
  window.scrollTo(0, 0);
  if (path === '/' || path === '') return viewHome();
  const hobbyMatch = path.match(/^\/hobby\/(\d+)$/);
  if (hobbyMatch) return viewHobby(hobbyMatch[1]);
  const quizMatch = path.match(/^\/quiz\/(\d+)$/);
  if (quizMatch) return viewQuiz(quizMatch[1]);
  if (path === '/insta') return viewInsta();
  if (path === '/create') return viewCreate();
  if (path === '/mypage') return viewMypage();
  if (path === '/login') return viewLogin();
  return viewHome();
}

window.addEventListener('hashchange', route);
(async function init() { await refreshMe(); route(); })();
