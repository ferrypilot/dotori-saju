/*
 * analysis.js - 합·충·형·파·해·원진, 신강약 점수, 용신 후보
 *
 * 해석 학파마다 기준이 다르므로 "판정"이 아니라 근거가 보이는 점수·후보로 낸다.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Saju = isNode ? require('./saju.js') : root.Saju;
  var ST = Saju.STEMS, BR = Saju.BRANCHES, EL = Saju.ELEMENTS;

  var POS = ['hour', 'day', 'month', 'year'];
  var POS_KO = { hour: '시', day: '일', month: '월', year: '년', daeun: '대운', seun: '세운' };

  // 천간합 [a, b, 합화 오행]
  var STEM_HAP = [[0, 5, 2], [1, 6, 3], [2, 7, 4], [3, 8, 0], [4, 9, 1]];
  var STEM_CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9]];
  // 지지 육합 [a, b, 오행]
  var YUKHAP = [[0, 1, 2], [2, 11, 0], [3, 10, 1], [4, 9, 3], [5, 8, 4], [6, 7, 1]];
  var SAMHAP = [[8, 0, 4, 4], [11, 3, 7, 0], [2, 6, 10, 1], [5, 9, 1, 3]]; // [생지, 왕지, 고지, 오행]
  var BANGHAP = [[2, 3, 4, 0], [5, 6, 7, 1], [8, 9, 10, 3], [11, 0, 1, 4]];
  var CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  var HYUNG = [[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]];
  var SELF_HYUNG = [4, 6, 9, 11];
  var PA = [[0, 9], [6, 3], [8, 5], [2, 11], [4, 1], [10, 7]];
  var HAE = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
  var WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];

  function pairIn(list, a, b) {
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if ((x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)) return x;
    }
    return null;
  }

  var MEANING = {
    '천간합': '서로 끌어당겨 묶임. 협력·인연, 또는 본래 역할이 흐려짐',
    '천간충': '생각·방향의 부딪힘, 결단을 요구하는 변화',
    '육합': '가까운 결속. 인연·협력·계약',
    '삼합': '세 글자가 한 오행으로 모여 그 기운이 크게 강해짐',
    '반합': '두 글자가 모여 한 오행 쪽으로 기움',
    '방합': '같은 계절 기운이 모여 세력이 커짐',
    '충': '정면 충돌. 이동·변동·갈등, 막힌 것을 깨는 계기',
    '형': '마찰과 조정. 시비·수술·규칙 문제를 상징',
    '자형': '같은 글자끼리 부딪힘. 스스로 만드는 압박',
    '파': '일이 틀어지거나 관계에 금이 감',
    '해': '은근한 손해·서운함',
    '원진': '이유 없는 미움·오해가 쌓이기 쉬움'
  };

  function rel(type, members, extra) {
    return { type: type, members: members, element: extra != null ? EL[extra] : null, meaning: MEANING[type] };
  }

  // items: [{pos, stem, branch}] -> 관계 목록
  function findRelations(items, onlyWith) {
    var out = [];
    function involves(list) { return !onlyWith || list.some(function (x) { return x.pos === onlyWith; }); }
    function lab(it, part) {
      var ch = part === 's' ? ST[it.stem] : BR[it.branch];
      if (it.pos === 'daeun' || it.pos === 'seun') return POS_KO[it.pos] + ' ' + ch;
      return POS_KO[it.pos] + (part === 's' ? '간 ' : '지 ') + ch;
    }
    for (var i = 0; i < items.length; i++) {
      for (var j = i + 1; j < items.length; j++) {
        var a = items[i], b = items[j];
        if (!involves([a, b])) continue;
        var h = pairIn(STEM_HAP, a.stem, b.stem);
        if (h) out.push(rel('천간합', [lab(a, 's'), lab(b, 's')], h[2]));
        if (pairIn(STEM_CHUNG, a.stem, b.stem)) out.push(rel('천간충', [lab(a, 's'), lab(b, 's')]));
        var y = pairIn(YUKHAP, a.branch, b.branch);
        if (y) out.push(rel('육합', [lab(a), lab(b)], y[2]));
        if (pairIn(CHUNG, a.branch, b.branch)) out.push(rel('충', [lab(a), lab(b)]));
        if (pairIn(HYUNG, a.branch, b.branch)) out.push(rel('형', [lab(a), lab(b)]));
        if (a.branch === b.branch && SELF_HYUNG.indexOf(a.branch) >= 0) out.push(rel('자형', [lab(a), lab(b)]));
        if (pairIn(PA, a.branch, b.branch)) out.push(rel('파', [lab(a), lab(b)]));
        if (pairIn(HAE, a.branch, b.branch)) out.push(rel('해', [lab(a), lab(b)]));
        if (pairIn(WONJIN, a.branch, b.branch)) out.push(rel('원진', [lab(a), lab(b)]));
      }
    }
    // 삼합·방합 (세 글자), 삼합이 아니면 왕지 포함 반합
    function groupCheck(groups, type) {
      groups.forEach(function (g) {
        var found = [g[0], g[1], g[2]].map(function (bch) { return items.filter(function (it) { return it.branch === bch; }); });
        if (found.every(function (f) { return f.length; })) {
          var mem = [found[0][0], found[1][0], found[2][0]];
          if (involves(mem)) out.push(rel(type, mem.map(function (m) { return lab(m); }), g[3]));
        } else if (type === '삼합' && found[1].length && (found[0].length || found[2].length)) {
          var other = found[0].length ? found[0][0] : found[2][0];
          var mem2 = [other, found[1][0]];
          if (involves(mem2)) out.push(rel('반합', mem2.map(function (m) { return lab(m); }), g[3]));
        }
      });
    }
    groupCheck(SAMHAP, '삼합');
    groupCheck(BANGHAP, '방합');
    return mergeSame(out);
  }

  // 같은 글자끼리의 같은 관계를 하나로 합침 (예: 일지 子·년지 未 해 + 월지 子·년지 未 해 -> 일지·월지 子 / 년지 未)
  function mergeSame(list) {
    var groups = {}, order = [];
    list.forEach(function (x) {
      var key = x.type + '|' + x.members.map(function (m) { return m.split(' ')[1]; }).join(',') + '|' +
        x.members.map(function (m) { return m.split(' ')[0].slice(-1); }).join('');
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push(x);
    });
    return order.map(function (k) {
      var g = groups[k], base = g[0];
      if (g.length === 1) return base;
      var members = base.members.map(function (m, i) {
        var names = [];
        g.forEach(function (x) { var n = x.members[i].split(' ')[0]; if (names.indexOf(n) < 0) names.push(n); });
        return names.join('·') + ' ' + m.split(' ')[1];
      });
      return { type: base.type, members: members, element: base.element, meaning: base.meaning };
    });
  }

  function natalItems(r) {
    return POS.filter(function (k) { return r.pillars[k]; }).map(function (k) {
      return { pos: k, stem: r.pillars[k].stem, branch: r.pillars[k].branch };
    });
  }

  // 운(대운/세운) 기둥과 원국의 관계
  function luckRelations(r, luckPillar, label) {
    var items = natalItems(r).concat([{ pos: label, stem: luckPillar.stem, branch: luckPillar.branch }]);
    return findRelations(items, label);
  }

  /* ---------- 신강약 ---------- */
  var WEIGHTS = { yearS: 8, yearB: 8, monthS: 12, monthB: 30, dayB: 16, hourS: 12, hourB: 14 };
  var GROUPS = ['비겁', '식상', '재성', '관성', '인성'];
  function groupOf(dayStem, element) { return GROUPS[(element - Math.floor(dayStem / 2) + 5) % 5]; }

  function strength(r) {
    var P = r.pillars, ds = P.day.stem, dEl = Math.floor(ds / 2);
    var parts = [], help = 0, total = 0;
    function add(key, label, el, isStem, ch) {
      var w = WEIGHTS[key], g = groupOf(ds, el), helps = (g === '비겁' || g === '인성');
      total += w; if (helps) help += w;
      parts.push({ label: label, char: ch, element: EL[el], group: g, weight: w, helps: helps });
    }
    add('monthB', '월지(득령)', P.month.branchElement, false, BR[P.month.branch]);
    add('dayB', '일지(득지)', P.day.branchElement, false, BR[P.day.branch]);
    add('monthS', '월간', P.month.stemElement, true, ST[P.month.stem]);
    add('yearS', '년간', P.year.stemElement, true, ST[P.year.stem]);
    add('yearB', '년지', P.year.branchElement, false, BR[P.year.branch]);
    if (P.hour) {
      add('hourS', '시간', P.hour.stemElement, true, ST[P.hour.stem]);
      add('hourB', '시지', P.hour.branchElement, false, BR[P.hour.branch]);
    }
    var score = Math.round(help / total * 100);
    var label = score >= 70 ? '극신강' : score >= 55 ? '신강' : score > 45 ? '중화' : score > 30 ? '신약' : '극신약';
    // 그룹별 가중치 합
    var byGroup = {}; GROUPS.forEach(function (g) { byGroup[g] = 0; });
    parts.forEach(function (p) { byGroup[p.group] += p.weight; });
    return { score: score, label: label, parts: parts, byGroup: byGroup, dayElement: EL[dEl], total: total };
  }

  /* ---------- 용신 후보 ---------- */
  // 그룹 -> 오행 인덱스
  function groupElement(dayStem, g) { return (Math.floor(dayStem / 2) + GROUPS.indexOf(g)) % 5; }

  function yongsin(r, st) {
    var ds = r.pillars.day.stem, bg = st.byGroup;
    var eokbu = [], reason = '';
    if (st.score >= 55) {
      if (bg['인성'] > bg['비겁']) {
        eokbu = ['재성', '식상']; reason = '인성이 몸을 키운 신강이라 인성을 누르는 재성이 먼저, 기운을 빼는 식상이 다음입니다.';
      } else {
        eokbu = ['관성', '식상', '재성']; reason = '비겁이 몸을 키운 신강이라 비겁을 다스리는 관성, 기운을 빼는 식상, 비겁이 다투는 재성 순으로 봅니다.';
      }
    } else if (st.score <= 45) {
      var strongest = ['관성', '식상', '재성'].sort(function (a, b) { return bg[b] - bg[a]; })[0];
      if (strongest === '재성') { eokbu = ['비겁', '인성']; reason = '재성이 많아 몸이 약해진 신약이라 재성을 감당할 비겁이 먼저입니다.'; }
      else { eokbu = ['인성', '비겁']; reason = (strongest === '관성' ? '관성' : '식상') + '이 많아 몸이 약해진 신약이라 ' + (strongest === '관성' ? '관성의 압박을 받아 주는' : '식상을 누르고 몸을 돕는') + ' 인성이 먼저입니다.'; }
    } else {
      eokbu = []; reason = '강약이 균형에 가까워 억부보다 조후와 흐름(통관)을 우선해서 봅니다.';
    }
    // 조후: 월지 계절
    var mb = r.pillars.month.branch, johu = null;
    if (mb === 11 || mb === 0 || mb === 1) johu = { element: '화', reason: '한겨울(' + BR[mb] + '월)에 태어나 따뜻한 화 기운이 필요합니다.' };
    else if (mb === 5 || mb === 6 || mb === 7) johu = { element: '수', reason: '한여름(' + BR[mb] + '월)에 태어나 식혀 주는 수 기운이 필요합니다.' };
    var cands = eokbu.map(function (g) { return { group: g, element: EL[groupElement(ds, g)] }; });
    var good = {}; cands.forEach(function (c) { good[c.element] = true; }); if (johu) good[johu.element] = true;
    // 기신: 신강이면 비겁·인성, 신약이면 (가장 강한) 관성·식상·재성
    var bad = {};
    if (st.score >= 55) { bad[EL[groupElement(ds, '비겁')]] = true; bad[EL[groupElement(ds, '인성')]] = true; }
    else if (st.score <= 45) { ['관성', '식상', '재성'].forEach(function (g) { if (eokbu.indexOf(g) < 0) bad[EL[groupElement(ds, g)]] = true; }); }
    Object.keys(good).forEach(function (k) { delete bad[k]; });
    return { eokbu: cands, reason: reason, johu: johu, good: Object.keys(good), bad: Object.keys(bad) };
  }

  // 운 기둥의 오행이 용신/기신에 해당하는지
  function luckTone(p, ys) {
    var s = EL[p.stemElement], b = EL[p.branchElement], score = 0;
    [s, b].forEach(function (e, i) {
      var w = i === 1 ? 1.5 : 1; // 지지 비중을 조금 더
      if (ys.good.indexOf(e) >= 0) score += w;
      if (ys.bad.indexOf(e) >= 0) score -= w;
    });
    return score >= 1.5 ? '좋음' : score > 0 ? '약간 좋음' : score === 0 ? '보통' : score > -1.5 ? '약간 부담' : '부담';
  }

  // 십신 그룹 개수 (일간 제외 7글자, 지지는 정기 기준)
  function godCounts(r) {
    var c = {}; GROUPS.forEach(function (g) { c[g] = 0; });
    var ds = r.pillars.day.stem;
    POS.forEach(function (k) {
      var p = r.pillars[k]; if (!p) return;
      if (k !== 'day') c[groupOf(ds, p.stemElement)]++;
      c[groupOf(ds, p.branchElement)]++;
    });
    return c;
  }

  function analyze(r) {
    var st = strength(r);
    return {
      relations: findRelations(natalItems(r)),
      strength: st,
      yongsin: yongsin(r, st),
      godCounts: godCounts(r)
    };
  }

  var Analysis = { analyze: analyze, luckRelations: luckRelations, luckTone: luckTone, findRelations: findRelations, MEANING: MEANING, GROUPS: GROUPS };
  if (isNode) module.exports = Analysis; else root.SajuAnalysis = Analysis;
})(this);
