/* app.js - 입력 폼과 결과 화면 */
(function () {
  'use strict';
  var S = window.Saju, An = window.SajuAnalysis, In = window.SajuInterpret, Tj = window.Tojeong, Cp = window.Compatibility, Ss = window.Sinsal, Ij = window.Iljin;
  var TONE_CLS = { '좋음': 't2', '약간 좋음': 't1', '보통': 't0', '약간 부담': 'tm1', '부담': 'tm2' };
  var EL_IDX = { '목': 0, '화': 1, '토': 2, '금': 3, '수': 4 };
  var f = document.getElementById('f');
  var $ = function (id) { return document.getElementById(id); };
  var EL_COLORS = ['var(--wood)', 'var(--fire)', 'var(--earth)', 'var(--metal)', 'var(--water)'];
  var STORE = 'saju.lastInput';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function syncForm() {
    $('leapWrap').hidden = f.cal.value !== 'lunar';
    $('lonWrap').hidden = f.city.value !== 'custom';
    f.time.disabled = f.noTime.checked;
  }
  f.addEventListener('change', syncForm);

  /* ---- 결과 탭 ---- */
  var TABS = ['self', 'flow', 'deep', 'compat', 'tojeongai'];
  function activateTab(name, opts) {
    if (TABS.indexOf(name) < 0) name = 'self';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === name ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab-panel'), function (p) {
      var active = p.getAttribute('data-panel') === name;
      p.hidden = !active;
      // 탭 선택 = 그 영역을 깊이 보겠다는 의도. 자세히 블록을 자동 전개.
      // 사용자가 접고 싶으면 각 섹션의 ▾ 로 다시 접는다.
      if (active) {
        Array.prototype.forEach.call(p.querySelectorAll('details'), function (d) { d.open = true; });
      }
    });
    if (opts && opts.scroll !== false) {
      var out = $('out');
      if (out && !out.hidden) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
    b.addEventListener('click', function () { activateTab(b.getAttribute('data-tab')); });
  });

  function cell(stemOrBranch, isStem, el) {
    var ch = isStem ? S.STEMS[stemOrBranch] : S.BRANCHES[stemOrBranch];
    var ko = isStem ? S.STEMS_KO[stemOrBranch] : S.BRANCHES_KO[stemOrBranch];
    return '<div class="gz e' + el + '"><span class="c">' + ch + '</span><span class="k">' + ko + '</span></div>';
  }

  function renderChart(r) {
    var order = ['hour', 'day', 'month', 'year'], heads = ['시주', '일주', '월주', '년주'];
    var P = r.pillars, h = '<div></div>';
    heads.forEach(function (x) { h += '<div class="h">' + x + '</div>'; });
    h += '<div class="lab">십신</div>';
    order.forEach(function (k) { var p = P[k]; h += '<div class="god' + (k === 'day' ? ' me' : '') + '">' + (p ? (k === 'day' ? '나(일간)' : p.stemGod) : '-') + '</div>'; });
    h += '<div class="lab">천간</div>';
    order.forEach(function (k) { var p = P[k]; h += p ? cell(p.stem, true, p.stemElement) : '<div class="gz empty"><span class="k">시간 모름</span></div>'; });
    h += '<div class="lab">지지</div>';
    order.forEach(function (k) { var p = P[k]; h += p ? cell(p.branch, false, p.branchElement) : '<div class="gz empty"></div>'; });
    h += '<div class="lab">십신</div>';
    order.forEach(function (k) { var p = P[k]; h += '<div class="god">' + (p ? p.branchGod : '-') + '</div>'; });
    h += '<div class="lab">12운성</div>';
    order.forEach(function (k) { var p = P[k]; h += '<div class="small">' + (p ? p.stage : '-') + '</div>'; });
    h += '<div class="lab">지장간</div>';
    order.forEach(function (k) {
      var p = P[k];
      h += '<div class="hid">' + (p ? p.hidden.filter(Boolean).map(function (x) { return x.hanja + ' <i>' + x.god + '</i>'; }).join('<br>') : '') + '</div>';
    });
    $('chart').innerHTML = h;
  }

  function renderElements(r) {
    var max = Math.max.apply(null, r.elementCount.concat([1])), h = '';
    r.elementCount.forEach(function (n, i) {
      h += '<div class="bar"><span>' + S.ELEMENTS[i] + ' ' + S.ELEMENTS_HANJA[i] + '</span><div class="t"><div style="width:' + (n / max * 100) + '%;background:' + EL_COLORS[i] + '"></div></div><b>' + n + '</b></div>';
    });
    var total = r.pillars.hour ? 8 : 6;
    h += '<p class="note" style="text-align:left;margin:8px 0 0">천간·지지 ' + total + '글자 기준 (지장간 제외)</p>';
    $('elements').innerHTML = h;
  }

  function renderCorr(r) {
    var c = r.correction, rows = [];
    var L = r.lunar;
    rows.push(['양력', r.solar.y + '-' + r.solar.m + '-' + r.solar.d + (r.solar.hour != null ? ' ' + String(r.solar.hour).padStart(2, '0') + ':' + String(r.solar.minute).padStart(2, '0') : '')]);
    rows.push(['음력', L.year + '-' + L.month + '-' + L.day + (L.leap ? ' (윤달)' : ' (평달)')]);
    rows.push(['표준시', '동경 ' + c.meridian + '°' + (c.dst ? ' + 썸머타임 1시간' : '')]);
    rows.push(['경도 보정', (c.lonCorrMin > 0 ? '+' : '') + c.lonCorrMin + '분 (동경 ' + c.longitude.toFixed(3) + '°)']);
    if (c.eotMin != null) rows.push(['균시차', (c.eotMin > 0 ? '+' : '') + c.eotMin + '분']);
    if (c.localTime) rows.push(['기준 시각', c.localTime + (c.yaJasiApplied ? ' (야자시)' : '')]);
    rows.push(['절입', r.terms.current + ' → ' + r.terms.next]);
    $('corr').innerHTML = rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('');
  }

  function lk(p, top, now, clickable, extra) {
    var tag = clickable ? 'button type="button"' : 'div';
    return '<' + tag + ' class="lk' + (now ? ' now' : '') + '" ' + (extra || '') + '>' +
      '<div class="a">' + top + '</div><div class="g">' + p.stemGod + '</div>' +
      cell(p.stem, true, p.stemElement) + cell(p.branch, false, p.branchElement) +
      '<div class="g">' + p.branchGod + '</div><div class="st">' + p.stage + '</div>' + toneTag(p) + '</' + (clickable ? 'button' : 'div') + '>';
  }

  var current = null, analysis = null;
  function toneTag(p) {
    if (!analysis) return '';
    var t = An.luckTone(p, analysis.yongsin);
    return '<span class="tone ' + TONE_CLS[t] + '">' + t + '</span>';
  }

  function relTag(type) {
    var cls = /합/.test(type) ? 'hap' : /충/.test(type) ? 'chung' : 'etc';
    return '<span class="tag ' + cls + '">' + type + '</span>';
  }

  function renderAnalysis(r, a) {
    var st = a.strength;
    var h = '<div class="score">' + st.score + '<small>/ 100 · ' + st.label + '</small></div>' +
      '<div class="gauge"><i style="left:' + st.score + '%"></i></div>' +
      '<div class="gauge-l"><span>극신약</span><span>신약</span><span>중화</span><span>신강</span><span>극신강</span></div><ul class="parts">';
    st.parts.forEach(function (p) {
      h += '<li class="' + (p.helps ? 'y' : '') + '"><span>' + p.label + ' ' + p.char + ' (' + p.element + '·' + p.group + ')</span><b>' + (p.helps ? '+' + p.weight : '0') + ' / ' + p.weight + '</b></li>';
    });
    h += '</ul><p class="hint" style="margin-top:8px">일간과 같은 기운(비겁)·생해 주는 기운(인성)이 있는 자리의 가중치를 더했습니다. 월지 30, 일지 16, 시지 14, 월간·시간 12, 년간·년지 8.</p>';
    $('strength').innerHTML = h;

    var ys = a.yongsin, y = '<div class="ys">';
    if (ys.eokbu.length) {
      y += '<p><b>억부</b> (강약 조절)</p><div class="chips">' + ys.eokbu.map(function (c, i) { return '<span class="chip e' + EL_IDX[c.element] + '">' + (i + 1) + '. ' + c.element + ' · ' + c.group + '</span>'; }).join('') + '</div>';
    }
    y += '<p>' + esc(ys.reason) + '</p>';
    if (ys.johu) y += '<p><b>조후</b> (계절 조절)</p><div class="chips"><span class="chip e' + EL_IDX[ys.johu.element] + '">' + ys.johu.element + '</span></div><p>' + esc(ys.johu.reason) + '</p>';
    y += '<p><b>도움</b> ' + (ys.good.join('·') || '-') + ' &nbsp; <b>부담</b> ' + (ys.bad.join('·') || '-') + '</p>';
    y += '<p class="hint">학파마다 용신을 보는 법이 달라 후보로만 보여 줍니다. 대운·세운 아래의 좋음/부담 표시는 이 기준입니다.</p></div>';
    $('yongsin').innerHTML = y;

    $('rels').innerHTML = a.relations.length ? a.relations.map(function (x) {
      return '<li>' + relTag(x.type) + esc(x.members.join(' / ')) + (x.element ? ' → ' + x.element : '') + '<span class="m">' + esc(x.meaning) + '</span></li>';
    }).join('') : '<li>원국 안에 두드러진 합·충이 없습니다.</li>';

    // 신살·공망
    var ss = Ss.analyze(r), sh = '';
    if (ss.sinsal.length) {
      sh += '<ul class="rels">' + ss.sinsal.map(function (b) {
        return '<li><span class="tag etc">' + esc(b.name) + '</span>' + esc(b.at) + '<span class="m">' + esc(b.meaning) + '</span></li>';
      }).join('') + '</ul>';
    } else {
      sh += '<p class="hint" style="margin:4px 0 8px">원국에 뚜렷한 길·흉 신살이 들어오지 않았습니다.</p>';
    }
    sh += '<p class="hint" style="margin-top:8px"><b>공망</b> (' + ss.sun + ' · 빈 지지 ' + ss.emptyBranches.join('·') + '): ';
    sh += ss.gongmang.length ? ss.gongmang.map(function (g) { return g.at + ' ' + g.branch; }).join(', ') + ' 자리에 공망' : '원국 안에 공망 자리는 없음';
    sh += '</p>';
    $('sinsal').innerHTML = sh;
  }

  function renderReading(r, a) {
    var year = new Date().getFullYear();
    $('reading').innerHTML = In.buildReading(r, a, year).map(function (sec) {
      return '<h3>' + esc(sec.title) + '</h3>' + sec.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    }).join('');
    renderPrompt();
  }

  function renderGuide(r, a) {
    var g = In.buildGuide(r, a, new Date().getFullYear());
    $('guideWho').textContent = g.who;
    $('guideElement').textContent = g.element;
    $('guideStrength').textContent = g.strength;
    $('guideYongsin').textContent = g.yongsin;
    $('guideFlow').textContent = g.flow;
  }

  function aiKind() { var c = document.querySelector('input[name="aiKind"]:checked'); return c ? c.value : 'saju'; }
  function renderPrompt() {
    if (!current) return;
    var o = { hideBirth: $('hideBirth').checked };
    $('prompt').value = (aiKind() === 'tojeong' && tojeong)
      ? In.buildTojeongPrompt(current, tojeong, o)
      : In.buildPrompt(current, analysis, new Date().getFullYear(), o);
    $('copyMsg').textContent = '';
  }
  $('hideBirth').addEventListener('change', renderPrompt);
  Array.prototype.forEach.call(document.getElementsByName('aiKind'), function (el) {
    el.addEventListener('change', function () { resetAi(); renderPrompt(); });
  });

  /* ---- 토정비결 ---- */
  var tojeong = null;
  (function initTjYear() {
    var now = new Date(), y = now.getFullYear(), sel = $('tjYear');
    // 11월부터는 다음 해 토정비결을 먼저 보여 준다
    var def = now.getMonth() >= 10 ? y + 1 : y;
    for (var i = y - 1; i <= y + 3; i++) {
      var o = document.createElement('option'); o.value = i; o.textContent = i + '년';
      if (i === def) o.selected = true;
      sel.appendChild(o);
    }
  })();
  function renderTojeong() {
    if (!current) return;
    var el = $('tjOut');
    try {
      var t = tojeong = Tj.calc(current.lunar, +$('tjYear').value), g = t.trigram;
      var rows = [
        ['상괘 ' + t.sang, '세는나이 ' + t.age + ' + 태세수 ' + t.taese.value + ' (' + t.taese.ganzhi.hanja + ' ' + t.taese.ganzhi.ko + ')', '÷ 8'],
        ['중괘 ' + t.jung, '생월 날수 ' + t.monthDays + (t.monthDays === 30 ? ' (큰달)' : ' (작은달)') + ' + 월건수 ' + t.wolgeon.value + ' (' + t.wolgeon.ganzhi.hanja + ' ' + t.wolgeon.ganzhi.ko + ')', '÷ 6'],
        ['하괘 ' + t.ha, '생일 ' + t.birthDay + '일 + 일진수 ' + t.iljin.value + ' (' + t.iljin.ganzhi.hanja + ' ' + t.iljin.ganzhi.ko + ')', '÷ 3']
      ];
      var notes = [];
      notes.push(t.targetYear + '년의 음력 생일은 양력 ' + t.birthdaySolar.y + '-' + t.birthdaySolar.m + '-' + t.birthdaySolar.d + '입니다.');
      if (t.leapNormalized) notes.push('윤달생이라 평달로 계산했습니다.');
      if (t.dayClamped) notes.push('그해 생월이 작은달이라 30일 생일을 29일로 계산했습니다.');
      el.innerHTML = '<div class="tj-code"><span class="num">' + t.code + '</span><span class="lbl">괘</span>' +
        '<span class="tri" title="상괘">' + g.sym + ' ' + g.hanja + '(' + g.ko + ') · ' + g.nature + '</span></div>' +
        '<table class="tj-tbl"><tbody>' + rows.map(function (r) {
          return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td><td class="div">' + r[2] + ' 나머지</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="hint">' + esc(notes.join(' ')) + ' 나머지가 0이면 8·6·3으로 봅니다.</p>';
      $('aiKindYear').textContent = '(' + t.targetYear + '년 ' + t.code + '괘)';
    } catch (x) {
      tojeong = null;
      el.innerHTML = '<p class="err">' + esc(x.message) + '</p>';
      $('aiKindYear').textContent = '';
    }
    if (aiKind() === 'tojeong') { resetAi(); renderPrompt(); }
  }
  $('tjYear').addEventListener('change', renderTojeong);
  $('tjAskBtn').addEventListener('click', function () {
    var r = document.querySelector('input[name="aiKind"][value="tojeong"]');
    if (!r.checked) { r.checked = true; resetAi(); }
    renderPrompt();
    $('aiCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('copyBtn').addEventListener('click', function () {
    var ta = $('prompt'), done = function () { $('copyMsg').textContent = '복사했습니다.'; };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
    } else { ta.select(); document.execCommand('copy'); done(); }
  });

  /* ---- 풀이 요청 (내 PC 중계 서버 server.js 로 열었을 때만) ---- */
  function mdToHtml(md) {
    var out = [], inList = false, para = [];
    function flushPara() { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } }
    function closeList() { if (inList) { out.push('</ul>'); inList = false; } }
    md.split('\n').forEach(function (raw) {
      var line = esc(raw).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      var m;
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(raw)) { flushPara(); closeList(); out.push('<hr>'); }
      else if ((m = /^\s*#{1,6}\s+(.*)$/.exec(line))) { flushPara(); closeList(); out.push('<h3>' + m[1] + '</h3>'); }
      else if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) { flushPara(); if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + m[1] + '</li>'); }
      else if (/^\[오류\]/.test(raw)) { flushPara(); closeList(); out.push('<p class="err">' + line + '</p>'); }
      else if (!line.trim()) { flushPara(); closeList(); }
      else { closeList(); para.push(line); }
    });
    flushPara(); closeList();
    return out.join('');
  }

  var aiCtl = null;
  function resetAi() {
    if (aiCtl) aiCtl.abort();
    $('aiOut').hidden = true; $('aiOut').innerHTML = ''; $('aiMsg').textContent = '';
  }
