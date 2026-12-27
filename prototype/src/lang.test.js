// 화면에 나오는 한국어 문장이 모두 영어 사전에 있는지 본다. 문장을 새로 쓰고 번역을 빠뜨리면 여기서 걸린다
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const KO = /[가-힣]/, read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

// 주석을 건너뛰며 따옴표 문장을 모은다. 끼워 넣는 자리는 {}로 바꾼다
function strings(src) {
  const out = [];
  const code = (i, end) => { // end를 만날 때까지 코드로 읽는다
    for (let depth = 0; i < src.length; i++) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/' && src[i - 1] !== ':') i = src.indexOf('\n', i);
      else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i) + 1;
      else if (c === "'" || c === '"' || c === '`') i = text(i + 1, c);
      else if (c === '{') depth++;
      else if (c === '}' && !depth-- && end) return i;
      if (i < 0) break;
    }
    return src.length;
  };
  const text = (i, q) => {
    let s = '';
    for (; i < src.length && src[i] !== q; i++) {
      if (src[i] === '\\') s += src[++i];
      else if (q === '`' && src.startsWith('${', i)) { i = code(i + 2, true); s += '{}'; }
      else s += src[i];
    }
    if (KO.test(s)) out.push(s);
    return i;
  };
  code(0); return out;
}
const { DICT } = await import('./lang.js');
const skip = s => s.includes('코스 길이보다') || /;|#include| tris /.test(s); // 개발 중에만 보는 오류, 프레임 표시와 셰이더 코드의 주석
const missing = ['garage', 'hints', 'install', 'main', 'menu', 'stages', 'tractor', 'world'].flatMap(f => strings(read(`./${f}.js`)).filter(s => !DICT[s] && !skip(s)).map(s => `${f}.js: ${s}`));
const page = read('../index.html').replace(/<style>[^]*?<\/style>|<script>[^]*?<\/script>|<!--[^]*?-->|<title>.*?<\/title>/g, '').replace(/<span class="ko">.*?<\/span>|lang="ko">.*?</g, '<');
for (const [, a, b] of page.matchAll(/(?:aria-label|title)="([^"]+)"|>([^<]+)</g)) if (KO.test(a ?? b) && !DICT[a ?? b]) missing.push(`index.html: ${a ?? b}`);
assert.deepEqual(missing, [], '영어 번역이 없는 문장');
for (const [ko, en] of Object.entries(DICT)) {
  assert.ok(en && !KO.test(en), `영어 칸에 한국어가 남았다: ${ko}`);
  assert.equal((en.match(/\{/g) ?? []).length, (ko.match(/\{/g) ?? []).length, `끼워 넣는 자리 수가 다르다: ${ko}`);
}

// 영어로 켰을 때 코스와 차의 글자에 한국어가 남지 않는다
globalThis.document = { documentElement: { lang: 'en' }, body: null, createTreeWalker: () => ({ nextNode: () => false }), querySelectorAll: () => [] };
globalThis.NodeFilter = {};
const { t } = await import('./lang.js?en');
assert.equal(t`갈림길! 곧장 가면 짧은 바위길, ${'오른쪽'}은 멀지만 편한 길이에요`, 'Fork! Straight: short and rocky. To the right: long and smooth');
assert.equal(t`${95}초 (최고 ${81.2}초)`, '95s (best 81.2s)');
console.log(`번역 ${Object.keys(DICT).length}개 모두 있음`);
