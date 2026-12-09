/*
 * tojeong.js - 토정비결 작괘(作卦)
 *
 * 작괘법 (한국민족문화대백과사전 '토정비결' 항목의 작괘법과 같은 방식)
 *  - 상괘 = (세는나이 + 당년 태세수) ÷ 8 의 나머지 (0이면 8)
 *  - 중괘 = (당년 생월 날수 30/29 + 당년 생월 월건수) ÷ 6 의 나머지 (0이면 6)
 *  - 하괘 = (음력 생일 + 당년 생일 일진수) ÷ 3 의 나머지 (0이면 3)
 *  - 괘 번호 = 상·중·하를 이어 쓴 세 자리 (111 ~ 863, 모두 144괘)
 *
 * 수표
 *  - 선천수: 甲己子午 9, 乙庚丑未 8, 丙辛寅申 7, 丁壬卯酉 6, 戊癸辰戌 5, 巳亥 4
 *  - 중천수: 甲己辰戌丑未 11, 乙庚申酉 10, 丙辛亥子 9, 丁壬寅卯 8, 戊癸巳午 7
 *  - 태세수 = 중천수(천간) + 중천수(지지)
 *  - 월건수 = 선천수(천간) + 선천수(지지)
 *  - 일진수 = 선천수(천간) + 중천수(지지)
 *  공개 예시(명문당: 辛巳 태세 16, 甲午 월건 18, 庚午 일진 15)와
 *  공개 조견표(chunun.com 60갑자 표)로 대조했다.
 *
 * 관례
 *  - 세는나이 = 당년 - 음력 출생년 + 1
 *  - 태세·월건·일진은 출생 때가 아니라 '당년'의 간지
 *  - 월건은 당년 천간으로 정하는 음력 달의 간지(1월=寅월), 절기 기준이 아님
 *  - 윤달생은 평달로 본다
 *  - 당년 생월이 작은달(29일)인데 생일이 30일이면 29일로 본다
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Cal = isNode ? require('./calendar.js') : root.SajuCalendar;

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];

  // 천간: 선천수, 중천수
  var STEM_SEON = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];
  var STEM_JUNG = [11, 10, 9, 8, 7, 11, 10, 9, 8, 7];
  // 지지: 子丑寅卯辰巳午未申酉戌亥
  var BRANCH_SEON = [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4];
  var BRANCH_JUNG = [9, 11, 8, 8, 11, 7, 7, 11, 10, 10, 11, 9];

  // 8괘 (상괘 1~8)
  var TRIGRAMS = [null,
    { hanja: '乾', ko: '건', sym: '☰', nature: '하늘' },
    { hanja: '兌', ko: '태', sym: '☱', nature: '못' },
    { hanja: '離', ko: '리', sym: '☲', nature: '불' },
    { hanja: '震', ko: '진', sym: '☳', nature: '우레' },
    { hanja: '巽', ko: '손', sym: '☴', nature: '바람' },
    { hanja: '坎', ko: '감', sym: '☵', nature: '물' },
    { hanja: '艮', ko: '간', sym: '☶', nature: '산' },
    { hanja: '坤', ko: '곤', sym: '☷', nature: '땅' }
  ];

  function gz(s, b) {
    return { stem: s, branch: b, hanja: STEMS[s] + BRANCHES[b], ko: STEMS_KO[s] + BRANCHES_KO[b] };
  }
  function mod(a, n) { return ((a % n) + n) % n; }
  function modNonZero(a, n) { var r = a % n; return r === 0 ? n : r; }

  function yearGanzhi(y) { return gz(mod(y - 4, 10), mod(y - 4, 12)); }
  // 년상기월: 甲己년 1월=丙寅, 乙庚=戊寅, 丙辛=庚寅, 丁壬=壬寅, 戊癸=甲寅
  function monthGanzhi(y, m) {
    var ys = mod(y - 4, 10);
    return gz(mod((ys % 5) * 2 + 2 + m - 1, 10), mod(m + 1, 12));
  }
  // 일진: 기준 JDN 으로 60갑자 (saju.js 의 일주와 같은 식)
  function dayGanzhi(y, m, d) {
    var i = mod(Cal.ymdToJDN(y, m, d) + 49, 60);
    return gz(i % 10, i % 12);
  }

  function taeseNumber(g) { return STEM_JUNG[g.stem] + BRANCH_JUNG[g.branch]; }
  function wolgeonNumber(g) { return STEM_SEON[g.stem] + BRANCH_SEON[g.branch]; }
  function iljinNumber(g) { return STEM_SEON[g.stem] + BRANCH_JUNG[g.branch]; }

  // 음력 y년 m월(평달)의 날수
  function lunarMonthDays(y, m) {
    if (Cal.lunarToSolar(y, m, 30, false)) return 30;
    if (Cal.lunarToSolar(y, m, 29, false)) return 29;
    return 0;
  }

  /*
   * lunar: { year, month, day, leap } 음력 생일
   * targetYear: 운세를 보는 해
   */
  function calc(lunar, targetYear) {
    var ty = targetYear;
    var age = ty - lunar.year + 1;
    if (age < 1) throw new Error('운세 연도가 출생 연도보다 앞입니다.');
    var monthDays = lunarMonthDays(ty, lunar.month);
    if (!monthDays) throw new Error('해당 연도의 음력 날짜를 계산할 수 없습니다.');
    var bday = Math.min(lunar.day, monthDays);
    var solar = Cal.lunarToSolar(ty, lunar.month, bday, false);

    var taeseGz = yearGanzhi(ty);
    var wolGz = monthGanzhi(ty, lunar.month);
    var ilGz = dayGanzhi(solar.y, solar.m, solar.d);
    var taese = taeseNumber(taeseGz), wolgeon = wolgeonNumber(wolGz), iljin = iljinNumber(ilGz);

    var sang = modNonZero(age + taese, 8);
    var jung = modNonZero(monthDays + wolgeon, 6);
    var ha = modNonZero(bday + iljin, 3);

    return {
      targetYear: ty,
      code: '' + sang + jung + ha,
      sang: sang, jung: jung, ha: ha,
      trigram: TRIGRAMS[sang],
      age: age,
      taese: { ganzhi: taeseGz, value: taese },
      wolgeon: { ganzhi: wolGz, value: wolgeon },
      iljin: { ganzhi: ilGz, value: iljin },
      monthDays: monthDays,
      birthDay: bday,
      dayClamped: bday !== lunar.day,
      leapNormalized: !!lunar.leap,
      birthdaySolar: solar,
      formula: {
        sang: '(' + age + ' + ' + taese + ') ÷ 8 → ' + sang,
        jung: '(' + monthDays + ' + ' + wolgeon + ') ÷ 6 → ' + jung,
        ha: '(' + bday + ' + ' + iljin + ') ÷ 3 → ' + ha
      }
    };
  }

  var Tojeong = {
    calc: calc, yearGanzhi: yearGanzhi, monthGanzhi: monthGanzhi, dayGanzhi: dayGanzhi,
    taeseNumber: taeseNumber, wolgeonNumber: wolgeonNumber, iljinNumber: iljinNumber,
    lunarMonthDays: lunarMonthDays, TRIGRAMS: TRIGRAMS
  };

  if (isNode) module.exports = Tojeong;
  else root.Tojeong = Tojeong;
})(this);