/* public-strip:start */
  function setAsking(on) {
    $('askBtn').disabled = on; $('stopBtn').hidden = !on;
    $('aiOut').classList.toggle('loading', on);
  }
  /* ---- 비밀번호 (풀이 요청 전에 확인) ---- */
  var TOKEN_KEY = 'saju.token', hasPassword = false;
  function getToken() { try { return sessionStorage.getItem(TOKEN_KEY); } catch (x) { return null; } }
  function setToken(t) { try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); } catch (x) { /* 무시 */ } }

  function postJson(url, obj) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { b.status = r.status; return b; }); });
  }

  // mode: 'set' 처음 정하기 / 'login' 입력 / 'change' 바꾸기. 성공하면 토큰을 돌려준다(취소하면 null)
  function askPassword(mode) {
    return new Promise(function (resolve) {
      var dlg = $('pwDlg'), cur = $('pwCur'), nw = $('pwNew'), nw2 = $('pwNew2');
      $('pwTitle').textContent = mode === 'set' ? '비밀번호 정하기' : mode === 'change' ? '비밀번호 변경' : '비밀번호 입력';
      $('pwDesc').textContent = mode === 'set' ? '풀이 요청에 쓸 비밀번호를 정하세요(4자 이상). 이 PC의 서버에 암호화된 형태로만 저장됩니다.'
        : mode === 'change' ? '현재 비밀번호와 새 비밀번호를 입력하세요.' : '풀이 요청 비밀번호를 입력하세요. 이 창을 닫기 전까지는 다시 묻지 않습니다.';
      $('pwCurWrap').hidden = mode !== 'change';
      $('pwNewWrap').firstChild.textContent = mode === 'change' ? '새 비밀번호' : '비밀번호';
      $('pwNew2Wrap').hidden = mode === 'login';
      cur.value = nw.value = nw2.value = ''; $('pwErr').textContent = '';
      function done(token) {
        $('pwForm').onsubmit = null; $('pwCancel').onclick = null; dlg.oncancel = null;
        cur.value = nw.value = nw2.value = '';
        if (dlg.open) dlg.close();
        resolve(token);
      }
      $('pwCancel').onclick = function () { done(null); };
      dlg.oncancel = function () { done(null); };
      $('pwForm').onsubmit = function (e) {
        e.preventDefault();
        if (mode !== 'login' && nw.value !== nw2.value) { $('pwErr').textContent = '두 비밀번호가 다릅니다.'; return; }
        var req = mode === 'login' ? postJson('/api/login', { password: nw.value })
          : postJson('/api/password', mode === 'change' ? { current: cur.value, password: nw.value } : { password: nw.value });
        $('pwOk').disabled = true;
        req.then(function (b) {
          $('pwOk').disabled = false;
          if (b.ok && b.token) { hasPassword = true; setToken(b.token); done(b.token); }
          else $('pwErr').textContent = b.error || ('실패했습니다 (' + b.status + ')');
        }, function () { $('pwOk').disabled = false; $('pwErr').textContent = '서버에 연결하지 못했습니다.'; });
      };
      dlg.showModal();
      (mode === 'change' ? cur : nw).focus();
    });
  }

  // 토큰이 있으면 그대로, 없으면 비밀번호를 물어서 받는다
  function ensureToken() {
    var t = getToken();
    if (t) return Promise.resolve(t);
    return askPassword(hasPassword ? 'login' : 'set');
  }

  $('pwChangeBtn').addEventListener('click', function () {
    askPassword(hasPassword ? 'change' : 'set').then(function (t) { if (t) $('aiMsg').textContent = '비밀번호를 저장했습니다.'; });
  });

  $('askBtn').addEventListener('click', function () {
    if (!current) return;
    ensureToken().then(function (token) { if (token) runReading(token, true); });
  });

  function runReading(token, canRetry) {
    var text = '', out = $('aiOut'), started = Date.now();
    aiCtl = new AbortController();
    out.hidden = false; out.innerHTML = '';
    $('aiMsg').textContent = 'Claude가 생각한 뒤 풀이를 씁니다… (보통 1~2분)';
    setAsking(true);
    fetch('/api/reading', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Saju-Token': token },
      body: JSON.stringify({ prompt: $('prompt').value }), signal: aiCtl.signal
    }).then(function (res) {
      if (res.status === 401 || res.status === 409) { // 토큰 만료·서버 재시작 -> 다시 묻기
        setToken(null);
        var e = new Error('relogin'); e.relogin = true; throw e;
      }
      if (!res.ok) return res.text().then(function (t) { throw new Error(t || ('HTTP ' + res.status)); });
      var reader = res.body.getReader(), dec = new TextDecoder('utf-8');
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return;
          text += dec.decode(r.value, { stream: true });
          out.innerHTML = mdToHtml(text);
          return pump();
        });
      }
      return pump();
    }).then(function () {
      $('aiMsg').textContent = /\[오류\]/.test(text) ? '' : '완료 (' + Math.round((Date.now() - started) / 1000) + '초)';
    }).catch(function (e) {
      if (e.name === 'AbortError') { $('aiMsg').textContent = '중지했습니다.'; return; }
      if (e.relogin) {
        out.hidden = true; $('aiMsg').textContent = '';
        if (canRetry) setTimeout(function () { ensureToken().then(function (t) { if (t) runReading(t, false); }); }, 0);
        return;
      }
      out.innerHTML = mdToHtml(text + (text ? '\n\n' : '') + '[오류] ' + e.message);
      $('aiMsg').textContent = '';
    }).then(function () { setAsking(false); aiCtl = null; });
  }
  $('stopBtn').addEventListener('click', function () { if (aiCtl) aiCtl.abort(); });

  if (/^https?:$/.test(location.protocol)) {
    fetch('/api/status').then(function (r) { return r.ok ? r.json() : null; }).then(function (st) {
      if (!st) return; // 중계 서버가 아닌 곳에서 열림
      hasPassword = !!st.hasPassword;
      $('aiActions').hidden = false;
      if (!st.ok) {
        $('askBtn').disabled = true;
        $('aiMsg').textContent = 'claude 명령줄 도구가 없어 풀이 요청을 쓸 수 없습니다. 설치·로그인 후 서버를 다시 켜세요.';
      } else {
        $('aiMsg').textContent = '내 Claude 구독으로 풀이합니다. (' + st.version + ')' + (hasPassword ? '' : ' 처음 누르면 비밀번호를 정합니다.');
      }
    }).catch(function () { /* 서버 없음 */ });
  }
