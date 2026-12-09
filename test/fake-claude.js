/*
 * fake-claude.js - server.js 시험용 가짜 claude 명령
 * 사용: CLAUDE_BIN="node test/fake-claude.js" node server.js
 * FAKE_MODE=error     -> 실패 결과(is_error)
 * FAKE_MODE=nopartial -> --include-partial-messages 를 모르는 옛 버전 흉내
 * FAKE_MODE=login     -> 로그인 안 된 상태 흉내
 */
'use strict';
var args = process.argv.slice(2), mode = process.env.FAKE_MODE || '';
if (args.indexOf('--version') >= 0) { console.log('9.9.9 (fake Claude Code)'); process.exit(0); }
if (mode === 'login') { process.stderr.write('Invalid API key · Please run /login\n'); process.exit(1); }
var partial = args.indexOf('--include-partial-messages') >= 0;
if (mode === 'nopartial' && partial) { process.stderr.write("error: unknown option '--include-partial-messages'\n"); process.exit(1); }

var input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', function (d) { input += d; });
process.stdin.on('end', function () {
  var hasPillars = /丁未/.test(input) && /명리학 해설가/.test(input);
  var answer = '## 타고난 성향\n큰 강(壬水)의 기운으로 **스케일이 큽니다**.\n\n- 강점: 전략\n- 약점: 고집\n\n## 받은 질문 확인\n원국 포함: ' + hasPillars + ', 도구 차단: ' + (args.indexOf('--disallowedTools') >= 0);
  function emit(o) { process.stdout.write(JSON.stringify(o) + '\n'); }
  emit({ type: 'system', subtype: 'init' });
  if (mode === 'error') { emit({ type: 'result', is_error: true, result: '사용 한도에 도달했습니다.' }); process.exit(1); }
  var chunks = answer.match(/[\s\S]{1,12}/g), i = 0;
  (function next() {
    if (partial && i < chunks.length) {
      emit({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: chunks[i++] } } });
      return setTimeout(next, 60);
    }
    emit({ type: 'assistant', message: { content: [{ type: 'text', text: answer }] } });
    emit({ type: 'result', is_error: false, result: answer });
    process.exit(0);
  })();
});
