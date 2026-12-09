/* 검증 테스트 : node test/run.js */
'use strict';
var A = require('../src/astro.js');
var C = require('../src/calendar.js');
var S = require('../src/saju.js');

var pass = 0, fail = 0;
function check(name, got, want) {
  var ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log('FAIL', name, '\n  got ', got, '\n  want', want); }
}
function near(name, gotMin, wantMin, tol) {
  if (Math.abs(gotMin - wantMin) <= tol) pass++;
  else { fail++; console.log('FAIL', name, 'diff(min)=', (gotMin - wantMin).toFixed(2)); }
}
function utMinutes(y, m, d, hh, mi) { return A.toJD(y, m, d + (hh + mi / 60) / 24) * 1440; }

// 1. 분점·지점 시각 (UTC, 공개 천문 자료) - 허용 오차 1분
[
  [2000, 5, [2000, 3, 20, 7, 35]], [2000, 23, [2000, 12, 21, 13, 37]],
  [2010, 11, [2010, 6, 21, 11, 28]], [2020, 5, [2020, 3, 20, 3, 49]],
  [2020, 23, [2020, 12, 21, 10, 2]], [2021, 11, [2021, 6, 21, 3, 32]],
  [2022, 17, [2022, 9, 23, 1, 3]], [2024, 5, [2024, 3, 20, 3, 6]],
  [2024, 11, [2024, 6, 20, 20, 51]], [2024, 23, [2024, 12, 21, 9, 20]]
].forEach(function (c) {
  var w = c[2];
  near('절기 ' + c[0] + ' ' + A.TERM_NAMES[c[1]], A.solarTermUT(c[0], c[1]) * 1440, utMinutes(w[0], w[1], w[2], w[3], w[4]), 1);
});

// 2. 설날(음력 1월 1일)
var seol = { 2010: [2, 14], 2011: [2, 3], 2012: [1, 23], 2013: [2, 10], 2014: [1, 31], 2015: [2, 19], 2016: [2, 8],
  2017: [1, 28], 2018: [2, 16], 2019: [2, 5], 2020: [1, 25], 2021: [2, 12], 2022: [2, 1], 2023: [1, 22],
  2024: [2, 10], 2025: [1, 29], 2026: [2, 17] };
Object.keys(seol).forEach(function (y) {
  var s = C.lunarToSolar(+y, 1, 1, false);
  check('설날 ' + y, [s.m, s.d], seol[y]);
});

// 3. 윤달 (2033년은 한국천문연구원 기준 윤11월)
var leaps = { 2006: 7, 2009: 5, 2012: 3, 2014: 9, 2017: 5, 2020: 4, 2023: 2, 2025: 6, 2028: 5, 2033: 11 };
Object.keys(leaps).forEach(function (y) { check('윤달 ' + y, C.leapMonthOf(+y), leaps[y]); });

// 4. 추석
check('추석 2024', C.solarToLunar(2024, 9, 17).month * 100 + C.solarToLunar(2024, 9, 17).day, 815);
check('추석 2025', C.solarToLunar(2025, 10, 6).month * 100 + C.solarToLunar(2025, 10, 6).day, 815);

// 5. 1901~2099 모든 날짜 양력->음력->양력 왕복
(function () {
  var bad = 0, jdn = C.ymdToJDN(1901, 2, 20), end = C.ymdToJDN(2099, 12, 31), prev = null;
  for (; jdn <= end; jdn++) {
    var s = C.jdnToYMD(jdn), l = C.solarToLunar(s.y, s.m, s.d);
    var back = C.lunarToSolar(l.year, l.month, l.day, l.leap);
    if (!back || back.y !== s.y || back.m !== s.m || back.d !== s.d) bad++;
    if (l.monthDays !== 29 && l.monthDays !== 30) bad++;
    if (prev && !(l.day === prev.day + 1 || (l.day === 1 && prev.day === prev.monthDays))) bad++;
    prev = l;
  }
  check('양음력 왕복·연속성 (1901~2099)', bad, 0);
})();