/* public-strip:end */

  function renderSeun(fromYear) {
    var thisYear = new Date().getFullYear(), h = '';
    for (var y = fromYear; y < fromYear + 10; y++) {
      var p = current.seun(y);
      h += lk(p, y + '<br>' + p.age + '세', y === thisYear, false);
    }
    $('seun').innerHTML = h;
    $('seunInfo').textContent = fromYear + '~' + (fromYear + 9) + '년 (나이는 연도 차이, 한국 만세력 표기)';
    Array.prototype.forEach.call(document.querySelectorAll('#daeun .lk'), function (b) {
      b.classList.toggle('sel', +b.getAttribute('data-y') === fromYear);
    });
  }

  function renderIljin() {
    if (!current || !analysis) return;
    var v = $('iljinDate').value;
    var d = v ? new Date(v + 'T00:00:00') : new Date();
    var ij = Ij.analyze(current, analysis, d);
    var toneCls = { '좋음': 't2', '약간 좋음': 't1', '보통': 't0', '약간 부담': 'tm1', '부담': 'tm2' }[ij.tone];
    var h = '<div class="ij-head" style="margin-top:4px">' +
      '<div class="ij-main"><b>' + esc(ij.date) + '</b> · ' + ij.hanja + ' · 12운성 ' + ij.stage +
      ' <span class="tone ' + toneCls + '">' + ij.tone + '</span></div></div>' +
      '<p class="hint" style="margin:6px 0">천간 ' + ij.stemElement + ' · ' + ij.stemGod + ' / 지지 ' + ij.branchElement + ' · ' + ij.branchGod + '</p>' +
      '<p>' + esc(ij.comment) + '</p>';
    if (ij.relations.length) {
      h += '<ul class="rels" style="margin-top:8px">' + ij.relations.map(function (x) {
        return '<li>' + relTag(x.type) + esc(x.members.join(' / ')) + (x.element ? ' → ' + x.element : '') + '<span class="m">' + esc(x.meaning) + '</span></li>';
      }).join('') + '</ul>';
    }
    $('iljinOut').innerHTML = h;
  }
  $('iljinDate').addEventListener('change', renderIljin);
  $('iljinToday').addEventListener('click', function () { $('iljinDate').value = ''; renderIljin(); });

  function renderDaeun(r) {
    var d = r.daeun, thisYear = new Date().getFullYear(), h = '';
    d.list.forEach(function (p) {
      var now = thisYear >= p.year && thisYear < p.year + 10;
      h += lk(p, p.age + '<br>' + p.year, now, true, 'data-y="' + p.year + '"');
    });
    $('daeun').innerHTML = h;
    $('daeunInfo').textContent = (d.forward ? '순행' : '역행') + ' · ' + d.number + '대운 · 기준 ' + d.refTerm + ' (' + d.refTermTime + ')까지 ' +
      d.days + '일 ' + d.hours + '시간 ' + d.minutes + '분 · 첫 대운 ' + d.startDate + ' · 누르면 세운 표시';
    var start = d.list[0].year;
    d.list.forEach(function (p) { if (thisYear >= p.year && thisYear < p.year + 10) start = p.year; });
    if (thisYear < d.list[0].year) start = d.list[0].year;
    renderSeun(start);
  }
  $('daeun').addEventListener('click', function (e) {
    var b = e.target.closest('.lk'); if (b) renderSeun(+b.getAttribute('data-y'));
  });

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    $('err').textContent = '';
    try {
      var t = f.time.value.split(':');
      var lon = f.city.value === 'custom' ? parseFloat(f.lon.value) : parseFloat(f.city.value);
      if (isNaN(lon)) throw new Error('경도를 입력하세요.');
      var opts = {
        calendar: f.cal.value, year: +f.y.value, month: +f.m.value, day: +f.d.value, leap: f.leap.checked,
        hour: f.noTime.checked || !f.time.value ? null : +t[0], minute: f.noTime.checked || !f.time.value ? null : +t[1],
        gender: f.gender.value, longitude: lon, useEoT: f.eot.checked, yaJasi: f.yaJasi.checked
      };
      if (opts.year < 1901 || opts.year > 2099) throw new Error('1901~2099년만 계산합니다.');
      if (opts.calendar === 'solar') {
        var dt = new Date(opts.year, opts.month - 1, opts.day);
        if (dt.getMonth() !== opts.month - 1 || dt.getDate() !== opts.day) throw new Error('없는 날짜입니다.');
      }
      current = S.calculate(opts);
      analysis = An.analyze(current);
      resetAi();
      var name = f.name.value.trim();
      $('who').innerHTML = (name ? '<b>' + esc(name) + '</b>' : '') + (opts.gender === 'M' ? '남자(乾命)' : '여자(坤命)') +
        ' · 양력 ' + current.solar.y + '년생 · 올해 만 ' + (new Date().getFullYear() - current.solar.y) + '세(생일 전이면 1살 적음)';
      renderChart(current); renderElements(current); renderCorr(current); renderAnalysis(current, analysis); renderDaeun(current); renderIljin(); renderTojeong(); renderReading(current, analysis); renderGuide(current, analysis);
      activateTab('self', { scroll: false });
      $('out').hidden = false;
      saveInput();
    } catch (x) {
      $('err').textContent = x.message;
      $('out').hidden = true;
    }
  });

  /* ---- 궁합 ---- */
  var cf = document.getElementById('compatForm');
  cf.addEventListener('change', function () {
    $('compatLeapWrap').hidden = cf.cal.value !== 'lunar';
    cf.time.disabled = cf.noTime.checked;
  });

  function pillarMini(p) { return S.STEMS[p.stem] + S.BRANCHES[p.branch] + ' (' + S.STEMS_KO[p.stem] + S.BRANCHES_KO[p.branch] + ')'; }
  function genderLabel(g) { return g === 'M' ? '남자(乾命)' : '여자(坤命)'; }

  function renderCompat(a, b, aName, bName, aGender, bGender, c) {
    var h = '<div class="cp-head"><div class="names">' + esc(aName || '나') + ' × ' + esc(bName || '상대') +
      '</div><div class="score">' + c.score + '<small>/100</small></div></div>' +
      '<div class="cp-comment">' + esc(c.comment) + '</div>' +
      '<div class="cp-pillars">' +
        '<div class="one"><b>' + esc(aName || '나') + '</b>' + genderLabel(aGender) + ' · 일주 ' + pillarMini(a.pillars.day) + '</div>' +
        '<div class="one"><b>' + esc(bName || '상대') + '</b>' + genderLabel(bGender) + ' · 일주 ' + pillarMini(b.pillars.day) + '</div>' +
      '</div>';

    var stem = c.stemRel, dbr = c.dayBranchRel, ybr = c.yearBranchRel;
    var stemLine = '서로가 서로에게 본 십신: ' +
      '<b>' + esc(aName || '나') + '</b>이(가) 본 상대 = <b>' + stem.aToB + '</b>' +
      ' / <b>' + esc(bName || '상대') + '</b>이(가) 본 상대 = <b>' + stem.bToA + '</b>';
    var stemExtra = (stem.hap ? ' <span class="tag hap">간합</span>' : '') + (stem.chung ? ' <span class="tag chung">간충</span>' : '');
    var stemMean = c.dayStemGods.aToBMeaning ? '<p class="hint">· ' + esc(c.dayStemGods.aToBMeaning) + '</p>' : '';

    h += '<div class="cp-grid">' +
      '<div class="box"><h4>일간(日干) 관계</h4><p>' + stemLine + stemExtra + '</p>' + stemMean + '</div>' +
      '<div class="box"><h4>일지(日支) 관계</h4><p><b>' + dbr.type + '</b>' +
        (dbr.type === '육합' ? ' — 가깝고 안정적인 결속감' :
         dbr.type === '삼합/반합' ? ' — 같은 방향을 바라보는 조합' :
         dbr.type === '충' ? ' — 자극과 변화가 큰 조합. 거리감이 필요할 때' :
         dbr.type === '원진' ? ' — 이유 없는 미묘한 거슬림이 생기기 쉬움' :
         dbr.type === '같음' ? ' — 생각과 호흡이 비슷' : ' — 두드러진 합·충 없음') + '</p></div>' +
      '<div class="box"><h4>띠(年支) 관계</h4><p><b>' + ybr.type + '</b>' +
        (ybr.good > 0 ? ' — 같은 시대 감각, 호흡 맞추기 수월' : ybr.good < 0 ? ' — 세대·관점 차이로 조정이 필요' : ' — 두드러진 합·충 없음') + '</p></div>' +
      '<div class="box"><h4>신강약 조합</h4><p>' + c.strength.aScore + ' × ' + c.strength.bScore + ' (평균 ' + c.strength.midScore + ')</p><p class="hint">' + esc(c.strength.note) + '</p></div>';

    var yx = c.yongsin;
    var yxLines = '<p>' + esc(aName || '나') + '의 좋은 기운(' + (yx.aGood.join('·') || '-') + ')이 상대에 <b>' + yx.aGetsFromB + '</b>글자</p>' +
      '<p>' + esc(bName || '상대') + '의 좋은 기운(' + (yx.bGood.join('·') || '-') + ')이 나에게 <b>' + yx.bGetsFromA + '</b>글자</p>' +
      '<p class="hint">많을수록 서로의 부족한 기운을 채워 주는 관계.</p>';
    h += '<div class="box"><h4>용신 교환</h4>' + yxLines + '</div>';

    var el = c.elements;
    var elLines = '';
    if (el.aMissingFilledByB.length) elLines += '<p><b>' + esc(bName || '상대') + '</b>가 채워 주는 오행: ' + el.aMissingFilledByB.join('·') + '</p>';
    if (el.bMissingFilledByA.length) elLines += '<p><b>' + esc(aName || '나') + '</b>가 채워 주는 오행: ' + el.bMissingFilledByA.join('·') + '</p>';
    if (!elLines) elLines = '<p class="hint">서로가 서로에게 특별히 비는 오행을 채워 주진 않지만, 큰 치우침도 없습니다.</p>';
    h += '<div class="box"><h4>오행 보완</h4>' + elLines + '</div>';

    h += '</div>';
    $('compatOut').innerHTML = h;
    $('compatOut').hidden = false;
  }

  cf.addEventListener('submit', function (e) {
    e.preventDefault();
    $('compatErr').textContent = '';
    if (!current) { $('compatErr').textContent = '먼저 위에서 내 사주를 계산해 주세요.'; return; }
    try {
      var t = cf.time.value.split(':');
      var opts = {
        calendar: cf.cal.value, year: +cf.y.value, month: +cf.m.value, day: +cf.d.value, leap: cf.leap.checked,
        hour: cf.noTime.checked || !cf.time.value ? null : +t[0], minute: cf.noTime.checked || !cf.time.value ? null : +t[1],
        gender: cf.gender.value, longitude: parseFloat(cf.city.value), yaJasi: true
      };
      if (opts.year < 1901 || opts.year > 2099) throw new Error('1901~2099년만 계산합니다.');
      if (opts.calendar === 'solar') {
        var dt = new Date(opts.year, opts.month - 1, opts.day);
        if (dt.getMonth() !== opts.month - 1 || dt.getDate() !== opts.day) throw new Error('없는 날짜입니다.');
      }
      var bR = S.calculate(opts), bA = An.analyze(bR);
      var cResult = Cp.analyze(current, bR, analysis, bA);
      renderCompat(current, bR, (f.name.value || '').trim(), (cf.name.value || '').trim(), f.gender.value, cf.gender.value, cResult);
    } catch (x) {
      $('compatErr').textContent = x.message;
      $('compatOut').hidden = true;
    }
  });

  var FIELDS = ['name', 'y', 'm', 'd', 'time', 'city', 'lon'];
  var CHECKS = ['leap', 'noTime', 'yaJasi', 'eot'];
  // 기억하기를 켰을 때만 저장, 끄면 즉시 삭제
  function saveInput() {
    try {
      if (f.remember.checked) localStorage.setItem(STORE, JSON.stringify(serialize()));
      else localStorage.removeItem(STORE);
    } catch (x) { /* 저장 불가 무시 */ }
  }
  f.remember.addEventListener('change', function () { if (!f.remember.checked || current) saveInput(); });

  function serialize() {
    var o = { gender: f.gender.value, cal: f.cal.value };
    FIELDS.forEach(function (k) { o[k] = f[k].value; });
    CHECKS.forEach(function (k) { o[k] = f[k].checked; });
    return o;
  }
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) {
      FIELDS.forEach(function (k) { if (saved[k] != null) f[k].value = saved[k]; });
      CHECKS.forEach(function (k) { if (saved[k] != null) f[k].checked = saved[k]; });
      f.gender.value = saved.gender; f.cal.value = saved.cal;
      f.remember.checked = true; // 저장된 값이 있다는 것은 기억하기를 켜 둔 상태
    }
  } catch (x) { /* 무시 */ }
  syncForm();
})();
