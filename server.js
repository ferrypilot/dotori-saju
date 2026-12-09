/*
 * server.js - 내 PC 전용 중계 서버 (외부 패키지 없음)
 *
 *  - 이 폴더의 정적 파일을 http://127.0.0.1:8765 로 보여 준다.
 *  - POST /api/reading : 질문문을 Claude Code 비대화형 실행(claude -p)에 넘기고
 *    풀이 글을 받는 대로 브라우저로 흘려보낸다. 로그인한 Claude 구독(Max) 사용량을 쓴다.
 *  - GET  /api/status  : claude 명령이 있는지 확인
 *
 * 개인용이다. 127.0.0.1 에만 열고, 같은 주소에서 온 요청만 받는다.
 * 실행: node server.js   (환경변수 CLAUDE_BIN 으로 claude 실행 경로를 바꿀 수 있다)
 */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');
var spawn = require('child_process').spawn;

var HOST = '127.0.0.1';
var PORT = +(process.env.PORT || 8765);
var ROOT = __dirname;
var CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
var CLAUDE_MODEL = process.env.CLAUDE_MODEL || '';      // 비우면 Claude Code 기본 모델
var MAX_PROMPT = 12000;                                  // 질문문 최대 글자 수
var TIMEOUT_MS = 5 * 60 * 1000;
// 풀이에는 도구가 필요 없다. 파일·명령 도구를 모두 막는다.
var BLOCKED_TOOLS = 'Bash,Edit,Write,MultiEdit,NotebookEdit,Read,Glob,Grep,LS,WebFetch,WebSearch,Task,TodoWrite';
var WORK_DIR = path.join(os.tmpdir(), 'saju-claude-work'); // 빈 작업 폴더에서 실행

var SYSTEM_NOTE = '당신은 명리학 해설가입니다. 사용자가 준 사주 명식만으로 한국어로 풀이합니다. ' +
  '도구를 쓰지 말고 바로 답하세요. 제목은 ## 로, 강조는 **굵게**, 목록은 - 로 쓰는 마크다운을 사용하세요.';

var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

var busy = false; // 한 번에 하나만 실행
var NL = String.fromCharCode(10);

/* ---------- 풀이 요청 비밀번호 ----------
 * 비밀번호 자체는 저장하지 않고 scrypt 해시만 .local/auth.json 에 둔다(. 으로 시작해 웹으로 안 나감).
 * 비밀번호를 잊으면 서버를 끄고 .local/auth.json 을 지운 뒤 다시 켜서 새로 정한다.
 * 로그인하면 12시간짜리 토큰을 주고, 서버를 다시 켜면 토큰은 모두 사라진다.
 */
var crypto = require('crypto');
var AUTH_FILE = process.env.SAJU_AUTH_FILE || path.join(ROOT, '.local', 'auth.json');
var TOKEN_TTL = 12 * 60 * 60 * 1000;
var MIN_PW = 4, MAX_PW = 128;
var tokens = {};                    // token -> 만료 시각
var fails = { count: 0, until: 0 }; // 연속 실패 5회면 1분 잠금

function loadAuth() { try { return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')); } catch (e) { return null; } }
function hashPw(pw, salt) { return crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64).toString('hex'); }
function checkPw(pw) {
  var a = loadAuth(); if (!a || typeof pw !== 'string') return false;
  var h = Buffer.from(hashPw(pw, a.salt), 'hex'), s = Buffer.from(a.hash, 'hex');
  return h.length === s.length && crypto.timingSafeEqual(h, s);
}
function savePw(pw) {
  var salt = crypto.randomBytes(16).toString('hex');
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ algo: 'scrypt', salt: salt, hash: hashPw(pw, salt), updated: new Date().toISOString() }));
  tokens = {}; // 비밀번호가 바뀌면 기존 로그인 무효
}
function issueToken() { var t = crypto.randomBytes(24).toString('hex'); tokens[t] = Date.now() + TOKEN_TTL; return t; }
function validToken(req) {
  var t = req.headers['x-saju-token'];
  if (!t || !tokens[t]) return false;
  if (tokens[t] < Date.now()) { delete tokens[t]; return false; }
  return true;
}
function locked() { return fails.until > Date.now(); }
function recordFail() { if (++fails.count >= 5) { fails.until = Date.now() + 60 * 1000; fails.count = 0; } }

