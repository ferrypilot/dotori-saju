/*
 * interpret.js - 규칙 기반 풀이 문장과 AI 질문문(프롬프트) 만들기
 * 문장은 직접 작성한 일반적 해설이며, 단정 대신 경향으로 쓴다.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Saju = isNode ? require('./saju.js') : root.Saju;
  var An = isNode ? require('./analysis.js') : root.SajuAnalysis;
  var ST = Saju.STEMS, BR = Saju.BRANCHES, EL = Saju.ELEMENTS;

  var DAY_MASTER = [
    ['큰 나무', '곧게 위로 자라려는 기운입니다. 목표가 생기면 밀고 나가는 추진력과 책임감이 있고 자존심이 강합니다. 굽히는 데 서툴러 부러질 수 있으니 유연함을 기르면 좋습니다.'],
    ['풀과 덩굴', '어디서든 뿌리내리는 적응력과 끈기가 있습니다. 부드러워 보여도 실속을 챙기고 사람 사이를 잘 엮습니다. 남에게 기대는 모습으로 비칠 수 있으니 자기 기준을 분명히 하면 좋습니다.'],
    ['태양', '밝고 따뜻하며 숨김이 없습니다. 표현력과 열정이 있어 사람을 모으지만 마음이 급하고 쉽게 식기도 합니다. 꾸준함을 더하면 크게 빛납니다.'],
    ['촛불과 등불', '은은하지만 한 곳을 오래 비추는 집중력과 섬세함이 있습니다. 정이 깊고 헌신적이며 속에 뜨거운 열정을 품습니다. 신경을 많이 쓰는 편이라 쉬는 법을 익히면 좋습니다.'],
    ['큰 산', '듬직하고 포용력이 있어 믿음을 줍니다. 쉽게 흔들리지 않는 대신 변화에 느리고 속내를 잘 드러내지 않습니다. 때로는 먼저 움직이는 결단이 필요합니다.'],
    ['논밭', '사람과 일을 길러 내는 돌봄과 실속이 있습니다. 꼼꼼하고 계산이 정확하지만 생각이 많아 결정을 미루기도 합니다.'],
    ['쇠와 원석', '결단력과 의리가 있고 맺고 끊음이 분명합니다. 강직해서 신뢰를 얻지만 말이 거칠게 들릴 수 있습니다. 다듬어질수록 쓰임이 커지는 기운입니다.'],
    ['보석', '섬세하고 예리하며 완성도를 중시합니다. 자존심과 미적 감각이 뛰어나지만 상처를 잘 받는 편입니다. 인정받는 자리에서 능력이 잘 드러납니다.'],
    ['큰 강과 바다', '스케일이 크고 지혜로우며 상황에 맞춰 흐름을 바꾸는 전략가입니다. 자유를 중시하고 얽매이기 싫어합니다. 넘치면 방향을 잃기 쉬우니 둑(원칙)을 세우면 좋습니다.'],
    ['비와 이슬', '조용히 스며드는 총명함과 감수성이 있습니다. 기획력과 직관이 좋고 보이지 않게 영향을 줍니다. 걱정이 많아질 수 있어 마음을 드러내는 연습이 도움이 됩니다.']
  ];

  var SEASON = { 2: '이른 봄', 3: '한봄', 4: '늦봄', 5: '이른 여름', 6: '한여름', 7: '늦여름', 8: '이른 가을', 9: '한가을', 10: '늦가을', 11: '이른 겨울', 0: '한겨울', 1: '늦겨울' };

  var GROUP_TEXT = {
    '비겁': { many: '비겁(나와 같은 기운)이 많아 독립심과 경쟁심이 강하고 자기 뜻대로 하려는 힘이 큽니다. 동업·보증·돈거래에서 손해를 보기 쉬워 재물은 직접 관리하는 편이 좋습니다.',
      none: '비겁이 없어 혼자 버티는 힘보다 협력자를 통해 일을 이루는 편입니다. 자기 몫을 분명히 말하는 습관이 필요합니다.' },
    '식상': { many: '식상(표현·생산)이 많아 말과 아이디어, 기술로 드러내는 재능이 큽니다. 기존 질서에 비판적일 수 있어 말의 수위를 조절하면 좋습니다.',
      none: '식상이 없어 생각을 밖으로 드러내는 데 서툴 수 있습니다. 결과물을 기록하고 보여 주는 습관이 도움이 됩니다.' },
    '재성': { many: '재성(재물·현실)이 많아 현실 감각이 좋고 기회를 잘 봅니다. 몸이 약하면 일과 돈에 쫓기기 쉬우니 욕심의 크기를 체력에 맞추는 것이 좋습니다.',
      none: '재성이 없어 돈 자체보다 의미와 명분을 따르는 편입니다. 돈 관리 원칙을 일찍 세워 두면 좋습니다.' },
    '관성': { many: '관성(책임·조직)이 많아 책임감과 규범 의식이 강하지만 압박과 스트레스도 큽니다. 맡는 일의 양을 스스로 정하는 것이 중요합니다.',
      none: '관성이 없어 얽매이지 않고 자유롭게 움직입니다. 조직보다 자기 일에 맞는 편이고, 스스로 규율을 세우면 힘이 됩니다.' },
    '인성': { many: '인성(배움·보호)이 많아 생각이 깊고 배우는 힘이 좋지만 실행이 늦어질 수 있습니다. 완벽히 준비되기 전에 시작해 보는 연습이 필요합니다.',
      none: '인성이 없어 이론보다 실행으로 배우는 편입니다. 쉬어 가며 충전하는 시간을 의도적으로 두면 좋습니다.' }
  };

  var ORGAN = { '목': '간·담, 근육과 눈', '화': '심장·혈관, 혈압', '토': '위장과 소화', '금': '폐·대장, 피부와 호흡기', '수': '신장·방광, 냉증' };

  var POS_MEAN = { '년': '집안·사회 초년', '월': '부모·형제·직장 환경', '일': '배우자와 자기 자신', '시': '자녀·아랫사람·말년', '대': '이번 대운', '세': '올해' };

  function posOf(label) { return label.charAt(0); }
  function josa(word, a, b) { var c = word.charCodeAt(word.length - 1); if (c < 0xAC00 || c > 0xD7A3) return word + b; return word + (((c - 0xAC00) % 28) ? a : b); }

  function relLabel(x) { return x.members.join(' / ') + ' ' + x.type + (x.element ? '(' + x.element + ')' : ''); }

  function relSentence(x) {
    var areas = [], seen = {};
    x.members.forEach(function (m) {
      m.split(' ')[0].split('·').forEach(function (n) {
        var p = POS_MEAN[posOf(n)];
        if (p && posOf(n) !== '대' && posOf(n) !== '세' && !seen[p]) { seen[p] = 1; areas.push(p); }
      });
    });
    return relLabel(x) + ': ' + x.meaning + '.' + (areas.length ? ' 관련 영역은 ' + areas.join(', ') + '입니다.' : '');
  }

  // 일주와 충이 있으면 한 마디 덧붙임
  function chungNote(rels) {
    var hit = rels.some(function (x) { return (x.type === '충' || x.type === '천간충') && x.members.some(function (m) { return m.indexOf('일') === 0 || m.indexOf('·일') > 0; }); });
    return hit ? ' 다만 일주와 충이 있어 이동·변화가 크고, 기회와 부담이 함께 오는 시기입니다.' : '';
  }

  function currentLuck(r, year) {
    var cur = null, next = null;
    r.daeun.list.forEach(function (p, i) { if (year >= p.year && year < p.year + 10) { cur = p; next = r.daeun.list[i + 1]; } });
    if (!cur && year < r.daeun.list[0].year) next = r.daeun.list[0];
    return { cur: cur, next: next };
  }

  /* 풀이 섹션 [{title, paras:[...]}] */
  function buildReading(r, a, year) {
    var P = r.pillars, ds = P.day.stem, dm = DAY_MASTER[ds];
    var out = [];

    out.push({ title: '타고난 기질', paras: [
      '일간은 ' + ST[ds] + '(' + EL[Math.floor(ds / 2)] + ', ' + dm[0] + ')이고 ' + SEASON[P.month.branch] + '(' + BR[P.month.branch] + '월)에 태어났습니다. ' + dm[1]
    ] });

    var st = a.strength, ys = a.yongsin;
    var sp = [];
    var helpers = st.parts.filter(function (p) { return p.helps; }).map(function (p) { return p.label + ' ' + p.char; });
    sp.push('나를 돕는 기운(비겁·인성)이 ' + st.score + '점으로 ' + st.label + '에 해당합니다.' + (helpers.length ? ' 돕는 자리: ' + helpers.join(', ') + '.' : ' 돕는 자리가 거의 없습니다.'));
    if (st.label.indexOf('신강') >= 0) sp.push('힘이 넘치는 사주는 그 힘을 쓸 곳(일·재물·책임)이 있을 때 좋아집니다. 가만히 있으면 고집과 마찰로 새어 나가기 쉽습니다.');
    else if (st.label.indexOf('신약') >= 0) sp.push('힘이 부족한 사주는 혼자 다 하려 하기보다 사람·공부·준비로 힘을 보탤 때 일이 풀립니다.');
    else sp.push('강약이 고른 편이라 크게 치우친 운만 조심하면 대체로 무난합니다.');
    sp.push(ys.reason + (ys.eokbu.length ? ' 후보: ' + ys.eokbu.map(function (c) { return c.group + '(' + c.element + ')'; }).join(' → ') + '.' : ''));
    if (ys.johu) sp.push('조후: ' + ys.johu.reason);
    if (ys.good.length) sp.push('정리하면 ' + ys.good.join('·') + ' 기운이 도움이 되고' + (ys.bad.length ? ', ' + ys.bad.join('·') + ' 기운이 더해지면 부담이 됩니다.' : '니다.'));
    out.push({ title: '강약과 필요한 기운', paras: sp });

    var ep = [], cnt = r.elementCount;
    cnt.forEach(function (n, i) {
      if (n >= 3) ep.push(josa(EL[i], '이', '가') + ' ' + n + '개로 많습니다. 전통적으로 ' + ORGAN[EL[i]] + ' 쪽을 살피라고 봅니다.');
      if (n === 0) ep.push(josa(EL[i], '이', '가') + ' 없습니다. ' + EL[i] + ' 기운이 들어오는 운에 그 분야의 기회와 변화가 생기기 쉽고, ' + ORGAN[EL[i]] + ' 쪽 관리도 함께 봅니다.');
    });
    if (!ep.length) ep.push('다섯 기운이 고르게 있는 편입니다.');
    out.push({ title: '오행 균형', paras: ep });

    var gp = [], gc = a.godCounts;
    An.GROUPS.forEach(function (g) {
      if (gc[g] >= 3) gp.push(GROUP_TEXT[g].many);
      else if (gc[g] === 0) gp.push(GROUP_TEXT[g].none);
    });
    if (P.hour) gp.push('시주는 결과와 말년을 봅니다. 시간 ' + ST[P.hour.stem] + '(' + P.hour.stemGod + '), 시지 ' + BR[P.hour.branch] + '(' + P.hour.branchGod + ')이 있어 후반부에 이 기운의 쓰임이 커집니다.');
    if (!gp.length) gp.push('십신이 한쪽으로 크게 몰리지 않았습니다.');
    out.push({ title: '십신 구성', paras: gp });

    out.push({ title: '원국의 합·충', paras: a.relations.length ? a.relations.map(relSentence) : ['원국 안에 두드러진 합·충이 없어 구조가 비교적 안정적입니다.'] });

    var L = currentLuck(r, year), lp = [];
    if (L.cur) {
      var tone = An.luckTone(L.cur, ys);
      var rels = An.luckRelations(r, L.cur, 'daeun');
      lp.push('지금은 ' + L.cur.age + '대운 ' + L.cur.hanja + '(' + L.cur.stemGod + '·' + L.cur.branchGod + ', ' + L.cur.year + '~' + (L.cur.year + 9) + ')입니다. 필요한 기운 기준으로 ' + tone + '입니다.' + chungNote(rels));
      rels.forEach(function (x) { lp.push(relSentence(x)); });
    } else if (L.next) {
      lp.push('첫 대운(' + L.next.hanja + ')은 ' + L.next.year + '년부터 시작합니다.');
    }
    var se = r.seun(year), seTone = An.luckTone(se, ys), seRels = An.luckRelations(r, se, 'seun');
    lp.push(year + '년 세운은 ' + se.hanja + '(' + se.stemGod + '·' + se.branchGod + ')로 ' + seTone + '입니다.' + (seRels.length ? chungNote(seRels) : ' 원국과 큰 충돌은 없습니다.'));
    seRels.forEach(function (x) { lp.push(relSentence(x)); });
    if (L.next && L.cur) lp.push('다음 대운은 ' + L.next.year + '년부터 ' + L.next.hanja + '(' + L.next.stemGod + '·' + L.next.branchGod + ')로 ' + An.luckTone(L.next, ys) + '입니다.');
    out.push({ title: '지금의 운', paras: lp });

    return out;
  }

  /* AI에게 붙여넣을 질문문 */
  // opts.hideBirth: 생년월일·시각·나이를 빼고 만든다 (원국으로 대략 역추적은 가능)
  function buildPrompt(r, a, year, opts) {
    var hide = !!(opts && opts.hideBirth);
    var P = r.pillars, L = [];
    function pil(k, t) {
      var p = P[k]; if (!p) return t + ': 시간 모름';
      return t + ': ' + p.hanja + ' (천간 ' + p.stemGod + ', 지지 ' + p.branchGod + ', 12운성 ' + p.stage + ', 지장간 ' + p.hidden.filter(Boolean).map(function (h) { return h.hanja; }).join('') + ')';
    }
    L.push('아래 사주 명식을 명리학 관점에서 풀이해 주세요.');
    L.push('');
    L.push('[기본]');
    var gender = r.input.gender === 'F' ? '여자(곤명)' : '남자(건명)';
    if (hide) {
      L.push('- ' + gender + ', 생년월일시는 생략합니다. 아래 원국과 운의 흐름만으로 풀이해 주세요.');
    } else {
      L.push('- ' + gender + ', 양력 ' + r.solar.y + '-' + r.solar.m + '-' + r.solar.d + (r.solar.hour != null ? ' ' + r.solar.hour + ':' + String(r.solar.minute).padStart(2, '0') : ' (시간 모름)') +
        ', 음력 ' + r.lunar.year + '-' + r.lunar.month + '-' + r.lunar.day + (r.lunar.leap ? '(윤달)' : ''));
      if (r.correction.localTime) L.push('- 경도·표준시 보정 후 기준 시각 ' + r.correction.localTime.slice(11));
    }
    L.push('');
    L.push('[원국]');
    L.push('- ' + pil('year', '년주')); L.push('- ' + pil('month', '월주'));
    L.push('- ' + pil('day', '일주') + ' ← 일간'); L.push('- ' + pil('hour', '시주'));
    L.push('- 오행 개수: ' + EL.map(function (e, i) { return e + ' ' + r.elementCount[i]; }).join(', '));
    L.push('- 합충: ' + (a.relations.length ? a.relations.map(relLabel).join(', ') : '없음'));
    L.push('');
    L.push('[계산기 참고 분석 - 판단은 자유롭게]');
    L.push('- 신강약 점수 ' + a.strength.score + '/100 (' + a.strength.label + ')');
    L.push('- 억부 용신 후보: ' + (a.yongsin.eokbu.map(function (c) { return c.group + '(' + c.element + ')'; }).join(' → ') || '중화') + (a.yongsin.johu ? ' / 조후: ' + a.yongsin.johu.element : ''));
    L.push('');
    if (hide) {
      L.push('[대운] ' + (r.daeun.forward ? '순행' : '역행') + ' (시작 연도만 표시)');
      L.push(r.daeun.list.slice(0, 9).map(function (p) { return p.year + '~ ' + p.hanja; }).join(' / '));
    } else {
      L.push('[대운] ' + (r.daeun.forward ? '순행' : '역행') + ', 첫 대운 ' + r.daeun.startDate);
      L.push(r.daeun.list.slice(0, 9).map(function (p) { return p.age + '세(' + p.year + ') ' + p.hanja; }).join(' / '));
    }
    var s0 = year - 1, ss = [];
    for (var y = s0; y <= year + 3; y++) ss.push(y + ' ' + r.seun(y).hanja);
    L.push('[세운] ' + ss.join(' / ') + ' (올해 ' + year + ')');
    L.push('');
    L.push('[요청]');
    L.push('1. 타고난 성향과 강점·약점');
    L.push('2. 강약과 용신을 어떻게 보는지, 위 참고 분석과 다르면 그 이유');
    L.push('3. 직업·재물·인간관계 경향');
    L.push('4. 현재 대운과 올해·내년 세운의 흐름, 조심할 점');
    L.push('5. 앞으로 10~20년의 큰 흐름');
    L.push('명리학은 전통 해석이므로 단정하지 말고 경향으로 설명해 주세요. 건강·투자에 대해서는 일반적인 주의 수준으로만 말해 주세요.');
    return L.join('\n');
  }

  // 토정비결 질문문. t = Tojeong.calc() 결과. 이름은 넣지 않는다.
  function buildTojeongPrompt(r, t, opts) {
    var hide = !!(opts && opts.hideBirth);
    var g = t.trigram, L = [];
    L.push(t.targetYear + '년(' + t.taese.ganzhi.hanja + '년) 토정비결을 풀이해 주세요.');
    L.push('');
    L.push('[괘]');
    L.push('- 괘 번호: ' + t.code + ' (상괘 ' + t.sang + ' · 중괘 ' + t.jung + ' · 하괘 ' + t.ha + ')');
    L.push('- 상괘 ' + t.sang + ': ' + g.hanja + '(' + g.ko + ', ' + g.nature + ')');
    L.push('');
    L.push('[작괘 근거]');
    if (hide) {
      // 월건·일진을 함께 주면 음력 생월·생일이 거꾸로 나오므로 뺀다
      L.push('- 생년월일·나이와 월건·일진은 생략합니다. 괘 번호는 전통 작괘법으로 이미 계산했습니다.');
      L.push('- 그해 태세 ' + t.taese.ganzhi.hanja);
    } else {
      L.push('- 음력 생일 ' + r.lunar.year + '-' + r.lunar.month + '-' + r.lunar.day + (r.lunar.leap ? '(윤달, 평달로 계산)' : '') + ', 세는나이 ' + t.age + '세');
      L.push('- 상괘: 세는나이 ' + t.age + ' + 태세수 ' + t.taese.value + '(' + t.taese.ganzhi.hanja + ') → ÷8 나머지 ' + t.sang);
      L.push('- 중괘: 생월 날수 ' + t.monthDays + ' + 월건수 ' + t.wolgeon.value + '(' + t.wolgeon.ganzhi.hanja + ') → ÷6 나머지 ' + t.jung);
      L.push('- 하괘: 생일 ' + t.birthDay + ' + 일진수 ' + t.iljin.value + '(' + t.iljin.ganzhi.hanja + ') → ÷3 나머지 ' + t.ha);
    }
    L.push('');
    L.push('[참고 - 같은 사람의 사주]');
    L.push('- 일주 ' + r.pillars.day.hanja + ', 그해 세운 ' + r.seun(t.targetYear).hanja);
    L.push('');
    L.push('[요청]');
    L.push('1. 이 괘의 한 해 총평');
    L.push('2. 음력 1월부터 12월까지 달마다 한두 줄');
    L.push('3. 그해 조심할 점과 힘을 실을 일');
    L.push('토정비결 144괘 원문 구절을 확실히 알지 못하면 원문인 것처럼 인용하지 말고, 괘 구성에 기댄 해석이라고 밝혀 주세요. 전통 세시풍속으로서 단정하지 말고 경향으로 설명해 주세요.');
    return L.join('\n');
  }

  /* 쉬운 보기 — 번호 단계 카드에 들어갈 한두 줄 요약 */
  function buildGuide(r, a, year) {
    var P = r.pillars, ds = P.day.stem, dm = DAY_MASTER[ds];
    var st = a.strength, ys = a.yongsin, cnt = r.elementCount;

    var who = '나(일간)는 ' + ST[ds] + '(' + EL[Math.floor(ds / 2)] + ', ' + dm[0] + '). 일주 ' + P.day.hanja + ', ' +
      SEASON[P.month.branch] + '(' + BR[P.month.branch] + '월)에 났습니다.';

    var many = [], none = [], el;
    cnt.forEach(function (n, i) { if (n >= 3) many.push(EL[i]); if (n === 0) none.push(EL[i]); });
    if (many.length && none.length) el = many.join('·') + '이(가) 많고 ' + none.join('·') + '이(가) 비었습니다.';
    else if (many.length) el = many.join('·') + '이(가) 많은 사주입니다.';
    else if (none.length) el = none.join('·') + '이(가) 비어 그 기운이 들어오는 해에 변화가 생기기 쉽습니다.';
    else el = '다섯 기운이 비교적 고르게 있습니다.';

    var strengthShort;
    if (st.label.indexOf('극신강') >= 0) strengthShort = '매우 강한 체질. 자기 뜻대로 밀고 나가는 힘이 큽니다.';
    else if (st.label.indexOf('신강') >= 0) strengthShort = '강한 쪽 체질. 주도적으로 움직일 때 잘 됩니다.';
    else if (st.label.indexOf('극신약') >= 0) strengthShort = '약한 체질. 사람·공부·준비로 힘을 보탤 때 일이 풀립니다.';
    else if (st.label.indexOf('신약') >= 0) strengthShort = '약한 쪽 체질. 혼자 다 하기보다 함께할 때 잘 됩니다.';
    else strengthShort = '강약이 고른 체질. 크게 치우친 운만 조심하면 대체로 무난합니다.';
    var strength = st.score + '점 · ' + st.label + '. ' + strengthShort;

    var yongsin = (ys.good.length ? ys.good.join('·') + ' 기운이 나에게 도움' : '도움 기운 미상') +
      (ys.bad.length ? ', ' + ys.bad.join('·') + ' 기운은 부담입니다.' : '입니다.');

    var L = currentLuck(r, year), flow;
    var se = r.seun(year), seTone = An.luckTone(se, ys);
    if (L.cur) {
      var daeTone = An.luckTone(L.cur, ys);
      flow = '지금 대운 ' + L.cur.hanja + '(' + L.cur.year + '~' + (L.cur.year + 9) + ', ' + daeTone + '), ' +
        year + '년 세운 ' + se.hanja + '(' + seTone + ').';
    } else if (L.next) {
      flow = '첫 대운은 ' + L.next.year + '년 시작(' + L.next.hanja + '). 올해 세운 ' + se.hanja + '(' + seTone + ').';
    } else flow = '올해 세운 ' + se.hanja + '(' + seTone + ').';

    return { who: who, element: el, strength: strength, yongsin: yongsin, flow: flow };
  }

  var Interpret = { buildReading: buildReading, buildPrompt: buildPrompt, buildTojeongPrompt: buildTojeongPrompt, currentLuck: currentLuck, buildGuide: buildGuide };
  if (isNode) module.exports = Interpret; else root.SajuInterpret = Interpret;
})(this);