// 6. 일진
function dayPillar(y, m, d) { return S.calculate({ calendar: 'solar', year: y, month: m, day: d, hour: 12, minute: 0 }).pillars.day.hanja; }
check('일진 1900-01-01', S.calculate({ calendar: 'solar', year: 1900, month: 1, day: 1, hour: 12, minute: 0 }).pillars.day.hanja, '甲戌');
check('일진 2000-01-01', dayPillar(2000, 1, 1), '戊午');

// 7. 기준 사주 : 1990-01-01 12:00 서울(126.978°) 남자, 균시차 사용
//    공개 저장소라 특정 개인과 무관한 임의 날짜를 고정 샘플로 쓴다.
//    외부 만세력(예: goodcycle, chunun.com)과 교차 확인은 .local/VERIFICATION.md 참조.
(function () {
  var r = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M', longitude: 126.978, useEoT: true });
  var P = r.pillars;
  check('기준 원국', [P.hour.hanja, P.day.hanja, P.month.hanja, P.year.hanja], ['甲午', '丙寅', '丙子', '己巳']);
  check('기준 십신(천간)', [P.hour.stemGod, P.month.stemGod, P.year.stemGod], ['편인', '비견', '상관']);
  check('기준 십신(지지)', [P.hour.branchGod, P.day.branchGod, P.month.branchGod, P.year.branchGod], ['겁재', '편인', '정관', '비견']);
  check('기준 12운성', [P.hour.stage, P.day.stage, P.month.stage, P.year.stage], ['제왕', '장생', '태', '건록']);
  check('기준 음력', [r.lunar.year, r.lunar.month, r.lunar.day, r.lunar.leap], [1989, 12, 5, false]);
  check('기준 보정', [r.correction.lonCorrMin, r.correction.eotMin, r.correction.localTime], [-32, -3, '1990-01-01 11:25']);
  check('기준 대운 기준시간', [r.daeun.days, r.daeun.hours, r.daeun.minutes], [24, 23, 39]);
  check('기준 대운 시작', [r.daeun.startDate, r.daeun.number, r.daeun.forward], ['1998-05-01', 8, false]);
  check('기준 대운 목록', r.daeun.list.slice(0, 8).map(function (p) { return p.hanja; }),
    ['乙亥', '甲戌', '癸酉', '壬申', '辛未', '庚午', '己巳', '戊辰']);
  check('기준 대운 십신', r.daeun.list.slice(0, 8).map(function (p) { return p.stemGod + p.branchGod; }),
    ['정인편관', '편인식신', '정관정재', '편관편재', '정재상관', '편재겁재', '상관비견', '식신식신']);
  check('기준 대운 운성', r.daeun.list.slice(0, 8).map(function (p) { return p.stage; }),
    ['절', '묘', '사', '병', '쇠', '제왕', '건록', '관대']);
  check('기준 세운 2026', [r.seun(2026).hanja, r.seun(2026).stemGod, r.seun(2026).branchGod, r.seun(2026).age], ['丙午', '비견', '겁재', 36]);
})();

// 8. 입춘 경계 (2024 입춘 17:27 KST)
function yearMonth(h, mi) {
  var r = S.calculate({ calendar: 'solar', year: 2024, month: 2, day: 4, hour: h, minute: mi });
  return [r.pillars.year.hanja, r.pillars.month.hanja];
}
check('입춘 직전', yearMonth(17, 26), ['癸卯', '乙丑']);
check('입춘 직후', yearMonth(17, 28), ['甲辰', '丙寅']);

// 9. 야자시 : 2000-01-01 23:50 서울 -> 경도보정 후 23:18
(function () {
  var on = S.calculate({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 23, minute: 50, yaJasi: true }).pillars;
  var off = S.calculate({ calendar: 'solar', year: 2000, month: 1, day: 1, hour: 23, minute: 50, yaJasi: false }).pillars;
  check('야자시 사용', [on.day.hanja, on.hour.hanja], ['戊午', '甲子']); // 일주는 당일, 시주는 다음날(己) 기준
  check('야자시 미사용', [off.day.hanja, off.hour.hanja], ['己未', '甲子']);
})();

