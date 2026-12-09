/*
 * calendar.js - 한국 표준시 변천, 썸머타임, 양력<->음력 변환
 *
 * 음력 규칙(현행 한국천문연구원 방식과 같은 원리)
 *  - 합삭이 든 날(한국 표준시 기준 날짜)이 그 달의 초하루
 *  - 동지가 든 달이 11월
 *  - 11월에서 다음 11월 사이에 달이 13개면, 중기가 없는 첫 달이 윤달
 *
 * 범위: 1900~2100년
 */
(function (root) {
  'use strict';

  var Astro = (typeof module !== 'undefined' && module.exports) ? require('./astro.js') : root.Astro;

  /* ---------- 표준시 (기준 경선) ----------
   * 1912 이전은 127.5°(UTC+8:30)로 본다. (1908.04.01 대한제국 표준시 127.5° 제정)
   */
  var MERIDIAN_HISTORY = [
    // [시작(현지 벽시계 시각 y,m,d,h), 기준경선]
    [[1900, 1, 1, 0], 127.5],
    [[1912, 1, 1, 0], 135],
    [[1954, 3, 21, 0], 127.5],
    [[1961, 8, 10, 0], 135]
  ];

  // 썸머타임(+1시간) 구간 : 현지 벽시계 기준 [시작, 끝)
  var DST_PERIODS = [
    [[1948, 6, 1, 0], [1948, 9, 13, 0]],
    [[1949, 4, 3, 0], [1949, 9, 11, 0]],
    [[1950, 4, 1, 0], [1950, 9, 10, 0]],
    [[1951, 5, 6, 0], [1951, 9, 9, 0]],
    [[1955, 5, 5, 0], [1955, 9, 9, 0]],
    [[1956, 5, 20, 0], [1956, 9, 30, 0]],
    [[1957, 5, 5, 0], [1957, 9, 22, 0]],
    [[1958, 5, 4, 0], [1958, 9, 21, 0]],
    [[1959, 5, 3, 0], [1959, 9, 20, 0]],
    [[1960, 5, 1, 0], [1960, 9, 18, 0]],
    [[1987, 5, 10, 2], [1987, 10, 11, 3]],
    [[1988, 5, 8, 2], [1988, 10, 9, 3]]
  ];

  function wallJD(a) { return Astro.toJD(a[0], a[1], a[2] + (a[3] || 0) / 24); }

  // 현지 벽시계 시각 -> 기준경선
  function meridianAtWall(jdWall) {
    var mer = MERIDIAN_HISTORY[0][1];
    for (var i = 0; i < MERIDIAN_HISTORY.length; i++) if (jdWall >= wallJD(MERIDIAN_HISTORY[i][0])) mer = MERIDIAN_HISTORY[i][1];
    return mer;
  }

  function dstAtWall(jdWall) {
    for (var i = 0; i < DST_PERIODS.length; i++) {
      if (jdWall >= wallJD(DST_PERIODS[i][0]) && jdWall < wallJD(DST_PERIODS[i][1])) return DST_PERIODS[i];
    }
    return null;
  }

  // 순간(UT)의 한국 표준시 오프셋(시간, 썸머타임 제외) - 음력 날짜 판정용
  function standardOffsetAtUT(jdUT) {
    var off = 9;
    for (var i = 0; i < MERIDIAN_HISTORY.length; i++) {
      var mer = MERIDIAN_HISTORY[i][1];
      var prevOff = i > 0 ? MERIDIAN_HISTORY[i - 1][1] / 15 : mer / 15;
      if (jdUT >= wallJD(MERIDIAN_HISTORY[i][0]) - prevOff / 24) off = mer / 15;
    }
    return off;
  }

  // 순간(UT) -> 한국 표준시 날짜의 JDN (정오 기준 정수)
  function koreanDayNumber(jdUT) {
    return Math.floor(jdUT + 0.5 + standardOffsetAtUT(jdUT) / 24);
  }

  function jdnToYMD(jdn) { var f = Astro.fromJD(jdn); return { y: f.y, m: f.m, d: Math.floor(f.d + 1e-9) }; }
  function ymdToJDN(y, m, d) { return Math.round(Astro.toJD(y, m, d) + 0.5); }

  /* ---------- 음력 ---------- */

  // 한국 날짜(JDN) 기준 중기 목록이 필요하므로 연도별 캐시
  var termDayCache = {};
  function termDays(y) { // y년 24절기의 [{idx, jdUT, jdn}]
    if (termDayCache[y]) return termDayCache[y];
    var out = [];
    for (var i = 0; i < 24; i++) {
      var jd = Astro.solarTermUT(y, i);
      out.push({ idx: i, jdUT: jd, jdn: koreanDayNumber(jd) });
    }
    termDayCache[y] = out;
    return out;
  }

  function newMoonDay(k) { return koreanDayNumber(Astro.newMoonUT(k)); }

  // 동지(y년)가 든 달의 초하루 합삭 k
  function k11(y) {
    var dz = termDays(y)[23];
    var k = Astro.newMoonKBefore(dz.jdUT + 1);
    while (newMoonDay(k) > dz.jdn) k--;
    while (newMoonDay(k + 1) <= dz.jdn) k++;
    return k;
  }

  // 날짜 구간 [a, b) 안에 중기가 있나
  function hasZhongqi(aJdn, bJdn) {
    var y = jdnToYMD(aJdn).y;
    var lists = [termDays(y - 1), termDays(y), termDays(y + 1)];
    for (var l = 0; l < lists.length; l++) {
      for (var i = 1; i < 24; i += 2) {
        var d = lists[l][i].jdn;
        if (d >= aJdn && d < bJdn) return true;
      }
    }
    return false;
  }

  // y-1년 동지달(11월) ~ y년 동지달 직전까지의 달 목록
  var suiCache = {};
  function suiMonths(y) {
    if (suiCache[y]) return suiCache[y];
    var kA = k11(y - 1), kB = k11(y);
    var n = kB - kA;
    var leapK = -1;
    if (n === 13) {
      for (var k = kA + 1; k < kB; k++) {
        if (!hasZhongqi(newMoonDay(k), newMoonDay(k + 1))) { leapK = k; break; }
      }
    }
    var months = [], num = 11;
    for (var k2 = kA; k2 < kB; k2++) {
      var leap = (k2 === leapK);
      if (k2 > kA && !leap) num = num % 12 + 1;
      var start = newMoonDay(k2), end = newMoonDay(k2 + 1);
      months.push({
        // 11, 12월은 전년도 음력에 속함
        year: (num >= 11 && k2 - kA < 3) ? y - 1 : y,
        month: num, leap: leap, startJdn: start, days: end - start
      });
    }
    suiCache[y] = months;
    return months;
  }

  // 양력 -> 음력
  function solarToLunar(y, m, d) {
    var jdn = ymdToJDN(y, m, d);
    var cands = suiMonths(y).concat(suiMonths(y + 1));
    for (var i = 0; i < cands.length; i++) {
      var mo = cands[i];
      if (jdn >= mo.startJdn && jdn < mo.startJdn + mo.days) {
        return { year: mo.year, month: mo.month, day: jdn - mo.startJdn + 1, leap: mo.leap, monthDays: mo.days };
      }
    }
    throw new Error('음력 변환 범위 밖: ' + y + '-' + m + '-' + d);
  }

  // 음력 -> 양력. 없는 날짜면 null
  function lunarToSolar(ly, lm, ld, leap) {
    var cands = suiMonths(ly).concat(suiMonths(ly + 1));
    for (var i = 0; i < cands.length; i++) {
      var mo = cands[i];
      if (mo.year === ly && mo.month === lm && mo.leap === !!leap) {
        if (ld < 1 || ld > mo.days) return null;
        return jdnToYMD(mo.startJdn + ld - 1);
      }
    }
    return null;
  }

  // 음력 ly년의 윤달 번호 (없으면 0)
  function leapMonthOf(ly) {
    var cands = suiMonths(ly).concat(suiMonths(ly + 1));
    for (var i = 0; i < cands.length; i++) if (cands[i].year === ly && cands[i].leap) return cands[i].month;
    return 0;
  }

  var Cal = {
    MERIDIAN_HISTORY: MERIDIAN_HISTORY, DST_PERIODS: DST_PERIODS,
    meridianAtWall: meridianAtWall, dstAtWall: dstAtWall, standardOffsetAtUT: standardOffsetAtUT,
    koreanDayNumber: koreanDayNumber, jdnToYMD: jdnToYMD, ymdToJDN: ymdToJDN,
    termDays: termDays, solarToLunar: solarToLunar, lunarToSolar: lunarToSolar, leapMonthOf: leapMonthOf
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Cal;
  else root.SajuCalendar = Cal;
})(this);
