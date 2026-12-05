// Repository consistency: the cache-buster, the script order documented in CLAUDE.md, the vendored three.js
const fs = require('fs'), path = require('path');
const { test, expect } = require('@playwright/test');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('every script and stylesheet carries the same cache-buster, the one CLAUDE.md names', () => {
  const vs = ['index.html', 'tracks.html', 'models.html'].flatMap(f => [...read(f).matchAll(/(?:src|href)="[^"]+\?v=(\d+)"/g)].map(m => m[1]));
  expect(vs.length).toBeGreaterThan(5); expect(new Set(vs).size, 'one version on all tags').toBe(1); expect(read('CLAUDE.md')).toContain('Current: `v=' + vs[0] + '`');
});
test('CLAUDE.md lists the scripts in the order index.html loads them', () => {
  const order = [...read('index.html').matchAll(/src="js\/([\w-]+)\.js/g)].map(m => m[1]).filter(n => n !== 'three.min'); expect(read('CLAUDE.md')).toContain('`' + order.join(' → ') + '`');
});
test('the vendored three.js is the version in package.json', () => { expect(read('js/three.min.js').slice(0, 200)).toContain('(' + JSON.parse(read('package.json')).devDependencies.three + ')'); });
/* Lines here are long, with many statements; a `// note` put in the middle of one hides the rest of it from the interpreter,
   and nothing fails until that code is missed (it happened five times in two days). */
/* The second pattern: a comment that ends in a statement (race.js had `… if (c.wait > 0) c.wait -= dt;` behind one from its first day). */
test('no statement is hidden behind a line comment', () => {
  const bad = []; for (const f of fs.readdirSync(path.join(__dirname, '..', 'js'))) { if (!f.endsWith('.js') || f === 'three.min.js') continue;
    read('js/' + f).split('\n').forEach((l, n) => { const t = l.trim(); if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return; for (const m of l.matchAll(/(?<![:'"`/])\/\/[ \t]/g)) { const tail = l.slice(m.index + m[0].length); if (/;\s*(const |let |if \(|for \(|this\.|return |[A-Za-z_.]+\([^)]*\);)/.test(tail) || /((if|for|while) \(|[A-Za-z_\]\)] [-+*\/]?= ).*;\s*$/.test(tail)) { bad.push(`${f}:${n + 1}`); break; } } }); }
  expect(bad).toEqual([]);
});