function readJson(req, cb) {
  var body = '';
  req.on('data', function (d) { body += d; if (body.length > 4096) req.destroy(); });
  req.on('end', function () { var o; try { o = JSON.parse(body); } catch (e) { o = null; } cb(o || {}); });
}
function json(res, code, obj) { send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8'); }

// POST /api/password : {password} 처음 정하기, {current, password} 바꾸기
function setPassword(req, res) {
  readJson(req, function (b) {
    var pw = b.password;
    if (typeof pw !== 'string' || pw.length < MIN_PW || pw.length > MAX_PW) return json(res, 400, { error: '비밀번호는 ' + MIN_PW + '자 이상으로 정하세요.' });
    if (loadAuth()) {
      if (locked()) return json(res, 429, { error: '여러 번 틀려 1분간 잠겼습니다. 잠시 후 다시 하세요.' });
      if (!checkPw(b.current)) { recordFail(); return json(res, 401, { error: '현재 비밀번호가 맞지 않습니다.' }); }
    }
    fails.count = 0;
    savePw(pw);
    json(res, 200, { ok: true, token: issueToken() });
  });
}

// POST /api/login : {password}
function login(req, res) {
  readJson(req, function (b) {
    if (!loadAuth()) return json(res, 409, { error: '아직 비밀번호가 없습니다. 먼저 정하세요.' });
    if (locked()) return json(res, 429, { error: '여러 번 틀려 1분간 잠겼습니다. 잠시 후 다시 하세요.' });
    if (!checkPw(b.password)) { recordFail(); return json(res, 401, { error: '비밀번호가 맞지 않습니다.' }); }
    fails.count = 0;
    json(res, 200, { ok: true, token: issueToken() });
  });
}

function sameOrigin(req) {
  var allowed = ['http://127.0.0.1:' + PORT, 'http://localhost:' + PORT];
  var host = req.headers.host || '';
  if (host !== '127.0.0.1:' + PORT && host !== 'localhost:' + PORT) return false; // DNS 우회 차단
  var origin = req.headers.origin;
  return !origin || allowed.indexOf(origin) >= 0;
}

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

function serveStatic(req, res) {
  var url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  var file = path.normalize(path.join(ROOT, url));
  if (file.indexOf(ROOT) !== 0 || /[\\/]\.|node_modules/.test(file.slice(ROOT.length))) return send(res, 403, 'forbidden');
  fs.readFile(file, function (err, data) {
    if (err) return send(res, 404, 'not found');
    send(res, 200, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

function runClaude(args, onSpawnError) {
  try { fs.mkdirSync(WORK_DIR, { recursive: true }); } catch (e) { /* 무시 */ }
  // Windows 에서 npm 으로 설치한 claude 는 .cmd 라 셸을 거쳐야 한다. 인자는 모두 고정 문자열이다.
  var child = spawn(CLAUDE_BIN, args, { cwd: WORK_DIR, shell: process.platform === 'win32', windowsHide: true, env: process.env });
  child.on('error', onSpawnError);
  return child;
}

function status(res) {
  var out = '', child = runClaude(['--version'], function () { send(res, 200, JSON.stringify({ ok: false, hasPassword: !!loadAuth(), reason: 'claude 명령을 찾지 못했습니다.' }), TYPES['.json']); });
  child.stdout.on('data', function (d) { out += d; });
  child.on('close', function (code) {
    if (res.headersSent) return;
    send(res, 200, JSON.stringify(code === 0 ? { ok: true, hasPassword: !!loadAuth(), version: out.trim() } : { ok: false, hasPassword: !!loadAuth(), reason: 'claude 명령을 찾지 못했습니다.' }), TYPES['.json']);
  });
}

// stream-json 한 줄에서 글 조각 꺼내기
function textFrom(evt, state) {
  if (evt.type === 'stream_event' && evt.event && evt.event.type === 'content_block_delta' && evt.event.delta && evt.event.delta.type === 'text_delta') {
    state.partial = true;
    return evt.event.delta.text;
  }
  if (evt.type === 'assistant' && evt.message && !state.partial) {
    return (evt.message.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
  }
  if (evt.type === 'result') {
    state.result = evt;
    if (!state.sent && !evt.is_error && typeof evt.result === 'string') return evt.result;
  }
  return '';
}

function reading(req, res) {
  var body = '';
  req.on('data', function (d) { body += d; if (body.length > MAX_PROMPT * 4) req.destroy(); });
  req.on('end', function () {
    var prompt;
    try { prompt = JSON.parse(body).prompt; } catch (e) { return send(res, 400, '요청 형식이 잘못되었습니다.'); }
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT) return send(res, 400, '질문문이 비었거나 너무 깁니다.');
    if (busy) return send(res, 429, '이미 풀이를 만드는 중입니다. 끝난 뒤 다시 눌러 주세요.');
    busy = true;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    var input = SYSTEM_NOTE + NL + NL + prompt;
    // --tools "" : 도구 전부 끄기, --strict-mcp-config : 연결된 MCP 서버를 불러오지 않음
    // Windows 는 셸을 거치므로 빈 문자열을 따옴표 두 개로 넘긴다
    var noTools = process.platform === 'win32' ? '""' : '';
    var base = ['-p', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--tools', noTools, '--disallowedTools', BLOCKED_TOOLS];
    if (CLAUDE_MODEL) base.push('--model', CLAUDE_MODEL);
    var finished = false, child = null, timer = null, sentAny = false;

    function finish(msg) {
      if (finished) return; finished = true; busy = false; clearTimeout(timer);
      if (msg) res.write((sentAny ? NL + NL : '') + '[오류] ' + msg);
      res.end();
    }
    // 글자 단위 스트리밍 옵션을 먼저 쓰고, 그 옵션을 모르는 버전이면 빼고 다시 실행
    function attempt(partial) {
      var args = partial ? base.concat(['--include-partial-messages']) : base;
      var state = { sent: false, partial: false, result: null }, buf = '', errText = '';
      child = runClaude(args, function () { finish('claude 명령을 실행하지 못했습니다. Claude Code 명령줄 도구가 설치되어 있는지 확인하세요.'); });
      child.stdout.on('data', function (d) {
        buf += d.toString('utf8');
        var lines = buf.split(NL); buf = lines.pop();
        lines.forEach(function (line) {
          line = line.trim(); if (!line) return;
          var evt; try { evt = JSON.parse(line); } catch (e) { return; }
          var t = textFrom(evt, state);
          if (t && !finished) { res.write(t); state.sent = true; sentAny = true; }
        });
      });
      child.stderr.on('data', function (d) { errText += d.toString('utf8'); if (errText.length > 4000) errText = errText.slice(-4000); });
      child.on('close', function (code) {
        if (finished) return;
        var r = state.result;
        if (r && r.is_error) return finish(String(r.result || r.subtype || '풀이에 실패했습니다.'));
        if (code !== 0 && !state.sent) {
          if (partial && /unknown option|include-partial/i.test(errText)) return attempt(false);
          var hint = /login|auth|log in/i.test(errText) ? ' 터미널에서 claude 를 한 번 실행해 로그인하세요.' : '';
          return finish('claude 실행이 실패했습니다(종료 코드 ' + code + ').' + hint + (errText ? ' 내용: ' + errText.trim().slice(0, 300) : ''));
        }
        if (!state.sent) return finish('받은 풀이가 없습니다.');
        finish();
      });
      child.stdin.on('error', function () { /* 실행 실패 시 무시 */ });
      child.stdin.end(input, 'utf8');
    }

    timer = setTimeout(function () { if (child) child.kill(); finish('시간이 너무 오래 걸려 중단했습니다.'); }, TIMEOUT_MS);
    // 브라우저가 연결을 끊으면 실행도 멈춘다
    res.on('close', function () { if (!finished) { if (child) child.kill(); finish(); } });
    attempt(true);
  });
}

http.createServer(function (req, res) {
  if (!sameOrigin(req)) return send(res, 403, 'forbidden');
  var url = req.url.split('?')[0];
  if (url === '/api/status' && req.method === 'GET') return status(res);
  if (url === '/api/reading' || url === '/api/login' || url === '/api/password') {
    if (req.method !== 'POST') return send(res, 405, 'method not allowed');
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, 'json only');
    if (url === '/api/login') return login(req, res);
    if (url === '/api/password') return setPassword(req, res);
    if (!loadAuth()) return send(res, 409, '먼저 비밀번호를 정하세요.');
    if (!validToken(req)) return send(res, 401, '비밀번호를 다시 입력하세요.');
    return reading(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
  serveStatic(req, res);
}).listen(PORT, HOST, function () {
  console.log('사주 만세력: http://' + HOST + ':' + PORT + '  (claude 실행: ' + CLAUDE_BIN + ')');
});
