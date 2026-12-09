/*
 * astro.js - 천문 계산 (태양 황경, 절기 시각, 합삭 시각, 균시차)
 *
 * 근거: Jean Meeus, "Astronomical Algorithms" 2판
 *  - 태양 위치: VSOP87 축약 계수 (부록 III, 지구 L 계열) + FK5 보정 + 장동 + 광행차
 *  - 합삭: 49장 달의 위상 공식 (행성 보정 A1~A14 포함)
 *  - ΔT: Espenak & Meeus 다항식 (NASA 일식 자료)
 * 시간은 모두 율리우스일(JD). 접미사 UT = 세계시, TT = 지구시.
 */
(function (root) {
  'use strict';

  var DEG = Math.PI / 180;

  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = norm360(x); return x > 180 ? x - 360 : x; }

  /* ---------- 달력 <-> 율리우스일 ---------- */

  // 그레고리력 날짜(일은 소수 허용) -> JD
  function toJD(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var a = Math.floor(y / 100);
    var b = 2 - a + Math.floor(a / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5;
  }

  // JD -> {y, m, d(소수)}
  function fromJD(jd) {
    var z = Math.floor(jd + 0.5), f = jd + 0.5 - z;
    var alpha = Math.floor((z - 1867216.25) / 36524.25);
    var a = z + 1 + alpha - Math.floor(alpha / 4);
    var b = a + 1524, c = Math.floor((b - 122.1) / 365.25);
    var d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
    var day = b - d - Math.floor(30.6001 * e) + f;
    var m = e < 14 ? e - 1 : e - 13;
    var y = m > 2 ? c - 4716 : c - 4715;
    return { y: y, m: m, d: day };
  }

  /* ---------- ΔT = TT - UT (초) ---------- */
  function deltaT(year) {
    var y = year, t, u;
    if (y < 1860) { u = (y - 1820) / 100; return -20 + 32 * u * u; }
    if (y < 1900) { t = y - 1860; return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t * t * t - 0.0004473624 * Math.pow(t, 4) + Math.pow(t, 5) / 233174; }
    if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * Math.pow(t, 4); }
    if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5); }
    if (y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
    if (y < 2150) { u = (y - 1820) / 100; return -20 + 32 * u * u - 0.5628 * (2150 - y); }
    u = (y - 1820) / 100; return -20 + 32 * u * u;
  }

  function utToTT(jdUT) {
    var yr = fromJD(jdUT); var year = yr.y + (yr.m - 0.5) / 12;
    return jdUT + deltaT(year) / 86400;
  }
  function ttToUT(jdTT) {
    var yr = fromJD(jdTT); var year = yr.y + (yr.m - 0.5) / 12;
    return jdTT - deltaT(year) / 86400;
  }

  /* ---------- VSOP87 지구 황경 (Meeus 부록 III) ---------- */
  // [A, B, C] : A * cos(B + C*tau), A 단위 1e-8 rad
  var L0 = [
    [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517],
    [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
    [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
    [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
    [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
    [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
    [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
    [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
    [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98],
    [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114],
    [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
    [85, 1.30, 6275.96], [85, 3.67, 71430.70], [80, 1.81, 17260.15],
    [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.50, 3154.69],
    [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39],
    [61, 1.82, 7084.90], [57, 2.78, 6286.60], [56, 4.39, 14143.50],
    [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02],
    [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24],
    [41, 2.40, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
    [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
    [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87],
    [25, 3.16, 4690.48]
  ];
  var L1 = [
    [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517],
    [425, 1.590, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344],
    [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
    [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
    [45, 0.40, 796.30], [36, 0.47, 775.52], [29, 2.65, 7.11],
    [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.30],
    [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17],
    [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
    [12, 5.27, 1194.45], [12, 2.08, 4694.00], [11, 0.77, 553.57],
    [10, 1.30, 6286.60], [10, 4.24, 1349.87], [9, 2.70, 242.73],
    [9, 5.64, 951.72], [8, 5.30, 2352.87], [6, 2.65, 9437.76],
    [6, 4.67, 4690.48]
  ];
  var L2 = [
    [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152],
    [27, 0.05, 3.52], [16, 5.19, 26.30], [16, 3.68, 155.42],
    [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52],
    [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14],
    [3, 5.14, 796.30], [3, 6.05, 5507.55], [3, 1.19, 242.73],
    [3, 6.12, 529.69], [3, 0.31, 398.15], [3, 2.28, 553.57],
    [2, 4.38, 5223.69], [2, 3.75, 0.98]
  ];
  var L3 = [
    [289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15],
    [3, 5.20, 155.42], [1, 4.72, 3.52], [1, 5.30, 18849.23], [1, 5.97, 242.73]
  ];
  var L4 = [[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]];
  var L5 = [[1, 3.14, 0]];
  var LSERIES = [L0, L1, L2, L3, L4, L5];

  function series(terms, tau) {
    var s = 0;
    for (var i = 0; i < terms.length; i++) s += terms[i][0] * Math.cos(terms[i][1] + terms[i][2] * tau);
    return s;
  }

  // 장동(황경) Δψ, 황도경사 ε (도)
  function nutation(T) {
    var om = (125.04452 - 1934.136261 * T) * DEG;
    var Ls = (280.4665 + 36000.7698 * T) * DEG;
    var Lm = (218.3165 + 481267.8813 * T) * DEG;
    var dpsi = (-17.20 * Math.sin(om) - 1.32 * Math.sin(2 * Ls) - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * om)) / 3600;
    var deps = (9.20 * Math.cos(om) + 0.57 * Math.cos(2 * Ls) + 0.10 * Math.cos(2 * Lm) - 0.09 * Math.cos(2 * om)) / 3600;
    var eps0 = 23.4392911 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
    return { dpsi: dpsi, eps: eps0 + deps };
  }

  // 태양 시황경(도) - 입력 TT
  function sunApparentLongitudeTT(jdTT) {
    var tau = (jdTT - 2451545.0) / 365250;
    var T = tau * 10;
    var L = 0, p = 1;
    for (var i = 0; i < LSERIES.length; i++) { L += series(LSERIES[i], tau) * p; p *= tau; }
    L = L / 1e8; // rad
    var theta = norm360(L / DEG + 180);           // 지심 기하 황경 (VSOP 동역학 황도)
    theta += -0.09033 / 3600;
    var M = (357.52911 + 35999.05029 * T) * DEG;
    var R = 1.000140 - 0.016708 * Math.cos(M) - 0.000139 * Math.cos(2 * M);
    var n = nutation(T);
    return norm360(theta + n.dpsi - 20.4898 / 3600 / R);
  }

  function sunApparentLongitude(jdUT) { return sunApparentLongitudeTT(utToTT(jdUT)); }

  // 태양 시황경이 lambda(도)가 되는 시각(UT). guessUT 근처에서 탐색
  function solveSunLongitude(lambda, guessUT) {
    var jd = guessUT;
    for (var i = 0; i < 50; i++) {
      var diff = norm180(lambda - sunApparentLongitude(jd));
      jd += diff / 0.985647;
      if (Math.abs(diff) < 1e-9) break;
    }
    return jd;
  }

  /* ---------- 24절기 ----------
   * idx 0 = 소한(285°) ... idx 2 = 입춘(315°) ... idx 23 = 동지(270°)
   * 짝수 idx = 절(節, 월의 시작), 홀수 idx = 중기(中氣)
   */
  var TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지',
                    '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];

  function termLongitude(idx) { return norm360(285 + 15 * idx); }

  // 양력 y년의 idx번째 절기 시각(UT)
  function solarTermUT(y, idx) {
    var guess = toJD(y, 1, 6) + idx * 15.2184;
    return solveSunLongitude(termLongitude(idx), guess);
  }

  /* ---------- 합삭 (Meeus 49장) ---------- */
  // k: 2000년 1월 6일 합삭 = 0 인 정수. 반환 TT
  function newMoonTT(k) {
    var T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * DEG;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * DEG;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * DEG;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * DEG;
    var s = Math.sin;
    var c =
      -0.40720 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F)
      + 0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M)
      - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M)
      - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F)
      - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om) - 0.00007 * s(Mp + 2 * M)
      + 0.00004 * s(2 * Mp - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(Mp + M - 2 * F)
      + 0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F) + 0.00003 * s(Mp - M + 2 * F)
      - 0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp);
    var A = [
      [299.77 + 0.107408 * k - 0.009173 * T2, 0.000325],
      [251.88 + 0.016321 * k, 0.000165],
      [251.83 + 26.651886 * k, 0.000164],
      [349.42 + 36.412478 * k, 0.000126],
      [84.66 + 18.206239 * k, 0.000110],
      [141.74 + 53.303771 * k, 0.000062],
      [207.14 + 2.453732 * k, 0.000060],
      [154.84 + 7.306860 * k, 0.000056],
      [34.52 + 27.261239 * k, 0.000047],
      [207.19 + 0.121824 * k, 0.000042],
      [291.34 + 1.844379 * k, 0.000040],
      [161.72 + 24.198154 * k, 0.000037],
      [239.56 + 25.513099 * k, 0.000035],
      [331.55 + 3.592518 * k, 0.000023]
    ];
    var w = 0;
    for (var i = 0; i < A.length; i++) w += A[i][1] * Math.sin(A[i][0] * DEG);
    return jde + c + w;
  }

  function newMoonUT(k) { return ttToUT(newMoonTT(k)); }

  // jdUT 이전(같거나 앞선) 마지막 합삭의 k
  function newMoonKBefore(jdUT) {
    var k = Math.floor((jdUT - 2451550.09766) / 29.530588861) + 1;
    while (newMoonUT(k) > jdUT) k--;
    while (newMoonUT(k + 1) <= jdUT) k++;
    return k;
  }

  /* ---------- 균시차 (분) : 시태양시 - 평균태양시 ---------- */
  function equationOfTime(jdUT) {
    var jdTT = utToTT(jdUT);
    var tau = (jdTT - 2451545.0) / 365250;
    var T = tau * 10;
    var L0m = norm360(280.4664567 + 360007.6982779 * tau + 0.03032028 * tau * tau + tau * tau * tau / 49931);
    var lam = sunApparentLongitudeTT(jdTT) * DEG;
    var n = nutation(T);
    var eps = n.eps * DEG;
    var alpha = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / DEG;
    var E = L0m - 0.0057183 - norm360(alpha) + n.dpsi * Math.cos(eps);
    return norm180(E) * 4; // 도 -> 분
  }

  var Astro = {
    toJD: toJD, fromJD: fromJD, deltaT: deltaT, utToTT: utToTT, ttToUT: ttToUT,
    sunApparentLongitude: sunApparentLongitude, solveSunLongitude: solveSunLongitude,
    TERM_NAMES: TERM_NAMES, termLongitude: termLongitude, solarTermUT: solarTermUT,
    newMoonTT: newMoonTT, newMoonUT: newMoonUT, newMoonKBefore: newMoonKBefore,
    equationOfTime: equationOfTime, norm360: norm360
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Astro;
  else root.Astro = Astro;
})(this);
