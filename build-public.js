/*
 * build-public.js - 공개 사이트(saju.dotori.it)에 올릴 정적 파일만 public/ 으로 모은다.
 *
 *   node build-public.js
 *
 * 넣는 것: index.html, app.js, style.css, src/*.js, robots.txt
 * 빼는 것: server.js·start.cmd(개인용 중계 서버), .local/(비밀번호 해시), test/, README.md, .git
 * 공개본에서는 /api/status 가 없으므로 '풀이 요청' 버튼이 저절로 숨는다.
 */
'use strict';
var fs = require('fs'), path = require('path'), zlib = require('zlib');

var ROOT = __dirname, OUT = path.join(ROOT, 'public');
var FILES = ['index.html', 'app.js', 'style.css'];
fs.readdirSync(path.join(ROOT, 'src')).forEach(function (f) { if (/\.js$/.test(f)) FILES.push('src/' + f); });

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'src'), { recursive: true });

// 공개본에서 빼는 블록 마커
//   HTML: <!-- public-strip:start --> ... <!-- public-strip:end -->
//   JS  : /* public-strip:start */ ... /* public-strip:end */
var STRIP_HTML = /[ \t]*<!--\s*public-strip:start\s*-->[\s\S]*?<!--\s*public-strip:end\s*-->\n?/g;
var STRIP_JS   = /[ \t]*\/\*\s*public-strip:start\s*\*\/[\s\S]*?\/\*\s*public-strip:end\s*\*\/\n?/g;

var total = 0, gz = 0;
FILES.forEach(function (f) {
  var buf = fs.readFileSync(path.join(ROOT, f));
  if (/\.html$/.test(f)) buf = Buffer.from(buf.toString('utf8').replace(STRIP_HTML, ''), 'utf8');
  else if (/\.js$/.test(f)) buf = Buffer.from(buf.toString('utf8').replace(STRIP_JS, ''), 'utf8');
  fs.writeFileSync(path.join(OUT, f), buf);
  total += buf.length; gz += zlib.gzipSync(buf, { level: 9 }).length;
});
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n');

// 공개본에 들어가면 안 되는 것이 섞이지 않았는지 확인
var bad = [];
(function walk(d) {
  fs.readdirSync(d).forEach(function (f) {
    var p = path.join(d, f), rel = path.relative(OUT, p).replace(/\\/g, '/');
    if (fs.statSync(p).isDirectory()) return walk(p);
    if (/^(server\.js|start\.cmd|README\.md)$|^\.|\/\.|auth\.json$|^test\//.test(rel)) bad.push(rel);
  });
})(OUT);
if (bad.length) { console.error('공개본에 넣으면 안 되는 파일: ' + bad.join(', ')); process.exit(1); }

console.log('public/ 에 ' + (FILES.length + 1) + '개 파일, ' + (total / 1024).toFixed(1) + 'KB (압축 전송 약 ' + (gz / 1024).toFixed(1) + 'KB)');
