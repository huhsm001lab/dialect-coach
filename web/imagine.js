/* =====================================================================
   상상 탐구 (INNER SCENE V1.0) — 대본 분석 스튜디오의 두 번째 탭
   - 목적: AI가 배우 대신 상상하는 게 아니라, 배우·감독이 더 많이 상상하도록 돕기
   - 대본 분석 탭의 대본(+배역, +분석 결과가 있으면 함께)을 바탕으로 탐구 주제를 만들어요 (/api/imagine)
   - 모든 결과는 고치기·지우기·다른 해석 탐구가 가능해요. 직접 주제를 추가할 수도 있어요(AI 없이도 됨)
   - 기록: 로그인 안 함 → sessionStorage(탭 닫으면 삭제) / 로그인 → 💾 대본 분석 기록에 함께 저장
   - 질문 글자는 그림 위에 따로 얹는 HTML 오버레이예요 (그림 안에 글자를 그려 넣지 않아요)
   - app.js 의 $, el, show, state, anData, AN_MAX, showToast 를 함께 써요
   ===================================================================== */
(function () {
  'use strict';
  var IM_KEY = 'dialectCoach.imagine.v1';
  var MAX_MODULES = 20;
  var CAT = {
    A: '인물의 세계', B: '관계', C: '직전의 순간', D: '바람과 목표', E: '장애물과 걸린 것', F: '감각의 세계',
    G: '속의 모순', H: '몸의 삶', I: '기억과 연상', J: '분위기', K: '선택과 발견', L: '직후의 순간'
  };
  var CLS = { FACT: '대본에 있음', INFERENCE: '대본 근거 추론', IMAGINATIVE: '상상 제안', UNKNOWN: '알 수 없음' };
  var APPROACH = {
    subjective_pov: '인물의 눈으로 보기', environmental_study: '주변 환경 살피기', object_study: '물건 들여다보기', memory_fragment: '기억 조각',
    moment_before: '직전의 순간', visual_association: '이미지 연상', abstract_exploration: '추상(색·선·움직임)', director_previs: '연출 미리보기'
  };
  var EX_TYPE = { draw: '그리기', write: '글쓰기', move: '움직이기', speak: '말해 보기' };
  var MOTION = { still: '멈춤', slow_push: '천천히 다가가기', slow_drift: '천천히 흐르기', light_change: '빛이 바뀜', particles: '떠다니는 입자' };
  var DEFAULT_PAL = ['#2f3a45', '#c9a46b', '#efe6d6'];

  var im = { mode: 'actor', overview: null, collab: [], modules: [] };
  var busy = false, uid = 1;

  function newId() { return 'm' + Date.now().toString(36) + (uid++); }
  function txt(v, n) { return typeof v === 'string' ? v.slice(0, n || 2000) : ''; }
  function arr(v) { return Array.isArray(v) ? v : []; }

  // 서버 결과·저장된 기록을 안전한 모양으로 정리
  function normModule(m, source) {
    m = m && typeof m === 'object' ? m : {};
    var ex = m.exercise && typeof m.exercise === 'object' ? m.exercise : {};
    var j = m.journal && typeof m.journal === 'object' ? m.journal : {};
    return {
      id: txt(m.id, 40) || newId(),
      source: m.source || source || 'manual',
      title: txt(m.title, 120), category: CAT[m.category] ? m.category : 'A',
      audience: m.audience === 'director' ? 'director' : 'actor',
      evidence: arr(m.evidence).slice(0, 5).map(function (e) { return { quote: txt(e && e.quote, 80), kind: e && e.kind === 'FACT' ? 'FACT' : 'INFERENCE' }; }),
      classification: CLS[m.classification] ? m.classification : 'IMAGINATIVE',
      reason: txt(m.reason), purpose: txt(m.purpose),
      visual_approach: APPROACH[m.visual_approach] ? m.visual_approach : 'environmental_study',
      visual_concept: txt(m.visual_concept), image_prompt: txt(m.image_prompt),
      palette: arr(m.palette).filter(function (c) { return /^#[0-9a-fA-F]{6}$/.test(c); }).slice(0, 3),
      motion: MOTION[m.motion] ? m.motion : 'slow_drift',
      sensory_focus: txt(m.sensory_focus),
      ambient: window.Ambient && window.Ambient.LABELS[m.ambient] ? m.ambient : 'none',
      music_direction: txt(m.music_direction),
      primary_question: txt(m.primary_question, 200), alternative_question: txt(m.alternative_question, 200),
      reflection_seconds: Math.max(10, Math.min(90, Math.round(Number(m.reflection_seconds) || 25))),
      exercise: { type: EX_TYPE[ex.type] ? ex.type : 'write', prompt: txt(ex.prompt), minutes: Math.max(1, Math.min(30, Math.round(Number(ex.minutes) || 5))), alternative: txt(ex.alternative) },
      rehearsal_application: txt(m.rehearsal_application), return_to_script: txt(m.return_to_script),
      alt_note: txt(m.alt_note, 300),
      storyboard: m.storyboard && Array.isArray(m.storyboard.shots) ? { shots: m.storyboard.shots.slice(0, 8), continuity_notes: txt(m.storyboard.continuity_notes, 500) } : null,
      journal: { text: txt(j.text, 5000), found: txt(j.found, 2000), test: txt(j.test, 2000), strokes: arr(j.strokes).slice(0, 400) }
    };
  }
  function normOverview(o) {
    if (!o || typeof o !== 'object') return null;
    return {
      project_title: txt(o.project_title, 120), source_scope: txt(o.source_scope, 300),
      known_facts: arr(o.known_facts).map(function (x) { return txt(x, 300); }).slice(0, 12),
      supported_inferences: arr(o.supported_inferences).map(function (x) { return txt(x, 300); }).slice(0, 12),
      unknown_information: arr(o.unknown_information).map(function (x) { return txt(x, 300); }).slice(0, 12),
      creative_assumptions: arr(o.creative_assumptions).map(function (x) { return txt(x, 300); }).slice(0, 12),
      content_notice: txt(o.content_notice, 500)
    };
  }

  /* ---------- 저장 (이 탭 / 보관함) ---------- */
  var saveTimer = 0;
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = 0;
    try { sessionStorage.setItem(IM_KEY, JSON.stringify(im)); } catch (e) { /* 저장이 막혀도 화면은 그대로 */ }
  }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }   // 글자를 칠 때마다가 아니라 잠깐 멈췄을 때 저장
  window.addEventListener('pagehide', function () { if (saveTimer) saveNow(); });          // 새로고침·닫기 직전에 남은 저장을 마저 해요
  function load(d) {
    im = { mode: 'actor', overview: null, collab: [], modules: [] };
    if (!d || typeof d !== 'object') return;
    im.mode = ['actor', 'director', 'collab'].indexOf(d.mode) >= 0 ? d.mode : 'actor';
    im.overview = normOverview(d.overview);
    im.collab = arr(d.collab).map(function (x) { return txt(x, 300); }).slice(0, 10);
    im.modules = arr(d.modules).slice(0, MAX_MODULES).map(function (m) { return normModule(m); });
  }
  function hasContent() { return im.modules.length > 0 || !!im.overview; }

  /* ---------- 위쪽 안내 (어떤 대본을 쓰는지, AI 사용 가능한지) ---------- */
  function scriptText() { var t = $('anText'); return t ? t.value : ''; }
  function updateSource() {
    var n = scriptText().trim().length, role = ($('anRole') && $('anRole').value.trim()) || '';
    var s = n ? '대본 분석 탭의 대본(' + n.toLocaleString('en-US') + '자)' + (role ? ' · 배역 「' + role + '」' : ' · 배역 미입력(주인공 기준)') : '아직 대본이 없어요. 「대본 분석」 탭에 대본을 먼저 붙여넣어 주세요.';
    s += n ? (anData ? ' · 분석 결과 함께 사용' : ' · 분석 결과 없음(대본만 사용)') : '';
    $('imSource').textContent = s;
    var h = state.health, noKey = !!(h && h.hasKey === false), down = !!state.aiDown;
    var reason = '';
    if (noKey) reason = 'AI 키가 없어서 AI로 주제를 만들 수 없어요. 「+ 직접 주제 추가」로 직접 만들어 볼 수 있어요.';
    else if (down) reason = 'AI 점검 중이에요. 「+ 직접 주제 추가」는 쓸 수 있어요.';
    else if (!n) reason = '대본이 있어야 AI가 대본과 연결된 주제를 만들 수 있어요.';
    $('imReason').textContent = busy ? '' : reason;
    $('imGen').disabled = busy || noKey || down || !n;
    document.querySelectorAll('[data-im-ai]').forEach(function (b) { b.disabled = busy || noKey || down || !n; });
  }

  /* ---------- AI 호출 ---------- */
  function setBusy(on, msg) {
    busy = on;
    var p = $('imProgress'); p.textContent = msg || ''; show(p, !!on);
    updateSource();
  }
  function showErr(msg) { var e = $('imError'); e.textContent = msg || ''; show(e, !!msg); }
  async function callImagine(task, extra) {
    var body = Object.assign({ task: task, text: scriptText(), role: $('anRole').value, mode: im.mode, analysis: anData || null }, extra || {});
    return api('/api/imagine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  async function generate() {
    if (busy) return;
    showErr('');
    setBusy(true, 'AI가 대본을 읽고 탐구 주제를 고르는 중이에요… (30초~1분)');
    try {
      var data = await callImagine('modules', { count: Number($('imCount').value) || 5 });
      im.overview = normOverview(data);
      im.collab = arr(data.collaborative_questions).map(function (x) { return txt(x, 300); }).slice(0, 10);
      arr(data.modules).forEach(function (m) { if (im.modules.length < MAX_MODULES) im.modules.push(normModule(m, 'ai')); });
      render(); save();
      showToast('탐구 주제를 만들었어요. 마음에 들지 않는 건 고치거나 지워 주세요.');
    } catch (e) { showErr(e.message); }
    setBusy(false);
  }
  async function alternative(m) {
    if (busy) return;
    showErr('');
    setBusy(true, '「' + (m.title || '이 주제') + '」를 다른 해석으로 탐구하는 중이에요…');
    try {
      var data = await callImagine('alternative', { module: strip(m) });
      var nm = normModule(data.module, 'alt'); nm.alt_note = txt(data.what_changed, 300);
      var i = im.modules.indexOf(m);
      im.modules.splice(i + 1, 0, nm);          // 원래 주제는 그대로 두고 바로 아래에 추가
      render(); save();
      showToast('다른 해석을 원래 주제 아래에 추가했어요. 둘 다 남겨 두었어요.');
    } catch (e) { showErr(e.message); }
    setBusy(false);
  }
  async function storyboard(m) {
    if (busy) return;
    showErr('');
    setBusy(true, '「' + (m.title || '이 주제') + '」의 콘티를 짜는 중이에요…');
    try {
      var data = await callImagine('storyboard', { module: strip(m) });
      m.storyboard = { shots: arr(data.shots).slice(0, 8), continuity_notes: txt(data.continuity_notes, 500) };
      render(); save();
    } catch (e) { showErr(e.message); }
    setBusy(false);
  }
  function strip(m) {   // AI에게 보낼 때는 내 기록(글·그림)은 빼요 — 개인 기록은 기본적으로 나만 봐요
    var c = Object.assign({}, m); delete c.journal; delete c.storyboard; delete c.id; delete c.source; return c;
  }

  /* ---------- 화면 그리기 ---------- */
  function lab(text, forId) { var l = el('label', 'block-label', text); if (forId) l.htmlFor = forId; return l; }
  function field(m, key, label, rows, hint, sub) {
    var id = 'im_' + m.id + '_' + key + (sub ? '_' + sub : '');
    var w = el('div', 'im-field');
    w.appendChild(lab(label, id));
    var t = document.createElement(rows === 1 ? 'input' : 'textarea');
    if (rows === 1) { t.type = 'text'; t.className = 'text-input'; } else t.rows = rows || 2;
    t.id = id;
    t.value = sub ? m[key][sub] : m[key];
    t.addEventListener('input', function () { if (sub) m[key][sub] = t.value; else m[key] = t.value; save(); if (key === 'title') updatePlayTitle(); });
    w.appendChild(t);
    if (hint) w.appendChild(el('p', 'small muted im-hint', hint));
    return w;
  }
  function selectBox(m, key, map, label, sub) {
    var id = 'im_' + m.id + '_' + key + (sub ? '_' + sub : '');
    var w = el('span', 'im-sel');
    var l = el('label', 'small', label + ' '); l.htmlFor = id; w.appendChild(l);
    var s = document.createElement('select'); s.id = id;
    Object.keys(map).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = map[k]; s.appendChild(o); });
    s.value = sub ? m[key][sub] : m[key];
    s.addEventListener('change', function () { if (sub) m[key][sub] = s.value; else m[key] = s.value; save(); if (key === 'classification' || key === 'audience') render(); });
    w.appendChild(s);
    return w;
  }
  function btn(label, cls, fn, ai) {
    var b = el('button', 'btn btn-sm ' + (cls || ''), label); b.type = 'button';
    if (ai) b.setAttribute('data-im-ai', '1');
    b.addEventListener('click', fn); return b;
  }
  function listBox(title, items, cls) {
    if (!items || !items.length) return null;
    var d = el('div', 'im-ovbox ' + (cls || ''));
    d.appendChild(el('h3', 'im-h3', title));
    var ul = el('ul', 'im-ul'); items.forEach(function (x) { ul.appendChild(el('li', '', x)); }); d.appendChild(ul);
    return d;
  }

  function render() {
    var ov = $('imOverview'); ov.innerHTML = '';
    if (im.overview) {
      var c = el('div', 'card');
      c.appendChild(el('h2', '', im.overview.project_title ? '「' + im.overview.project_title + '」 상상 탐구' : '상상 탐구'));
      if (im.overview.source_scope) c.appendChild(el('p', 'small muted', '읽은 범위: ' + im.overview.source_scope));
      if (im.overview.content_notice) c.appendChild(el('p', 'notice notice-warn small', '⚠ ' + im.overview.content_notice + ' 언제든 건너뛰거나 멈춰도 돼요.'));
      var g = el('div', 'im-ovgrid');
      [listBox('대본에 있는 사실', im.overview.known_facts, 'is-fact'), listBox('대본 근거 추론', im.overview.supported_inferences, 'is-inf'),
        listBox('알 수 없는 것', im.overview.unknown_information, 'is-unk'), listBox('상상으로 둔 가정', im.overview.creative_assumptions, 'is-img')]
        .forEach(function (b) { if (b) g.appendChild(b); });
      c.appendChild(g);
      if (im.collab.length) c.appendChild(listBox('함께 이야기할 질문 (배우·감독)', im.collab));
      c.appendChild(el('p', 'small muted', 'AI가 대본을 읽고 나눈 것이라 틀릴 수 있어요. 원작과 꼭 비교해 주세요.'));
      ov.appendChild(c);
    }
    show(ov, !!im.overview);

    var list = $('imList'); list.innerHTML = '';
    im.modules.forEach(function (m, i) { list.appendChild(card(m, i)); });
    show($('imFooter'), im.modules.length > 0);
    updateSource();
  }

  function card(m, i) {
    var a = el('article', 'card im-card');
    a.setAttribute('aria-label', '탐구 주제 ' + (i + 1));
    var head = el('div', 'im-head');
    head.appendChild(el('span', 'im-num', String(i + 1)));
    var badges = el('div', 'im-badges');
    badges.appendChild(el('span', 'im-badge im-cls-' + m.classification, CLS[m.classification]));
    badges.appendChild(el('span', 'im-badge', m.audience === 'director' ? '🎬 감독에게' : '🎭 배우에게'));
    badges.appendChild(el('span', 'im-badge', CAT[m.category]));
    if (m.source === 'manual') badges.appendChild(el('span', 'im-badge', '✍ 직접 만든 주제'));
    if (m.source === 'alt') badges.appendChild(el('span', 'im-badge', '🔁 다른 해석'));
    head.appendChild(badges);
    a.appendChild(head);
    if (m.alt_note) a.appendChild(el('p', 'small muted', '이전 해석과 다른 점: ' + m.alt_note));

    a.appendChild(field(m, 'title', '주제', 1));
    if (m.evidence.length) {
      var ev = el('div', 'im-evidence');
      ev.appendChild(el('span', 'small muted', '대본 근거: '));
      m.evidence.forEach(function (e) { ev.appendChild(el('q', 'im-quote', e.quote)); ev.appendChild(el('span', 'small muted', ' (' + (e.kind === 'FACT' ? '대본에 있음' : '추론 근거') + ') ')); });
      a.appendChild(ev);
    }
    a.appendChild(field(m, 'primary_question', m.audience === 'director' ? '감독에게 묻는 한 줄 질문' : '배우에게 묻는 한 줄 질문', 2, '하나의 질문만, 정답이 없는 열린 질문으로요.'));
    a.appendChild(field(m, 'alternative_question', '다른 질문 (개인 경험 없이 상상·관찰로)', 2));
    a.appendChild(field(m, 'visual_concept', '떠올려 볼 장면 (그림 설명)', 2));

    var row = el('div', 'im-row');
    row.appendChild(selectBox(m, 'ambient', window.Ambient ? window.Ambient.LABELS : { none: '소리 없음' }, '환경음'));
    var lb = btn(window.Ambient && window.Ambient.current() && playingFor === m.id ? '⏹ 멈춤' : '🔈 들어 보기', '', function () { toggleListen(m, lb); });
    row.appendChild(lb);
    row.appendChild(selectBox(m, 'classification', CLS, '분류'));
    row.appendChild(selectBox(m, 'audience', { actor: '배우에게', director: '감독에게' }, '대상'));
    a.appendChild(row);

    var more = el('details', 'im-more');
    more.appendChild(el('summary', '', '자세히 · 고치기 (왜 이 주제인지, 감각, 해 볼 것, 리허설 연결)'));
    more.appendChild(selectBox(m, 'category', CAT, '탐구 영역'));
    more.appendChild(field(m, 'reason', '왜 이 주제인가 (대본과의 연결)', 2));
    more.appendChild(field(m, 'purpose', '상상의 목적', 2));
    more.appendChild(field(m, 'sensory_focus', '감각 초점 (빛·소리·온도·촉감…)', 2));
    more.appendChild(field(m, 'music_direction', '음악 방향 (새로 만든 음악 기준 · 기존 곡 아님)', 2));
    var exr = el('div', 'im-row');
    exr.appendChild(selectBox(m, 'exercise', EX_TYPE, '해 볼 것', 'type'));
    var mid = 'im_' + m.id + '_min', ml = el('label', 'small', '시간(분) '); ml.htmlFor = mid; exr.appendChild(ml);
    var mi = document.createElement('input'); mi.type = 'number'; mi.min = 1; mi.max = 30; mi.id = mid; mi.className = 'im-num-input'; mi.value = m.exercise.minutes;
    mi.addEventListener('input', function () { m.exercise.minutes = Math.max(1, Math.min(30, Number(mi.value) || 5)); save(); });
    exr.appendChild(mi);
    more.appendChild(exr);
    more.appendChild(field(m, 'exercise', '해 볼 것 — 안내', 2, null, 'prompt'));
    more.appendChild(field(m, 'exercise', '다른 방법 (그림이 어렵다면)', 2, null, 'alternative'));
    more.appendChild(field(m, 'rehearsal_application', '리허설에 적용해 볼 것 (가능성, 정답 아님)', 2));
    more.appendChild(field(m, 'return_to_script', '대본으로 돌아가기 (어느 대사·장면에서 무엇을 시험할지)', 2));
    more.appendChild(selectBox(m, 'visual_approach', APPROACH, '그림 방식'));
    more.appendChild(selectBox(m, 'motion', MOTION, ' 움직임'));
    if (m.image_prompt) {
      var ip = el('details', 'im-prompt');
      ip.appendChild(el('summary', 'small', '이미지 생성용 영어 프롬프트 (나중에 이미지 서비스를 연결할 때 사용)'));
      ip.appendChild(field(m, 'image_prompt', '이미지 프롬프트', 3));
      more.appendChild(ip);
    }
    a.appendChild(more);

    a.appendChild(journal(m));
    if (m.storyboard) a.appendChild(storyboardView(m));

    var act = el('div', 'actions im-actions');
    act.appendChild(btn('▶ 이 주제 미리보기', 'btn-primary', function () { openPlayer([m]); }));
    act.appendChild(btn('🔁 다른 해석 탐구 (AI)', '', function () { alternative(m); }, true));
    act.appendChild(btn(m.storyboard ? '🎞 콘티 다시 만들기 (AI)' : '🎞 콘티 만들기 (AI)', '', function () { storyboard(m); }, true));
    if (i > 0) act.appendChild(btn('↑ 위로', '', function () { im.modules.splice(i, 1); im.modules.splice(i - 1, 0, m); render(); saveNow(); }));
    act.appendChild(btn('🗑 삭제', '', function () {
      if (!confirm('「' + (m.title || '이 주제') + '」를 지울까요? 이 주제에 쓴 글·그림도 함께 지워져요.')) return;
      if (playingFor === m.id) stopListen();
      im.modules.splice(im.modules.indexOf(m), 1); render(); saveNow();
    }));
    a.appendChild(act);
    return a;
  }

  /* ---------- 내 기록: 글 + 그림 + 발견 ---------- */
  function journal(m) {
    var d = el('details', 'im-journal');
    if (m.journal.text || m.journal.found || m.journal.test || m.journal.strokes.length) d.open = true;
    d.appendChild(el('summary', '', '✍ 내 기록 — 글·그림 (나만 보여요 · AI에게 보내지 않아요)'));
    if (m.exercise.prompt) d.appendChild(el('p', 'small im-ex', EX_TYPE[m.exercise.type] + ' · 약 ' + m.exercise.minutes + '분 — ' + m.exercise.prompt));
    d.appendChild(el('p', 'small muted', '그림 실력은 상관없어요. 선·모양·지도·낙서 무엇이든 좋아요.'));
    d.appendChild(field(m, 'journal', '글로 적기', 4, null, 'text'));
    // 그림판
    var wrap = el('div', 'im-draw');
    var cv = document.createElement('canvas'); cv.width = 800; cv.height = 450; cv.className = 'im-canvas';
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '그림 그리기 칸 (마우스·손가락·펜으로 그려요)');
    wrap.appendChild(cv);
    var tools = el('div', 'im-row');
    var color = '#1f1b16';
    [['검정', '#1f1b16'], ['빨강', '#b3261e'], ['파랑', '#1a5fb4']].forEach(function (c) {
      var b = btn(c[0], '', function () { color = c[1]; tools.querySelectorAll('[data-col]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); });
      b.setAttribute('data-col', c[1]); b.setAttribute('aria-pressed', c[1] === color ? 'true' : 'false'); tools.appendChild(b);
    });
    tools.appendChild(btn('↶ 한 획 지우기', '', function () { m.journal.strokes.pop(); redraw(); save(); }));
    tools.appendChild(btn('그림 모두 지우기', '', function () { if (!m.journal.strokes.length || confirm('그림을 모두 지울까요?')) { m.journal.strokes = []; redraw(); save(); } }));
    wrap.appendChild(tools);
    d.appendChild(wrap);
    var g = cv.getContext('2d');
    function redraw() {
      g.fillStyle = '#fffefa'; g.fillRect(0, 0, cv.width, cv.height);
      m.journal.strokes.forEach(function (s) {
        if (!s || !Array.isArray(s.p) || s.p.length < 2) return;
        g.strokeStyle = /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : '#1f1b16'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(s.p[0] * cv.width, s.p[1] * cv.height);
        for (var k = 2; k < s.p.length; k += 2) g.lineTo(s.p[k] * cv.width, s.p[k + 1] * cv.height);
        g.stroke();
      });
    }
    var curS = null;
    function pos(e) { var r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }
    cv.addEventListener('pointerdown', function (e) {
      if (m.journal.strokes.length >= 400) { showToast('그림 획이 너무 많아요. 몇 획 지운 뒤 그려 주세요.'); return; }
      cv.setPointerCapture(e.pointerId); var p = pos(e); curS = { c: color, p: [+p[0].toFixed(4), +p[1].toFixed(4)] }; m.journal.strokes.push(curS); e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!curS || curS.p.length > 1200) return; var p = pos(e); curS.p.push(+p[0].toFixed(4), +p[1].toFixed(4)); redraw();
    });
    function end() { if (curS) { if (curS.p.length < 4) m.journal.strokes.pop(); curS = null; redraw(); save(); } }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    redraw();
    d.appendChild(field(m, 'journal', '발견한 것 (새로 보인 것, 그대로인 것도 괜찮아요)', 2, null, 'found'));
    d.appendChild(field(m, 'journal', '리허설에서 시험해 볼 것 (행동·거리·물건·말의 방향 등)', 2, null, 'test'));
    return d;
  }

  /* ---------- 콘티 보기 ---------- */
  function storyboardView(m) {
    var d = el('details', 'im-sb'); d.open = true;
    d.appendChild(el('summary', '', '🎞 콘티 ' + m.storyboard.shots.length + '컷 — 계획표예요 (영상이 만들어진 건 아니에요)'));
    var ol = el('ol', 'im-shots');
    m.storyboard.shots.forEach(function (s, k) {
      var li = el('li', 'im-shot');
      li.appendChild(el('p', 'im-shot-h', (s.shot_id || 'S' + (k + 1)) + ' · ' + (Number(s.duration_seconds) || 0) + '초 · ' + [s.shot_size, s.camera_angle, s.camera_movement].filter(Boolean).join(' / ')));
      li.appendChild(el('p', '', txt(s.visual_description, 400)));
      var meta = [['시점', s.point_of_view], ['인물·물건 움직임', s.subject_movement], ['빛', s.lighting], ['소리', s.ambient_sound], ['음악', s.music_direction], ['전환', s.transition], ['왜 이 컷인가', s.purpose], ['분류', CLS[s.classification] || ''], ['대본 근거', s.source_reference]];
      var dl = el('dl', 'im-dl');
      meta.forEach(function (x) { if (x[1]) { dl.appendChild(el('dt', '', x[0])); dl.appendChild(el('dd', '', txt(String(x[1]), 300))); } });
      li.appendChild(dl);
      if (s.overlay_text) {
        var ov = el('div', 'im-row');
        var oid = 'im_' + m.id + '_ov' + k, ol2 = el('label', 'small', '화면 질문 글자 (오버레이) '); ol2.htmlFor = oid; ov.appendChild(ol2);
        var oi = document.createElement('input'); oi.type = 'text'; oi.className = 'text-input'; oi.id = oid; oi.value = txt(s.overlay_text, 200);
        oi.addEventListener('input', function () { s.overlay_text = oi.value; save(); });
        ov.appendChild(oi); li.appendChild(ov);
      }
      if (s.image_prompt || s.video_prompt) {
        var pp = el('details', 'im-prompt'); pp.appendChild(el('summary', 'small', '이미지·영상 생성용 영어 프롬프트'));
        if (s.image_prompt) pp.appendChild(el('p', 'small im-mono', 'IMAGE: ' + txt(s.image_prompt, 1200)));
        if (s.video_prompt) pp.appendChild(el('p', 'small im-mono', 'VIDEO: ' + txt(s.video_prompt, 1200)));
        li.appendChild(pp);
      }
      li.appendChild(btn('이 컷 지우기', '', function () { m.storyboard.shots.splice(k, 1); if (!m.storyboard.shots.length) m.storyboard = null; render(); save(); }));
      ol.appendChild(li);
    });
    d.appendChild(ol);
    if (m.storyboard.continuity_notes) d.appendChild(el('p', 'small muted', '이어짐 메모: ' + m.storyboard.continuity_notes));
    d.appendChild(btn('콘티 지우기', '', function () { if (confirm('이 주제의 콘티를 지울까요?')) { m.storyboard = null; render(); save(); } }));
    return d;
  }

  /* ---------- 환경음 듣기 ---------- */
  var playingFor = null;
  function stopListen() { if (window.Ambient) window.Ambient.stop(); playingFor = null; }
  function toggleListen(m, b) {
    if (!window.Ambient) return;
    if (playingFor === m.id) { stopListen(); b.textContent = '🔈 들어 보기'; return; }
    if (m.ambient === 'none') { showToast('이 주제는 「소리 없음」이에요. 위에서 환경음을 골라 주세요.'); return; }
    document.querySelectorAll('.im-card .im-row button').forEach(function (x) { if (x.textContent === '⏹ 멈춤') x.textContent = '🔈 들어 보기'; });
    if (window.Ambient.play(m.ambient)) { playingFor = m.id; b.textContent = '⏹ 멈춤'; }
  }

  /* ---------- 직접 주제 추가 ---------- */
  function addManual() {
    if (im.modules.length >= MAX_MODULES) { showToast('주제는 ' + MAX_MODULES + '개까지 만들 수 있어요.'); return; }
    var m = normModule({ title: '', audience: im.mode === 'director' ? 'director' : 'actor', classification: 'IMAGINATIVE', ambient: 'room' }, 'manual');
    im.modules.push(m); render(); saveNow();
    var t = $('im_' + m.id + '_title'); if (t) { t.focus(); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }

  /* =====================================================================
     상상 영상 미리보기 — 정지 화면(색·모양) + 간단한 움직임 + 환경음 + 질문 오버레이
     · 이미지·영상 생성 서비스가 연결되지 않아 "대체 화면"임을 항상 표시해요
     · 흐름: 관찰(글자 없이 바라보기) → 질문(오버레이) → 생각할 시간
     ===================================================================== */
  var P = { list: [], i: 0, t0: 0, paused: false, pauseAt: 0, raf: 0, muted: false, lastFocus: null, rec: null };
  var OBSERVE = 4;   // 질문 전에 그림만 보는 시간(초)
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function seedRand(s) { var x = 0; for (var k = 0; k < s.length; k++) x = (x * 31 + s.charCodeAt(k)) | 0; return function () { x = (x * 1103515245 + 12345) | 0; return ((x >>> 0) % 10000) / 10000; }; }
  function speed() { return Number($('imPSpeed').value); }
  function durOf(m) { var sp = speed(); return sp === 0 ? Infinity : OBSERVE + m.reflection_seconds * sp; }

  function drawCard(m, t) {
    var cv = $('imCanvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    var pal = (m.palette.length === 3 ? m.palette : DEFAULT_PAL).map(hex), r = seedRand(m.id), k;
    var z = 1, ox = 0, oy = 0, light = 1;
    if (m.motion === 'slow_push') z = 1 + Math.min(t, 60) * 0.004;
    if (m.motion === 'slow_drift') ox = Math.sin(t * 0.08) * 40, oy = Math.cos(t * 0.06) * 16;
    if (m.motion === 'light_change') light = 0.75 + 0.25 * Math.sin(t * 0.35);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, rgba(pal[0], 1)); bg.addColorStop(1, rgba(pal[0].map(function (v, j) { return (v * 0.6 + pal[1][j] * 0.4) | 0; }), 1));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.translate(W / 2 + ox, H / 2 + oy); g.scale(z, z); g.translate(-W / 2, -H / 2);
    var ap = m.visual_approach;
    g.globalAlpha = light;
    if (ap === 'environmental_study' || ap === 'moment_before') {              // 수평선 + 겹친 면 + (직전의 순간이면) 문틈 빛
      for (k = 0; k < 4; k++) { g.fillStyle = rgba(pal[k % 2 ? 1 : 2], 0.08 + k * 0.05); g.fillRect(-100, H * (0.45 + k * 0.12), W + 200, H); }
      if (ap === 'moment_before') { var lg = g.createLinearGradient(W * 0.62, 0, W * 0.7, 0); lg.addColorStop(0, rgba(pal[2], 0)); lg.addColorStop(0.5, rgba(pal[2], 0.7 * light)); lg.addColorStop(1, rgba(pal[2], 0)); g.fillStyle = lg; g.fillRect(W * 0.6, H * 0.15, W * 0.12, H * 0.7); }
    } else if (ap === 'object_study') {                                        // 가운데 놓인 하나의 물건(형태만)
      g.fillStyle = rgba(pal[2], 0.12); g.beginPath(); g.ellipse(W / 2, H * 0.72, 260, 40, 0, 0, 6.283); g.fill();
      g.fillStyle = rgba(pal[1], 0.85); g.beginPath(); g.roundRect ? g.roundRect(W / 2 - 110, H * 0.38, 220, 190, 24) : g.rect(W / 2 - 110, H * 0.38, 220, 190); g.fill();
      g.fillStyle = rgba(pal[2], 0.35); g.fillRect(W / 2 - 90, H * 0.42, 60, 150);
    } else if (ap === 'subjective_pov') {                                      // 인물의 시선: 가장자리가 흐린 창 같은 틀
      g.fillStyle = rgba(pal[2], 0.18); g.fillRect(W * 0.18, H * 0.16, W * 0.64, H * 0.6);
      g.strokeStyle = rgba(pal[1], 0.6); g.lineWidth = 6; g.strokeRect(W * 0.18, H * 0.16, W * 0.64, H * 0.6);
      var vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    } else if (ap === 'memory_fragment') {                                     // 흩어진 사진 조각
      for (k = 0; k < 7; k++) { g.save(); g.translate(W * (0.15 + r() * 0.7), H * (0.15 + r() * 0.6)); g.rotate((r() - 0.5) * 0.5); g.globalAlpha = light * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.4 + k))); g.fillStyle = rgba(pal[k % 2 ? 1 : 2], 1); g.fillRect(-90, -60, 180, 120); g.restore(); }
    } else if (ap === 'director_previs') {                                     // 무대 바닥 격자 + 두 위치 표시
      g.strokeStyle = rgba(pal[2], 0.25); g.lineWidth = 2;
      for (k = 0; k <= 10; k++) { g.beginPath(); g.moveTo(W * 0.1 + k * W * 0.08, H * 0.35); g.lineTo(W * (k * 0.1), H * 0.95); g.stroke(); }
      for (k = 0; k < 5; k++) { var yy = H * (0.35 + k * k * 0.04); g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
      [[0.38, 0.62], [0.64, 0.7]].forEach(function (p, j) { g.fillStyle = rgba(pal[1], 0.9); g.beginPath(); g.arc(W * p[0], H * p[1], 18, 0, 6.283); g.fill(); g.fillStyle = rgba(pal[2], 0.9); g.font = '600 22px sans-serif'; g.fillText(j ? 'B' : 'A', W * p[0] - 7, H * p[1] - 26); });
    } else {                                                                   // 연상·추상: 색 원과 선
      for (k = 0; k < 6; k++) { g.fillStyle = rgba(pal[k % 2 ? 1 : 2], 0.18); g.beginPath(); g.arc(W * (0.2 + r() * 0.6) + Math.sin(t * 0.2 + k) * 30, H * (0.2 + r() * 0.6), 60 + r() * 140, 0, 6.283); g.fill(); }
      g.strokeStyle = rgba(pal[2], 0.4); g.lineWidth = 3; g.beginPath(); for (k = 0; k <= 40; k++) { var xx = W * k / 40; g.lineTo(xx, H * 0.5 + Math.sin(k * 0.5 + t * 0.5) * 60); } g.stroke();
    }
    if (m.motion === 'particles') { for (k = 0; k < 40; k++) { var u = (r() + t * 0.02 * (0.5 + r())) % 1; g.fillStyle = rgba(pal[2], 0.5 * Math.sin(Math.PI * u)); g.beginPath(); g.arc(r() * W, H - u * H, 1.5 + r() * 2.5, 0, 6.283); g.fill(); } }
    g.restore();
  }
  function setOverlay(m, visible) {
    var o = $('imOverlay');
    if (!visible || !m.primary_question.trim()) { o.innerHTML = ''; o.classList.remove('on'); return; }
    if (o.getAttribute('data-for') === m.id && o.classList.contains('on')) return;
    o.innerHTML = '';
    o.setAttribute('data-for', m.id);
    o.appendChild(el('div', 'im-ov-label', m.audience === 'director' ? '감독에게' : '배우에게'));
    o.appendChild(el('div', 'im-ov-q', m.primary_question));
    o.classList.add('on');
  }
  function showModule(idx) {
    P.i = Math.max(0, Math.min(P.list.length - 1, idx));
    var m = P.list[P.i];
    P.t0 = performance.now(); P.pauseAt = 0;
    $('imPlayerTitle').textContent = (P.list.length > 1 ? (P.i + 1) + ' / ' + P.list.length + ' · ' : '') + (m.title || '제목 없는 주제');
    $('imPDesc').textContent = '떠올려 볼 장면(그림 대신 설명): ' + (m.visual_concept || '—') + ' · ' + CLS[m.classification] + (m.sensory_focus ? ' · 감각 초점: ' + m.sensory_focus : '');
    $('imOverlay').removeAttribute('data-for'); setOverlay(m, false);
    if (!P.muted && window.Ambient) window.Ambient.play(m.ambient); else if (window.Ambient) window.Ambient.stop();
    $('imPPrev').disabled = P.i === 0;
    $('imPNext').textContent = P.i >= P.list.length - 1 ? '끝내기 ■' : '다음 ▶';
  }
  function loop() {
    if ($('imPlayer').hidden) return;
    var m = P.list[P.i], t = (P.paused ? P.pauseAt : performance.now() - P.t0) / 1000, d = durOf(m);
    drawCard(m, t);
    setOverlay(m, t >= OBSERVE);
    if (P.rec) recFrame(m, t);
    $('imPClock').textContent = t < OBSERVE ? '먼저 그림만 바라봐요… ' + Math.ceil(OBSERVE - t) + '초' : (d === Infinity ? '생각할 시간 — 준비되면 「다음」' : '생각할 시간 ' + Math.max(0, Math.ceil(d - t)) + '초');
    if (!P.paused && t >= d) { if (P.i < P.list.length - 1) showModule(P.i + 1); else { if (P.rec) { recFinish(); } P.paused = true; P.pauseAt = d * 1000; $('imPPause').textContent = '▶ 다시 보기'; $('imPClock').textContent = '끝났어요. 「내 기록」에 떠오른 것을 적어 보세요.'; if (window.Ambient) window.Ambient.stop(); return; } }
    P.raf = requestAnimationFrame(loop);
  }
  function openPlayer(list) {
    list = list.filter(Boolean); if (!list.length) return;
    stopListen();
    P.list = list; P.paused = false; P.lastFocus = document.activeElement;
    $('imPPause').textContent = '⏸ 멈춤'; $('imPMute').textContent = P.muted ? '🔇 소리 켜기' : '🔊 소리 끄기';
    show($('imPlayer'), true); document.body.classList.add('im-modal-open');
    showModule(0);
    $('imPClose').focus();
    cancelAnimationFrame(P.raf); P.raf = requestAnimationFrame(loop);
  }
  function closePlayer() {
    if ($('imPlayer').hidden) return;
    if (P.rec) recCancel();
    cancelAnimationFrame(P.raf); show($('imPlayer'), false); document.body.classList.remove('im-modal-open');
    if (window.Ambient) window.Ambient.stop();
    if (P.lastFocus && P.lastFocus.focus) P.lastFocus.focus();
  }
  /* ---------- 영상 파일로 저장: 그림 + 질문 글자(합성할 때 얹음) + 환경음을 실시간으로 녹화 ---------- */
  var recCv = null;
  function wrapLines(g, text, maxW) {
    var out = [], cur = '';
    Array.from(text).forEach(function (ch) { if (g.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch.trim() ? ch : ''; } else cur += ch; });
    if (cur) out.push(cur); return out.slice(0, 3);
  }
  function recFrame(m, t) {
    var src = $('imCanvas'), g = recCv.getContext('2d'), W = recCv.width, H = recCv.height;
    g.drawImage(src, 0, 0, W, H);
    g.save(); g.font = '15px sans-serif'; var tag = '대체 화면 · 이미지 생성 미연결 · AI 해석, 정답 아님', tw = g.measureText(tag).width + 20;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(12, 12, tw, 26); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(tag, 22, 25); g.restore();
    var a = Math.max(0, Math.min(1, (t - OBSERVE) / 0.8));
    if (a > 0 && m.primary_question.trim()) {
      g.save(); g.globalAlpha = a;
      g.font = '500 38px "Noto Serif KR", "Batang", serif';
      var lines = wrapLines(g, m.primary_question, W * 0.92 - 72), bh = 70 + lines.length * 50, bx = W * 0.04, by = H * 0.95 - bh;
      g.fillStyle = 'rgba(20,16,12,.80)'; g.beginPath(); if (g.roundRect) g.roundRect(bx, by, W * 0.92, bh, 14); else g.rect(bx, by, W * 0.92, bh); g.fill();
      g.textBaseline = 'top'; g.fillStyle = '#f6d38a'; g.font = '700 22px sans-serif'; g.fillText(m.audience === 'director' ? '감독에게' : '배우에게', bx + 36, by + 20);
      g.fillStyle = '#fffaf0'; g.font = '500 38px "Noto Serif KR", "Batang", serif';
      lines.forEach(function (ln, k) { g.fillText(ln, bx + 36, by + 56 + k * 50); });
      g.restore();
    }
  }
  function recLock(on) {
    ['imPPrev', 'imPNext', 'imPPause', 'imPMute', 'imPSpeed', 'imPRec'].forEach(function (id) { $(id).disabled = on; });
    $('imPClose').textContent = on ? '✕ 저장 취소하고 닫기' : '✕ 닫기';
  }
  function recStart() {
    if (P.rec) return;
    var tmp = document.createElement('canvas');
    if (!tmp.captureStream || !window.MediaRecorder) { $('imPRecStatus').textContent = '이 브라우저는 영상 저장을 지원하지 않아요. Chrome에서 열어 주세요.'; return; }
    if (speed() === 0) { $('imPSpeed').value = '1'; showToast('저장할 때는 「직접 넘기기」 대신 기본 시간으로 자동으로 넘어가요.'); }
    recCv = document.createElement('canvas'); recCv.width = 1280; recCv.height = 720;
    var stream = recCv.captureStream(30), withSound = false;
    if (!P.muted && window.Ambient && window.Ambient.stream) {
      var as = window.Ambient.stream();
      if (as) { as.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); }); withSound = true; }
    }
    var types = withSound ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'] : ['video/webm;codecs=vp9', 'video/webm'];
    var mt = types.filter(function (x) { return !MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(x); })[0] || 'video/webm';
    var mr;
    try { mr = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 6000000 }); }
    catch (e) { $('imPRecStatus').textContent = '녹화를 시작하지 못했어요.'; return; }
    var rec = { mr: mr, chunks: [], cancel: false, sound: withSound };
    P.rec = rec;
    mr.ondataavailable = function (e) { if (e.data && e.data.size) rec.chunks.push(e.data); };   // 멈춘 뒤 마지막 조각도 받아요
    var total = P.list.reduce(function (s, m) { return s + durOf(m); }, 0);
    $('imPDl').innerHTML = '';
    $('imPRecStatus').textContent = '녹화 중… 약 ' + Math.round(total) + '초 걸려요. 이 탭을 닫거나 다른 탭으로 옮기지 마세요.';
    recLock(true);
    P.paused = false; $('imPPause').textContent = '⏸ 멈춤';
    showModule(0);
    mr.start(1000);
    cancelAnimationFrame(P.raf); P.raf = requestAnimationFrame(loop);
  }
  function recFinish() {
    var r = P.rec; if (!r) return; P.rec = null;
    r.mr.onstop = function () {
      recLock(false);
      if (r.cancel) { $('imPRecStatus').textContent = '저장을 취소했어요.'; return; }
      var url = URL.createObjectURL(new Blob(r.chunks, { type: 'video/webm' }));
      var name = '상상탐구-' + new Date().toISOString().slice(0, 10) + '.webm';
      var a = el('a', 'btn btn-sm btn-primary', '⬇ ' + name + ' 내려받기'); a.href = url; a.download = name;
      $('imPDl').innerHTML = ''; $('imPDl').appendChild(a);
      $('imPRecStatus').textContent = '저장 준비 완료' + (r.sound ? '(환경음 포함)' : '(소리 없음)') + '! 버튼을 눌러 내려받으세요.';
    };
    setTimeout(function () { try { r.mr.stop(); } catch (e) { recLock(false); } }, 300);
  }
  function recCancel() { if (P.rec) { P.rec.cancel = true; recFinish(); } }
  function updatePlayTitle() { /* 미리보기 중 제목을 고치면 다음 주제부터 반영돼요 */ }
  function initPlayer() {
    $('imPClose').addEventListener('click', closePlayer);
    $('imPRec').addEventListener('click', recStart);
    $('imPPrev').addEventListener('click', function () { showModule(P.i - 1); P.paused = false; $('imPPause').textContent = '⏸ 멈춤'; cancelAnimationFrame(P.raf); P.raf = requestAnimationFrame(loop); });
    $('imPNext').addEventListener('click', function () {
      if (P.i >= P.list.length - 1) { closePlayer(); return; }
      showModule(P.i + 1); P.paused = false; $('imPPause').textContent = '⏸ 멈춤'; cancelAnimationFrame(P.raf); P.raf = requestAnimationFrame(loop);
    });
    $('imPPause').addEventListener('click', function () {
      var m = P.list[P.i];
      if (P.paused) {
        if (P.pauseAt / 1000 >= durOf(m)) { showModule(0); } else { P.t0 = performance.now() - P.pauseAt; }
        P.paused = false; $('imPPause').textContent = '⏸ 멈춤';
        if (!P.muted && window.Ambient) window.Ambient.play(P.list[P.i].ambient);
        cancelAnimationFrame(P.raf); P.raf = requestAnimationFrame(loop);
      } else { P.paused = true; P.pauseAt = performance.now() - P.t0; $('imPPause').textContent = '▶ 이어 보기'; if (window.Ambient) window.Ambient.stop(); }
    });
    $('imPMute').addEventListener('click', function () {
      P.muted = !P.muted; $('imPMute').textContent = P.muted ? '🔇 소리 켜기' : '🔊 소리 끄기';
      if (window.Ambient) { if (P.muted || P.paused) window.Ambient.stop(); else window.Ambient.play(P.list[P.i].ambient); }
    });
    $('imPlayer').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closePlayer(); }
      if (e.key === 'Tab') {                    // 미리보기 창 안에서만 포커스가 돌게
        var f = Array.prototype.filter.call($('imPlayer').querySelectorAll('button, select'), function (x) { return !x.disabled; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    if (!$('panel-imagine')) return;
    try { load(JSON.parse(sessionStorage.getItem(IM_KEY) || 'null')); } catch (e) { load(null); }
    document.querySelectorAll('input[name="imMode"]').forEach(function (r) {
      r.checked = r.value === im.mode;
      r.addEventListener('change', function () { if (r.checked) { im.mode = r.value; save(); } });
    });
    $('imGen').addEventListener('click', generate);
    $('imAdd').addEventListener('click', addManual);
    $('imPlayAll').addEventListener('click', function () { openPlayer(im.modules); });
    $('imClear').addEventListener('click', function () {
      if (!hasContent() || !confirm('상상 탐구 주제와 내 기록(글·그림)을 모두 지울까요? 되돌릴 수 없어요.')) return;
      stopListen(); im.overview = null; im.collab = []; im.modules = []; render(); saveNow();
    });
    initPlayer();
    render();
  }

  window.Imagine = {
    onShow: function () { updateSource(); },
    onHide: function (next) { if (next !== 'imagine') { stopListen(); closePlayer(); render(); } },
    collect: function () { return hasContent() ? JSON.parse(JSON.stringify(Object.assign({ title: im.overview && im.overview.project_title }, im))) : null; },
    apply: function (d) { stopListen(); load(d); document.querySelectorAll('input[name="imMode"]').forEach(function (r) { r.checked = r.value === im.mode; }); render(); save(); },
    reset: function () { stopListen(); closePlayer(); load(null); try { sessionStorage.removeItem(IM_KEY); } catch (e) { /* 무시 */ } render(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
