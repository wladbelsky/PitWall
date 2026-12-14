const { test, expect } = require('./support/harness');
/* the marshals (the user, before the release): what each one shows follows the race — a local yellow waved at the post before an incident and
   held still at the one before that, both marshals of every post under a full-course yellow, yellow and the SC board under the safety car,
   blue at the post ahead of a car about to be lapped, green after a restart, the chequered flag at the line; the posts' panels say the same */
test('the marshals and the posts’ panels show what the race asks: yellow, the safety car, blue, green, the chequered flag', async ({
  wp,
}) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=7&mins=12&cam=over&hud=0&q=low&start=standing' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      P = MARSH.posts,
      out = {},
      dt = 0.05,
      run = sec => {
        for (let t = 0; t < sec; t += dt) step(dt);
      },
      held = sec => {
        for (let t = 0; t < sec; t += dt) {
          R.t += dt;
          MARSH.update(dt);
        }
      },
      shows = m => m.tp + '/' + m.tk,
      lit = i => {
        const A = MARSH.lamp.geometry.attributes.lit;
        return [A.getX(i) > 0.5 ? 'y' : A.getZ(i) > 0.5 ? 'b' : A.getY(i) > 0.3 ? 'g' : '-', A.getW(i)].join('');
      };
    const Mq = P.filter(q => q.m),
      Lq = P.filter(q => q.lamp >= 0),
      pair = () => [...new Set(Mq.map(q => shows(q.m[0]) + ' ' + shows(q.m[1])))],
      lamps = () => [...new Set(Lq.map(q => lit(q.lamp)))];
    out.posts = P.length;
    out.line = !!MARSH.line;
    out.drawn =
      MARSH.mesh.count === Mq.length * 2 + 1 &&
      MARSH.lamp.count === Lq.length &&
      P.every(q => !!q.m === (q.p.kind !== 2) && q.lamp >= 0 === (q.p.kind !== 1));
    const K = RACE.K;
    RACE.K = { slip: 0, spin: 0, hit: 0 };
    run(60);
    RACE.K = K;
    R.deb.length = 0; // a first minute with nobody's mistake and nothing left on the road (a spin there, a part off a touch, brought yellows of their own: 2026-12-09)
    out.calm = P.every(q => !q.y && !q.bl && !q.gr) && pair().join() === '0/0 0/0' && MARSH.line.tp === 0;
    // from here the race is held still and only its clock runs (`held`): the flags as the race asks, not what a field crashing into a car parked
    // for the test makes of it. A car stopped on the road: the post before it waves, the one before that holds the flag still
    const c = R.cars.find(q => q.mode === 'race');
    c.mode = 'out';
    c.v = 0;
    held(0.6);
    const W = P.map((q, i) => (q.y === 1 ? i : -1)).filter(i => i >= 0),
      H = P.map((q, i) => (q.y === 2 ? i : -1)).filter(i => i >= 0),
      k = W[0];
    out.spin = [
      W.length,
      H.length,
      H[0] === (k - 1 + P.length) % P.length,
      (((c.s - P[k].s) % T.L) + T.L) % T.L < 500,
      P.filter(q => q.m && q.y).every(q => shows(q.m[0]) === q.y + '/1'),
      P.filter(q => q.lamp >= 0 && q.y).every(q => lit(q.lamp) === 'y1'),
    ];
    // the safety car: every post, yellow and the board; at the line the board
    c.mode = 'gone';
    R.flag = 'sc';
    held(0.5);
    out.sc = pair();
    out.scLine = shows(MARSH.line);
    out.scLamp = lamps();
    held(1.5);
    out.raised = Mq.every(q => q.m[1].b > 0.9 && q.m[1].p === 3);
    // a full-course yellow: both wave
    R.flag = 'fcy';
    held(0.5);
    out.fcy = pair();
    // green again: every post green for a few seconds, then nothing
    R.flag = 'green';
    held(0.5);
    out.green = pair();
    out.greenLamp = lamps();
    held(MARSH.GREEN + 1);
    out.after = pair();
    // blue: a car about to be lapped (RACE sets c.blue as it makes room); the second marshal of the post ahead of it
    const b = R.cars.find(q => q.mode === 'race');
    b.blue = R.t;
    MARSH.think(R);
    const kb = MARSH.after(b.s),
      Q = P[kb];
    out.blue = kb < 0 ? ['none'] : [Q.bl, Q.m ? shows(Q.m[1]) : '1/2', Q.lamp >= 0 ? lit(Q.lamp) : 'b0'];
    // the chequered flag at the line, the race run on to it
    for (let i = 0; i < 40000 && R.flag !== 'end'; i++) RACE.step(R);
    run(0.5);
    out.end = shows(MARSH.line);
    return out;
  });
  expect(errs).toEqual([]);
  expect(r.posts).toBeGreaterThan(8);
  expect([r.line, r.drawn, r.calm], JSON.stringify(r)).toEqual([true, true, true]);
  expect(r.spin).toEqual([1, 1, true, true, true, true]); // one post waves, the one before it holds, the car is past the first; marshals and panels show it
  expect([r.sc, r.scLine, r.scLamp, r.raised]).toEqual([['1/1 3/0'], '3/0', ['y1'], true]);
  expect(r.fcy).toEqual(['1/1 1/1']);
  expect([r.green, r.greenLamp, r.after]).toEqual([['1/3 0/0'], ['g0'], ['0/0 0/0']]);
  expect(r.blue).toEqual([true, '1/2', 'b0']);
  expect(r.end).toBe('1/4');
});
