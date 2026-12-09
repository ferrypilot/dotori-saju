/*
 * compatibility.js - 두 사람 사주의 궁합 분석
 *
 * 입력: Saju.calculate() 결과 두 개 (A, B)
 * 보는 것:
 *   - 일간 관계: 서로가 서로에게 어떤 십신인지 + 간합·간충
 *   - 일지 관계: 두 사람 일지의 육합·삼합·충·원진 등
 *   - 띠(년지) 관계: 삼합·육합·충
 *   - 오행 조합: 합산 분포, 치우침 보완 여부
 *   - 신강약 조합: 극단치끼리 만나면 서로 눌러 중화
 *   - 용신 교환: 내 용신 오행이 상대 사주에 얼마나 있는지
 * 점수는 0~100(음수가 아님), 출산·결혼 같은 큰 결정 기준 아님을 알린다.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Saju = isNode ? require('./saju.js') : root.Saju;
  var An = isNode ? require('./analysis.js') : root.SajuAnalysis;
  var ST = Saju.STEMS, BR = Saju.BRANCHES, EL = Saju.ELEMENTS;

  var STEM_HAP = [[0, 5], [1, 6], [2, 7], [3, 8], [4, 9]];
  var STEM_CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9]];
  var YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  var SAMHAP = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
  var CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  var WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];

  function pairHas(list, a, b) {
    for (var i = 0; i < list.length; i++) {
      if ((list[i][0] === a && list[i][1] === b) || (list[i][0] === b && list[i][1] === a)) return true;
    }
    return false;
  }
  function samhapOf(a, b) {
    for (var i = 0; i < SAMHAP.length; i++) {
      var g = SAMHAP[i];
      if (g.indexOf(a) >= 0 && g.indexOf(b) >= 0 && a !== b) return true;
    }
    return false;
  }

  // 일간 관계 (양쪽 방향)
  function dayStemRelation(a, b) {
    var aStem = a.pillars.day.stem, bStem = b.pillars.day.stem;
    var aToB = Saju.tenGodOfStem(aStem, bStem); // A가 본 B
    var bToA = Saju.tenGodOfStem(bStem, aStem);
    var out = { aToB: aToB, bToA: bToA, hap: false, chung: false };
    if (pairHas(STEM_HAP, aStem, bStem)) out.hap = true;
    if (pairHas(STEM_CHUNG, aStem, bStem)) out.chung = true;
    return out;
  }

  // 지지 관계 라벨 (일지/년지 공용)
  function branchRelation(a, b) {
    if (a === b) return { type: '같음', good: 0 };
    if (pairHas(YUKHAP, a, b)) return { type: '육합', good: 2 };
    if (samhapOf(a, b)) return { type: '삼합/반합', good: 2 };
    if (pairHas(CHUNG, a, b)) return { type: '충', good: -2 };
    if (pairHas(WONJIN, a, b)) return { type: '원진', good: -1 };
    return { type: '보통', good: 0 };
  }

  // 오행 합산 분포에서 보완 관계를 본다
  function elementBalance(a, b) {
    var sum = [0, 0, 0, 0, 0], aMiss = [], bMiss = [];
    for (var i = 0; i < 5; i++) {
      sum[i] = a.elementCount[i] + b.elementCount[i];
      if (a.elementCount[i] === 0 && b.elementCount[i] > 0) aMiss.push(EL[i]);
      if (b.elementCount[i] === 0 && a.elementCount[i] > 0) bMiss.push(EL[i]);
    }
    return { sum: sum, aMissingFilledByB: aMiss, bMissingFilledByA: bMiss };
  }

  // 용신 교환: 내 용신 오행이 상대 사주에 얼마나 있는지
  function yongsinExchange(aAnalysis, bResult, bAnalysis, aResult) {
    function count(elList, countArr) {
      var n = 0; elList.forEach(function (e) { n += countArr[EL.indexOf(e)] || 0; }); return n;
    }
    return {
      aGetsFromB: count(aAnalysis.yongsin.good, bResult.elementCount),
      bGetsFromA: count(bAnalysis.yongsin.good, aResult.elementCount),
      aGood: aAnalysis.yongsin.good,
      bGood: bAnalysis.yongsin.good
    };
  }

  // 신강약 조합: 극신강-극신약 만남은 중화에 도움, 같은 극단끼리 만남은 치우침
  function strengthPair(aAnalysis, bAnalysis) {
    var aS = aAnalysis.strength.score, bS = bAnalysis.strength.score;
    var mid = (aS + bS) / 2;
    var diff = Math.abs(aS - bS);
    var tag, note;
    if (mid >= 60 && diff < 20) { tag = 'bothStrong'; note = '두 분 모두 신강 쪽이라 각자 주도권을 쥐려는 성향이 만나기 쉽습니다. 서로 영역을 나누면 잘 맞습니다.'; }
    else if (mid <= 40 && diff < 20) { tag = 'bothWeak'; note = '두 분 모두 신약 쪽이라 민감하고 배려가 많은 대신 결정이 미뤄지기 쉽습니다. 큰 결정은 역할을 나눠 맡는 게 좋습니다.'; }
    else if (diff >= 25) { tag = 'complement'; note = '한쪽이 강하고 한쪽이 부드러워 서로 기운을 보완해 주는 조합입니다.'; }
    else { tag = 'similar'; note = '강약이 비슷해 큰 충돌 없이 맞춰 가기 쉽습니다.'; }
    return { aScore: aS, bScore: bS, midScore: Math.round(mid), tag: tag, note: note };
  }

  // 종합 점수 (범용): 관계 좋음/나쁨, 용신 교환, 오행 보완을 합산
  function overallScore(parts) {
    var base = 50;
    base += parts.dayBranchRel.good * 5;          // ±10
    base += parts.yearBranchRel.good * 3;         // ±6
    if (parts.stemRel.hap) base += 5;
    if (parts.stemRel.chung) base -= 5;
    base += Math.min(10, parts.yongsin.aGetsFromB * 2);
    base += Math.min(10, parts.yongsin.bGetsFromA * 2);
    base += parts.elements.aMissingFilledByB.length * 2;
    base += parts.elements.bMissingFilledByA.length * 2;
    if (parts.strength.tag === 'complement') base += 5;
    else if (parts.strength.tag === 'bothStrong' || parts.strength.tag === 'bothWeak') base -= 3;
    if (base < 10) base = 10; if (base > 95) base = 95;
    return Math.round(base);
  }

  function comment(score) {
    if (score >= 80) return '큰 구조에서 잘 맞는 흐름입니다. 세부는 대화로 다듬는 관계.';
    if (score >= 65) return '전반적으로 괜찮은 조합. 서로 다른 점을 의식적으로 존중하면 오래 갑니다.';
    if (score >= 45) return '맞는 부분과 어긋나는 부분이 섞여 있습니다. 어긋나는 영역을 미리 알고 피하면 괜찮습니다.';
    if (score >= 30) return '기본 성향이 다른 조합. 역할 분담과 거리 조절이 중요합니다.';
    return '기본 궁합 지표상 서로 눌리기 쉬운 조합. 중요한 결정 전에 충분히 대화할 시간이 필요합니다.';
  }

  function stemGodMeaning(g) {
    return {
      '비견': '동료·경쟁자 같은 느낌. 대등한 사이가 되기 쉽습니다.',
      '겁재': '친밀하지만 주도권 다툼이 생길 수 있습니다.',
      '식신': '편하고 즐겁게 해 주는 느낌. 상대가 나를 빛나게 합니다.',
      '상관': '자극과 영감을 주지만 말이 거칠게 들릴 수 있습니다.',
      '편재': '물질적·현실적 호감. 활동적인 자극.',
      '정재': '안정적이고 꾸준한 신뢰. 가정적인 안정감.',
      '편관': '자극과 긴장이 큰 끌림. 때로 압박감.',
      '정관': '예의와 책임감을 바탕으로 한 신뢰감.',
      '편인': '색다른 자극과 영감을 주는 특별한 인연.',
      '정인': '엄마 같은 돌봄과 든든한 배려를 느끼는 사이.'
    }[g];
  }

  function analyze(a, b, aAnalysis, bAnalysis) {
    var stemRel = dayStemRelation(a, b);
    var dayBranchRel = branchRelation(a.pillars.day.branch, b.pillars.day.branch);
    var yearBranchRel = branchRelation(a.pillars.year.branch, b.pillars.year.branch);
    var elements = elementBalance(a, b);
    var yongsin = yongsinExchange(aAnalysis, b, bAnalysis, a);
    var strength = strengthPair(aAnalysis, bAnalysis);
    var parts = { stemRel: stemRel, dayBranchRel: dayBranchRel, yearBranchRel: yearBranchRel,
      elements: elements, yongsin: yongsin, strength: strength };
    var score = overallScore(parts);
    return {
      score: score, comment: comment(score),
      stemRel: stemRel, dayBranchRel: dayBranchRel, yearBranchRel: yearBranchRel,
      elements: elements, yongsin: yongsin, strength: strength,
      dayStemGods: { aToB: stemRel.aToB, bToA: stemRel.bToA,
        aToBMeaning: stemGodMeaning(stemRel.aToB), bToAMeaning: stemGodMeaning(stemRel.bToA) }
    };
  }

  var Compatibility = { analyze: analyze };
  if (isNode) module.exports = Compatibility; else root.Compatibility = Compatibility;
})(this);
