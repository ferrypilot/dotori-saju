/*
 * iljin.js - 오늘(또는 특정 날짜)의 일진으로 보는 간단한 하루 운
 *
 * 입력: Saju.calculate() 결과(내 사주) + Date 객체(기본 오늘)
 * 계산:
 *   - 해당 날짜의 일주(간지)
 *   - 나의 일간 기준 그 날 일간의 십신, 일지의 십신
 *   - 나의 용신 오행이 그 날 간지에 들어오는지 (good/bad 비교)
 *   - 한 줄 톤 코멘트
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Saju = isNode ? require('./saju.js') : root.Saju;
  var An = isNode ? require('./analysis.js') : root.SajuAnalysis;
  var ST = Saju.STEMS, BR = Saju.BRANCHES, EL = Saju.ELEMENTS;
  var BRANCH_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];

  // 특정 날짜의 일주. Saju.calculate 를 정오 기준으로 돌려 그 결과의 일주를 그대로 쓴다.
  // (일 경계 처리·절기·경도 보정을 재구현하지 않고 테스트된 엔진에 위임)
  function dayPillar(y, m, d) {
    var r = Saju.calculate({ calendar: 'solar', year: y, month: m, day: d, hour: 12, minute: 0, gender: 'M' });
    var p = r.pillars.day;
    return { idx: p.stem * 100 + p.branch, stem: p.stem, branch: p.branch, hanja: ST[p.stem] + BR[p.branch] };
  }

  var TONE_LABEL = ['부담', '약간 부담', '보통', '약간 좋음', '좋음'];
  function toneIndex(score) {
    if (score >= 1.5) return 4;
    if (score > 0) return 3;
    if (score === 0) return 2;
    if (score > -1.5) return 1;
    return 0;
  }

  function analyze(myResult, myAnalysis, date) {
    date = date || new Date();
    var y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    var p = dayPillar(y, m, d);
    var myDay = myResult.pillars.day.stem;
    var stemGod = Saju.tenGodOfStem(myDay, p.stem);
    var branchGod = Saju.tenGodOfBranch(myDay, p.branch);
    var stage = Saju.twelveStage(myDay, p.branch);

    // 용신과 비교 (지지 비중 조금 더)
    var ys = myAnalysis.yongsin;
    var sEl = EL[Math.floor(p.stem / 2)];
    var bEl = BRANCH_EL[p.branch];
    var score = 0;
    [[sEl, 1], [bEl, 1.5]].forEach(function (x) {
      if (ys.good.indexOf(x[0]) >= 0) score += x[1];
      if (ys.bad.indexOf(x[0]) >= 0) score -= x[1];
    });
    var ti = toneIndex(score);

    // 관계 (내 원국 + 오늘 일주)
    var items = ['hour', 'day', 'month', 'year']
      .filter(function (k) { return myResult.pillars[k]; })
      .map(function (k) { return { pos: k, stem: myResult.pillars[k].stem, branch: myResult.pillars[k].branch }; });
    items.push({ pos: 'daeun', stem: p.stem, branch: p.branch }); // 'daeun' 라벨 사용(이미 relations UI에서 지원)
    var rels = An.findRelations(items, 'daeun').map(function (r) {
      return { type: r.type, members: r.members.map(function (m) { return m.replace('대운', '오늘'); }), element: r.element, meaning: r.meaning };
    });

    var comment;
    if (ti === 4) comment = '내 기운이 잘 통하는 날. 중요한 일 추진·사람 만남에 유리.';
    else if (ti === 3) comment = '큰 무리 없이 평소보다 손이 잘 가는 편.';
    else if (ti === 2) comment = '특별한 변곡점 없는 평이한 하루.';
    else if (ti === 1) comment = '사소한 오해·지연이 생기기 쉬움. 말과 약속은 한 번 더 확인.';
    else comment = '힘이 눌리는 느낌. 큰 결정은 미루고 몸·마음을 챙길 것.';

    return {
      date: y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d),
      pillar: p, hanja: p.hanja, stemGod: stemGod, branchGod: branchGod, stage: stage,
      stemElement: sEl, branchElement: bEl,
      tone: TONE_LABEL[ti], toneIndex: ti, score: Math.round(score * 10) / 10,
      relations: rels, comment: comment
    };
  }

  var Iljin = { analyze: analyze, dayPillar: dayPillar };
  if (isNode) module.exports = Iljin; else root.Iljin = Iljin;
})(this);