// 10. 썸머타임·표준시 변천
(function () {
  var a = S.calculate({ calendar: 'solar', year: 1988, month: 7, day: 1, hour: 12, minute: 0 }).correction;
  check('1988 썸머타임', [a.meridian, a.dst, a.localTime], [135, true, '1988-07-01 10:28']);
  var b = S.calculate({ calendar: 'solar', year: 1955, month: 7, day: 1, hour: 12, minute: 0 }).correction;
  check('1955 127.5도+썸머타임', [b.meridian, b.dst, b.localTime], [127.5, true, '1955-07-01 10:58']);
  var c = S.calculate({ calendar: 'solar', year: 1960, month: 1, day: 1, hour: 12, minute: 0 }).correction;
  check('1960 127.5도', [c.meridian, c.dst, c.localTime], [127.5, false, '1960-01-01 11:58']);
})();

// 11. 2차 분석 (합충·신강약·용신·풀이)
(function () {
  var An = require('../src/analysis.js'), In = require('../src/interpret.js');
  var r = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M', longitude: 126.978, useEoT: true });
  var a = An.analyze(r);
  check('원국 합충', a.relations.map(function (x) { return x.members.join(' / ') + ' ' + x.type; }),
    ['시지 午 / 월지 子 충', '시간 甲 / 년간 己 천간합', '일지 寅 / 년지 巳 형', '일지 寅 / 년지 巳 해', '일지 寅 / 시지 午 반합']);
  check('신강약', [a.strength.score, a.strength.label], [62, '신강']);
  check('용신 후보', [a.yongsin.eokbu.map(function (c) { return c.element; }), a.yongsin.johu.element, a.yongsin.bad], [['수', '토', '금'], '화', ['목']]);
  check('庚午 대운 관계', An.luckRelations(r, r.daeun.list[5], 'daeun').map(function (x) { return x.type; }), ['천간충', '자형', '충']);
  check('戊辰 대운 반합', An.luckRelations(r, r.daeun.list[7], 'daeun').map(function (x) { return x.members.join(' / ') + ' ' + x.type; }), ['대운 辰 / 월지 子 반합']);
  var rd = In.buildReading(r, a, 2026);
  check('풀이 섹션', rd.map(function (x) { return x.title; }), ['타고난 기질', '강약과 필요한 기운', '오행 균형', '십신 구성', '원국의 합·충', '지금의 운']);
  var pr = In.buildPrompt(r, a, 2026);
  check('질문문에 원국 포함', [/己巳/.test(pr), /丙子/.test(pr), /甲午/.test(pr), /62\/100/.test(pr)], [true, true, true, true]);
  check('질문문 기본에는 생년월일 포함', [/1990-1-1/.test(pr), /1989-12-5/.test(pr)], [true, true]);
  var hp = In.buildPrompt(r, a, 2026, { hideBirth: true });
  check('생년월일 빼기: 날짜·시각·나이 없음', [/1990-/.test(hp), /12:00/.test(hp), /11:25/.test(hp), /\d+세\(/.test(hp), /1998-05-01/.test(hp)], [false, false, false, false, false]);
  check('생년월일 빼기: 원국·운은 유지', [/己巳/.test(hp), /2018~ 癸酉/.test(hp), /2026 丙午/.test(hp)], [true, true, true]);

  // 다른 유형: 삼합·자형·천간충 탐지
  var types = An.findRelations([{ pos: 'year', stem: 0, branch: 8 }, { pos: 'month', stem: 2, branch: 0 }, { pos: 'day', stem: 4, branch: 4 }, { pos: 'hour', stem: 6, branch: 4 }])
    .map(function (x) { return x.type; });
  check('삼합 申子辰', types.indexOf('삼합') >= 0, true);
  check('자형 辰辰', types.indexOf('자형') >= 0, true);
  check('천간충 甲庚', types.indexOf('천간충') >= 0, true);
  // 시간 모름도 동작
  var r2 = S.calculate({ calendar: 'solar', year: 1990, month: 6, day: 20, hour: null, gender: 'F' });
  var a2 = An.analyze(r2);
  check('시간 모름 분석', [a2.strength.total, In.buildReading(r2, a2, 2026).length], [74, 6]);
})();

// ---------- 토정비결 ----------
(function () {
  var T = require('../src/tojeong.js'), In = require('../src/interpret.js');
  var SS = '甲乙丙丁戊己庚辛壬癸', BB = '子丑寅卯辰巳午未申酉戌亥';
  function g(h) { return { stem: SS.indexOf(h[0]), branch: BB.indexOf(h[1]) }; }
  function nums(h) { var x = g(h); return [T.taeseNumber(x), T.wolgeonNumber(x), T.iljinNumber(x)]; }
  // 공개 조견표(chunun.com) 값. 그 표의 오타 두 곳(乙丑 태세 20, 辛酉 자리의 '辛卯' 중복)은 뺐다
  var table = { 甲子: [20, 18, 18], 甲戌: [22, 14, 20], 甲申: [21, 16, 19], 甲午: [18, 18, 16], 甲辰: [22, 14, 20], 甲寅: [19, 16, 17],
    乙亥: [19, 12, 17], 乙酉: [20, 14, 18], 乙未: [21, 16, 19], 乙巳: [17, 12, 15], 乙卯: [18, 14, 16],
    丙寅: [17, 14, 15], 丙子: [18, 16, 16], 丙戌: [20, 12, 18], 丙申: [19, 14, 17], 丙午: [16, 16, 14], 丙辰: [20, 12, 18],
    丁卯: [16, 12, 14], 丁丑: [19, 14, 17], 丁亥: [17, 10, 15], 丁酉: [18, 12, 16], 丁未: [19, 14, 17], 丁巳: [15, 10, 13],
    戊辰: [18, 10, 16], 戊寅: [15, 12, 13], 戊子: [16, 14, 14], 戊戌: [18, 10, 16], 戊申: [17, 12, 15], 戊午: [14, 14, 12],
    己巳: [18, 13, 16], 己卯: [19, 15, 17], 己丑: [22, 17, 20], 己亥: [20, 13, 18], 己酉: [21, 15, 19], 己未: [22, 17, 20],
    庚午: [17, 17, 15], 庚辰: [21, 13, 19], 庚寅: [18, 15, 16], 庚子: [19, 17, 17], 庚戌: [21, 13, 19], 庚申: [20, 15, 18], 辛酉: [19, 13, 17] };
  var bad = Object.keys(table).filter(function (h) { return nums(h).join() !== table[h].join(); });
  check('토정 수표 = 공개 조견표 ' + Object.keys(table).length + '칸', bad, []);
  check('명문당 예시 辛巳태세·甲午월건·庚午일진', [nums('辛巳')[0], nums('甲午')[1], nums('庚午')[2]], [16, 18, 15]);

  function code(ly, lm, ld, ty, leap) { return T.calc({ year: ly, month: lm, day: ld, leap: !!leap }, ty); }
  var a = code(1976, 8, 26, 2005);
  check('공개 예시 음1976-08-26 / 2005', [a.code, a.age, a.monthDays, a.taese.ganzhi.hanja, a.wolgeon.ganzhi.hanja, a.iljin.ganzhi.hanja], ['212', 30, 29, '乙酉', '乙酉', '丙辰']);
  var b = code(1975, 7, 25, 2024);
  check('공개 예시 음1975-07-25 / 2024 (7월 큰달)', [b.code, b.age, b.monthDays, b.wolgeon.ganzhi.hanja, b.iljin.ganzhi.hanja], ['811', 50, 30, '壬申', '甲子']);
  var c = code(1970, 5, 16, 2001);
  check('명문당 예시 2001 음5월16일 중·하괘', [c.monthDays, c.wolgeon.value, c.iljin.ganzhi.hanja, c.jung, c.ha], [30, 18, '庚午', 6, 1]);
  check('날수 큰달/작은달', [T.lunarMonthDays(2024, 7), T.lunarMonthDays(2005, 8), T.lunarMonthDays(2026, 1)], [30, 29, 30]);
  var d = code(2004, 8, 30, 2005);
  check('작은달 30일생 → 29일', [d.birthDay, d.dayClamped], [29, true]);
  var e = code(2020, 4, 10, 2026, true);
  check('윤달생은 평달', [e.leapNormalized, e.birthdaySolar.m > 0], [true, true]);
  // 144괘 범위
  var seen = {};
  for (var ty = 2020; ty <= 2030; ty++) for (var m = 1; m <= 12; m++) for (var dd = 1; dd <= 30; dd += 3) seen[code(1980, m, dd, ty).code] = 1;
  var codes = Object.keys(seen);
  check('괘 번호 범위', codes.every(function (k) { return /^[1-8][1-6][1-3]$/.test(k); }), true);
  check('나이가 운세 해보다 앞서면 오류', (function () { try { code(2030, 1, 1, 2026); return false; } catch (x) { return true; } })(), true);

  // 질문문: 생년월일 빼기 켜면 월건·일진·나이가 들어가지 않음
  var r = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M' });
  var t = T.calc(r.lunar, 2027);
  var pHide = In.buildTojeongPrompt(r, t, { hideBirth: true }), pFull = In.buildTojeongPrompt(r, t, { hideBirth: false });
  check('토정 질문문 숨김', [pHide.indexOf(t.code) >= 0, pHide.indexOf(t.iljin.ganzhi.hanja + '(') < 0, pHide.indexOf('세는나이') < 0, pHide.indexOf('1990') < 0], [true, true, true, true]);
  check('토정 질문문 전체', [pFull.indexOf('세는나이 ' + t.age) >= 0, pFull.indexOf('일진수 ' + t.iljin.value) >= 0], [true, true]);
})();

/* 11. 궁합 */
(function () {
  var An = require('../src/analysis.js'), Cp = require('../src/compatibility.js');
  // 같은 사주 자기자신: 모든 지지 '같음', 간합·간충 없음(비견/겁재 중 하나), 점수는 중간대
  var a = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M' });
  var aA = An.analyze(a);
  var self = Cp.analyze(a, a, aA, aA);
  check('궁합 자기자신 일지관계', self.dayBranchRel.type, '같음');
  check('궁합 자기자신 년지관계', self.yearBranchRel.type, '같음');
  check('궁합 자기자신 일간관계(비견)', self.stemRel.aToB, '비견');

  // 간합 예: 甲(0)과 己(5)
  var jia = S.calculate({ calendar: 'solar', year: 1984, month: 2, day: 5, hour: 12, minute: 0, gender: 'M' }); // 甲子년
  var ji  = S.calculate({ calendar: 'solar', year: 1989, month: 7, day: 10, hour: 12, minute: 0, gender: 'F' });
  var jiaA = An.analyze(jia), jiA = An.analyze(ji);
  var pair = Cp.analyze(jia, ji, jiaA, jiA);
  check('궁합 점수 범위', pair.score >= 10 && pair.score <= 95, true);
  check('궁합 comment 존재', typeof pair.comment === 'string' && pair.comment.length > 0, true);
  check('궁합 용신교환 수치', typeof pair.yongsin.aGetsFromB === 'number', true);
})();

/* 12. 신살·공망 */
(function () {
  var Ss = require('../src/sinsal.js');
  // 1990-01-01 12:00 서울 M: 일주 丙寅 (idx 2 → 甲子순, 공망 戌亥)
  var r = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M' });
  var out = Ss.analyze(r);
  check('공망 순 이름', out.sun, '甲子순');
  check('공망 지지', out.emptyBranches.slice().sort(), ['戌', '亥'].sort());
  check('신살 리스트 배열', Array.isArray(out.sinsal), true);
})();

/* 13. 일진(오늘의 운) */
(function () {
  var An = require('../src/analysis.js'), Ij = require('../src/iljin.js');
  var r = S.calculate({ calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, gender: 'M' });
  var a = An.analyze(r);
  var p = Ij.dayPillar(1990, 1, 1);
  check('1990-01-01 일주', p.hanja, '丙寅');
  var out = Ij.analyze(r, a, new Date(1990, 0, 1));
  check('일진 날짜 포맷', out.date, '1990-01-01');
  check('일진 톤 라벨', ['좋음', '약간 좋음', '보통', '약간 부담', '부담'].indexOf(out.tone) >= 0, true);
})();

console.log('\n통과 ' + pass + ' / 실패 ' + fail);
process.exit(fail ? 1 : 0);
