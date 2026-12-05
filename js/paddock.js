'use strict';
/* ===== The paddock: between two races (until the base, stage 10, is built) =====
   What the last race brought, the events on offer (track, length, forecast, field, purse), the licence, the sponsors. Nobody clicks:
   the team manager picks when the clock runs out (PADDOCK_T). DOM like the HUD (HUD.morph), clicks by data-act.                  */
const PADDOCK = {
  on: false, el: null, t: 0, tab: 'race', sure: 0, sureT: 0,
  WC: { clear: '#f2cf55', fair: '#a9cbe6', overcast: '#7f8b98', rain: '#3b7fd2', storm: '#26457f', fog: '#c9ced3', drying: '#9fb4c4' },
  open() { if (!this.el) this.build(); this.on = true; this.el.hidden = false; if (HUD.el) HUD.el.style.display = 'none'; this.draw(); },
  close() { this.on = false; if (this.el) this.el.hidden = true; if (HUD.el) HUD.el.style.display = ''; },
  build() {
    const e = this.el = document.createElement('div'); e.id = 'paddock'; e.hidden = true; document.body.appendChild(e);
    e.addEventListener('click', ev => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; const i = +b.dataset.i, t = GAME.team; GAME.waitT = Math.max(GAME.waitT, 60);
      if (b.dataset.act === 'enter') { if (GAME.pick(i)) { b.textContent = 'LOADING…'; this.el.classList.add('going'); } }
      else if (b.dataset.act === 'upgrade') CAREER.upgrade(t); else if (b.dataset.act === 'sign') CAREER.sign(t, i); else if (b.dataset.act === 'tab') this.tab = b.dataset.tab;
      else if (b.dataset.act === 'hire') PEOPLE.hire(t, i); else if (b.dataset.act === 'train') PEOPLE.train(t, +b.dataset.id); else if (b.dataset.act === 'seat') PEOPLE.seat(t, +b.dataset.id);
      else if (b.dataset.act === 'fire') { const id = +b.dataset.id; if (this.sure === id) { PEOPLE.fire(t, id); this.sure = 0; } else { this.sure = id; this.sureT = 4; } }   // twice: letting someone go is not undone
      t.slots = PEOPLE.slots(t); GAME.save(); this.draw(); });
  },
  update(dt) { if (!this.on || GAME.leaving) return; GAME.waitT -= dt; if (GAME.waitT <= 0) { const O = GAME.offer; CAREER.manage(GAME.team); GAME.pick(O.indexOf(CAREER.pick(GAME.team, O))); return; } if ((this.sureT -= dt) <= 0) this.sure = 0; if ((this.t -= dt) <= 0) { this.t = 0.5; this.draw(); } },

  /* the lap of an event, small: its track is laid out once (a tenth of a second), not saved */
  lap(ev) {
    if (!ev.T) { const T = TRACKGEN.build(ev.track); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
      const k = Math.min(150 / (x1 - x0), 84 / (z1 - z0)), ox = (170 - (x1 - x0) * k) / 2 - x0 * k, oz = (96 - (z1 - z0) * k) / 2 - z0 * k; let d = ''; for (let i = 0; i < T.N; i += 3) d += (i ? 'L' : 'M') + (T.x[i] * k + ox).toFixed(1) + ' ' + (T.z[i] * k + oz).toFixed(1);
      Object.defineProperty(ev, 'T', { value: { d: d + 'Z', km: T.L / 1000, turns: T.corners.length, sx: T.x[0] * k + ox, sz: T.z[0] * k + oz }, enumerable: false, configurable: true }); }
    return ev.T;
  },
  sky(ev) {
    const P = CAREER.forecast(ev), L = ev.mins * 60, seg = P.map((p, i) => { const b = i + 1 < P.length ? P[i + 1][0] : L; return `<i style="flex:${Math.max(0.001, b - p[0]).toFixed(0)};background:${this.WC[p[1]]}"></i>`; }).join(''), wet = k => k === 'rain' || k === 'storm';
    const w = P.find(p => p[0] > 0 && wet(p[1]) !== wet(P[0][1])), say = wet(P[0][1]) ? (w ? 'Wet, drying at ' : 'Wet all race') : (w ? 'Dry, rain at ' : 'Dry'), at = w ? CAREER.when(w[0]) : '';
    return `<div class="sky"><div class="wb">${seg}</div><span>${say}${at}</span></div>`;
  },
  draw() {
    const G = GAME, t = G.team, s = G.sum, M = CAREER.money, L = CAREER.next(t); if (!t || !G.offer) return;
    const head = `<div class="bar"><span class="t">PADDOCK</span><span class="tabs"><button data-act="tab" data-tab="race" class="${this.tab === 'race' ? 'on' : ''}">NEXT RACE</button><button data-act="tab" data-tab="team" class="${this.tab === 'team' ? 'on' : ''}">TEAM</button></span><span><small>FUNDS</small>${M(t.money)}</span><span><small>REPUTATION</small>${t.rep}</span><span><small>LICENCE</small>${LICENCE[t.lic].name}</span><span><small>RACES</small>${t.races}</span><span class="clock">Team manager decides in <b>${HUD.tm(Math.max(0, G.waitT))}</b></span></div>`;
    const last = !s ? '' : `<div class="col last"><div class="h">LAST RACE</div><div class="nm">${G.event.name}</div><div class="sub">${CAREER.len(G.event.mins)} · ${G.event.n} cars</div>${HUD.table(s.rows || [])}`
      + `<div class="money"><div><span>Prize money</span><b>${M(s.prize)}</b></div><div><span>Sponsors</span><b>${M(s.pay)}</b></div>${s.bonus.map(b => `<div class="good"><span>${b.name} bonus</span><b>${M(b.sum)}</b></div>`).join('')}<div><span>Wages</span><b>${M(-(s.wages || 0))}</b></div><div><span>Entry fee</span><b>${M(-(G.event.paid || 0))}</b></div><div class="rep"><span>Reputation</span><b>+${s.rep}</b></div></div>`
      + (s.ended.length ? `<div class="sub">Contract over: ${s.ended.join(', ')}</div>` : '') + '</div>';
    const cards = G.offer.map((e, i) => { const T = this.lap(e), poor = e.fee > t.money;
      return `<div class="ev${e.club ? ' club' : ''}"><div class="len">${CAREER.len(e.mins)}</div><svg viewBox="0 0 170 96"><path d="${T.d}"/><circle cx="${T.sx.toFixed(1)}" cy="${T.sz.toFixed(1)}" r="3.2"/></svg>`
        + `<div class="nm">${e.name}</div><div class="sub">${BIOMES[e.track.biome].name} · ${T.km.toFixed(2)} km · ${T.turns} turns</div>${this.sky(e)}`
        + `<div class="kv"><span>Field</span><b>${e.n} cars · ${CAREER.field(e.str)}</b></div><div class="kv"><span>Purse</span><b>${M(e.purse)}</b></div><div class="kv"><span>Win</span><b>${M(CAREER.paid(e, 1))}</b></div><div class="kv"><span>Entry</span><b>${e.fee ? M(e.fee) : 'free'}</b></div>`
        + `<button data-act="enter" data-i="${i}"${poor ? ' disabled' : ''}>${poor ? 'CANNOT AFFORD' : 'ENTER'}</button></div>`; }).join('');
    const lic = `<div class="box"><div class="h">LICENCE ${LICENCE[t.lic].name}</div><div class="sub">Races up to ${CAREER.len(Math.max(...CAREER.mins(t))).toLowerCase()}</div>` + (L ? `<div class="kv"><span>Next: ${L.name}</span><b>${CAREER.len(L.mins[0])} races</b></div><div class="kv"><span>Reputation</span><b class="${t.rep >= L.rep ? 'ok' : 'no'}">${t.rep} / ${L.rep}</b></div><div class="kv"><span>Fee</span><b class="${t.money >= L.fee ? 'ok' : 'no'}">${M(L.fee)}</b></div><button data-act="upgrade"${CAREER.can(t) ? '' : ' disabled'}>UPGRADE</button>` : '<div class="sub">The highest there is</div>') + '</div>';
    const spo = `<div class="box"><div class="h">SPONSORS <small>${t.sponsors.length} / ${t.slots}</small></div>` + t.sponsors.map(c => `<div class="sp on"><b>${c.name}</b><span>${M(c.per)} a race · ${c.left} left</span><span class="${c.got ? 'ok' : ''}">${c.got ? 'Bonus won: ' + M(c.bonus) : `Bonus ${M(c.bonus)} for ${CAREER.goal(c.goal)} · ${c.have} of ${c.goal.need}`}</span></div>`).join('')
      + t.pitch.map((c, i) => `<div class="sp"><b>${c.name} <small>${c.what}</small></b><span>${M(c.per)} a race · ${c.races} races</span><span>Bonus ${M(c.bonus)} for ${CAREER.goal(c.goal)}</span><button data-act="sign" data-i="${i}"${t.sponsors.length >= t.slots ? ' disabled' : ''}>SIGN</button></div>`).join('') + '</div>';
    HUD.morph(this.el, this.tab === 'team' ? `<div class="pad">${head}${this.team(t)}</div>` : `<div class="pad">${head}<div class="body">${last}<div class="col next"><div class="h">NEXT EVENT</div><div class="evs">${cards}</div></div><div class="col side">${lic}${spo}</div></div></div>`);
  },

  /* ---- the team: the people, who drives which car, who could be hired ---- */
  person(t, p, i) {
    const R = ROLE[p.role], M = CAREER.money, hire = i !== undefined, full = hire && PEOPLE.of(t, p.role).length >= R.max, poor = hire && t.money < p.wage * STAFF.sign;
    const bars = R.stats.map(k => `<div class="st"><span>${k.toUpperCase()}</span><span class="sb"><i style="width:${(p.s[k] * 100).toFixed(0)}%"></i><u style="left:${(p.pot * 100).toFixed(0)}%"></u></span><b>${Math.round(p.s[k] * 100)}</b></div>`).join('');
    const seat = p.role === 'driver' && !hire ? `<button class="seat s${p.seat}" data-act="seat" data-id="${p.id}">${p.seat < 0 ? 'RESTING' : 'CAR ' + (p.seat + 1)}</button>` : '';
    const fat = p.role === 'driver' ? `<div class="st fat"><span>FATIGUE</span><span class="sb"><i style="width:${(p.fat * 100).toFixed(0)}%;background:${p.fat > 0.55 ? '#ef4a3c' : p.fat > 0.3 ? '#f4c534' : '#5ed17a'}"></i></span><b>${Math.round(p.fat * 100)}</b></div>` : '';
    const act = hire ? `<button data-act="hire" data-i="${i}"${full || poor ? ' disabled' : ''}>${full ? 'NO ROOM' : 'HIRE ' + M(p.wage * STAFF.sign)}</button>`
      : `<button data-act="train" data-id="${p.id}"${PEOPLE.canTrain(t, p) ? '' : ' disabled'}>${p.tr > 0 ? 'AGAIN IN ' + p.tr : 'TRAIN ' + M(PEOPLE.cost(p))}</button><button class="ghost" data-act="fire" data-id="${p.id}"${p.role === 'driver' && PEOPLE.of(t, 'driver').length <= 2 ? ' disabled' : ''}>${this.sure === p.id ? 'SURE?' : 'RELEASE'}</button>`;
    return `<div class="pc"><div class="top"><b class="ov">${Math.round(PEOPLE.ov(p) * 100)}</b><div class="who"><div class="nm">${p.n}</div><div class="sub">${R.label} · ${M(p.wage)}/day</div></div>${seat}</div>${bars}${fat}<div class="act">${act}</div></div>`;
  },
  team(t) {
    const D = PEOPLE.of(t, 'driver'), O = ['crew', 'eng', 'mgr'].flatMap(r => PEOPLE.of(t, r)), miss = ['crew', 'eng', 'mgr'].filter(r => !PEOPLE.of(t, r).length);
    return `<div class="body team"><div class="col"><div class="h">DRIVERS <small>${D.length} / ${ROLE.driver.max}</small></div><div class="sub">Races over 2 hours take two drivers a car, over 6 hours three. A resting driver gets fresh.</div><div class="grid">${D.map(p => this.person(t, p)).join('')}</div></div>`
      + `<div class="col"><div class="h">PIT CREW · ENGINEERS · MANAGER</div>${miss.length ? `<div class="sub no">Nobody as ${miss.map(r => ROLE[r].label.toLowerCase()).join(', ')}: the team makes do</div>` : ''}<div class="grid">${O.map(p => this.person(t, p)).join('')}</div></div>`
      + `<div class="col mk"><div class="h">AVAILABLE</div><div class="sub">New faces after every race</div>${t.market.map((p, i) => this.person(t, p, i)).join('')}</div></div><div class="foot">Wages <b>${CAREER.money(PEOPLE.wages(t))}</b> a day · paid race by race</div>`;
  }
};
