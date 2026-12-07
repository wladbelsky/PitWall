'use strict';
/* ===== Moments: what in a race is worth a second look =====
   Pure: reads the race (R), keeps its notes on it (R.mo, not saved), changes nothing of it. A moment: { t, until, k, text, cars: [indices],
   score }. The HUD says it, the director looks at its cars while it lasts (MOMENTS.hot).
   lead   the lead changes hands on the road          duel   two cars nose to tail a quarter of a minute, for the podium or with the player's (not more than one in 40 s)
   rain   the track gets wet with the field on slicks  podium  one of the player's cars comes into the first three
   photo  first and second at the flag less than a second apart                                                                */
const MOMENTS = {
  scan(R, dt) {
    const M = R.mo || (R.mo = { list: [], lead: -1, near: new Map(), wet: R.wet, top: new Map(), t: 0, fin: false }); if ((M.t += dt) < 0.5) return; const el = M.t; M.t = 0; if (R.flag === 'grid') return;
    const A = R.rank || R.cars, f = R.first, green = R.flag === 'green', say = (k, text, cars, w, score) => { M.list.push({ t: R.t, until: R.t + w, k, text, cars, score }); if (M.list.length > 30) M.list.shift(); }, pick = W => W[Math.floor(R.t * 7.3) % W.length];   // a line in one of its ways (the user: always the same); the race's own clock picks, so it stays pure
    if (f && green && R.t > R.go + 25 && M.lead >= 0 && M.lead !== f.i) { const o = R.all[M.lead]; if (!o.done && o.mode === 'race') say('lead', f.mine && o.mine ? pick([`#${f.no} takes the lead from its team mate #${o.no}`, `#${f.no} passes team mate #${o.no} for the lead`]) : pick([`#${f.no} takes the lead from #${o.no}`, `New leader: #${f.no}, past #${o.no}`, `#${f.no} goes into the lead ahead of #${o.no}`]), [f.i, o.i], 10, 8); } if (f) M.lead = f.i;
    for (let i = 1; i < A.length; i++) {
      const a = A[i - 1], b = A[i], key = a.i * 64 + b.i, ok = green && a.mode === 'race' && b.mode === 'race' && !a.done && !b.done && (i <= 3 || a.mine || b.mine) && a.p - b.p > 0 && a.p - b.p < Math.max(8, b.v * 0.45); let q = M.near.get(key);
      if (!ok) { if (q) M.near.delete(key); continue; } if (!q) M.near.set(key, q = { t: 0, said: -1e9 }); q.t += el;
      if (q.t > 14 && R.t - q.said > 240 && R.t - (M.duel || -1e9) > 40) { q.said = M.duel = R.t; const W = a.mine && b.mine ? [`Team mates nose to tail: #${a.no} and #${b.no} for P${a.pos}`, `Team mates fight for P${a.pos}: #${a.no} ahead of #${b.no}`] : [`#${b.no} is all over #${a.no} for P${a.pos}`, `Nose to tail for P${a.pos}: #${a.no} and #${b.no}`, `#${a.no} cannot shake off #${b.no} — P${a.pos} at stake`]; say('duel', i === 1 && !(a.mine && b.mine) ? pick([`The fight for the lead: #${a.no} and #${b.no}`, `#${b.no} hunts the leader, #${a.no}`, `Up front, #${a.no} and #${b.no} are wheel to wheel`]) : pick(W), [a.i, b.i], 12, i === 1 ? 7 : a.mine || b.mine ? 6 : 4); }
    }
    if (M.wet < 0.22 && R.wet >= 0.22) { const on = R.cars.filter(c => c.mode === 'race'); if (on.filter(c => c.tyre !== 'W').length > on.length / 2) say('rain', pick(['The track is wet and the field is on slicks', 'Wet track, slick tyres — who blinks first?', 'Rain, and nearly everybody on slicks']), on.filter(c => c.mine).map(c => c.i), 14, 6); } M.wet = R.wet;
    // a slow stop (the user: a tired crew errs, and it is a moment): a car of the player's or of the first six, held in its box by a sticking wheel nut
    const S = M.slip || (M.slip = new Map()); for (const c of R.cars) if (c.mode === 'pit' && c.pit === 1 && c.call && c.call.slip && c.stop > 2 && (c.mine || c.pos <= 6) && S.get(c.i) !== c.stops) { S.set(c.i, c.stops); say('slow', pick([`A slow stop for #${c.no}: a wheel nut sticks`, `Trouble in the pits for #${c.no} — held on the jacks`, `#${c.no} loses time in the box, P${c.pos} at risk`]), [c.i], 10, c.mine ? 7 : 6); }
    for (const c of R.cars) if (c.mine) { const was = M.top.get(c.i); if (was > 3 && c.pos <= 3 && green && c.mode === 'race') say('podium', pick([`#${c.no} is up to P${c.pos}`, `#${c.no} into the podium places, P${c.pos}`, `P${c.pos} for #${c.no} — on the podium now`]), [c.i], 10, 7); M.top.set(c.i, c.pos); }
    if (R.flag === 'end' && !M.fin) { const D = A.filter(c => c.done); if (D.length >= 2) { M.fin = true; const g = D[1].endT - D[0].endT; if (D[1].lap === D[0].lap && g < 1) say('photo', pick([`A finish by ${g.toFixed(2)} s: #${D[0].no} from #${D[1].no}`, `Photo finish! #${D[0].no} beats #${D[1].no} by ${g.toFixed(2)} s`, `#${D[0].no} holds off #${D[1].no} by ${g.toFixed(2)} s`]), [D[0].i, D[1].i], 15, 9); } }
  },
  /* the cars of the moments that last: index → how much they are worth */
  hot(R) { const S = new Map(), M = R.mo; if (M) for (const m of M.list) if (m.until > R.t) for (const i of m.cars) S.set(i, Math.max(S.get(i) || 0, m.score)); return S; }
};
