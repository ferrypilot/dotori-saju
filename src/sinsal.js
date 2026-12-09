/*
 * sinsal.js - 공망·주요 신살 계산
 *
 * 전통 명리에서 쓰이는 보조 지표. 해석 학파마다 적용 범위가 다르므로
 * 여기서는 자주 쓰이는 기본형만 넣고, 설명도 경향 수준으로 유지한다.
 *
 * 공망(空亡): 일주의 순(旬) 기준 두 지지
 * 도화살(桃花煞): 년/일지 삼합의 왕지(子午卯酉)
 * 역마살(驛馬煞): 년/일지 삼합의 생지(寅申巳亥)
 * 화개살(華蓋煞): 년/일지 삼합의 고지(辰戌丑未)
 * 천을귀인(天乙貴人): 일간 기준 두 지지
 * 양인(陽刃): 양간(甲丙戊庚壬) 일간 기준 한 지지. 음간은 양인 안 봄
 * 괴강(魁罡): 일주가 庚辰·壬辰·戊戌·庚戌·壬戌 중 하나
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Saju = isNode ? require('./saju.js') : root.Saju;
  var ST = Saju.STEMS, BR = Saju.BRANCHES;

  // 삼합 기준 그룹: [생지, 왕지, 고지]
  var SAMHAP = [[2, 6, 10], [5, 9, 1], [8, 0, 4], [11, 3, 7]]; // 寅午戌·巳酉丑·申子辰·亥卯未
  function samhapOf(b) {
    for (var i = 0; i < SAMHAP.length; i++) if (SAMHAP[i].indexOf(b) >= 0) return SAMHAP[i];
    return null;
  }

  // 천을귀인: 일간(0~9) -> 두 지지
  //   甲戊庚 → 丑未, 乙己 → 子申, 丙丁 → 亥酉, 壬癸 → 卯巳, 辛 → 寅午
  var CHEONEUL = {
    0: [1, 7], 4: [1, 7], 6: [1, 7],   // 甲 戊 庚
    1: [0, 8], 5: [0, 8],              // 乙 己
    2: [11, 9], 3: [11, 9],            // 丙 丁
    7: [2, 6],                         // 辛 → 寅 午
    8: [3, 5], 9: [3, 5]               // 壬 癸
  };
  function cheoneulFor(stem) { return CHEONEUL[stem] || []; }

  // 양인: 양간(甲丙戊庚壬 → 0,2,4,6,8)만
  var YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };

  // 괴강 일주 (idx60)
  // 庚辰 = s6,b4 → idx 16(?) 확인: 60갑자 순서. 실제로는 idx60(stem,branch) 유틸로.
  function idx60(s, b) { for (var i = 0; i < 60; i++) if (i % 10 === s && i % 12 === b) return i; return -1; }
  var GWEGANG = [
    idx60(6, 4),  // 庚辰
    idx60(8, 4),  // 壬辰
    idx60(4, 10), // 戊戌
    idx60(6, 10), // 庚戌
    idx60(8, 10)  // 壬戌
  ];

  var POS_KO = { hour: '시지', day: '일지', month: '월지', year: '년지' };

  function pushBadge(list, name, pos, meaning) {
    list.push({ name: name, at: pos, meaning: meaning });
  }

  function analyze(r) {
    var P = r.pillars;
    var dayStem = P.day.stem, dayBranch = P.day.branch, yearBranch = P.year.branch;
    var dayIdx = P.day.hanja; // 표시용
    var dayIdx60 = null;
    for (var i = 0; i < 60; i++) if (i % 10 === dayStem && i % 12 === dayBranch) { dayIdx60 = i; break; }

    // 공망
    var sunStart = dayIdx60 - (dayIdx60 % 10);
    var emptyBranches = [(sunStart + 10) % 12, (sunStart + 11) % 12];
    var gongmang = [];
    ['hour', 'day', 'month', 'year'].forEach(function (k) {
      if (P[k] && emptyBranches.indexOf(P[k].branch) >= 0) gongmang.push({ at: POS_KO[k], branch: BR[P[k].branch] });
    });

    var badges = [];

    // 도화·역마·화개 (년지 기준, 일지 기준 둘 다 체크)
    [{ key: 'year', b: yearBranch, from: '년지' }, { key: 'day', b: dayBranch, from: '일지' }].forEach(function (basis) {
      var sh = samhapOf(basis.b);
      if (!sh) return;
      var checkMap = [
        { target: sh[1], name: '도화살', meaning: '매력·인기·이성운. 치우치면 구설' },
        { target: sh[0], name: '역마살', meaning: '이동·변화·활동. 해외·출장과 인연' },
        { target: sh[2], name: '화개살', meaning: '예술·종교·학문적 재능. 고독한 깊이' }
      ];
      checkMap.forEach(function (c) {
        ['hour', 'day', 'month', 'year'].forEach(function (k) {
          if (P[k] && P[k].branch === c.target) {
            pushBadge(badges, c.name, basis.from + '→' + POS_KO[k] + ' ' + BR[c.target], c.meaning);
          }
        });
      });
    });

    // 천을귀인
    cheoneulFor(dayStem).forEach(function (tb) {
      ['hour', 'day', 'month', 'year'].forEach(function (k) {
        if (P[k] && P[k].branch === tb) pushBadge(badges, '천을귀인', POS_KO[k] + ' ' + BR[tb], '어려울 때 돕는 귀인 복');
      });
    });

    // 양인 (양간만)
    if (YANGIN.hasOwnProperty(dayStem)) {
      var yb = YANGIN[dayStem];
      ['hour', 'day', 'month', 'year'].forEach(function (k) {
        if (P[k] && P[k].branch === yb) pushBadge(badges, '양인', POS_KO[k] + ' ' + BR[yb], '강한 추진력. 극단적으로 쓰면 칼처럼 다침');
      });
    }

    // 괴강 (일주만)
    if (GWEGANG.indexOf(dayIdx60) >= 0) {
      pushBadge(badges, '괴강', '일주 ' + dayIdx, '리더십·고집·극단. 좋고 나쁨이 크게 갈림');
    }

    // 중복 제거 (같은 신살이 같은 자리에 두 번 안 나오게)
    var seen = {}, unique = [];
    badges.forEach(function (b) {
      var k = b.name + '|' + b.at;
      if (!seen[k]) { seen[k] = 1; unique.push(b); }
    });

    return {
      gongmang: gongmang,
      emptyBranches: emptyBranches.map(function (b) { return BR[b]; }),
      sun: ST[sunStart % 10] + BR[sunStart % 12] + '순',
      sinsal: unique
    };
  }

  var Sinsal = { analyze: analyze };
  if (isNode) module.exports = Sinsal; else root.Sinsal = Sinsal;
})(this);
