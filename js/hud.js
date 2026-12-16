'use strict';
/* ===== The HUD: what a television graphic of the race shows, over the picture =====
   DOM over the canvas: the race's clock and flag on top, the order on the left, the mini-map, the pit wall's radio and the player's two
   cars on the right; the result when a race ends, and what happened while the wallpaper was off. Rewritten four times a second by changing
   only what differs (`morph`, from Motherbase: a rewritten button blinks under the pointer). Clicks by data-act; no keyboard, no scrolling.
   ?hud=0 hides it (the review sheets do).                                                                                                  */
const RADIO_SHOW = 12,
  RADIO_FADE = 18; // s a radio message stands, s it takes to fade away
const AWAY_MIN = 600; // s: "while you were away" only after ten minutes or more (the user: a glance away and back is not "away")
const HUD = {
  on: QS.get('hud') !== '0',
  el: null,
  t: 0,
  mt: 0,
  R: null,
  lastT: 0,
  st: new Map(),
  fb: -1,
  seen: new WeakSet(),
  radio: [],
  pend: [],
  prev: new Map(),
  arrow: new Map(),
  mine: new Map(),
  quiet: new Map(),
  said: new Map(),
  res: null,
  resT: 0,
  away: null,
  awayT: 0,
  best: 0,
  kind: '',
  bit: 20,
  col: null,
  mapC: null,
  five: false,
  TC: { S: '#ef4a3c', M: '#f4c534', H: '#eceef0', W: '#3d93ee' },
  TN: { S: 'soft', M: 'medium', H: 'hard', W: 'wet' },
  WX: {
    clear: 'CLEAR',
    fair: 'FAIR',
    overcast: 'OVERCAST',
    rain: 'RAIN',
    storm: 'STORM',
    fog: 'FOG',
    drying: 'DRYING',
  },
  WHY: {
    fuel: 'fuel',
    tyres: 'tyres',
    weather: 'the weather',
    repair: 'repairs',
    driver: 'driver change',
    rule: 'the mandatory stop',
    cheap: 'a free stop under the yellow',
  },
  // why a stop, said (the user, 2026-12-10: 'a cheap stop under yellow' read oddly): a stop the yellow makes cheap is a free one, behind the safety car or
  // under the yellow; the car's panel the short way
  why(R, c, short) {
    const sc = R.flag === 'sc' || R.flag === 'in';
    return c.call.why
      .map(w =>
        w !== 'cheap'
          ? this.WHY[w]
          : short
            ? sc
              ? 'stop under the SC'
              : 'stop under yellow'
            : sc
              ? 'a free stop behind the safety car'
              : this.WHY.cheap
      )
      .join(', ');
  },
  PART: ['front bumper', 'rear bumper', 'rear wing'],
  /* the pit wall's lines, each in several ways (the user: the radio read like a log, always the same) — race control keeps its one.
     {d} the driver it talks to (the first name, as on a real radio, and the car's number: HUD.name), {n} that car, {o} another car, {m} our other car, {p} the place, {from} where it started (at the flag), {k} places won or lost,
     {why} what a stop is for, {w} what a stop did (with its dash, or nothing), {t} a lap time, {part}, {rival} the rival team, {cars} its cars */
  LINES: {
    rival: [
      'The ones to beat today: {rival}, {cars}',
      '{rival} are here with {cars} — they are the ones to beat',
      'Keep an eye on {rival} today: {cars}',
      'Our rivals today: {rival}, {cars}. Let us finish ahead of them',
    ],
    out: [
      '{d}, we are out. Bring it home safely.',
      'That is it for us today, {d}. Park it somewhere safe',
      'We are out, {d}. Sorry — get it off the track carefully',
      'That is the end of our day. Take it easy, {d}',
    ],
    esc: [
      '{d}, straight on there — come back in carefully',
      'Missed the chicane, {d}. Through the escape road and rejoin safely',
      '{d}, you went straight on. Easy back onto the track',
      'Too late on the brakes, {d}. Escape road, then back in',
    ],
    hit: [
      '{d}, you hit the barrier — check the car',
      '{d}, big hit there. Tell us what the car feels like',
      'Ouch. {d}, are you OK? Talk to us about the car',
      '{d}, we saw that. Check the steering and the aero',
    ],
    touch: [
      'Contact with {o}, careful',
      '{d}, you touched {o} — easy',
      'Careful with {o}, {d}, we need the car in one piece',
      '{d}, that was close with {o}. Give that car room',
    ],
    mates: [
      '{d}, that was {m} — our own car! Give each other room',
      'Easy, you two! Contact between our cars',
      'Our cars touched — {n} and {m}, no more of that please',
      '{d}, that is your team mate. Leave each other room',
    ],
    pass: [
      'Good move on {o} — {p}',
      'Nicely done, {d}! Past {o}, {p}',
      '{d}, great pass on {o}. You are {p}',
      'That is {o} done — {p} now, keep pushing',
      'Clean pass, {d}. {p}',
    ],
    /* our engineer's gamble on the weather (SIM.bet): as it is made, by its kind (a stop: in the box; staying out: as the field goes in), and as it pays or not */
    ourslicks: [
      'Slicks on, {d} — early, yes. The track is still wet, take care',
      'We fit slicks now, {d}. A gamble — make it work',
      'Slicks it is, {d}. Early — we think it pays',
    ],
    ourstay: [
      'Stay out on slicks, {d}. We think this rain passes',
      '{d}, no wets — we stay out, it will not last',
      'Hold on, {d}. Stay out on slicks and keep it on the road',
    ],
    ourwets: [
      'Stay on the wets, {d}. The rain is coming back',
      '{d}, we keep the wets on — trust us',
      'No slicks yet, {d}. More rain is on its way',
    ],
    ourearly: [
      'Wets on, {d} — this rain will last',
      'Rain tyres on now, {d}. Early, but it is going to pour',
      'Wets fitted, {d}. Early — it will be worth it',
    ],
    ourWon: [
      'That call paid off, {d}! {p}',
      'The gamble worked — {p}, {d}. Brilliant',
      'Told you, {d}! The tyre call gained us places: {p}',
    ],
    ourLost: [
      'That call did not work, {d}. Sorry — {p}',
      'The gamble cost us, {d}. {p} — we go again',
      'Our tyre call was wrong, {d}. My fault. {p}',
    ],
    rivalBet: [
      '{rival} are gambling on tyres. We stick to our plan',
      'A gamble from {rival} — we will see if it works',
      '{rival} roll the dice on tyres. Our call stands',
      'Watch {rival}: they have gone their own way on tyres',
    ],
    rivalWon: [
      '{rival} got that one right — they have gained on it',
      'That gamble paid off for {rival}. We get them back on the road',
      'Their call worked: {rival} are up the order now',
      '{rival} won that bet. Head down — plenty of race left',
    ],
    rivalLost: [
      '{rival} got that wrong — good for us',
      'That gamble cost {rival}. Keep pushing',
      'Their call did not work: {rival} are down the order',
      '{rival} lost out on tyres. Let us make the most of it',
    ],
    beatRival: [
      'That is {rival} behind us now — {p}',
      'Past {rival}! {p}, {d}',
      '{d}, you have got {rival} — {p}. Keep them behind',
      '{rival} behind you, {d}. {p}, well done',
    ],
    passed: [
      '{o} is through, {p} now',
      '{d}, {o} got by — {p}. Stay with them',
      'Lost one to {o}, {p}. Head down, {d}',
      '{o} is past, {d}. {p} — let us get it back',
    ],
    swap: [
      '{n} and {m} swap places — {n} now {p}',
      'Our cars change places: {n} ahead, {p}',
      '{n} gets by {m} for {p}. Clean racing, both of you',
      'Easy, you two — {n} through on {m}, {p}. Bring both cars home',
    ],
    box: [
      '{d}, box this lap — {why}',
      'Box, box, {d} — {why}',
      '{d}, pit this lap for {why}',
      'We want you in this lap, {d} — {why}',
    ],
    /* at the flag, by the place against the start (the user, 2026-12-08): a win the loudest, a podium, places won, the place kept, places lost */
    /* where the start is said, only when it was further back (the user, 2026-12-13: "P2 from P2 — superb") */
    win: [
      '{d}, YOU WON IT! P1! Unbelievable — the whole garage is going mad!',
      'WINNERS! We are the winners, {d}! What a drive, what a drive!',
      'P1, {d}! P1! {From} to the top step — get in there!',
      'YES! YES! {d}, you have won it! Massive job — thank you, thank you!',
      'That is the win, {d}! Everybody on the pit wall is jumping — bring it home, champion!',
    ],
    podium: [
      '{p}, {d}! A podium — fantastic job!',
      'Podium! {p}, {d}. Brilliant drive, well done!',
      'That is a podium, {d}! {p} — the team is proud of you',
      '{d}, {p} — on the podium! Great work, enjoy that one',
      'On the podium, {d}! {p}{up} — superb',
    ],
    gained: [
      '{p}, {d} — {k} up on the start. Good job',
      'Good drive, {d}: {p}, {from}. Well done',
      'Nice work, {d}. {p}, {k} better than we started',
      '{d}, {p}. {k} gained — solid race, thank you',
      'Well driven, {d}! {p} at the flag, {k} up',
    ],
    held: [
      '{p}, {d}. Where we started — a clean, solid race',
      'That is {p}, {d}. We kept our place — good, tidy job',
      '{p} at the flag, {d}. No mistakes, we will take it',
      'We hold {p}, {d}. Steady drive — thank you',
    ],
    lost: [
      '{p}, {d}. Not our day — it happens. We go again next time',
      'That is {p}, {d}. A tough one, but that is racing. Bring it in',
      '{d}, {p}. Not what we wanted, but the car is home. We will look at it together',
      '{p} at the flag. Head up, {d} — we will be back stronger',
      'A hard race, {d}. {p} — these things happen. Thanks for bringing it home',
    ],
    stop: ['{n} stop done{w}', 'Good stop! {n} is on its way{w}', '{n} out of the box{w}', 'Clean stop for {n}{w}'],
    best: [
      '{d}, personal best {t}',
      '{t}, {d} — your best lap yet',
      'Great lap, {d}: {t}',
      'That is a personal best, {d} — {t}',
    ],
    part: [
      '{n} has lost the {part}',
      '{d}, you have lost the {part}',
      'The {part} is gone on {n} — we will look at it',
      '{d}, the {part} is off. Drive around it',
    ],
    rain: [
      'Rain on the circuit — wets when you need them',
      'It is starting to rain. Call it when you want wets',
      'Rain is here — tell us when you want wet tyres',
    ],
    storm: [
      'It is getting heavier',
      'Heavier rain now — keep it on the track',
      'The rain is getting worse, stay sharp',
    ],
    drying: ['The track is drying', 'A dry line is coming', 'It is drying out — slicks soon'],
    fog: ['Fog is coming in', 'Fog rolling in — less to see out there', 'Watch out, fog is coming in'],
    dry: [
      'The rain has stopped',
      'No more rain — it should dry from here',
      'Rain has stopped. It will come back to you',
    ],
  },
  /* one of a line's ways, not the one just said; {x} filled from v */
  line(key, v = {}) {
    const L = this.LINES[key],
      last = this.said.get(key);
    let k = Math.floor(Math.random() * L.length);
    if (L.length > 1 && k === last) k = (k + 1 + Math.floor(Math.random() * (L.length - 1))) % L.length;
    this.said.set(key, k);
    return L[k].replace(/\{(\w+)\}/g, (_, x) => (v[x] === undefined ? '' : v[x]));
  },
  /* the pit wall at the flag: the place against where the car started (`c.i` is its place on the grid) */
  flagged(c, d) {
    const p = c.pos,
      g = c.i + 1,
      k = Math.abs(g - p);
    return this.line(p === 1 ? 'win' : p <= 3 ? 'podium' : p < g ? 'gained' : p === g ? 'held' : 'lost', {
      d,
      p: 'P' + p,
      from: g === 1 ? 'from pole' : 'from P' + g,
      From: g === 1 ? 'From pole' : 'From P' + g,
      up: p < g ? ' from P' + g : '',
      k: k + (k === 1 ? ' place' : ' places'),
    });
  },
  name(c) {
    return this.who(c, true).split(' ')[0] + ' (#' + c.no + ')';
  }, // a driver as the pit wall calls them: the first name, the car's number with it (the user)

  build() {
    const e = (this.el = document.createElement('div'));
    e.id = 'hud';
    e.innerHTML =
      '<div class="top"></div><div class="ban"></div><div class="tower"></div><canvas class="map"></canvas><div class="side"><div class="radio"></div><div class="tele" hidden><i></i><b class="num"></b><b class="g"></b><span class="rpm"><u></u></span><span class="kmh"><b></b>KM/H</span></div><div class="mine"></div></div><div class="pop"></div><div class="lights" hidden>' +
      '<i><b></b><b></b></i>'.repeat(5) +
      '</div>';
    document.body.appendChild(e);
    this.q = s => e.querySelector(s);
    this.mapC = this.q('.map');
    this.fit();
    addEventListener('resize', () => this.fit());
    e.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'close') {
        this.res = this.away = null;
        this.draw(ACTION.R);
      }
      if (b.dataset.act === 'home') GAME.home();
      if (b.dataset.act === 'pad') GAME.paddock();
    });
  },
  /* The HUD is laid out for a screen a thousand pixels wide or more. A telephone (narrower than 700 px, or lower than 480) has a layout of
     its own at full size (body.phone in style.css; .flat held sideways): drawn smaller as the browser's "desktop site" would, it was too
     small to read (the user; before that, laid out for a wide screen, everything lay on top of everything). The order shows six cars there.
     A desktop's window that is narrow or low draws all of it smaller (zoom) — by the width, and by the height too (the order and the map
     need 620 px one over the other); and where the top bar has no room in the middle it stands over the order. */
  layout() {
    const w = innerWidth,
      h = innerHeight,
      ph = w < 700 || h < 480;
    document.body.classList.toggle('phone', ph);
    document.body.classList.toggle('flat', ph && w > h);
    return ph;
  },
  fit() {
    this.lap = null;
    if (this.layout()) {
      this.el.style.zoom = 1;
      this.el.classList.remove('narrow');
      this.top = 6;
      return;
    }
    // narrow: the top bar (up to ~660 px with the weather) has no room in the middle clear of the order (14 + 322 px) on both sides
    const zh = Math.min(1, (innerHeight - CFG.tb) / 620),
      narrow = innerWidth / zh < 1360,
      z = narrow ? Math.min(zh, innerWidth / 660) : zh;
    this.el.style.zoom = z;
    this.el.classList.toggle('narrow', narrow);
    this.top = 10;
  },
  hue(c) {
    if (c.sc) return '#ff9a1a';
    if (!this.col) this.col = ACTION.hue.map(h => '#' + new THREE.Color().fromArray(h).getHexString());
    return this.col[c.i] || '#888';
  },
  tm(s, d = 0) {
    s = Math.max(0, s);
    const h = Math.floor(s / 3600),
      m = Math.floor(s / 60) % 60,
      x = s % 60,
      ss = d ? x.toFixed(d).padStart(3 + d, '0') : String(Math.floor(x)).padStart(2, '0');
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + ss;
  },
  live: c => c.mode !== 'gone' && c.mode !== 'out',
  /* a car's team: its three letters, its name (the career; a free race has no teams) */
  team(c) {
    const t = GAME.team;
    return t && t.world && c.tid >= 0 ? WORLD.team(t, c.tid) : null;
  },
  tag(c) {
    const q = this.team(c);
    return q ? q.tag : '';
  },
  /* the driver at the wheel by the surname (the user: in the order beside the team), and its three letters on a telephone */
  sur(c) {
    const n = this.who(c, true) || '',
      p = n.split(' ');
    return (p.length > 1 ? p.slice(1).join(' ') : n).toUpperCase();
  },
  /* a surname as the order and the result show it: in full, and its three letters for a telephone. Rows keep the plain name (they are
     saved, and a save's strings lose < > when it is imported); markup from v80 is left out */
  drv(s) {
    return !s || /[<>/=]/.test(s) ? '' : `<span class="dvr">${s}</span><span class="dv3">${s.slice(0, 3)}</span>`;
  },
  /* a driver's name; one with none (a free race's field) is given one by the car's number, the same every time it is asked */
  who(c, plain) {
    const d = c.dv && c.dv[c.dr],
      n = (d && d.n) || this.anon(c);
    return plain ? n : n.toUpperCase();
  },
  anon(c) {
    const k = c.no * 31 + c.dr,
      m = this.names || (this.names = new Map());
    if (!m.has(k)) m.set(k, PEOPLE.name(mulberry32(c.no * 7919 + c.dr * 131 + 17)));
    return m.get(k);
  },

  update(dt) {
    if (!this.on) return;
    const R = ACTION.R;
    if (!R) return;
    if (!this.el) this.build();
    const show = CFG.hud && !PADDOCK.on;
    if (show !== this.shown) {
      this.shown = show;
      this.el.style.display = show ? '' : 'none';
    }
    if (!CFG.hud) return;
    const fresh = R !== this.R,
      jump = Math.abs(R.t - this.lastT) > 1.5;
    this.lastT = R.t;
    if (fresh || jump) {
      this.st.clear();
      this.fb = -1;
      this.prev.clear();
      this.arrow.clear();
      this.events(R, true);
      this.watch(R, true);
    }
    if (fresh) {
      this.rival = GAME.team && GAME.team.world ? WORLD.rival(GAME.team) : null;
      this.banner = null;
      this.R = R;
      this.prev.clear();
      this.arrow.clear();
      this.best = 0;
      this.kind = R.w.kind;
      this.five = false;
      this.radio = [];
    }
    this.lamps(R);
    this.tele();
    this.stamp(R);
    if ((this.mt -= dt) <= 0) {
      this.mt = 1 / 12;
      this.map(R);
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    this.events(R);
    this.watch(R);
    this.draw(R);
  },

  /* the start lights (the user), every frame — they go out as the cars move off: a standing start lights them one a second as the gantry's
     (`R.lights`), all out at the start and a second dark after it; a rolling start shows them green at the green */
  lamps(R) {
    const t = R.t - R.go,
      st = R.rolling
        ? R.flag !== 'grid' && t >= 0 && t < 2.5
          ? 'g'
          : ''
        : R.flag === 'grid'
          ? t > -8.5
            ? 'r' + (R.lights || 0)
            : ''
          : t >= 0 && t < 1.2
            ? 'r0'
            : '';
    if (st === this.lit) return;
    this.lit = st;
    const e = this.q('.lights'),
      n = st === 'g' ? 5 : st ? +st[1] : 0;
    e.hidden = !st;
    e.classList.toggle('go', st === 'g');
    e.querySelectorAll('i').forEach((c, k) => c.classList.toggle('on', k < n));
  },
  /* the gear, the revs and the speed of our car behind which the camera rides (the user, 2026-12-09): a strip over our cars, every frame, the revs'
     bar green, then amber, red by the limit; written only where it changed */
  // the revs' bar by a transform, in whole per cent: no layout of the HUD every frame (the review, 2026-12-10)
  tele() {
    const S = CAMS.shot,
      v = CFG.cam === 'car' && S && S.k === 'own' ? S.v : null,
      c = v && v.c,
      on = !!(c && c.mine && v.gear !== undefined && c.mode !== 'out' && c.mode !== 'gone'),
      e = this.q('.tele');
    if (e.hidden === on) e.hidden = !on;
    if (!on) return;
    const T =
        this.tl ||
        (this.tl = {
          no: e.querySelector('.num'),
          g: e.querySelector('.g'),
          u: e.querySelector('.rpm u'),
          k: e.querySelector('.kmh b'),
          i: e.querySelector('i'),
        }),
      w = Math.round(Math.min(1, v.rpm) * 100),
      col = v.rpm > 0.9 ? 'rev3' : v.rpm > 0.72 ? 'rev2' : '',
      kmh = String(Math.round(c.v * 3.6)),
      g = v.gear ? String(v.gear) : 'N',
      no = '#' + c.no;
    if (T.no.textContent !== no) {
      T.no.textContent = no;
      T.i.style.background = this.hue(c);
    }
    if (T.g.textContent !== g) T.g.textContent = g;
    if (T.k.textContent !== kmh) T.k.textContent = kmh;
    if (T.w !== w) {
      T.w = w;
      T.u.style.transform = 'scaleX(' + w / 100 + ')';
    }
    if (T.col !== col) {
      T.col = col;
      T.u.className = col;
    }
  },
  /* ---- gaps in seconds: when the leader passed each 20 m, the others are timed against it ---- */
  stamp(R) {
    const f = R.first;
    if (!f || f.p < 0) return;
    const nb = Math.floor(f.p / this.bit);
    for (let b = Math.max(this.fb + 1, nb - 4); b <= nb; b++) if (!this.st.has(b)) this.st.set(b, R.t);
    this.fb = Math.max(this.fb, nb);
    if (this.st.size > 4000) {
      let lo = 1e12;
      for (const c of R.cars) if (this.live(c)) lo = Math.min(lo, c.p);
      lo = Math.floor(lo / this.bit) - 2;
      for (const k of this.st.keys()) {
        if (k >= lo) break;
        this.st.delete(k);
      }
    }
  },
  /* everybody's gap at once, in the order: a car not timed yet (after time away) is timed from the car ahead; never less than it */
  gaps(R) {
    const G = this.G || (this.G = new Map()),
      v = R.T.L / R.T.lap;
    G.clear();
    let pg = 0,
      pp = null;
    for (const c of R.rank || R.cars) {
      let g = this.gap(R, c);
      if (g === null) g = pp ? pg + Math.max(0, pp.p - c.p) / v : 0;
      if (this.live(c) && pp) g = Math.max(g, pg);
      G.set(c.i, g);
      if (this.live(c)) {
        pg = g;
        pp = c;
      }
    }
  },
  gap(R, c) {
    const f = R.first;
    if (!f || c === f) return 0;
    if (c.done && f.done) return c.endT - f.endT;
    const x = Math.max(0, c.p) / this.bit,
      b = Math.floor(x),
      a = this.st.get(b),
      n = this.st.get(b + 1);
    if (a !== undefined)
      return R.t - (n !== undefined ? a + (n - a) * (x - b) : a + ((x - b) * this.bit) / Math.max(10, f.v));
    return null;
  },
  /* the gap to the leader; laps down as "+2 LAPS", on a telephone "+2L" (the user: the word ran onto a second line over the rows below) */
  behind(R, c) {
    const f = R.first,
      L = R.T.L;
    if (!f || c === f) return 'LEADER';
    const n = Math.floor((f.p - c.p) / L);
    return R.flag === 'grid'
      ? ''
      : n >= 1
        ? '+' + n + `<span class="lw">${n > 1 ? ' LAPS' : ' LAP'}</span><span class="l1">L</span>`
        : '+' + (this.G.get(c.i) || 0).toFixed(1);
  },

  /* ---- the radio: race control for everybody, the pit wall for the player's cars ---- */
  /* a pass that held: our cars changing places (team mates, not a rival beaten: the user), the rival beaten, one of ours past a car or passed */
  passTalk(R, a, b) {
    const n = c => '#' + c.no;
    if (a.mine && b.mine) {
      if (!this.hush('swap', R, 10)) this.say(R, 'pw', this.line('swap', { n: n(a), m: n(b), p: 'P' + a.pos }), a);
    } else if (a.mine && this.rival && b.tid === this.rival.id && !this.hush('rival' + a.i, R, 20))
      this.say(R, 'pw', this.line('beatRival', { d: this.name(a), rival: this.rival.name, p: 'P' + a.pos }), a);
    else if (a.mine && !this.hush('pass' + a.i, R, 6))
      this.say(R, 'pw', this.line('pass', { d: this.name(a), o: n(b), p: 'P' + a.pos }), a);
    else if (b.mine && !this.hush('pass' + b.i, R, 6))
      this.say(R, 'pw', this.line('passed', { d: this.name(b), o: n(a), p: 'P' + b.pos }), b);
  },
  say(R, who, text, c) {
    this.radio.push({ t: R.t, who, text, col: c ? this.hue(c) : null });
    if (this.radio.length > 5) this.radio.shift();
  },
  hushed(key, R, s) {
    const t = this.quiet.get(key);
    return t !== undefined && R.t - t < s && R.t >= t;
  },
  hush(key, R, s) {
    if (this.hushed(key, R, s)) return true;
    this.quiet.set(key, R.t);
    return false;
  },
  events(R, skip) {
    if (R.mo)
      for (const m of R.mo.list) {
        if (this.seen.has(m)) continue;
        this.seen.add(m);
        if (skip) continue;
        this.say(R, 'mo', m.text);
        this.banner = { text: m.text, until: R.t + 7 };
        const me = m.k.startsWith('bet') && R.cars[m.cars[0]] && R.cars[m.cars[0]].mine ? R.cars[m.cars[0]] : null;
        if (me)
          this.say(
            R,
            'pw',
            this.line(m.k === 'bet' ? 'our' + m.bet : m.k === 'betWon' ? 'ourWon' : 'ourLost', {
              d: this.name(me),
              p: 'P' + me.pos,
            }),
            me
          ); // our own engineer's gamble (the user, 2026-12-09)
        else if (
          this.rival &&
          m.k.startsWith('bet') &&
          m.cars.some(i => R.cars[i] && R.cars[i].tid === this.rival.id) &&
          R.cars.some(c => c.mine && c.mode !== 'out' && c.mode !== 'gone')
        )
          this.say(
            R,
            'pw',
            this.line(m.k === 'bet' ? 'rivalBet' : m.k === 'betWon' ? 'rivalWon' : 'rivalLost', {
              rival: this.rival.name,
            })
          );
      } // the rival's gamble, as our pit wall sees it (the user, 2026-12-08)
    const due = this.pend.filter(p => p.R !== R || R.t >= p.due);
    this.pend = this.pend.filter(p => p.R === R && R.t < p.due);
    for (const p of due) if (p.R === R && !skip && R.t - p.due < 20 && p.a.pos < p.b.pos) this.passTalk(R, p.a, p.b);
    for (const e of R.ev) {
      if (this.seen.has(e)) continue;
      this.seen.add(e);
      if (skip) continue;
      const a = R.all[e.a],
        b = R.all[e.b],
        n = c => '#' + c.no;
      switch (e.k) {
        case 'start':
          this.say(R, 'rc', R.rolling ? 'Green flag — the race is on' : 'Lights out — the race is on');
          if (this.rival && R.cars.some(c => c.tid === this.rival.id))
            this.say(
              R,
              'pw',
              this.line('rival', {
                rival: this.rival.name,
                cars: R.cars
                  .filter(c => c.tid === this.rival.id)
                  .map(n)
                  .join(' and '),
              })
            );
          break;
        case 'fcy':
          this.say(R, 'rc', 'Full course yellow' + (a && !a.sc ? ' — ' + n(a) + ' stopped' : ''));
          break;
        case 'sc':
          this.say(R, 'rc', 'Safety car deployed' + (a && !a.sc ? ' — ' + n(a) + ' in the barrier' : ''));
          break;
        case 'in':
          this.say(R, 'rc', 'Safety car in this lap');
          break;
        case 'green':
          this.say(R, 'rc', 'Green flag — racing resumes');
          break;
        case 'end':
          this.say(R, 'rc', 'Chequered flag — ' + n(a) + ' wins');
          break;
        case 'out':
          if (a.mine) this.say(R, 'pw', this.line('out', { d: this.name(a), n: n(a) }), a);
          else this.say(R, 'rc', n(a) + ' retires');
          break;
        case 'esc':
          if (a.mine) {
            if (!this.hush('esc' + a.i, R, 20)) this.say(R, 'pw', this.line('esc', { d: this.name(a) }), a);
          } else if (a.pos <= 12 && !this.hush('esc', R, 15)) this.say(R, 'rc', n(a) + ' straight on at the chicane');
          break; // the escape road (RACE.esc)
        case 'hit':
          if (a.mine && !this.hush('hit' + a.i, R, 8))
            this.say(R, 'pw', this.line('hit', { d: this.name(a), n: n(a) }), a);
          break;
        case 'touch':
          if (a && b && a.mine && b.mine) {
            if (!this.hushed('touch' + a.i, R, 12) && !this.hushed('touch' + b.i, R, 12)) {
              this.hush('touch' + a.i, R, 12);
              this.hush('touch' + b.i, R, 12);
              this.say(R, 'pw', this.line('mates', { d: this.name(a), n: n(a), m: n(b) }), a);
            }
            break;
          } // our two cars: one line to both, both quiet after it (not one quiet for a line never said)
          for (const [m, o] of [
            [a, b],
            [b, a],
          ])
            if (m && o && m.mine && !this.hush('touch' + m.i, R, 12))
              this.say(R, 'pw', this.line('touch', { d: this.name(m), n: n(m), o: n(o) }), m);
          break;
        /* a pass of ours or on ours is said 5 s on, if it still holds, with the place then (the user, 2026-12-09: "lost one" was said of a place taken
           back at once, and "P18" of a car back in P17); passed and passed back within it, nothing at all */
        case 'pass':
          if (a && b && (a.mine || b.mine)) {
            const k = this.pend.findIndex(p => p.R === R && p.a === b && p.b === a);
            if (k >= 0) this.pend.splice(k, 1);
            else this.pend.push({ R, a, b, due: R.t + 5 });
          }
          break;
      }
    }
  },
  /* what changes in the player's cars, the weather, the fastest lap */
  watch(R, skip) {
    for (const c of R.cars) {
      if (!c.mine) continue;
      const o = this.mine.get(c.i),
        s = { call: c.call, q: c.call || (o && o.q), stops: c.stops, best: c.best, off: c.off & 7, done: c.done };
      this.mine.set(c.i, s);
      if (skip || !o) continue;
      const n = '#' + c.no;
      const d = this.name(c);
      if (c.call && !o.call && !c.call.park && !c.call.show && !c.call.shown)
        this.say(R, 'pw', this.line('box', { d, why: this.why(R, c) }), c);
      /* as it takes the flag: the call to park comes a lap later, 300 m before the pits, when the paddock is up and the HUD hidden (the user heard nothing) */
      const fin = c.done && !o.done;
      if (fin) this.say(R, 'pw', this.flagged(c, d), c);
      if (c.stops > o.stops && o.q) {
        const q = o.q,
          w = [
            q.tyre && this.TN[q.tyre] + 's',
            q.fuel > 1 && Math.round(q.fuel) + ' kg',
            q.swap && this.who(c, true) + ' in',
          ].filter(Boolean);
        this.say(R, 'pw', this.line('stop', { n, w: w.length ? ' — ' + w.join(', ') : '' }), c);
        s.q = null;
      }
      if (!fin && c.best && o.best && c.best < o.best - 0.05 && !this.hush('best' + c.i, R, 40))
        this.say(R, 'pw', this.line('best', { d, t: this.tm(c.best, 1) }), c);
      for (let k = 0; k < 3; k++)
        if ((s.off >> k) & 1 && !((o.off >> k) & 1))
          this.say(R, 'pw', this.line('part', { d, n, part: this.PART[k] }), c);
    }
    if (skip) {
      this.kind = R.w.kind;
      let b = 0;
      for (const c of R.cars) if (c.best && (!b || c.best < b)) b = c.best;
      this.best = b;
      return;
    }
    const k = R.w.kind;
    if (k !== this.kind) {
      const was = this.kind,
        wet = x => x === 'rain' || x === 'storm';
      this.kind = k;
      const t =
        wet(k) && !wet(was)
          ? 'rain'
          : k === 'storm'
            ? 'storm'
            : k === 'drying'
              ? 'drying'
              : k === 'fog'
                ? 'fog'
                : wet(was)
                  ? 'dry'
                  : '';
      if (t) this.say(R, 'pw', this.line(t));
    }
    let fl = null;
    for (const c of R.cars) if (c.best && (!fl || c.best < fl.best)) fl = c;
    if (fl && (!this.best || fl.best < this.best - 0.01)) {
      if (this.best && R.t - R.go > R.T.lap * 3)
        this.say(R, 'rc', 'Fastest lap: #' + fl.no + ' ' + this.tm(fl.best, 1));
      this.best = fl.best;
    }
    const left = R.len - (R.t - R.go);
    if (!this.five && R.flag !== 'grid' && left < 300 && left > 0 && R.len > 900) {
      this.five = true;
      this.say(R, 'rc', 'Five minutes to go');
    }
  },

  /* ---- drawing ---- */
  draw(R) {
    const f = R.first,
      left = R.len - (R.t - R.go),
      fl = R.flag,
      wx = R.w,
      q = this.q;
    const flag =
      fl === 'grid'
        ? ['grid', R.lights ? 'LIGHTS' : 'FORMATION']
        : fl === 'fcy'
          ? ['y', 'FULL COURSE YELLOW']
          : fl === 'sc'
            ? ['y', 'SAFETY CAR']
            : fl === 'in'
              ? ['y', 'SC IN THIS LAP']
              : fl === 'end'
                ? ['end', 'FINISH']
                : left <= 0
                  ? ['w', 'FINAL LAP']
                  : ['g', 'GREEN'];
    this.morph(
      q('.top'),
      `${this.brand(R)}<span class="clock">${fl === 'end' ? 'FINISH' : this.tm(fl === 'grid' ? R.len : left)}</span><span class="lap">LAP ${f ? Math.max(1, f.lap + (f.done ? 0 : 1)) : 1}</span><span class="flag ${flag[0]}">${flag[1]}</span><span class="wx">${this.WX[wx.kind] || wx.kind.toUpperCase()}${R.wet > 0.05 ? ' · TRACK WET ' + Math.round(R.wet * 100) + '%' : ''}</span>`
    );
    this.morph(q('.ban'), this.banner && this.banner.until > R.t ? `<span>${this.banner.text}</span>` : '');
    this.gaps(R);
    this.tower(R);
    this.cards(R);
    this.talk(R);
    this.popup(R);
    this.mapC.style.display = CFG.cam === 'over' ? 'none' : '';
  },
  tower(R) {
    const A = R.rank || R.cars,
      show = new Set();
    for (let i = 0; i < Math.min(this.top || 10, A.length); i++) show.add(i);
    A.forEach((c, i) => {
      if (c.mine) for (let k = -1; k <= 1; k++) if (A[i + k]) show.add(i + k);
    });
    const ids = [...show].sort((a, b) => a - b);
    let h = '',
      last = -1;
    for (const i of ids) {
      const c = A[i],
        was = this.prev.get(c.i);
      if (was !== undefined && was !== c.pos && R.flag !== 'grid')
        this.arrow.set(c.i, { d: was > c.pos ? 1 : -1, t: R.t });
      this.prev.set(c.i, c.pos);
      if (last >= 0 && i > last + 1) h += '<div class="gapr">···</div>';
      last = i;
      const ar = this.arrow.get(c.i),
        up = ar && R.t - ar.t < 5 ? ar.d : 0,
        st = !this.live(c)
          ? '<span class="x out">OUT</span>'
          : c.done
            ? '<span class="x fin" title="Took the flag"></span>'
            : c.mode === 'pit'
              ? '<span class="x pit">PIT</span>'
              : up
                ? `<span class="x ${up > 0 ? 'up' : 'dn'}">${up > 0 ? '▲' : '▼'}</span>`
                : '<span class="x"></span>';
      h += `<div class="r${c.mine ? ' me' : ''}${this.live(c) ? '' : ' dead'}"><b class="p">${c.pos}</b><i style="background:${this.hue(c)}"></i><span class="n">${c.no}</span><span class="tg">${this.tag(c)}</span>${this.drv(this.sur(c))}<span class="g">${i ? this.behind(R, c) : 'LEADER'}</span><span class="ty" style="color:${this.TC[c.tyre]}">${c.tyre}</span>${st}</div>`;
    }
    for (const c of A) this.prev.set(c.i, c.pos);
    this.morph(this.q('.tower'), h);
  },
  bar(k, warn) {
    const p = clamp(k, 0, 1),
      col = p < warn ? '#ef4a3c' : p < warn * 2 ? '#f4c534' : '#5ed17a';
    return `<span class="bar"><i style="width:${(p * 100).toFixed(1)}%;background:${col}"></i></span>`;
  },
  cards(R) {
    const A = R.rank || R.cars,
      T = R.T,
      L = T.L;
    let h = '';
    for (const c of R.cars) {
      if (!c.mine) continue;
      const i = A.indexOf(c),
        up = A[i - 1],
        dn = A[i + 1],
        g = this.G.get(c.i) || 0,
        live = this.live(c),
        lapF = c.fuel / (L * SIM.burn(c)),
        lapT = ((1 - c.wear) * TYRE[c.tyre].km * 1000) / L / SIM.rub(R, c);
      const iv = (o, s) =>
        o && this.live(o) && R.flag !== 'grid' && Math.abs(o.p - c.p) < L
          ? `<span>${s} ${Math.abs((this.G.get(o.i) || 0) - g).toFixed(1)}</span>`
          : '';
      const st = !live
        ? 'OUT OF THE RACE'
        : c.done
          ? 'FINISHED P' + c.pos
          : c.mode === 'pit'
            ? c.pit === 1
              ? 'IN THE BOX · ' + Math.max(0, c.hold - c.stop).toFixed(0) + ' s'
              : 'PIT LANE'
            : c.call
              ? 'BOX THIS LAP · ' + this.why(R, c, true).toUpperCase()
              : c.mode === 'esc'
                ? 'ESCAPE ROAD'
                : c.mode === 'free' || c.mode === 'back'
                  ? 'OFF THE TRACK'
                  : c.hurt > 0.3
                    ? 'DAMAGED'
                    : '';
      h +=
        `<div class="card${live ? '' : ' dead'}"><div class="hd"><i style="background:${this.hue(c)}"></i><b>#${c.no}</b><span class="pos">P${c.pos}</span><span class="iv">${iv(up, '▲')}${iv(dn, '▼')}</span></div>` +
        `<div class="row"><span class="tyre" style="border-color:${this.TC[c.tyre]};color:${this.TC[c.tyre]}">${c.tyre}</span>${this.bar(1 - c.wear, 0.2)}<span class="v">${Math.round((1 - c.wear) * 100)}% · ${Math.max(0, Math.floor(lapT))} laps</span></div>` +
        `<div class="row"><span class="lbl">FUEL</span>${this.bar(c.fuel / FUEL.tank, 0.12)}<span class="v">${Math.round(c.fuel)} kg · ${Math.floor(lapF)} laps</span></div>` +
        `<div class="row sm"><span>${this.who(c)}${c.crew && c.crew.length > 1 ? ' · ' + this.tm(c.stint) : ''}</span><span>LAST ${c.last ? this.tm(c.last, 1) : '—'}</span><span>BEST ${c.best ? this.tm(c.best, 1) : '—'}</span><span>STOPS ${c.stops}</span></div>` +
        (st ? `<div class="st${c.call && live ? ' box' : ''}">${st}</div>` : '') +
        '</div>';
    }
    this.morph(this.q('.mine'), h);
  },
  /* a message stands RADIO_SHOW s, then fades out over RADIO_FADE s and is gone (the user: the faded ones stayed for good) */
  talk(R) {
    this.radio = this.radio.filter(m => R.t - m.t < RADIO_SHOW + RADIO_FADE && R.t >= m.t);
    const h = this.radio
      .slice()
      .reverse()
      .map(m => {
        const age = R.t - m.t,
          a = clamp((RADIO_SHOW + RADIO_FADE - age) / RADIO_FADE, 0, 1);
        return `<div class="m ${m.who}" style="opacity:${a.toFixed(2)}"><b>${m.who === 'rc' ? 'RACE CONTROL' : m.who === 'mo' ? 'MOMENT' : 'PIT WALL'}</b>${m.col ? `<i style="background:${m.col}"></i>` : ''}<span>${m.text}</span></div>`;
      })
      .join('');
    this.morph(this.q('.radio'), h);
  },

  /* ---- the result, and the time away ---- */
  table(rows) {
    let last = 0;
    return (
      '<div class="res">' +
      rows
        .map(
          r =>
            (r.pos > last + 1 ? '<div class="gapr">···</div>' : '') +
            ((last = r.pos), '') +
            `<div class="r${r.mine ? ' me' : ''}"><b class="p">${r.pos}</b><i style="background:${r.col}"></i><span class="n">${r.no}</span><span class="tg">${r.tag || ''}</span>${this.drv(r.dn)}<span class="g">${r.gap}</span><span class="b">${r.best ? this.tm(r.best, 1) : '—'}</span><span class="s">${r.stops}</span></div>`
        )
        .join('') +
      '</div>'
    );
  },
  result(R) {
    const A = (R.rank || R.cars).slice(),
      w = A[0],
      L = w ? w.lap : 0;
    return A.map((c, i) => ({
      pos: i + 1,
      no: c.no,
      tag: this.tag(c),
      dn: this.sur(c),
      mine: c.mine,
      col: this.hue(c),
      best: c.best,
      stops: c.stops,
      gap:
        !c.done && !this.live(c)
          ? 'DNF'
          : i === 0
            ? this.tm(c.endT - R.go, 1)
            : c.lap < L
              ? '+' + (L - c.lap) + (L - c.lap > 1 ? ' LAPS' : ' LAP')
              : '+' + (c.endT - w.endT).toFixed(1) + 's',
    }));
  },
  /* what the race did to the series' table, in a line or two */
  series(Q) {
    if (!Q || !GAME.team.world) return '';
    const t = GAME.team,
      P = WORLD.place(t);
    return (
      `<div class="tot"><span>Series <b>+${Q.pts} pts</b></span><span>Table <b>P${Q.season ? Q.season.place : P}</b></span>${Q.rival ? `<span>${Q.beat ? 'Ahead of' : 'Behind'} <b class="${Q.beat ? 'ok' : 'no'}">${Q.rival}</b></span>` : ''}</div>` +
      (Q.season
        ? `<div class="tot"><span>Season ${Q.season.season} is over: <b>P${Q.season.place}</b>, champions ${Q.season.champ}${Q.season.prize ? ' · ' + CAREER.money(Q.season.prize) : ''}</span></div>`
        : '')
    );
  },
  /* a race has ended: ACTION calls this before the next one starts */
  finish(R, away) {
    if (!this.on) return;
    const rows = this.result(R);
    if (away) {
      this.awayRes = rows;
      this.awayMins = Math.round(R.len / 60);
      return;
    }
    this.res = { rows, mins: Math.round(R.len / 60) };
    this.resT = GAME.free ? 45 : 1e9;
  },
  /* GAME.catchUp: the time away (all of it, over a reload), the races worked out in it (career), the player's cars before and after */
  missed(s, was, R, races = []) {
    if (!this.on) return;
    if (s < AWAY_MIN) {
      // nothing about being away; but a race that ended meanwhile still shows its result (the review of 2026-12-05)
      if (this.awayRes) {
        this.res = { rows: this.awayRes, mins: this.awayMins };
        this.resT = 45;
      } else if (
        races.length &&
        !GAME.free &&
        GAME.event &&
        GAME.event.done &&
        GAME.homeT > 0 &&
        R.over &&
        !GAME.leaving
      )
        this.finish(R);
      this.awayRes = null;
      return;
    }
    const rows = races.length ? null : this.awayRes;
    this.awayRes = null;
    this.away = {
      s,
      rows,
      races,
      cars: R.cars
        .filter(c => c.mine)
        .map(c => {
          const o = races.length ? null : was.find(w => w.i === c.i);
          return {
            no: c.no,
            col: this.hue(c),
            from: o && !rows ? o.pos : null,
            to: c.pos,
            laps: o && !rows ? c.lap - o.lap : c.lap,
            stops: o && !rows ? c.stops - o.stops : c.stops,
            out: !this.live(c),
          };
        }),
    };
    this.awayT = 45;
  },
  popup(R) {
    const e = this.q('.pop');
    this.resT -= 0.25;
    this.awayT -= 0.25;
    if (this.resT <= 0) this.res = null;
    if (this.awayT <= 0) this.away = null;
    let h = '';
    const x = '<button class="x" data-act="close">✕</button>',
      head =
        '<div class="r hd"><b class="p">P</b><i></i><span class="n">#</span><span class="tg"></span><span class="g">TIME / GAP</span><span class="b">BEST</span><span class="s">ST</span></div>';
    if (this.away && !this.res) {
      const a = this.away,
        h0 = Math.floor(a.s / 3600),
        m0 = Math.floor(a.s / 60) % 60;
      h =
        `<div class="panel away">${x}<div class="t">WHILE YOU WERE AWAY</div><div class="sub">${h0 ? h0 + ' h ' : ''}${m0} min of racing</div>` +
        (a.rows
          ? `<div class="sub">The last race finished — here is how</div>${head.replace('class="r hd"', 'class="r hd"')}${this.table(a.rows.filter(r => r.pos <= 5 || r.mine))}<div class="sub">A new race has started</div>`
          : '') +
        (a.races.length
          ? `<div class="sub">The team raced ${a.races.length === 1 ? 'one event' : a.races.length + ' events'}</div>` +
            a.races
              .slice(-6)
              .map(
                r =>
                  `<div class="race"><span class="nm">${r.name}</span><span>${CAREER.len(r.mins).toLowerCase()}</span><span>${r.res.map(p => (p ? 'P' + p : 'DNF')).join(' · ')}</span><b class="${r.sum >= 0 ? 'ok' : 'no'}">${CAREER.money(r.sum)}</b></div>`
              )
              .join('') +
            (a.races.length > 6 ? `<div class="sub">… and ${a.races.length - 6} before</div>` : '') +
            `<div class="tot"><span>Funds <b class="${a.races.reduce((x, r) => x + r.sum, 0) >= 0 ? 'ok' : 'no'}">${CAREER.money(a.races.reduce((x, r) => x + r.sum, 0))}</b></span><span>Reputation <b class="${a.races.reduce((x, r) => x + r.rep, 0) < 0 ? 'no' : ''}">${CAREER.signed(a.races.reduce((x, r) => x + r.rep, 0))}</b></span></div><div class="sub">Now: ${GAME.event ? GAME.event.name + ' · ' + CAREER.len(GAME.event.mins).toLowerCase() : ''}</div>`
          : '') +
        a.cars
          .map(
            c =>
              `<div class="car"><i style="background:${c.col}"></i><b>#${c.no}</b><span>${c.out ? 'out of the race' : c.from ? `P${c.from} → P${c.to}` : 'P' + c.to}</span><span>${c.laps} laps</span><span>${c.stops} ${c.stops === 1 ? 'stop' : 'stops'}</span></div>`
          )
          .join('') +
        '</div>';
    } else if (this.res) {
      const S = !GAME.free && GAME.sum;
      h =
        `<div class="panel result">${GAME.free ? x : ''}<div class="t">RACE RESULT</div><div class="sub">${GAME.event && !GAME.free ? GAME.event.name + ' · ' : ''}${this.res.mins} min · ${SERIES.name}</div>${head}${this.table(this.res.rows.filter(r => r.pos <= 10 || r.mine))}` +
        (S
          ? `<div class="tot"><span>Prize money <b>${CAREER.money(S.prize)}</b></span><span>Sponsors <b>${CAREER.money(S.pay + S.bonus.reduce((a, b) => a + b.sum, 0))}</b></span><span>Reputation <b class="${S.rep < 0 ? 'no' : ''}">${CAREER.signed(S.rep)}</b></span></div>${this.series(S.series)}<div class="two"><button class="go" data-act="pad">NEXT RACE · ${this.tm(GAME.homeT)}</button><button class="go ghost" data-act="home">BACK TO BASE</button></div>`
          : '') +
        '</div>';
    }
    this.morph(e, h);
  },

  /* ---- the mini-map: the lap drawn once, the cars twenty times a second ---- */
  map(R) {
    const C = this.mapC;
    if (CFG.cam === 'over') return;
    const T = R.T,
      px = Math.min(2, devicePixelRatio || 1),
      W = C.clientWidth,
      H = C.clientHeight;
    if (!W) return;
    if (!this.lap || this.lap.T !== T || C.width !== Math.round(W * px) || C.height !== Math.round(H * px)) {
      C.width = Math.round(W * px);
      C.height = Math.round(H * px);
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < T.N; i++) {
        x0 = Math.min(x0, T.x[i]);
        x1 = Math.max(x1, T.x[i]);
        z0 = Math.min(z0, T.z[i]);
        z1 = Math.max(z1, T.z[i]);
      }
      const k = Math.min((W - 24) / (x1 - x0), (H - 24) / (z1 - z0)) * px,
        ox = (W * px - (x1 - x0) * k) / 2 - x0 * k,
        oz = (H * px - (z1 - z0) * k) / 2 - z0 * k,
        P = new Path2D();
      for (let i = 0; i <= T.N; i += 2) {
        const j = i % T.N;
        P[i ? 'lineTo' : 'moveTo'](T.x[j] * k + ox, T.z[j] * k + oz);
      }
      P.closePath();
      /* an eight's bridge, the upper road drawn again over the road under it — as long as that road and the bridge's dark edges ask on this map
         (the user, 2026-12-12: it was 40 m each way, and on a long circuit or a telephone's small map the road under it showed through its
         edges); `band` the dark edges' outline, which a local yellow on the road under it keeps out of */
      let O = null;
      const X = T.cross;
      if (X && X.up !== undefined) {
        const sn = Math.max(0.3, Math.sin(X.ang)),
          need = (px * ((4.5 * Math.abs(Math.cos(X.ang)) + 1.5) / sn + 2)) / k,
          m = Math.ceil(Math.max(40, X.half + 12, need) / T.ds),
          at = q => (((X.up + q) % T.N) + T.N) % T.N;
        const run = (a, b) => {
            const p = new Path2D();
            for (let q = a; q <= b; q++) p[q > a ? 'lineTo' : 'moveTo'](T.x[at(q)] * k + ox, T.z[at(q)] * k + oz);
            return p;
          },
          h = (4.5 * px) / k,
          band = new Path2D();
        band.rect(0, 0, C.width, C.height);
        for (let q = -m; q <= m; q++) {
          const i = at(q);
          band[q > -m ? 'lineTo' : 'moveTo']((T.x[i] - T.tz[i] * h) * k + ox, (T.z[i] + T.tx[i] * h) * k + oz);
        }
        for (let q = m; q >= -m; q--) {
          const i = at(q);
          band.lineTo((T.x[i] + T.tz[i] * h) * k + ox, (T.z[i] - T.tx[i] * h) * k + oz);
        }
        band.closePath();
        O = { dark: run(-m, m), lit: run(-m - 2, m + 2), band, m: m + 2 };
      }
      this.lap = { T, k, ox, oz, P, O, bg: document.createElement('canvas'), y: null };
    }
    const g = C.getContext('2d'),
      M = this.lap,
      y = R.flag === 'fcy' || R.flag === 'sc' || R.flag === 'in';
    g.clearRect(0, 0, C.width, C.height);
    /* the lap itself: drawn again only when the flag or the size changes. Opaque, so the bridge drawn over it meets it with no seam (the dark
       edge was 0.85, the line 0.9 of white over it: the bridge's ends showed a step of shade) */
    if (M.y !== y || M.bg.width !== C.width) {
      const B = M.bg,
        b = B.getContext('2d'),
        line = y ? '#f4c534' : '#d5d9dd';
      B.width = C.width;
      B.height = C.height;
      M.y = y;
      b.lineJoin = 'round';
      b.strokeStyle = '#080a0e';
      b.lineWidth = 9 * px;
      b.stroke(M.P);
      b.strokeStyle = line;
      b.lineWidth = 3 * px;
      b.stroke(M.P);
      if (M.O) {
        b.lineCap = 'butt';
        b.strokeStyle = '#080a0e';
        b.lineWidth = 9 * px;
        b.stroke(M.O.dark);
        b.strokeStyle = line;
        b.lineWidth = 3 * px;
        b.stroke(M.O.lit);
      }
      const sx = T.x[0] * M.k + M.ox,
        sz = T.z[0] * M.k + M.oz;
      b.translate(sx, sz);
      b.rotate(Math.atan2(T.tz[0], T.tx[0]));
      b.fillStyle = '#ef4a3c';
      b.fillRect(-1.5 * px, -7 * px, 3 * px, 14 * px);
    }
    g.drawImage(M.bg, 0, 0);
    // a local yellow (the user, 2026-12-10): the lap's line drawn yellow as under a full-course yellow (the user: it looked another thing), from the post
    // holding it still, past the one waving it, to past the incident — as long as they show it (MARSH.think)
    // On an eight it keeps out of the bridge's edges (the user, 2026-12-12: yellow under it was drawn over it), and the bridge's own stretch is
    // drawn again over that, yellow if the yellow takes it in
    if (!y && MARSH.R === R) {
      const P = MARSH.posts,
        n = P.length,
        O = M.O;
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.strokeStyle = '#f4c534';
      g.lineWidth = 3 * px;
      P.forEach((q, k) => {
        if (q.y !== 1) return;
        const b = P[(k - 1 + n) % n],
          s0 = b.y === 2 ? b.s : q.s,
          len = Math.min(900, ((((q.s - s0) % T.L) + T.L) % T.L) + q.at + 40),
          i0 = Math.round(s0 / T.ds),
          m = Math.round(len / T.ds);
        if (!O) return this.trace(g, M, i0, 0, m);
        g.save();
        g.clip(O.band, 'evenodd');
        this.trace(g, M, i0, 0, m);
        g.restore();
        const u = this.span(T.N, i0, m, T.cross.up, O.m);
        if (u) this.trace(g, M, i0, u[0], u[1]);
      });
    }
    const L = CARS.list;
    for (let pass = 0; pass < 2; pass++)
      for (const v of L) {
        const c = v.c;
        if (!c || v.gone || v.x === undefined || (c.sc && c.mode === 'pit') || (pass === 1) !== !!c.mine) continue;
        const r = (c.mine ? 5.5 : 3.6) * px;
        g.beginPath();
        g.arc(v.x * M.k + M.ox, v.z * M.k + M.oz, r, 0, TAU);
        g.fillStyle = this.hue(c);
        g.fill();
        g.lineWidth = (c.mine ? 2 : 1.2) * px;
        g.strokeStyle = c.mine ? '#fff' : 'rgba(0,0,0,0.7)';
        g.stroke();
      }
  },

  /* the lap's line through the samples a + j0 … a + j1, every second one counted from a (so a piece of it lies on the whole as drawn) */
  trace(g, M, a, j0, j1) {
    const T = M.T,
      s = j0 - (j0 % 2);
    g.beginPath();
    for (let j = s; j <= j1; j += 2) {
      const i = (a + j) % T.N;
      g[j > s ? 'lineTo' : 'moveTo'](T.x[i] * M.k + M.ox, T.z[i] * M.k + M.oz);
    }
    g.stroke();
  },
  /* of the samples a … a + n along the lap, the ones within c ± w: [from, to] counted from a, or null */
  span(N, a, n, c, w) {
    const d = (((c - w - a) % N) + N) % N;
    if (d <= n) return [d, Math.min(n, d + 2 * w)];
    const e = (((a - c + w) % N) + N) % N;
    return e <= 2 * w ? [0, Math.min(n, 2 * w - e)] : null;
  },

  /* markup put in by changing what differs (Motherbase's UI.morph) */
  /* the series' name on top, now and then sliding away to a sponsor of the series and back (the user, 2026-12-08): every BRAND[0] s of the race's
     clock the last BRAND[1] s show the sponsor, the series' sponsors in turn (the slide is the stylesheet's: morph keeps the element, a class changes).
     The next sponsor is taken halfway through the name's time, out of sight (the user, 2026-12-10: it was taken as the slide back began, and the next
     one's logo flashed in as it went) */
  BRAND: [50, 7],
  brand(R) {
    const [T, on] = this.BRAND,
      k = Math.floor(R.t / T),
      alt = R.t - k * T > T - on,
      n = SERIES.by.length,
      j = Math.floor(R.t / T - 0.5),
      i = SERIES.by[((j % n) + n) % n];
    return `<span class="brand"><span class="bw${alt ? ' alt' : ''}"><i>${SERIES.name}</i><i class="sp" style="background:${LOGO.css(BRANDS[i].bg)}"><img src="${LOGO.url(i)}" alt="${BRANDS[i].name}"></i></span></span>`;
  },
  morph(root, html) {
    if (root._h === html) return;
    root._h = html;
    const t = document.createElement('template');
    t.innerHTML = html;
    this.alike(root, t.content);
  },
  alike(a, b) {
    let x = a.firstChild,
      y = b.firstChild;
    while (y) {
      const next = y.nextSibling;
      if (x && x.nodeType === y.nodeType && x.nodeName === y.nodeName) {
        if (x.nodeType === 1) {
          for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
          for (const at of y.attributes) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
          this.alike(x, y);
        } else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
        x = x.nextSibling;
      } else a.insertBefore(y, x);
      y = next;
    }
    while (x) {
      const n = x.nextSibling;
      a.removeChild(x);
      x = n;
    }
  },
};
