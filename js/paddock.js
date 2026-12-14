'use strict';
/* ===== At the base: what the player sees and does between two races =====
   A strip on top (funds, reputation, the clock, the three doors); a panel when one is open: the next race (what the last one brought,
   the events on offer, the licence, the sponsors), the team (js/people.js), the base (js/base.js); a label over every building.
   Nobody clicks: the team manager picks when the clock runs out (PADDOCK_T). DOM like the HUD (HUD.morph), clicks by data-act.   */
const PADDOCK = {
  on: false,
  el: null,
  t: 0,
  tab: null,
  sel: '',
  sure: 0,
  sureT: 0,
  tags: null,
  shop: -1,
  car: 0, // car: the seat whose car the paint at the base looks at (ACTION.showcase)
  WC: {
    clear: '#f2cf55',
    fair: '#a9cbe6',
    overcast: '#7f8b98',
    rain: '#3b7fd2',
    storm: '#26457f',
    fog: '#c9ced3',
    drying: '#9fb4c4',
  },
  open() {
    if (!this.el) this.build();
    this.on = true;
    this.el.hidden = false;
    if (GAME.log && GAME.log.races.length) this.tab = 'race';
    this.draw();
  },
  close() {
    this.on = false;
    if (this.el) this.el.hidden = true;
  },
  build() {
    const e = (this.el = document.createElement('div'));
    e.id = 'paddock';
    e.hidden = true;
    document.body.appendChild(e);
    e.innerHTML =
      '<div class="strip"></div><div class="wrap"></div><div class="tags"></div><div class="turn"><button data-act="turn" data-k="-1" title="Turn">‹</button><span class="seats"><button data-act="look" data-seat="0">CAR 1</button><button data-act="look" data-seat="1">CAR 2</button></span><button data-act="turn" data-k="1" title="Turn">›</button></div>';
    this.tags = e.querySelector('.tags');
    const fit = (this.fit = () => {
      const z = HUD.layout() ? 1 : Math.min(1, innerWidth / 1280, (innerHeight - CFG.tb) / 720);
      for (const k of ['.strip', '.wrap']) e.querySelector(k).style.zoom = z;
      this.below();
    });
    fit();
    addEventListener('resize', fit); // a telephone: its own layout at full size (HUD.layout)
    e.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const i = +b.dataset.i,
        t = GAME.team;
      GAME.waitT = Math.max(GAME.waitT, 60);
      if (b.dataset.act === 'turn') {
        CAMS.spin(+b.dataset.k);
        return;
      } // the paint: round the car
      if (b.dataset.act === 'look') {
        this.car = +b.dataset.seat;
        this.draw();
        return;
      } // …and the other car brought to it (the user: the two may differ; 'seat' is a driver's car, the team's)
      if (b.dataset.act === 'enter') {
        if (GAME.pick(i)) {
          b.textContent = 'LOADING…';
          this.el.classList.add('going');
        }
      } else if (b.dataset.act === 'upgrade') CAREER.upgrade(t);
      else if (b.dataset.act === 'sign') CAREER.sign(t, i);
      else if (b.dataset.act === 'tab') this.tab = this.tab === b.dataset.tab ? null : b.dataset.tab;
      else if (b.dataset.act === 'shut') this.tab = null;
      else if (b.dataset.act === 'bld') {
        this.tab = 'base';
        this.sel = b.dataset.k;
      } else if (b.dataset.act === 'build') BASE.build(t, b.dataset.k, Date.now());
      else if (b.dataset.act === 'home') {
        GAME.home();
        return;
      } else if (b.dataset.act === 'io') {
        SAVEIO.act(b.dataset.k);
        return;
      } else if (b.dataset.act === 'rename') {
        t.name = WORLD.title(CAREER.rng(t, 8));
      } else if (b.dataset.act === 'anew') {
        if (this.sure === 'anew') {
          this.sure = 0;
          GAME.anew();
          return;
        }
        this.sure = 'anew';
        this.sureT = 4;
      } // twice, as letting someone go
      else if (this.garage(b, t, i)) return;
      else if (b.dataset.act === 'scr') {
        this.scroll(+b.dataset.k, +b.dataset.d);
        if (this.fits()) this.draw();
        return;
      } else if (b.dataset.act === 'hire') PEOPLE.hire(t, i);
      else if (b.dataset.act === 'train') PEOPLE.train(t, +b.dataset.id);
      else if (b.dataset.act === 'tk') PEOPLE.aim(t, +b.dataset.id, b.dataset.k);
      else if (b.dataset.act === 'seat') PEOPLE.seat(t, +b.dataset.id);
      else if (b.dataset.act === 'fire') {
        const id = +b.dataset.id;
        if (this.sure === id) {
          PEOPLE.fire(t, id);
          this.sure = 0;
        } else {
          this.sure = id;
          this.sureT = 4;
        }
      } // twice: letting someone go is not undone
      t.slots = PEOPLE.slots(t);
      GAME.save();
      this.draw();
    });
  },
  /* a telephone: the strip runs to two or three rows, the panel starts under it */
  below() {
    if (!this.el || !document.body.classList.contains('phone')) return;
    const S = this.el.querySelector('.strip'),
      y = S.offsetTop + S.offsetHeight + 6;
    if (y !== this.y) {
      this.y = y;
      this.el.style.setProperty('--top', y + 'px');
    }
  },
  update(dt) {
    if ((this.it = (this.it || 0) + dt) > 0.25 || this.job) {
      this.it = 0;
      this.idle();
    }
    if (!this.on || GAME.leaving) return;
    this.place();
    if (CFG.manager !== 'off') GAME.waitT -= dt;
    if (GAME.waitT <= 0) {
      const O = GAME.offer;
      if (CFG.manager === 'all') CAREER.manage(GAME.team, Date.now());
      else CAREER.sponsor(GAME.team);
      GAME.pick(O.indexOf(CAREER.pick(GAME.team, O)));
      return;
    }
    if ((this.sureT -= dt) <= 0) this.sure = 0;
    if ((this.t -= dt) <= 0) {
      this.t = 0.5;
      this.draw();
    }
  },

  /* the lap of an event, small: its outline is laid out once (TRACKGEN.outline, ~60 ms: no racing line), not saved */
  lap(ev) {
    return ev.T || null;
  },
  SLICE: 8, // ms of an event's outline a frame (an eight's takes up to ~0.3 s: laid out over frames, a spinner meanwhile)
  /* one event's lap a call (ACTION.step calls it while the result is up, PADDOCK.update while the panel is): no frame waits for all */
  idle() {
    const O = GAME.offer;
    if (!O || GAME.leaving) return;
    const ev = O.find(e => !e.T);
    if (ev && this.build1(ev) && this.on) this.t = 0;
  },
  build1(ev) {
    if (!ev.T) {
      if (!this.job || this.job.ev !== ev) this.job = { ev, J: TRACKGEN.outlineJob(ev.track) };
      const T = this.job.J.run(this.SLICE);
      if (!T) return null;
      this.job = null;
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
      const k = Math.min(150 / (x1 - x0), 84 / (z1 - z0)),
        ox = (170 - (x1 - x0) * k) / 2 - x0 * k,
        oz = (96 - (z1 - z0) * k) / 2 - z0 * k;
      let d = '';
      for (let i = 0; i < T.N; i += 3)
        d += (i ? 'L' : 'M') + (T.x[i] * k + ox).toFixed(1) + ' ' + (T.z[i] * k + oz).toFixed(1);
      Object.defineProperty(ev, 'T', {
        value: { d: d + 'Z', km: T.L / 1000, turns: T.corners.length, sx: T.x[0] * k + ox, sz: T.z[0] * k + oz },
        enumerable: false,
        configurable: true,
      });
    }
    return ev.T;
  },
  /* the forecast as small cards (the user: not a bar of colours nobody could read): an icon of the sky and when it comes. Up to six changes
     each with its own card; a long race in six equal parts, each with its main sky (rain when there is a fair share of it). Icons drawn here */
  WXN: {
    clear: 'Clear',
    fair: 'Fair',
    overcast: 'Overcast',
    rain: 'Rain',
    storm: 'Storm',
    fog: 'Fog',
    drying: 'Drying',
  },
  icon(k) {
    const sun =
      '<circle cx="12" cy="12" r="4.2" fill="#f2cf55"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="#f2cf55" stroke-width="1.8" stroke-linecap="round"/>';
    const cloud = (f, t = '') =>
      `<path transform="${t}" d="M7 19.5h10.2a3.8 3.8 0 0 0 .3-7.6 5.3 5.3 0 0 0-10.2-1A4.3 4.3 0 0 0 7 19.5z" fill="${f}"/>`;
    return (
      {
        clear: sun,
        fair: `<g transform="scale(.72)">${sun}</g>` + cloud('#e3e8ed', 'translate(5 5.5) scale(.76)'),
        overcast: cloud('#7f8b98', 'translate(5 -2) scale(.8)') + cloud('#b9c2cb', 'translate(-1 2) scale(.9)'),
        rain:
          cloud('#a3aeb9', 'translate(0 -4)') +
          '<path d="M8 17.5l-1.6 3.6M12.3 17.5l-1.6 3.6M16.6 17.5l-1.6 3.6" stroke="#5a9be6" stroke-width="1.9" stroke-linecap="round"/>',
        storm:
          cloud('#5d6874', 'translate(0 -4)') +
          '<path d="M12.6 14.2l-3.2 4.6h2.7l-1.5 4 4.6-5.7h-2.8l1.7-2.9z" fill="#f2cf55"/>',
        fog: '<path d="M4 8.5h16M2.5 12.5h19M5 16.5h14" stroke="#c9ced3" stroke-width="2.2" stroke-linecap="round"/>',
        drying: `<g transform="translate(9.5 -.5) scale(.6)">${sun}</g><path d="M9 8c2.7 3.5 4.2 5.8 4.2 7.7a4.2 4.2 0 0 1-8.4 0c0-1.9 1.5-4.2 4.2-7.7z" fill="none" stroke="#7fb0e0" stroke-width="1.7"/>`,
      }[k] || sun
    );
  },
  sky(ev) {
    const P = CAREER.forecast(ev),
      L = ev.mins * 60,
      wet = k => k === 'rain' || k === 'storm',
      end = i => (i + 1 < P.length ? P[i + 1][0] : L);
    let C = [];
    for (const p of P) if (!C.length || C[C.length - 1][1] !== p[1]) C.push([p[0], p[1]]); // the same sky twice in a row is one card
    if (C.length > 6) {
      C = [];
      for (let n = 0; n < 6; n++) {
        const a = (L * n) / 6,
          b = (L * (n + 1)) / 6,
          w = {};
        P.forEach((p, i) => {
          const d = Math.min(b, end(i)) - Math.max(a, p[0]);
          if (d > 0) w[p[1]] = (w[p[1]] || 0) + d;
        });
        let k = Object.keys(w).sort((x, y) => w[y] - w[x])[0];
        const r = ['storm', 'rain'].find(q => w[q] > (b - a) * 0.15);
        if (r) k = r;
        if (!C.length || C[C.length - 1][1] !== k) C.push([a, k]);
      }
    }
    const hm = t => {
      const m = Math.round(t / 60);
      return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
    };
    const cards = C.map(
      ([t, k]) =>
        `<div class="wx${wet(k) ? ' wet' : ''}" style="--w:${this.WC[k]}" title="${this.WXN[k]} ${t ? 'from ' + CAREER.when(t) : 'at the start'}"><svg viewBox="0 0 24 24">${this.icon(k)}</svg><span>${t ? hm(t) : 'START'}</span></div>`
    ).join('');
    const w = P.find(p => p[0] > 0 && wet(p[1]) !== wet(P[0][1])),
      say = wet(P[0][1]) ? (w ? 'Wet, drying at ' : 'Wet all race') : w ? 'Dry, rain at ' : 'Dry',
      at = w ? CAREER.when(w[0]) : '';
    return `<div class="sky"><div class="wxs">${cards}</div><span>${say}${at}</span></div>`;
  },
  draw() {
    const G = GAME,
      t = G.team,
      s = G.sum,
      M = CAREER.money,
      L = CAREER.next(t);
    if (!t || !G.offer) return;
    const tab = (k, n) => `<button data-act="tab" data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${n}</button>`,
      res = s ? s.res.map(p => (p ? 'P' + p : 'DNF')).join(' · ') : '';
    const base = GAME.mode === 'base';
    HUD.morph(
      this.el.querySelector('.strip'),
      `<span class="t">${base ? 'HEADQUARTERS' : 'PADDOCK'}</span><span><small>FUNDS</small>${M(t.money)}</span><span><small>REPUTATION</small>${t.rep}</span><span><small>LICENCE</small>${LICENCE[t.lic].name}</span>${s ? `<span><small>LAST RACE</small>${res}</span>` : ''}<span class="tabs">${tab('race', 'NEXT RACE')}${tab('team', 'TEAM')}${tab('cars', 'CARS')}${tab('base', 'BASE')}${tab('series', 'SERIES')}${base ? '' : '<button class="home" data-act="home">GO TO BASE</button>'}</span><span class="clock">${CFG.manager === 'off' ? 'The team waits for your word' : `Next race picked in <b>${HUD.tm(Math.max(0, G.waitT))}</b>`}</span>`
    );
    this.below();
    this.labels(t);
    this.el.classList.toggle('open', !!this.tab);
    this.aside = this.tab === 'cars' && base;
    this.el.classList.toggle('aside', this.aside);
    for (const q of this.el.querySelectorAll('.turn [data-seat]')) {
      const k = +q.dataset.seat;
      q.classList.toggle('on', k === this.car);
      q.title = t.cars[k] ? MODEL[t.cars[k].type].name : '';
    }
    if (base && !QS.has('cam')) {
      const cam = this.tab === 'cars' ? 'car' : 'base';
      if (CFG.cam !== cam) {
        CFG.cam = cam;
        CAMS.shot = null;
      }
    }
    const W = this.el.querySelector('.wrap');
    if (!this.tab) {
      HUD.morph(W, '');
      return;
    }
    const head = `<div class="bar"><span class="t">${{ race: 'NEXT RACE', team: 'TEAM', base: 'BASE', cars: 'CARS AND PAINT', series: SERIES.name + ' · SEASON ' + (t.world ? t.world.season : 1) }[this.tab]}</span>${this.away()}<button class="x" data-act="shut">✕</button></div>`;
    const last = !s
      ? ''
      : `<div class="col last"><div class="h">LAST RACE</div><div class="nm">${G.event.name}</div><div class="sub">${CAREER.len(G.event.mins)} · ${G.event.n} cars</div>${HUD.table(s.rows || [])}` +
        `<div class="money"><div><span>Prize money</span><b>${M(s.prize)}</b></div><div><span>Sponsors</span><b>${M(s.pay)}</b></div>${s.bonus.map(b => `<div class="good"><span>${b.name} bonus</span><b>${M(b.sum)}</b></div>`).join('')}${s.season ? `<div class="good"><span>Season prize</span><b>${M(s.season)}</b></div>` : ''}<div><span>Wages</span><b>${M(-(s.wages || 0))}</b></div><div><span>Entry fee</span><b>${M(-(G.event.paid || 0))}</b></div>${this.net(s, G.event, M)}<div class="rep"><span>Reputation</span><b class="${s.rep < 0 ? 'no' : ''}">${CAREER.signed(s.rep)}</b></div></div>` +
        (s.ended.length ? `<div class="sub">Contract over: ${s.ended.join(', ')}</div>` : '') +
        '</div>';
    const cards = G.offer
      .map((e, i) => {
        const T = this.lap(e) || { d: '', km: e.track.len, turns: '…', sx: -9, sz: -9 },
          poor = e.fee > 0 && e.fee > t.money;
        return (
          `<div class="ev${e.club ? ' club' : ''}"><div class="len">${CAREER.len(e.mins)}</div><svg viewBox="0 0 170 96"><path d="${T.d}"/>${T.d ? '' : `<path class="wait" style="animation-delay:-${((performance.now() % 900) / 1000).toFixed(2)}s" d="M85 34a14 14 0 1 1-14 14"/>`}<circle cx="${T.sx.toFixed(1)}" cy="${T.sz.toFixed(1)}" r="3.2"/></svg>` +
          `<div class="nm">${e.name}</div><div class="sub">${BIOMES[e.track.biome].name} · ${T.km.toFixed(2)} km · ${T.turns} turns · ${CAREER.field(e.str)}</div>${this.sky(e)}` +
          `<div class="kv"><span>Field</span><b>${e.n} cars</b></div><div class="kv"><span>Prize pool</span><b>${M(e.purse)}</b></div><div class="kv"><span>Win</span><b>${M(CAREER.paid(e, 1))}</b></div><div class="kv"><span>Sponsors</span><b>${M(CAREER.sponsors(t, e.mins))}</b></div><div class="kv"><span>Entry</span><b>${e.fee ? M(e.fee) : 'free'}</b></div><div class="kv"><span>Floodlights</span><b>${TRACKGEN.litName(TRACKGEN.lit(e.track))}</b></div>${CFG.start === 'random' ? `<div class="kv"><span>Start</span><b>${CAREER.start(e) === 'rolling' ? 'Rolling' : 'Standing'}</b></div>` : ''}` +
          `<button data-act="enter" data-i="${i}"${poor ? ' disabled' : ''}>${poor ? 'CANNOT AFFORD' : 'ENTER'}</button></div>`
        );
      })
      .join('');
    const lic =
      `<div class="box"><div class="h">LICENCE ${LICENCE[t.lic].name}</div><div class="sub">Races up to ${CAREER.len(Math.max(...CAREER.mins(t))).toLowerCase()}</div>` +
      (L
        ? `<div class="kv"><span>Next: ${L.name}</span><b>${CAREER.len(L.mins[0])} races</b></div><div class="kv"><span>Reputation</span><b class="${t.rep >= L.rep ? 'ok' : 'no'}">${t.rep} / ${L.rep}</b></div><div class="kv"><span>Fee</span><b class="${t.money >= L.fee ? 'ok' : 'no'}">${M(L.fee)}</b></div><button data-act="upgrade"${CAREER.can(t) ? '' : ' disabled'}>UPGRADE</button>`
        : '<div class="sub">The highest there is</div>') +
      '</div>';
    const spo =
      `<div class="box"><div class="h">SPONSORS <small>${t.sponsors.length} / ${t.slots}</small></div>` +
      t.sponsors
        .map(
          c =>
            `<div class="sp on"><b>${this.logo(c.name)}</b><span>${M(c.per)} a 30-min race · ${c.left} left</span><span class="${c.got ? 'ok' : ''}">${c.got ? 'Bonus won: ' + M(c.bonus) : `Bonus ${M(c.bonus)} for ${CAREER.goal(c.goal)} · ${c.have} of ${c.goal.need}`}</span></div>`
        )
        .join('') +
      t.pitch
        .map(
          (c, i) =>
            `<div class="sp"><b>${this.logo(c.name)}<small>${c.what}</small></b><span>${M(c.per)} a 30-min race · ${c.races} races</span><span>Bonus ${M(c.bonus)} for ${CAREER.goal(c.goal)}</span><button data-act="sign" data-i="${i}"${t.sponsors.length >= t.slots ? ' disabled' : ''}>SIGN</button></div>`
        )
        .join('') +
      '</div>';
    HUD.morph(
      W,
      this.tab === 'team'
        ? `<div class="pad">${head}${this.team(t)}</div>`
        : this.tab === 'base'
          ? `<div class="pad">${head}${this.base(t)}</div>`
          : this.tab === 'cars'
            ? `<div class="pad">${head}${this.cars(t, base)}</div>`
            : this.tab === 'series'
              ? `<div class="pad">${head}${this.series(t)}</div>`
              : `<div class="pad">${head}<div class="body">${last}<div class="col next"><div class="h">NEXT EVENT</div><div class="evs">${cards}</div></div><div class="col side">${lic}${spo}</div></div></div>`
    );
    if (this.tab === 'team' && this.fits()) {
      W._h = null;
      this.draw();
    } // the arrows of the columns that do not fit (once more, now that it is laid out)
  },

  /* ---- the team: the people, who drives which car, who could be hired ---- */
  person(t, p, i) {
    const R = ROLE[p.role],
      M = CAREER.money,
      hire = i !== undefined,
      swap = hire && PEOPLE.swap(t, p),
      full = hire && !swap && PEOPLE.of(t, p.role).length >= R.max,
      poor = hire && t.money < PEOPLE.hireCost(t, p);
    const aim = !hire && R.stats.includes(p.tk) ? p.tk : null,
      top = aim && PEOPLE.capped(p, aim); // own people: a stat clicked is what training raises (the button names it); none chosen, the button asks for one; one at the potential, the button says so (the user)
    const bars = R.stats
      .map(
        k =>
          `<div class="st${k === aim ? ' tk' : ''}"${!hire ? ` data-act="tk" data-id="${p.id}" data-k="${k}" title="${PEOPLE.capped(p, k) ? 'At its limit: the mark on the bar is as far as this person can go' : 'Train this'}"` : ''}><span>${k.toUpperCase()}</span><span class="sb"><i style="width:${(p.s[k] * 100).toFixed(0)}%"></i><u style="left:${(p.pot * 100).toFixed(0)}%"></u></span><b>${Math.round(p.s[k] * 100)}</b></div>`
      )
      .join('');
    const E = PEOPLE.of(t, 'eng'),
      works = p.role === 'eng' && !hire ? (E.length > 1 ? 'CAR ' + (E.indexOf(p) + 1) : 'BOTH CARS') : ''; // an engineer: each car its own, or one for both (PEOPLE.lineup)
    const seat =
      p.role === 'driver' && !hire
        ? `<button class="seat s${p.seat}" data-act="seat" data-id="${p.id}">${p.seat < 0 ? 'RESTING' : 'CAR ' + (p.seat + 1)}</button>`
        : '';
    const fat =
      p.role === 'driver' || p.role === 'crew'
        ? `<div class="st fat"><span>FATIGUE</span><span class="sb"><i style="width:${(p.fat * 100).toFixed(0)}%;background:${p.fat > 0.55 ? '#ef4a3c' : p.fat > 0.3 ? '#f4c534' : '#5ed17a'}"></i></span><b>${Math.round(p.fat * 100)}</b></div>`
        : works
          ? `<div class="st on"><span>WORKS ON</span><b>${works}</b></div>`
          : '';
    const last = !hire && PEOPLE.of(t, p.role).length <= (p.role === 'driver' ? 2 : 1);
    const act = hire
      ? `<button data-act="hire" data-i="${i}"${full || poor ? ' disabled' : ''}${swap ? ` title="${swap.n} leaves the team"` : ''}>${full ? 'NO ROOM' : (swap ? 'REPLACE<br>' : 'HIRE ') + M(PEOPLE.hireCost(t, p))}</button>`
      : `<button data-act="train" data-id="${p.id}"${p.tr > 0 ? ' class="wait"' : ''}${PEOPLE.canTrain(t, p) && aim && !top ? '' : ' disabled'}${p.tr > 0 ? ` title="Trained lately: training again after ${p.tr} more ${p.tr === 1 ? 'race' : 'races'}"` : ''}>${p.tr > 0 ? `TRAIN AGAIN<br>AFTER ${p.tr} ${p.tr === 1 ? 'RACE' : 'RACES'}` : !PEOPLE.target(p) ? 'AT ITS LIMIT' : top ? `${aim.toUpperCase()}<br>AT ITS LIMIT` : aim ? `TRAIN ${aim.toUpperCase()}<br>${M(PEOPLE.cost(p))}` : 'PICK A SKILL<br>TO TRAIN'}</button>${p.role === 'mgr' ? '' : `<button class="ghost" data-act="fire" data-id="${p.id}"${PEOPLE.canFire(t, p) ? '' : ' disabled'}${last ? ` title="${p.role === 'driver' ? 'Two drivers at the least' : 'The team needs one: hire another to replace'}"` : ''}>${this.sure === p.id ? 'SURE?' : 'FIRE'}</button>`}`; // (the user: RELEASE sounded odd; the manager is only replaced, from the market)
    return `<div class="pc"><div class="top"><b class="ov">${Math.round(PEOPLE.ov(p) * 100)}</b><div class="who"><div class="nm">${p.n}</div><div class="sub">${R.label} · ${M(p.wage)}/day</div></div>${seat}</div>${bars}${fat}<div class="act">${act}</div></div>`;
  },
  team(t) {
    const D = PEOPLE.of(t, 'driver'),
      O = ['crew', 'eng', 'mgr'].flatMap(r => PEOPLE.of(t, r)),
      miss = ['crew', 'eng', 'mgr'].filter(r => !PEOPLE.of(t, r).length);
    return (
      `<div class="body team"><div class="col" data-scr="0"><div class="h">DRIVERS <small>${D.length} / ${ROLE.driver.max}</small></div><div class="sub">Races over 2 hours take two drivers a car, over 6 hours three. A resting driver gets fresh.</div><div class="grid">${D.map(p => this.person(t, p)).join('')}</div>${this.arrows(0)}</div>` +
      `<div class="col" data-scr="1"><div class="h">PIT CREW · ENGINEERS · MANAGER</div><div class="sub">Up to three pit crews: over 2 hours two work in shifts, over 6 hours three; a tired crew is slower and fumbles. One engineer for both cars, or one each.</div>${miss.length ? `<div class="sub no">No ${miss.map(r => ROLE[r].label.toLowerCase()).join(', ')}: hire one</div>` : ''}<div class="grid">${O.map(p => this.person(t, p)).join('')}</div>${this.arrows(1)}</div>` +
      `<div class="col mk" data-scr="2"><div class="h">AVAILABLE</div><div class="sub">New faces after every race</div>${t.market.map((p, i) => this.person(t, p, i)).join('')}${this.arrows(2)}</div></div><div class="foot">Wages <b>${CAREER.money(PEOPLE.wages(t))}</b> a day · paid race by race</div>`
    );
  },

  /* a column of the team's that does not fit (the user's second screen, 1280 × 1024: the market ran off it) gets ▲ ▼ at its foot — no wheel
     in Wallpaper Engine. Whether it fits is known only once it is laid out: measured after each drawing (`fits`), drawn again when it changed */
  arrows(i) {
    const o = this.over && this.over[i];
    return o
      ? `<div class="scr"><button data-act="scr" data-k="${i}" data-d="-1"${o.up ? '' : ' disabled'}>▲</button><button data-act="scr" data-k="${i}" data-d="1"${o.down ? '' : ' disabled'}>▼</button></div>`
      : '';
  },
  fits() {
    const out = [...this.el.querySelectorAll('.team .col[data-scr]')].map(c =>
        c.scrollHeight > c.clientHeight + 2
          ? { up: c.scrollTop > 2, down: c.scrollTop + c.clientHeight < c.scrollHeight - 2 }
          : null
      ),
      k = JSON.stringify(out);
    if (k === this.overK) return false;
    this.overK = k;
    this.over = out;
    return true;
  },
  scroll(i, d) {
    const c = this.el.querySelector(`.team .col[data-scr="${i}"]`);
    if (c) c.scrollTop += d * c.clientHeight * 0.75;
  },
  /* the race's money in one line: what came in less wages and the entry fee — the sum the log and "while you were away" keep (GAME.line) */
  net(s, ev, M) {
    const v = GAME.line(ev, s).sum;
    return `<div class="sum${v < 0 ? ' neg' : ''}"><span>Total</span><b>${v > 0 ? '+' : ''}${M(v)}</b></div>`;
  },
  /* what happened while the wallpaper was off, in a line */
  away() {
    const L = GAME.log;
    if (!L || !L.races.length || L.s < AWAY_MIN) return '';
    const m = L.races.reduce((a, r) => a + r.sum, 0),
      p = L.races.reduce((a, r) => a + r.rep, 0);
    return `<span class="aw">While you were away (${CAREER.when(L.s)}): ${L.races.length} ${L.races.length === 1 ? 'event' : 'events'} · <b class="${m >= 0 ? 'ok' : 'no'}">${CAREER.money(m)}</b> · reputation ${CAREER.signed(p)}</span>`;
  },

  /* ---- the base: a label over every building, a card for each ---- */
  labels(t) {
    if (!MAP.hq.length) return;
    HUD.morph(
      this.tags,
      MAP.hq
        .map(P => {
          const l = BASE.lv(t, P.k),
            b = t.build && t.build.k === P.k;
          return `<button class="tag${this.sel === P.k && this.tab === 'base' ? ' on' : ''}" data-act="bld" data-k="${P.k}"><b>${HQ[P.k].label.toUpperCase()}</b><span>${l ? 'LEVEL ' + l : 'PLOT'}</span>${b ? `<i><u style="width:${(BASE.done(t, Date.now()) * 100).toFixed(1)}%"></u></i>` : ''}</button>`;
        })
        .join('')
    );
    this.place();
  },
  /* the labels follow the buildings on the screen */
  place() {
    if (!this.tags || !MAP.hq.length || typeof camera === 'undefined') return;
    const v = this._v || (this._v = new V3()),
      W = innerWidth,
      H = innerHeight,
      t = GAME.team,
      B = this.tags.children;
    MAP.hq.forEach((P, i) => {
      const e = B[i];
      if (!e) return;
      const lv = BASE.lv(t, P.k),
        h = P.k === 'offices' ? 3.4 * [2, 2, 4, 6][lv] + 4 : P.k === 'tunnel' ? 10 : 11;
      v.set(P.x + (P.vx * P.D) / 2, P.y + h, P.z + (P.vz * P.D) / 2).project(camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      e.style.display = on ? '' : 'none';
      if (on)
        e.style.transform = `translate(${(((v.x + 1) / 2) * W).toFixed(0)}px, ${(((1 - v.y) / 2) * H).toFixed(0)}px) translate(-50%, -100%)`;
    });
  },
  base(t) {
    const M = CAREER.money,
      now = Date.now(),
      pip = l => [1, 2, 3].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('');
    const fx = {
      workshop: l => `Setup +${2 * l} · repairs −${12 * l}%`,
      offices: l => `Deals +${5 * l}%` + (l >= 2 ? ' · a third sponsor' : ''),
      sim: l => `Training ×${(1 + 0.25 * l).toFixed(2)} · tires ${25 * l}% less`,
      tyres: l => `Tyre care +${5 * l}`,
      tunnel: l => `Setup +${(3.5 * l).toFixed(1)}`,
      transport: l => `Entry fees −${8 * l}%` + (l >= 2 ? ` · ${BASE.offers({ hq: { transport: l } })} events` : ''),
      motorhome: l => `Rest ×${(1 + 0.25 * l).toFixed(2)} · tire ${10 * l}% less`,
    };
    return (
      '<div class="body hq">' +
      HQ_KEYS.map(k => {
        const H = HQ[k],
          l = BASE.lv(t, k),
          n = BASE.next(t, k),
          b = t.build && t.build.k === k,
          busy = t.build && !b;
        return (
          `<div class="bc${this.sel === k ? ' sel' : ''}"><div class="top"><div class="nm">${H.label}</div><span class="pips">${pip(l)}</span></div><div class="sub">${H.what}</div><div class="kv"><span>Now</span><b>${l ? fx[k](l) : 'nothing yet'}</b></div>` +
          (n
            ? `<div class="kv"><span>Level ${n.lv}</span><b>${fx[k](n.lv)}</b></div><div class="kv"><span>Cost · time</span><b>${M(n.cost)} · ${CAREER.when(n.hours * 3600)}</b></div>`
            : '<div class="kv"><span>Built to the top</span><b></b></div>') +
          (b
            ? `<div class="prog"><i style="width:${(BASE.done(t, now) * 100).toFixed(1)}%"></i></div><div class="sub">Level ${t.build.lv} ready in ${CAREER.when(Math.max(60, (t.build.end - now) / 1000))}</div>`
            : n
              ? `<button data-act="build" data-k="${k}"${BASE.can(t, k) ? '' : ' disabled'}>${busy ? 'ONE PROJECT AT A TIME' : t.money < n.cost ? 'CANNOT AFFORD' : l ? 'UPGRADE' : 'BUILD'}</button>`
              : '') +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  },

  /* a company's logo for its name (js/logos.js) */
  logo(n) {
    const i = BRANDS.findIndex(b => b.name === n);
    return i < 0 ? n : `<img class="lg" src="${LOGO.url(i)}" alt="${n}">`;
  },
  /* ---- the cars and their paint ---- */
  /* a click in the garage → true when the page is left (never now: a new model is delivered at the base as it stands, ACTION.showcase brings it) */
  garage(b, t, i) {
    const a = b.dataset.act,
      k = b.dataset.k,
      base = GAME.mode === 'base';
    let paint = false;
    if (a === 'half') {
      this.half = k;
      return false;
    }
    if (a === 'up') GARAGE.upgrade(t, i, k);
    else if (a === 'shop') this.shop = this.shop === i ? -1 : i;
    else if (a === 'buy') {
      if (GARAGE.buy(t, i, k)) {
        this.shop = -1;
        if (base) {
          this.car = i;
          GAME.save();
        }
      }
    } else if (a === 'fit') {
      if (GARAGE.seat(t, +b.dataset.j, i) && base) {
        this.car = i;
        GAME.save();
      }
    } else if (a === 'sell') {
      if (GARAGE.sell(t, +b.dataset.j)) GAME.save();
    } // the team's garage
    else if (a === 'scheme') {
      GARAGE.scheme(t, k);
      paint = true;
    } else if (a === 'col') {
      GARAGE.colour(t, i, +k);
      paint = true;
    } else if (a === 'cut') {
      GARAGE.cut(t, +k);
      paint = true;
    } else if (a === 'gloss') {
      const F = PAINT.FINISH;
      t.paint.gloss = F[(F.indexOf(PAINT.finish(t.paint.gloss)) + 1) % F.length][1];
      paint = true;
    }
    if (paint && base) {
      CARS.repaint();
      HQV.flags();
    }
    return false;
  },
  cars(t, base) {
    const M = CAREER.money,
      css = LIVERY.css,
      bar = (n, v, was) =>
        `<div class="st"><span>${n}</span><span class="sb"><i style="width:${(v * 100).toFixed(0)}%"></i>${was !== undefined && was < v - 0.005 ? `<u style="left:${(was * 100).toFixed(0)}%"></u>` : ''}</span><b>${Math.round(v * 100)}</b></div>`;
    const stat = (s, z) =>
      bar('PACE', s.pace, z && z.pace) +
      bar('TYRES', s.tyres, z && z.tyres) +
      bar('ECONOMY', s.fuel, z && z.fuel) +
      bar('STRENGTH', s.tough, z && z.tough);
    const car = (c, i) => {
      const m = MODEL[c.type],
        s = GARAGE.stats(c);
      const ups = Object.keys(UPGRADE)
        .map(k => {
          const U = UPGRADE[k],
            why = GARAGE.why(t, i, k),
            n = c.up[k];
          return `<div class="up"><span>${U.label}</span><span class="pips six">${Array.from({ length: U.max }, (_, j) => `<i class="${j < n ? 'on' : ''}"></i>`).join('')}</span><button data-act="up" data-i="${i}" data-k="${k}"${why ? ' disabled' : ''}>${why && why !== 'cannot afford' ? why.toUpperCase() : n >= U.max ? 'BEST' : M(GARAGE.cost(c, k))}</button></div>`;
        })
        .join('');
      return `<div class="pc car"><div class="top"><b class="ov">${i + 1}</b><div class="who"><div class="nm">${m.name}</div><div class="sub">Car ${i + 1} · worth ${M(GARAGE.trade(c))} traded in</div></div><button class="seat" data-act="shop" data-i="${i}">${this.shop === i ? 'CLOSE' : 'CHANGE'}</button></div>${stat(s, m)}${ups}</div>`;
    };
    const shop =
      this.shop < 0
        ? ''
        : `<div class="h">A NEW CAR FOR SEAT ${this.shop + 1}</div><div class="models">` +
          Object.keys(MODEL)
            .map(k => {
              const m = MODEL[k],
                own = t.cars[this.shop].type === k,
                p = GARAGE.price(t, this.shop, k);
              const how = GARAGE.how(t, this.shop, k),
                label = own
                  ? 'YOURS'
                  : how === 'trade'
                    ? 'TRADE IN ' + (p < 0 ? '+' + M(-p) : M(p))
                    : 'BUY ' + M(m.price); // to the garage at the full price; traded in when it is full or the money short of that
              return `<div class="pc"><div class="top"><div class="who"><div class="nm">${m.name}</div><div class="sub">${M(m.price)}</div></div></div>${stat(m)}<div class="act"><button data-act="buy" data-i="${this.shop}" data-k="${k}"${how ? '' : ' disabled'}>${label}</button></div></div>`;
            })
            .join('') +
          '</div>';
    const G = t.garage || [],
      ups = c =>
        Object.keys(UPGRADE)
          .filter(k => c.up[k])
          .map(k => `${UPGRADE[k].label} ${c.up[k]}`)
          .join(' · ') || 'no upgrades';
    const store =
      `<div class="h">GARAGE · ${G.length} / ${GARAGE.ROOM}</div>` +
      (G.length
        ? `<div class="kept">${G.map((c, j) => `<div class="pc kc"><div class="who"><div class="nm">${MODEL[c.type].name}</div><div class="sub">Pace ${Math.round(GARAGE.stats(c).pace * 100)} · ${ups(c)}</div></div><button data-act="fit" data-j="${j}" data-i="0">TO CAR 1</button><button data-act="fit" data-j="${j}" data-i="1">TO CAR 2</button><button data-act="sell" data-j="${j}">SELL ${M(GARAGE.trade(c))}</button></div>`).join('')}</div>`
        : '<div class="sub">Empty. A car a new one replaces is kept here, upgrades and all: to race again or to sell.</div>');
    const p = t.paint,
      names = GARAGE.names(t),
      spots = GARAGE.livery(t).brands,
      row = (i, n) =>
        `<div class="sw"><span>${n}</span>${PAINT.colours.map(h => `<button data-act="col" data-i="${i}" data-k="${h}" class="${p.pal[i] === h ? 'on' : ''}" style="background:${css(h)}"></button>`).join('')}</div>`;
    const paint =
      `<div class="box paint"><div class="h">PAINT</div><div class="schemes">${GARAGE_SCHEMES.map(k => `<button data-act="scheme" data-k="${k}" class="${p.scheme === k || (k === 'two' && !GARAGE_SCHEMES.includes(p.scheme)) ? 'on' : ''}">${k.toUpperCase()}</button>`).join('')}</div>${row(0, 'BODY')}${row(1, 'SECOND')}${row(2, 'LINE')}` +
      `<div class="act"><span class="cut"><button data-act="cut" data-k="-1">‹</button><b>VARIANT ${GARAGE.cutOf(p) + 1} / 8</b><button data-act="cut" data-k="1">›</button></span><button data-act="gloss">${PAINT.finish(p.gloss)[0]}</button></div><div class="sub">${base ? 'Seen at once on the car before its garage.' : 'On the cars from the next race.'}</div>` +
      `<div class="h" style="margin-top:8px">ON THE CAR</div>` +
      (names.length
        ? names
            .map((n, j) => {
              const i = BRANDS.findIndex(b => b.name === n),
                at = GARAGE.PLACE.filter((_, k) => spots[k] === i);
              return `<div class="on">${this.logo(n)}<span>${at.length === 8 ? 'all over the car' : at.join(', ')}${j === 0 && names.length > 1 ? ` <i>+${Math.round((PAINT.main - 1) * 100)}% for the doors</i>` : ''}</span></div>`;
            })
            .join('')
        : '<div class="sub">No sponsor signed: the cars carry no names.</div>') +
      '</div>';
    if (this.shop >= 0)
      return `<div class="body garage one"><div class="col"><div class="sub">The car you have goes to the garage, upgrades and all — to race again or to sell for ${M(GARAGE.trade(t.cars[this.shop]))}. With the garage full or the money short of the full price it is traded in for that.${base ? ' A new car is delivered at once.' : ''}</div><button class="back" data-act="shop" data-i="${this.shop}">BACK TO THE CARS</button>${shop}</div></div>`; // nothing scrolls: the models have the panel to themselves
    // with the car looked at (the paint at the base) one half at a time, chosen above it: nothing to scroll to, Wallpaper Engine has no scrolling
    // (the team's garage a part of its own there)
    const one = this.aside ? this.half || 'paint' : '',
      pick = one
        ? `<div class="schemes halves">${[
            ['paint', 'PAINT'],
            ['cars', 'CARS AND UPGRADES'],
            ['garage', `GARAGE · ${G.length}`],
          ]
            .map(([k, n]) => `<button data-act="half" data-k="${k}" class="${one === k ? 'on' : ''}">${n}</button>`)
            .join('')}</div>`
        : '';
    // between races the two seats on the left, and on the right the paint or the garage (under the seats six cars went past the panel's foot)
    const right = this.half === 'garage' ? 'garage' : 'paint',
      flip = `<div class="schemes halves">${[
        ['paint', 'PAINT'],
        ['garage', `GARAGE · ${G.length}`],
      ]
        .map(([k, n]) => `<button data-act="half" data-k="${k}" class="${right === k ? 'on' : ''}">${n}</button>`)
        .join('')}</div>`;
    if (!one)
      return `<div class="body garage"><div class="col"><div class="grid">${t.cars.map(car).join('')}</div></div><div class="col">${flip}${right === 'garage' ? store : paint}</div></div>`;
    return `<div class="body garage one">${pick}${one === 'cars' ? `<div class="col"><div class="grid">${t.cars.map(car).join('')}</div></div>` : one === 'garage' ? `<div class="col">${store}</div>` : `<div class="col">${paint}</div>`}</div>`;
  },

  /* ---- the series: the table, the rival, the seasons before ---- */
  series(t) {
    const W = t.world;
    if (!W) return '';
    const T = WORLD.table(t),
      R = WORLD.rival(t),
      css = LIVERY.css,
      col = q => css(q.mine ? t.paint.pal[0] : LIVERY.roll(q.paint).pal[0]);
    const rows = T.map(x => {
      const q = x.q;
      return `<div class="r${q.mine ? ' me' : ''}${R && q.id === R.id ? ' rv' : ''}"><b class="p">${x.pos}</b><i style="background:${col(q)}"></i><span class="nm2">${q.name}${R && q.id === R.id ? ' · RIVAL' : ''}</span><span class="st2">${q.mine ? 'your team' : STYLE[q.style].say}</span><span class="md">${q.mine ? MODEL[t.cars[0].type].name : MODEL[q.type].name}</span><span class="pt">${x.pts}</span></div>`;
    }).join('');
    const me = T.find(x => x.q.mine),
      next = SEASON.share[me.pos - 1] ? CAREER.money(WORLD.prize(t, me.pos)) : 'nothing';
    return (
      `<div class="body series"><div class="col"><div class="h">THE TABLE · ROUND ${W.round} OF ${SEASON.rounds}</div><div class="tb"><div class="r hd"><b class="p">P</b><i></i><span class="nm2">TEAM</span><span class="st2">KNOWN FOR</span><span class="md">CAR</span><span class="pt">PTS</span></div>${rows}</div></div>` +
      `<div class="col side"><div class="box"><div class="h">YOUR TEAM</div><div class="nm">${t.name}</div><div class="sub">P${me.pos} with ${me.pts} points. Every race counts: ${POINTS.slice(0, 5).join(', ')}… for the first ten cars.</div><div class="kv"><span>As it stands the season pays</span><b>${next}</b></div><button data-act="rename">ANOTHER NAME</button></div>` +
      (R
        ? `<div class="box"><div class="h">THE RIVAL</div><div class="nm">${R.name}</div><div class="sub">Next ${T.find(x => x.q.id === R.id).pos < me.pos ? 'above' : 'below'} in the table · ${STYLE[R.style].say} · ${MODEL[R.type].name}</div><div class="sub">A race finished ahead of them: reputation +${SEASON.rival}.</div></div>`
        : '') +
      (W.champs.length
        ? `<div class="box"><div class="h">SEASONS BEFORE</div>${W.champs.map(c => `<div class="kv"><span>Season ${c.season}: ${c.name}</span><b>you P${c.place}</b></div>`).join('')}</div>`
        : '') +
      `<div class="box io"><div class="h">SAVE · EXPORT / IMPORT</div><div class="acts">${SAVEIO.rows()
        .map(([a, l]) => `<button data-act="io" data-k="${a}">${l}</button>`)
        .join('')}</div><div class="sub">${SAVEIO.note()}</div></div>` +
      `<div class="box danger"><div class="h">NEW CAREER</div><div class="sub">Start again from nothing: money, people, cars, base and the series all go. The career you have now is kept on this computer as a backup.</div><button data-act="anew">${this.sure === 'anew' ? 'SURE? START OVER' : 'START A NEW CAREER'}</button></div>` +
      '</div></div>'
    ); // the career moved to another screen (js/transfer.js); in Wallpaper Engine the only way out
  },
};
