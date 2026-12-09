// 공개 검수용 임시 서버. 진짜 배포엔 쓰지 말고, 사장님이 공개본을 미리 보기 위해서만 돌림.
//   node serve-public.js   → http://127.0.0.1:8099/
'use strict';
var http = require('http'), fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, 'public');
var PORT = 8099;
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };

http.createServer(function (req, res) {
  var url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  var p = path.normalize(path.join(ROOT, url));
  if (!p.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  fs.readFile(p, function (err, buf) {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
  });
}).listen(PORT, '127.0.0.1', function () { console.log('http://127.0.0.1:' + PORT + '/'); });
