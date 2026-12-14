// Repository consistency: the cache-buster, the script order documented in CLAUDE.md, the vendored three.js
const fs = require('fs'),
  path = require('path');
const { test, expect } = require('@playwright/test');
const root = path.resolve(__dirname, '..'),
  read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('every script and stylesheet carries the same cache-buster, the one CLAUDE.md names', () => {
  const vs = ['index.html', 'tracks.html', 'models.html'].flatMap(f =>
    [...read(f).matchAll(/(?:src|href)="[^"]+\?v=(\d+)"/g)].map(m => m[1])
  );
  expect(vs.length).toBeGreaterThan(5);
  expect(new Set(vs).size, 'one version on all tags').toBe(1);
  expect(read('CLAUDE.md')).toContain('Current: `v=' + vs[0] + '`');
});
test('CLAUDE.md lists the scripts in the order index.html loads them', () => {
  const order = [...read('index.html').matchAll(/src="js\/([\w-]+)\.js/g)]
    .map(m => m[1])
    .filter(n => n !== 'three.min' && n !== 'qrcode');
  expect(read('CLAUDE.md')).toContain('`' + order.join(' → ') + '`'); // (the vendored libraries are not listed)
});
test('the vendored three.js is the version in package.json', () => {
  expect(read('js/three.min.js').slice(0, 200)).toContain(
    '(' + JSON.parse(read('package.json')).devDependencies.three + ')'
  );
});
/* The lines were long, with many statements (until 2026-12-14, when the code was formatted); a `// note` put in the middle of one hid
   the rest of it from the interpreter, and nothing failed until that code was missed (it happened five times in two days). */
/* The second pattern: a comment that ends in a statement; the third: one that ends in a call (a test hid its own `await wp.sim(0.6);` so) (race.js had `… if (c.wait > 0) c.wait -= dt;` behind one from its first day). */
test('no statement is hidden behind a line comment', () => {
  const bad = [],
    files = [
      ...fs.readdirSync(path.join(root, 'js')).map(f => 'js/' + f),
      ...fs.readdirSync(path.join(root, 'tests')).map(f => 'tests/' + f),
      'tools/preview.spec.js',
    ]; // the tests too: one hid its own step
  for (const f of files) {
    if (!f.endsWith('.js') || f === 'js/three.min.js' || f === 'js/qrcode.js') continue;
    read(f)
      .split('\n')
      .forEach((l, n) => {
        const t = l.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
        for (const m of l.matchAll(/(?<![:'"`/])\/\/[ \t]/g)) {
          const tail = l.slice(m.index + m[0].length);
          if (
            /;\s*(const |let |if \(|for \(|this\.|return |[A-Za-z_.]+\([^)]*\);)/.test(tail) ||
            /(\b(if|for|while) \(|[A-Za-z_\]\)] [-+*\/]?= ).*;\s*$/.test(tail) ||
            /\b(await )?[A-Za-z_$][\w$.]*\(.*\)\s*;\s*$/.test(tail) ||
            /\b(continue|break)\s*;/.test(tail) ||
            /\b(const|let) [A-Za-z_$][\w$]* = /.test(tail)
          ) {
            bad.push(`${f}:${n + 1}`);
            break;
          }
        }
      });
  }
  expect(bad).toEqual([]);
});

/* the code is formatted by Prettier (the user, 2026-12-14: a comment put in the middle of a dense line hid code again and again):
   tools/format.ps1 puts a file right; the vendored and generated ones are in .prettierignore */
test('every script is formatted as tools/format.ps1 leaves it', async () => {
  const prettier = require('prettier'),
    dirs = ['js', 'tests', 'tests/support', 'tools'],
    files = [
      ...dirs.flatMap(d => fs.readdirSync(path.join(root, d)).map(f => d + '/' + f)),
      'sw.js',
      'playwright.config.js',
    ],
    bad = [];
  for (const f of files.filter(f => f.endsWith('.js'))) {
    const file = path.join(root, f);
    if ((await prettier.getFileInfo(file, { ignorePath: path.join(root, '.prettierignore') })).ignored) continue;
    const options = await prettier.resolveConfig(file);
    if (!(await prettier.check(read(f), { ...options, filepath: file }))) bad.push(f);
  }
  expect(bad, 'run tools/format.ps1').toEqual([]);
});
