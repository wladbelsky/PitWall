const { test, expect } = require('./support/harness');
/* the welcome (js/hello.js; the user, 2026-12-06): once; in Wallpaper Engine a question first, each answer saying what to set, DONE to the
   welcome; in a browser the welcome alone. What it names are the wallpaper's own properties and choices */
const shown = wp =>
  wp.run(() => {
    const e = document.getElementById('hello');
    return !!e && !e.hidden;
  });

test('in a browser the welcome comes once: what the game is; LET’S GO closes it for good', async ({ wp }) => {
  await wp.boot({ we: false, query: '?cam=over&hour=12&hello' });
  await wp.sim(3);
  expect(
    await wp.run(() => {
      const e = document.getElementById('hello');
      return [
        !e.hidden,
        e.querySelector('.t').textContent,
        !!e.querySelector('.pick'),
        e.textContent.includes('goes on without you'),
        e.textContent.includes('the gear at the top right'),
      ];
    })
  ).toEqual([true, 'WELCOME TO THE PIT WALL', false, true, true]);
  await wp.run(() => document.querySelector('#hello [data-h=go]').click());
  expect(await wp.run(() => [document.getElementById('hello').hidden, localStorage.getItem('pw.hello')])).toEqual([
    true,
    '1',
  ]);
  await wp.boot({ we: false, query: '?cam=over&hour=12&hello' });
  await wp.sim(3);
  expect(await shown(wp), 'not again').toBe(false);
});

test('in Wallpaper Engine a question comes first; each answer says what to set; DONE leads to the welcome', async ({
  wp,
}) => {
  await wp.boot({ query: '?cam=over&hour=12&hello' });
  await wp.sim(3);
  expect(
    await wp.run(() => [
      document.querySelector('#hello .t').textContent,
      document.querySelectorAll('#hello .pick button').length,
    ])
  ).toEqual(['WHAT DO YOU WANT FROM THIS WALLPAPER?', 3]);
  for (const [k, want] of [
    ['play', 'Off (team waits)'],
    ['mid', 'Races & sponsors'],
    ['watch', 'Runs everything'],
  ]) {
    const t = await wp.run(k => {
      document.querySelector(`#hello [data-h=${k}]`).click();
      const t = document.getElementById('hello').textContent;
      document.querySelector('#hello [data-h=ask]').click();
      return t;
    }, k);
    expect(t, k).toContain(want);
  }
  // every row names a property as Wallpaper Engine shows it, and a choice of "Team manager" as it is
  const bad = await wp.run(() => {
    const P = Object.values(WE_PROPERTIES),
      out = [];
    for (const C of Object.values(HELLO.CHOICE))
      for (const [k, v] of C.rows) {
        const p = P.find(q => q.text && q.text.startsWith(k));
        if (!p) out.push(k);
        else if (k === 'Team manager' && !p.options.some(o => o.label === v)) out.push(v);
      }
    return out;
  });
  expect(bad).toEqual([]);
  await wp.run(() => {
    document.querySelector('#hello [data-h=watch]').click();
    document.querySelector('#hello [data-h=done]').click();
  });
  expect(
    await wp.run(() => [
      document.querySelector('#hello .t').textContent,
      document.getElementById('hello').textContent.includes('properties in Wallpaper Engine'),
    ])
  ).toEqual(['WELCOME TO THE PIT WALL', true]);
  await wp.run(() => document.querySelector('#hello [data-h=go]').click());
  expect(await shown(wp)).toBe(false);
});

test('without ?hello the tests never see it', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  await wp.sim(3);
  expect(await shown(wp)).toBe(false);
});

test('in Wallpaper Engine, untouched, it goes by itself for good (the mouse may never reach a wallpaper)', async ({
  wp,
}) => {
  await wp.boot({ query: '?cam=over&hour=12&hello' });
  await wp.run(() => {
    HELLO.IDLE = 2;
  });
  await wp.sim(3);
  expect(await shown(wp)).toBe(true);
  await wp.sim(2.5);
  expect(await wp.run(() => [document.getElementById('hello').hidden, localStorage.getItem('pw.hello')])).toEqual([
    true,
    '1',
  ]);
});
