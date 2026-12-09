/*
 * saju.js - 사주 원국, 십신, 12운성, 지장간, 대운, 세운 계산
 *
 * 입력은 출생지 벽시계 시각(당시 표준시+썸머타임 그대로).
 *  - 년주: 입춘 기준 / 월주: 절(節) 기준  -> 절대 시각(UT)으로 비교
 *  - 일주·시주: 출생지 평균태양시(경도 보정) [+ 균시차 선택] 로 판단
 *  - 대운: 양남음녀 순행, 음남양녀 역행. 출생~절입 시간 3일 = 1년
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var Astro = isNode ? require('./astro.js') : root.Astro;
  var Cal = isNode ? require('./calendar.js') : root.SajuCalendar;

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ELEMENTS = ['목', '화', '토', '금', '수'];
  var ELEMENTS_HANJA = ['木', '火', '土', '金', '水'];

  // 천간 오행/음양 (0=양, 1=음)
  function stemElement(s) { return Math.floor(s / 2); }
  function stemYin(s) { return s % 2; }
  // 지지 오행
  var BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  // 십신 판단용 지지 음양 (정기 기준: 子음 午음 巳양 亥양)
  var BRANCH_YIN = [1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0];

  // 지장간 [여기, 중기, 정기] (없으면 null)
  var HIDDEN = [
    [8, null, 9], [9, 7, 5], [4, 2, 0], [0, null, 1], [1, 9, 4], [4, 6, 2],
    [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, null, 7], [7, 3, 4], [4, 0, 8]
  ];

  var TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  function tenGod(dayStem, element, yin) {
    var rel = (element - stemElement(dayStem) + 5) % 5; // 0 같음,1 내가 생,2 내가 극,3 나를 극,4 나를 생
    var same = (yin === stemYin(dayStem));
    return TEN_GODS[rel * 2 + (same ? 0 : 1)];
  }
  function tenGodOfStem(dayStem, s) { return tenGod(dayStem, stemElement(s), stemYin(s)); }
  function tenGodOfBranch(dayStem, b) { return tenGod(dayStem, BRANCH_ELEMENT[b], BRANCH_YIN[b]); }

  var STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  var CHANGSHENG = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 각 천간의 장생지
  function twelveStage(s, b) {
    var start = CHANGSHENG[s];
    var i = stemYin(s) === 0 ? (b - start + 12) % 12 : (start - b + 12) % 12;
    return STAGES[i];
  }

  function pillar(idx60) {
    var s = idx60 % 10, b = idx60 % 12;
    return { idx: idx60, stem: s, branch: b, hanja: STEMS[s] + BRANCHES[b], ko: STEMS_KO[s] + BRANCHES_KO[b] };
  }
  function idx60(s, b) { for (var i = 0; i < 60; i++) if (i % 10 === s && i % 12 === b) return i; return -1; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtJD(jd, offsetH) { // JD(UT) -> 'YYYY-MM-DD HH:MM' (offset 적용)
    var t = jd + offsetH / 24;
    var f = Astro.fromJD(Math.round(t * 1440) / 1440);
    var d = Math.floor(f.d + 1e-9), mins = Math.round((f.d - d) * 1440);
    if (mins === 1440) { mins = 0; }
    return f.y + '-' + pad(f.m) + '-' + pad(d) + ' ' + pad(Math.floor(mins / 60)) + ':' + pad(mins % 60);
  }

  // 절(節)만 시간순으로: 입춘 이후 각 월의 시작
  function jieList(y) { // y-1 ~ y+1 년의 절 목록 [{jdUT, idx, termYear}]
    var out = [];
    for (var yy = y - 1; yy <= y + 1; yy++) {
      for (var i = 0; i < 24; i += 2) out.push({ jdUT: Astro.solarTermUT(yy, i), idx: i, year: yy, name: Astro.TERM_NAMES[i] });
    }
    out.sort(function (a, b) { return a.jdUT - b.jdUT; });
    return out;
  }

  /*
   * opts = {
   *   calendar: 'solar' | 'lunar', year, month, day, leap(음력 윤달),
   *   hour, minute (null 이면 시간 모름), gender: 'M'|'F',
   *   longitude (기본 126.978 서울), useEoT(균시차, 기본 false),
   *   yaJasi (야자시 사용, 기본 true)
   * }
   */
  function calculate(opts) {
    var lon = opts.longitude != null ? opts.longitude : 126.978;
    var y = opts.year, m = opts.month, d = opts.day;
    var lunar = null;
    if (opts.calendar === 'lunar') {
      var s = Cal.lunarToSolar(y, m, d, !!opts.leap);
      if (!s) throw new Error('없는 음력 날짜입니다.');
      lunar = { year: y, month: m, day: d, leap: !!opts.leap };
      y = s.y; m = s.m; d = s.d;
    }
    if (!lunar) lunar = Cal.solarToLunar(y, m, d);

    var timeKnown = opts.hour != null;
    var hh = timeKnown ? opts.hour : 12, mi = timeKnown ? (opts.minute || 0) : 0;

    // 벽시계 -> UT
    var jdWall = Astro.toJD(y, m, d + (hh + mi / 60) / 24);
    var meridian = Cal.meridianAtWall(jdWall);
    var dst = Cal.dstAtWall(jdWall);
    var offsetH = meridian / 15 + (dst ? 1 : 0);
    var jdUT = jdWall - offsetH / 24;

    // 출생지 평균태양시
    var lonCorrMin = (lon - meridian) * 4;            // 경도 보정 (분)
    var eotMin = opts.useEoT ? Astro.equationOfTime(jdUT) : 0;
    var jdLocal = jdUT + (lon / 15) / 24 + eotMin / 1440;
    var lf = Astro.fromJD(jdLocal);
    var localDayFrac = lf.d - Math.floor(lf.d);
    var localHour = localDayFrac * 24;
    var localJdn = Math.floor(jdLocal + 0.5);

    // 년주 / 월주 (절 기준)
    var jl = jieList(y), cur = null, next = null;
    for (var i = 0; i < jl.length; i++) {
      if (jl[i].jdUT <= jdUT) cur = jl[i];
      else { next = jl[i]; break; }
    }
    // 입춘 이후면 그 해, 소한·대한 구간(입춘 전)이면 전년
    var sajuYear = (cur.idx === 0) ? cur.year - 1 : cur.year; // idx0 = 소한(그 해 1월) -> 아직 전년 축월
    var yearIdx = ((sajuYear - 4) % 60 + 60) % 60;
    var yearP = pillar(yearIdx);
    // 월지: 입춘(idx2)=寅(2) ... 소한(idx0)=丑(1)
    var monthBranch = (cur.idx / 2 + 1) % 12;
    var firstMonthStem = ((yearP.stem % 5) * 2 + 2) % 10; // 甲己年 丙寅月
    var monthStem = (firstMonthStem + (monthBranch - 2 + 12) % 12) % 10;
    var monthP = pillar(idx60(monthStem, monthBranch));

    // 일주 (자시 경계 23시)
    var yaJasi = opts.yaJasi !== false;
    var dayJdn = localJdn;
    var isYaJasiHour = timeKnown && localHour >= 23;
    if (isYaJasiHour && !yaJasi) dayJdn += 1; // 23시부터 다음날
    var dayP = pillar(((dayJdn + 49) % 60 + 60) % 60);

    // 시주
    var hourP = null;
    if (timeKnown) {
      var hb = Math.floor(((localHour + 1) % 24) / 2);
      var stemBase = dayP.stem;
      if (isYaJasiHour && yaJasi) stemBase = (dayP.stem + 1) % 10; // 야자시: 시간은 다음날 일간 기준
      var hs = ((stemBase % 5) * 2 + hb) % 10;
      hourP = pillar(idx60(hs, hb));
    }

    var ds = dayP.stem;
    function decorate(p, isDay) {
      if (!p) return null;
      var h = HIDDEN[p.branch];
      return {
        hanja: p.hanja, ko: p.ko, stem: p.stem, branch: p.branch,
        stemHanja: STEMS[p.stem], branchHanja: BRANCHES[p.branch],
        stemElement: stemElement(p.stem), branchElement: BRANCH_ELEMENT[p.branch],
        stemGod: isDay ? '일간' : tenGodOfStem(ds, p.stem),
        branchGod: tenGodOfBranch(ds, p.branch),
        stage: twelveStage(ds, p.branch),
        hidden: h.map(function (x) { return x == null ? null : { hanja: STEMS[x], god: tenGodOfStem(ds, x) }; })
      };
    }
    var pillars = { hour: decorate(hourP), day: decorate(dayP, true), month: decorate(monthP), year: decorate(yearP) };

    // 오행 분포 (천간+지지 8자)
    var count = [0, 0, 0, 0, 0];
    ['hour', 'day', 'month', 'year'].forEach(function (k) {
      var p = pillars[k]; if (!p) return;
      count[p.stemElement]++; count[p.branchElement]++;
    });

    // 대운
    var male = opts.gender !== 'F';
    var forward = (yearP.stem % 2 === 0) === male;
    var prevJie = cur, nextJie = next;
    var diffDays = forward ? (nextJie.jdUT - jdUT) : (jdUT - prevJie.jdUT);
    var startJd = jdUT + diffDays * (365.2422 / 3);
    var startDate = Astro.fromJD(startJd + offsetH / 24);
    var startYear = startDate.y;
    var daeunNum = startYear - y; // 한국 만세력 관례: 시작 연도 - 출생 연도
    var dh = diffDays * 24;
    var daeun = { forward: forward, days: Math.floor(diffDays), hours: Math.floor(dh % 24), minutes: Math.round((dh * 60) % 60),
      refTerm: forward ? nextJie.name : prevJie.name, refTermTime: fmtJD(forward ? nextJie.jdUT : prevJie.jdUT, 9),
      startDate: startDate.y + '-' + pad(startDate.m) + '-' + pad(Math.floor(startDate.d)), number: daeunNum, list: [] };
    if (daeun.minutes === 60) { daeun.minutes = 0; daeun.hours++; }
    for (var n = 1; n <= 10; n++) {
      var di = ((monthP.idx + (forward ? n : -n)) % 60 + 60) % 60;
      var dp = decorate(pillar(di));
      dp.age = daeunNum + (n - 1) * 10;
      dp.year = startYear + (n - 1) * 10;
      daeun.list.push(dp);
    }

    function seun(yy) {
      var p = decorate(pillar(((yy - 4) % 60 + 60) % 60));
      p.year = yy; p.age = yy - y; return p;
    }

    return {
      input: opts,
      solar: { y: y, m: m, d: d, hour: timeKnown ? hh : null, minute: timeKnown ? mi : null },
      lunar: lunar,
      correction: {
        meridian: meridian, dst: !!dst, offsetH: offsetH, longitude: lon,
        lonCorrMin: Math.round(lonCorrMin), eotMin: opts.useEoT ? Math.round(eotMin) : null,
        localTime: timeKnown ? fmtJD(jdLocal, 0) : null,
        utc: fmtJD(jdUT, 0), yaJasiApplied: isYaJasiHour
      },
      terms: { current: cur.name + ' ' + fmtJD(cur.jdUT, 9), next: next.name + ' ' + fmtJD(next.jdUT, 9) },
      pillars: pillars, elementCount: count, daeun: daeun, seun: seun
    };
  }

  var Saju = {
    STEMS: STEMS, BRANCHES: BRANCHES, STEMS_KO: STEMS_KO, BRANCHES_KO: BRANCHES_KO,
    ELEMENTS: ELEMENTS, ELEMENTS_HANJA: ELEMENTS_HANJA, TEN_GODS: TEN_GODS, STAGES: STAGES,
    calculate: calculate, tenGodOfStem: tenGodOfStem, tenGodOfBranch: tenGodOfBranch, twelveStage: twelveStage
  };
  if (isNode) module.exports = Saju; else root.Saju = Saju;
})(this);
