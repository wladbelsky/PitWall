'use strict';
/* ===== The race as a model: tyres, fuel, drivers, strategy, weather; time away; what is saved =====
   Pure, as js/race.js: RACE drives the cars step by step, SIM says how fast each can go and when it comes in:
     pace(R, c)   the share of the profile's speed a car has now: its driver, tyres, fuel, how tired, how hurt
     use(R, c, d) what d metres take from its tyres and its tank;  plan(R, c) on its way to the pits' entry: in, or on?
     weather(R, dt) the race's own sky: the weather it was given, the track getting wet and drying
     ahead(R, s)  s seconds worked out lap by lap, without the screen; then the cars are set back on the road
     save / load  the race as plain data
   A tyre: S M H for the dry, W for the wet. `wear` 0 new … 1 gone. Fuel in kg.                                   */
const WX = {
  // cloud: how much of the sky; over: 1 a closed grey sky; sun: what is left of it; rain 0..1; mist in the valleys; haze ×; wind ×
  clear: { cloud: 0.12, over: 0, sun: 1, rain: 0, mist: 0, haze: 1, wind: 0.7 },
  fair: { cloud: 0.5, over: 0.05, sun: 0.97, rain: 0, mist: 0, haze: 1.1, wind: 1 },
  overcast: { cloud: 1, over: 0.8, sun: 0.3, rain: 0, mist: 0.1, haze: 1.8, wind: 1.2 },
  rain: { cloud: 1, over: 0.92, sun: 0.17, rain: 0.6, mist: 0.3, haze: 3.4, wind: 1.6 },
  storm: { cloud: 1, over: 1, sun: 0.08, rain: 1, mist: 0.3, haze: 4.6, wind: 3 },
  fog: { cloud: 0.8, over: 0.6, sun: 0.42, rain: 0, mist: 1.15, haze: 3.6, wind: 0.4 },
};
const WET_T = 110,
  DRY_T = 480,
  LINE_T = 190; // s: a dry track soaked in full rain; dry again; the racing line alone
const TYRE = {
  // grip, km before they go off; W: rain tyres
  S: { grip: 1.007, km: 150 },
  M: { grip: 1, km: 230 },
  H: { grip: 0.993, km: 330 },
  W: { grip: 0.965, km: 200 },
};
const FUEL = { tank: 110, burn: 0.00058, kg: 0.00027, rate: 2.6 }; // kg; kg a metre; of the pace a kg costs; kg a second at the pump
const STINT = 70 * 60; // s a driver may stay in the car
const SHIFT = { hour: 0.15, speed: 0.3, care: 0.4 }; // a pit crew's tiredness an hour at work; what all of it takes off its speed, its care (the user: the crews in shifts, tired ones err)
const SIM = {
  v: 9,
  /* what a race is given at the start: a crew for every car, tyres and fuel, the sky's plan */
  setup(R, list, opt) {
    const r = mulberry32((opt.seed || 1) * 977 + 5),
      long = R.len > 2.5 * 3600;
    R.must = R.len >= 25 * 60 ? 1 : 0;
    R.w = this.sky(R, opt, r);
    R.soil = opt.soil || [1, 1];
    R.darkT = opt.dark || null;
    R.dark = R.darkT ? R.darkT[0] : 0;
    R.hot = opt.heat === undefined ? 0.45 : opt.heat;
    R.grit = lerp(0.92, 1.1, mulberry32(R.T.seed ^ 0x6a17)());
    this.warm(R);
    R.cars.forEach((c, i) => {
      const e = list[i],
        n = R.len > 6 * 3600 ? 3 : R.len > 2 * 3600 ? 2 : 1;
      c.dv = e.dv
        ? e.dv.slice(0, n)
        : Array.from({ length: n }, (_, k) => {
            const b = k ? clamp(e.rating + (r() - 0.5) * 0.12, 0.02, 0.98) : e.rating,
              q = () => +clamp(b + (r() - 0.5) * 0.14, 0.02, 0.98).toFixed(3);
            return { pace: b, cons: q(), rain: q(), night: q(), stam: q(), fat: 0 };
          });
      c.crew = c.dv.map(d => d.pace);
      if (e.kit && e.kit.crews) e.kit.crews = e.kit.crews.slice(0, n); // the team's pit crews, the freshest first: one in a race up to 2 hours, two in shifts to 6, three past that
      c.kit =
        e.kit ||
        (() => {
          const q = () => +clamp(e.rating + (r() - 0.5) * 0.14, 0.02, 0.98).toFixed(3);
          return {
            speed: q(),
            care: q(),
            setup: q(),
            tyres: q(),
            strat: q(),
            pace: +lerp(0.44, 0.6, e.rating).toFixed(3),
          };
        })();
      c.dr = 0;
      c.rating = c.crew[0];
      c.stint = 0;
      c.stops = 0;
      c.call = null;
      c.fuel = Math.min(FUEL.tank, this.need(R, c, R.len + R.T.lap * 2) * 1.03 + 2);
      c.tyre =
        R.w.wet > 0.3
          ? 'W'
          : long
            ? this.compound(
                R,
                c,
                Math.min(c.fuel / (R.T.L * this.burn(c)), c.crew.length > 1 ? STINT / R.T.lap - 1.2 : 1e9)
              )
            : r() < 0.5
              ? 'S'
              : 'M';
      c.wear = 0;
      c.dirt = this.clean();
    }); /* the leader drives on to the line once the time is up: up to a lap more, and the slow lap after the flag (the user, 2026-12-09: with fuel for the time alone the field came in on the last lap) */
  },
  /* the sky this race gets: what it starts with, and now and then something else */
  sky(R, opt, r) {
    const W = opt.wx || { clear: 3, fair: 3, overcast: 2, rain: 1 },
      pick = () => {
        let t = r() * Object.values(W).reduce((a, b) => a + b, 0);
        for (const k in W) if ((t -= W[k]) <= 0) return k;
        return 'clear';
      },
      plan = [];
    const k0 = WX[opt.weather] ? opt.weather : opt.weather === 'drying' ? 'fair' : pick();
    plan.push([0, k0]);
    if (!opt.weather)
      for (let t = lerp(1200, 3600, r()); t < R.len + 1800; t += lerp(1200, 4800, r())) plan.push([t, pick()]);
    const w = {
      plan,
      kind: k0,
      rain: WX[k0].rain,
      sun: WX[k0].sun,
      wet: WX[k0].rain ? 1 : opt.weather === 'drying' ? 0.8 : 0,
      line: opt.weather === 'drying' ? 0.95 : 0,
    };
    if (opt.wet !== undefined) w.wet = opt.wet;
    return w;
  },
  weather(R, dt) {
    if (R.darkT) R.dark = R.darkT[clamp(Math.floor(R.t / 600), 0, R.darkT.length - 1)];
    this.warm(R); // how dark it is: ACTION works it out from the sun when the race starts
    const w = R.w;
    let k = w.kind;
    for (const [t, q] of w.plan) if (R.t >= t) k = q;
    w.kind = k;
    const g = WX[k],
      e = 1 - Math.exp(-dt / 14);
    w.rain += (g.rain - w.rain) * e;
    w.sun += (g.sun - w.sun) * e;
    const r = w.rain > 0.05;
    w.wet = clamp(w.wet + dt * (r ? w.rain / WET_T : -(0.4 + w.sun) / DRY_T), 0, 1);
    w.line = clamp(w.line + dt * (r ? -w.rain / 60 : (0.4 + w.sun) / LINE_T), 0, 1);
    R.wet = clamp(w.wet * (1 - 0.5 * w.line), 0, 1);
  },
  /* kg to go s seconds at racing speed */
  /* kg a metre: the car's own thirst */
  burn(c) {
    return FUEL.burn * ((c.kit && c.kit.burn) || 1);
  },
  need(R, c, s) {
    return (s / R.T.lap) * R.T.L * this.burn(c);
  },
  /* a tyre's grip: wear takes a little, then a lot; slicks on a wet road and rain tyres on a dry one are slow */
  grip(R, c) {
    const T = TYRE[c.tyre],
      w = c.wear,
      m = T.grip * (1 - 0.012 * w - 0.07 * smoothstep(0.62, 1.05, w));
    return c.tyre === 'W' ? m * (1 - 0.03 * (1 - R.wet) ** 2) : m * (1 - 0.15 * R.wet);
  },
  /* the driver at the wheel: pace is the rating; the wet, the dark, fatigue and the car's setup move it */
  drv(c) {
    return (c.dv && c.dv[c.dr]) || null;
  },
  pace(R, c) {
    // the dark counts as much as the track is unlit (T.litShare, the user): under floodlights all the way a driver's night is worth a fifth
    const d = this.drv(c),
      k = c.kit,
      tired = 0.004 * Math.min(c.stint / STINT, 2.5) ** 2 * (d ? 1.6 - 1.2 * d.stam : 1),
      eff =
        c.rating +
        (d
          ? (d.rain - 0.5) * 0.16 * R.wet +
            (d.night - 0.5) * 0.2 * (R.dark || 0) * (1 - 0.8 * (R.T.litShare === undefined ? 1 : R.T.litShare)) -
            d.fat * 0.15
          : 0) +
        (k ? (k.setup - 0.5) * 0.06 + (k.pace === undefined ? 0 : (k.pace - 0.5) * 0.5) : 0);
    return (0.972 + 0.028 * eff) * this.grip(R, c) * (1 - FUEL.kg * c.fuel) - tired;
  },
  /* the pit crew at work now: the race in equal shifts one after another, each crew as tired as it came plus its hours into its own shift (a rival's, or a save from before: fresh) */
  crew(R, c) {
    const k = c.kit || {},
      L = k.crews;
    if (!L || !L.length)
      return { speed: k.speed === undefined ? 0.5 : k.speed, care: k.care === undefined ? 0.5 : k.care, fat: 0 };
    const n = L.length,
      run = Math.max(0, R.t - R.go),
      j = Math.min(n - 1, Math.floor(run / (R.len / n))),
      q = L[j],
      fat = clamp(q.fat + (SHIFT.hour * (run - (j * R.len) / n)) / 3600, 0, 1);
    return { speed: clamp(q.speed - SHIFT.speed * fat, 0, 1), care: clamp(q.care - SHIFT.care * fat, 0, 1), fat };
  },
  /* how much likelier a mistake is: slicks in the wet, worn tyres */
  risk(R, c) {
    const d = this.drv(c);
    return (
      (c.tyre === 'W' ? 1 + 0.5 * (1 - R.wet) : 1 + 3.5 * R.wet) *
      (1 + smoothstep(0.6, 1, c.wear)) *
      (d ? lerp(1.45, 0.65, d.cons) : 1)
    );
  },
  /* how fast the tyres go, against their nominal life: the wrong tyre for the weather, a car hard on them */
  rub(R, c) {
    return (
      (c.tyre === 'W' ? 1 + 4 * (1 - R.wet) ** 2 : 1 + R.wet) * (c.kit ? 1.15 - 0.3 * c.kit.tyres : 1) * (R.tw || 1)
    );
  },
  /* how hot the track is, 0..1, and what that and its asphalt do to the tyres (`R.tw`, ×0.85 … ×1.2 and the circuit's grit ×0.92 … ×1.1): the biome's
     days (`heat`, the desert 1, the north 0.2) under the sun, less under cloud, little at night (the user, 2026-12-09: no hards in 24 hours) */
  warm(R) {
    const w = R.w,
      h = R.hot === undefined ? 0.45 : R.hot;
    R.heat = clamp(0.2 * h + (w ? w.sun : 1) * (1 - (R.dark || 0)) * (0.1 + 0.9 * h), 0, 1);
    R.tw = lerp(0.85, 1.2, R.heat) * (R.grit || 1);
  },
  /* the dry compound for a stint of n laps (the user, 2026-12-09: no hards were ever fitted, not in 24 hours — more than an hour to go was always
     mediums): of those lasting it with a lap and a half to spare, the one with the best grip over it — wear takes a little, then past 62 % a lot
     (`grip`); none lasts, the hardest. Hards on a hot day, a rough circuit or a car hard on its tyres; mediums at night; softs for a short stint */
  compound(R, c, n) {
    let best = 'H',
      bg = -1;
    for (const k of ['S', 'M', 'H']) {
      const w = (R.T.L * this.rub(R, { tyre: k, kit: c.kit })) / (TYRE[k].km * 1000),
        e = n * w;
      if ((n + 1.5) * w > 0.95) continue;
      const t = clamp((e - 0.62) / 0.43, 0, 1),
        cl = e > 0 ? (0.43 * (t ** 3 - t ** 4 / 2) + Math.max(0, e - 1.05)) / e : 0,
        g = TYRE[k].grip * (1 - 0.006 * e - 0.07 * cl);
      if (g > bg) {
        bg = g;
        best = k;
      }
    }
    return best;
  },
  /* what d metres take; after the flag a car only rolls round: its tyres are spared */
  use(R, c, d, dt) {
    const T = TYRE[c.tyre];
    if (!c.done) c.wear += (d / (T.km * 1000)) * this.rub(R, c);
    c.fuel = Math.max(0, c.fuel - d * this.burn(c));
    c.stint += dt;
    this.soil(R, c, d, dt);
  },
  /* the dirt a car gathers (the user, before the release: dirt and wear over a race, a new part clean) — for the eye only, nothing in the race
     hangs on it. Five parts, as CARS.PART and the wheels: shell, front, rear, wing, wheels; each [grime, dust, flies], 0 … 1. Grime from the road
     and its rubber, faster in the wet, never washed off (the wheels' twice as fast: brake dust); dust by the land (BIOMES soil[0]) and a lot more
     off the track (`off`: a metre on grass or gravel), washed off by rain; flies by the land (soil[1]), fewer in the wet */
  clean() {
    return [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
  },
  /* the cars as `sec` seconds of racing unseen would leave them, by the time alone at the track's pace and in its weather now (the user,
     2026-12-08: back after a night the team manager had raced on, the race on the screen began after the reload and its cars were clean —
     the races before it are worked out without cars) */
  age(R, sec) {
    if (!(sec > 1)) return;
    const d = (R.T.L / R.T.lap) * sec;
    for (const c of R.cars) this.soil(R, c, d, sec);
  },
  soil(R, c, d, dt, off = 0) {
    const P = c.dirt || (c.dirt = this.clean()),
      km = d / 1000,
      wet = R.wet || 0,
      S = R.soil || [1, 1],
      rain = R.w ? R.w.rain : 0,
      g = (km / 260) * (1 + 2.5 * wet) + off * 0.004,
      s = ((km / 380) * (1 - wet) + off * 0.012) * S[0],
      f = (km / 520) * S[1] * (1 - 0.7 * wet),
      wash = rain > 0.05 ? (dt * rain) / 300 : 0;
    for (let k = 0; k < 5; k++) {
      const q = P[k],
        w = k === 4 ? 2 : 1;
      q[0] += (1 - q[0]) * Math.min(1, g * w);
      q[1] += (1 - q[1]) * Math.min(1, s) - q[1] * Math.min(1, wash);
      q[2] += (1 - q[2]) * Math.min(1, f);
    }
  },
  /* on its way to the pits' entry: does it come in this lap, and for what? → { tyre, fuel, swap } or null */
  plan(R, c) {
    // the flag taken, the lap after it driven slowly: into its garage, and there it stays — the paddock may wait a long while (the user, 2026-12-05)
    if (c.done && !c.sc && R.flag === 'end')
      return { why: ['park'], tyre: null, fuel: 0, swap: false, slip: false, hold: 1e9, park: true };
    if (c.done || c.sc || R.flag === 'grid' || R.flag === 'end') return null;
    const T = R.T,
      left = R.len - (R.t - R.go),
      lap = T.lap / Math.max(0.8, this.pace(R, c)),
      wet = R.w.wet,
      cheap = R.flag === 'sc' || R.flag === 'fcy' || R.flag === 'in',
      sp = c.kit || { speed: 0.5, care: 0.5, strat: 0.5 },
      st = sp.strat;
    /* the last lap or two: whatever it takes, if the fuel and the tyres reach its flag (the user, 2026-12-09: half the field, the leader too, came
       in for fuel on the way to the flag with half a lap in the tank — the call is made before the pits' entry, which is before the line, and
       this let a car on only with 0.7 of a lap in it and under 0.6 of a lap of the race's time left, never asking where its flag was) */
    // the fuel to the flag and the slow lap after it to the garages (`home`; the review, 2026-12-10: to the flag alone, a car with less than that lap went on
    // and ran dry after its flag — the user: the fuel put in counts that lap, so such a stop is rare)
    const go = this.toFlag(R, c),
      toGo = go / T.L,
      home = toGo + (T.L + T.pit.s1) / T.L,
      fuel = c.fuel / (T.L * this.burn(c)),
      tyre = ((1 - c.wear) * TYRE[c.tyre].km * 1000) / T.L / this.rub(R, c),
      slicks = c.tyre !== 'W',
      why = [];
    if (toGo < 1.2 && fuel >= home * 1.02 && tyre > toGo + 0.2) return null;
    // tyres: the lap after the flag and the lap back to the pits are driven too
    // the weather as it will be (the user, 2026-12-08: the rain over and the track drying, half the field took wets under the safety car and came in
    // for slicks a lap or two later). Slicks are slower only while the track is wetter than about 0.35 (`grip`), and drying from 0.7 it is there in
    // three or four laps: what wets win in that time is less than the stop back to slicks. So: wets while it rains or will within two laps; a car on
    // slicks takes them only if the track stays that wet for 4–6 laps (the strategy), one on wets keeps them only if it does for a lap and a half.
    // The team's character bets on it (the user, 2026-12-08; `bet` in the kit, STYLE: bold +1 … steady −1): the bold go to slicks first on a drying
    // track (at 0.32 against 0.12: about where the two grip alike, and slicks err more) and stay out on them as the rain begins (to 0.58, three
    // times the mistakes); the careful keep their wets to 0.04 and take them from 0.12. The track is soaked within a lap of rain, so the bold also
    // wait a lap and see (`stay`), or stay out through rain the sky says is over within three laps. Whether it pays is the race's own (MOMENTS says it)
    const b = this.bet(R, c),
      O = this.outlook(R, lap * 2 * (1 - 0.4 * b), 0.35),
      wetW = O.rain || O.dry > (slicks ? lap * lerp(6, 4, st) * (1 + 0.5 * b) : lap * 1.5 * (1 - 0.5 * b)),
      dryAt = clamp(0.12 + 0.2 * b, 0.04, 0.34);
    const sp2 = slicks && b > 0 ? this.spell(R) : null,
      stay =
        slicks &&
        b > 0 &&
        ((!sp2 && WX[R.w.kind].rain <= 0.05) ||
          (!!sp2 && ((sp2.since < lap * 1.2 * b && wet < 0.9) || sp2.left < lap * 3 * b))); // and the sky's rain over (only its easing off left): no wets for the wet it left
    if (fuel < Math.min(1.6, home * 1.02 + 0.1)) why.push('fuel');
    if (tyre < 1.75 && tyre < left / lap + 2.3) why.push('tyres');
    if (
      slicks
        ? wet > clamp(lerp(0.42, 0.26, st) + 0.16 * b, 0.12, 0.6) && wetW && !stay
        : !O.rain && (wet < dryAt || this.outlook(R, 0, dryAt + 0.08).dry < lap * 0.5)
    )
      why.push('weather');
    if (c.hurt > 0.55) why.push('repair');
    if (c.crew.length > 1 && c.stint > STINT - lap * 2.2) why.push('driver');
    if (R.must > c.stops && R.t - R.go > R.len * 0.62) why.push('rule');
    /* (the user, 2026-12-09: under the safety car, 47 minutes from the end, ours came in twice running on tyres of 95 % — softs that last 18 laps
       of the 18 left and the margin: a stop gave it softs again, as short, and the next yellow brought it in again. Tyres count only worn past
       30 %, and a stop fits the softest that lasts to the flag. So with the rest: a stint past its half, a tank down by 40 %; a stint brought
       in changes the driver — with a yellow every half hour cars came in at each, a driver of 20 minutes changed for nothing) */
    /* a stop it would have to make anyway, made while it is cheap: only if the fuel, the tyres or (with a driver to change) the stint will not last
       to the flag and the lap after it, with a margin the engineer's strategy sets (the user, 2026-12-07: five minutes from the end, the safety car
       out, half the field came in with fuel for eleven laps of four — the bound was a quarter of the race, not what was left; one driver's
       stint counted too, which never brings a car in) */
    /* damaged (the HUD's DAMAGED: over 0.3, where a stop's hold has its repair) under a yellow: in for it while the stop is cheap, not in the last three
       laps (the user, 2026-12-11: such a car went by the pits under the safety car and lost 2–3 % a lap to its next stop, in a long race an hour on) */
    if (!why.length && cheap && c.hurt > 0.3 && left > lap * 3) why.push('cheap', 'repair');
    if (!why.length && cheap) {
      const sS = c.crew.length > 1 && c.stint > STINT * 0.5 ? (STINT - c.stint) / lap : 1e9,
        soon = Math.min(fuel < (0.6 * FUEL.tank) / (T.L * this.burn(c)) ? fuel : 1e9, c.wear > 0.3 ? tyre : 1e9, sS),
        need = soon < left / lap + lerp(2.2, 1.2, st) && soon < Math.max(6, (R.len / lap) * 0.25) && left > lap * 3;
      if (need || (R.must > c.stops && R.t - R.go > R.len * 0.28)) {
        why.push('cheap');
        if (need && soon === sS) why.push('driver');
      }
    } // brought in by the stint: the driver is changed (it was not, and the next yellow brought it in again)
    if (!why.length) return null;
    // the team's other car coming in this lap (the user, 2026-12-09: in long races both came in at once and the lane jammed): one this lap, the
    // other the next — unless this one cannot wait (fuel or tyres for under a lap and a bit, a repair past 0.55, slicks in a downpour)
    const mate = R.cars.find(
      e =>
        e !== c &&
        e.team === c.team &&
        !e.sc &&
        !e.done &&
        ((e.mode === 'pit' && e.pit !== 3) || (e.call && !e.call.park && !e.call.show))
    );
    // nor a driver whose stint would run past its limit a lap on, nor the stop the rules ask for in the last three laps (the review, 2026-12-10: a stop put off
    // for the team mate could take a stint past STINT, or the rules' stop into the last lap and its early return); the driver is called a lap earlier for it
    const late = (why.includes('driver') && c.stint > STINT - lap * 1.2) || (why.includes('rule') && left < lap * 3);
    if (
      mate &&
      !late &&
      !(why.includes('repair') && c.hurt > 0.55) &&
      fuel > 1.2 &&
      tyre > 1.2 &&
      !(why.includes('weather') && slicks && wet > 0.5)
    )
      return null;
    // fuel to its flag, the slow lap after it and a third of a lap more (the user, 2026-12-09; it was the time left and a lap: past the end, none —
    // and the car came again every lap, 2026-12-05)
    const kg = clamp(
        Math.min(go + T.L * 1.3, ((STINT * 1.15) / T.lap) * T.L) * this.burn(c) * 1.04 + 2 - c.fuel,
        0,
        FUEL.tank - c.fuel
      ),
      swap =
        c.crew.length > 1 &&
        (c.stint > STINT * 0.55 || why.includes('driver') || (c.stint > STINT * 0.3 && STINT - c.stint < left)); // a stint that will not last to the flag is ended at any stop past its first 30 % (else a stop for the rules, then one for the driver 8 minutes later)
    // the stint the stop makes (to where the fuel put in, the driver's stint or the flag ends it): tyres that will not last it come off at any stop
    // (a repair kept tyres of 37 % and they brought the car in again under the next yellow), and the compound is the one for it
    const n = Math.min(
        (c.fuel + kg) / (T.L * this.burn(c)),
        c.crew.length > 1 ? (STINT - (swap ? 0 : c.stint)) / lap - 1.2 : 1e9,
        toGo
      ),
      dry = !wetW || stay;
    const tyres =
        why.includes('tyres') ||
        why.includes('weather') ||
        why.includes('cheap') ||
        c.wear > 0.45 ||
        tyre < n + 1.5 ||
        (c.tyre === 'W') === dry,
      t = !tyres ? null : dry ? this.compound(R, c, Math.max(1, n)) : 'W';
    const cw = this.crew(R, c),
      slip = RACE.rnd(R) < 0.12 * (1 - cw.care) * (1 + cw.fat); // a wheel nut that sticks: the crew's care, the more so tired
    return {
      why,
      tyre: t,
      fuel: kg,
      swap,
      slip,
      hold:
        3 +
        Math.max(
          kg / (FUEL.rate * lerp(0.9, 1.1, cw.speed)),
          t ? 15 * lerp(1.3, 0.8, cw.speed) : 0,
          swap ? 10 : 0,
          c.hurt > 0.3 ? (12 + c.hurt * 14) * (sp.fix || 1) : 0
        ) +
        (slip ? 3 + RACE.rnd(R) * 9 : 0),
    };
  },
  /* the track ahead as the engineers read the race's sky (R.w.plan): rain now or within `ahead` s, and in how many seconds it dries to `to` */
  outlook(R, ahead, to) {
    const w = R.w;
    let rain = w.rain > 0.05 || WX[w.kind].rain > 0.05;
    for (const [t, k] of w.plan) if (t > R.t && t < R.t + ahead && WX[k].rain > 0.05) rain = true;
    return { rain, dry: rain ? 1e9 : Math.max(0, w.wet - to) / ((0.4 + w.sun) / DRY_T) };
  },
  /* metres a car still drives to its flag: the leader takes it at its first crossing of the line once the race's time is up, every other car at
     its own first crossing after that (taken as at the leader's speed: near enough) */
  toFlag(R, c) {
    const T = R.T,
      L = T.L,
      at = p => ((p % L) + L) % L;
    if (c.done) return 0;
    if (R.flag === 'end') return L - at(c.p);
    const f = R.first && !R.first.sc ? R.first : c,
      lapF = T.lap / Math.max(0.8, this.pace(R, f)),
      df = L - at(f.p),
      t1 = R.t + (df / L) * lapF,
      end = R.go + R.len,
      DF = df + (t1 >= end ? 0 : Math.ceil((end - t1) / lapF)) * L;
    return Math.ceil((c.p + DF) / L - 1e-6) * L - c.p;
  },
  /* how a car gambles on the weather (+1 slicks first and out on them in the rain, −1 wets sooner and longer, 0 by the book): a rival by its team's
     character (`kit.bet`); the player's team has none, and its engineer may still pull any of the four (the user, 2026-12-09) — now and then at
     each change of the weather, the better its strategy the oftener (25 … 60 %) and the righter (half … nine in ten): reading the race's sky, rain
     over within three laps is sat out on slicks, a long one is met with wets early; on a drying track slicks early unless the rain comes back
     within four laps, then the wets are kept. Rolled from the change and the car (`mulberry32`): the same on the screen and worked out away. */
  bet(R, c) {
    const k = c.kit;
    if (!k) return 0;
    if (k.bet !== undefined) return k.bet;
    if (!c.mine) return 0;
    const P = R.w.plan,
      rains = q => WX[q].rain > 0.05,
      lap = R.T.lap;
    let e = 0;
    for (let j = 1; j < P.length; j++) if (P[j][0] <= R.t + 300 && rains(P[j][1]) !== rains(P[j - 1][1])) e = j;
    const st = k.strat === undefined ? 0.5 : k.strat,
      r = mulberry32((Math.round(P[e][0]) * 31 + c.i * 7919 + (R.len | 0) * 13 + 17) | 0);
    if (r() > lerp(0.25, 0.6, st)) return 0;
    // by the sky's plan alone (the rain's easing off is not more rain): in the rain, how long it falls yet; dry, rain within four laps and how long it
    // falls — on slicks a short one sat out, a long one met with wets, none: slicks kept (read as "long" a car that sat out a rain took wets once
    // it had stopped); on wets as it dries, kept if it comes back, else slicks early
    const S = this.spell(R);
    let right;
    if (S) right = S.left < lap * 3 ? 1 : -1;
    else {
      let len = -1;
      for (let j = 0; j < P.length; j++)
        if (P[j][0] > R.t && P[j][0] <= R.t + lap * 4 && rains(P[j][1])) {
          let x = j + 1;
          while (x < P.length && rains(P[x][1])) x++;
          len = x < P.length ? P[x][0] - P[j][0] : 1e9;
          break;
        }
      right = c.tyre !== 'W' ? (len >= lap * 3 ? -1 : 1) : len >= 0 ? -1 : 1;
    }
    return r() < lerp(0.5, 0.9, st) ? right : -right;
  },
  /* the rain falling now by the race's sky (R.w.plan): how long it has fallen and how long it will, s — or null */
  spell(R) {
    const P = R.w.plan,
      rains = k => WX[k].rain > 0.05;
    let i = -1;
    for (let j = 0; j < P.length; j++) if (P[j][0] <= R.t) i = j;
    if (i < 0 || !rains(P[i][1])) return null;
    let a = i,
      e = i + 1;
    while (a > 0 && rains(P[a - 1][1])) a--;
    while (e < P.length && rains(P[e][1])) e++;
    return { since: R.t - P[a][0], left: e < P.length ? P[e][0] - R.t : 1e9 };
  },
  /* the stop is over: what was done is done */
  serve(R, c) {
    const q = c.call;
    if (!q) return;
    if (q.tyre) {
      c.tyre = q.tyre;
      c.wear = 0;
      if (c.dirt) c.dirt[4] = [0, 0, 0];
    }
    if (c.dirt) for (let k = 0; k < 4; k++) if ((c.off >> k) & 1) c.dirt[k] = [0, 0, 0];
    /* a new part, new wheels: clean */ c.fuel = Math.min(FUEL.tank, c.fuel + q.fuel);
    if (q.swap) {
      c.dr = (c.dr + 1) % c.crew.length;
      c.rating = c.crew[c.dr];
      c.stint = 0;
    }
    c.stops++;
    c.off = 0;
    c.hurt = 0;
    c.call = null;
  },

  /* ---- time away: lap by lap, without the screen ---- */
  ahead(R, secs) {
    const T = R.T,
      P = T.pit,
      dt = 2,
      rnd = () => RACE.rnd(R),
      L = T.L;
    if (R.flag === 'grid') {
      R.t = Math.max(R.t, R.go);
      R.flag = 'green';
      for (const c of R.cars) {
        c.mode = 'race';
        c.launch = null;
      }
    } // a rolling start's safety car goes home just below
    for (const c of R.all) if (c.mode === 'free' || c.mode === 'back' || c.mode === 'esc') c.mode = 'race';
    R.deb.length = 0;
    // the line is crossed in the pit lane: that lap counts too, else a leader who stops there never takes the flag (2026-12-05)
    // a car in the pit lane when the screen went: what is left of its stop is time lost, then it is out on the road
    for (const c of R.cars)
      if (c.mode === 'pit' && !(c.lost > 0)) {
        this.fixS(R, c);
        const ss = clamp(c.ss, P.a0, P.a1);
        c.at = c.p - (ss - P.a0);
        c.lost = Math.max(
          1,
          (P.a1 - ss) / 19 + (c.pit === 1 ? Math.max(0, c.hold - c.stop) : c.pit === 3 ? 1e9 : c.pit ? 0 : c.hold || 10)
        );
      }
    if (R.flag !== 'sc' && R.flag !== 'in') this.home(R);
    for (let left = secs; left > 0 && !R.over; left -= dt) {
      R.t += dt;
      this.weather(R, dt);
      const f = R.flag,
        slow = f === 'fcy' ? 0.45 : f === 'sc' || f === 'in' ? 0.62 : 1;
      if ((f === 'sc' || f === 'in' || f === 'fcy') && R.t > R.clearT) {
        if (f !== 'fcy') {
          this.bunch(R);
          this.home(R);
        }
        RACE.clean(R);
        R.flag = 'green';
      } // the cars out taken away, as on the screen (the user, 2026-12-09: one left on the racing line, under green, was hit)
      for (const c of R.cars) {
        if (c.mode === 'out' || c.mode === 'gone') continue;
        if (c.lost > 0) {
          c.lost -= dt;
          if (c.lost <= 0 && c.mode === 'pit') {
            this.serve(R, c);
            c.mode = 'race';
            c.p = c.at + (P.a1 - P.a0);
            if (Math.floor(c.p / L) > Math.floor(c.at / L)) this.lap(R, c, c.at);
          }
          continue;
        }
        const v =
            (L / (T.lap * 1.045)) *
            this.pace(R, c) *
            (c.done ? 0.62 : slow) *
            lerp(1, 0.86, R.wet * 0.9) *
            (1 + (rnd() - 0.5) * 0.01),
          was = c.p;
        c.p += v * dt;
        this.use(R, c, v * dt, dt);
        this.fixS(R, c);
        if (this.crossed(T, was, c.p, P.a0 - 300)) c.call = this.plan(R, c);
        if (c.call && this.crossed(T, was, c.p, P.a0)) {
          c.mode = 'pit';
          RACE.slot(R, c);
          c.at = c.p - (c.p - was) * 0;
          c.lost = (P.a1 - P.a0) / 19 - (P.a1 - P.a0) / v + c.call.hold;
          continue;
        }
        if (Math.floor(c.p / L) > Math.floor(was / L))
          this.lap(R, c, was, R.t - (dt * (c.p - Math.floor(c.p / L) * L)) / (c.p - was)); // when in the step it crossed the line
        if (
          this.crossed(T, was, c.p, (T.corners[Math.floor(rnd() * T.corners.length)] || { ia: 0 }).ia * T.ds) &&
          f === 'green'
        ) {
          // now and then a mistake, about as often as on the screen
          const k = (1.5 - c.rating) * this.risk(R, c) * RACE.K.spin,
            x = rnd();
          if (x < 0.02 * k) {
            const m = mulberry32((R.mkN || 0) * 7919 + c.i * 31 + 7),
              sl = RACE.at(T, T.line, c.s),
              off = x < 0.0016 * k ? 1 : 0;
            RACE.mark(
              R,
              c.s,
              sl,
              RACE.at(T, T.v, c.s) * 0.9,
              (m() - 0.5) * 0.6,
              (m() < 0.5 ? -1 : 1) * (off ? 0.4 + m() * 0.6 : 1.6 + m() * 1.8),
              off,
              1
            );
          } // its marks (the user, 2026-12-10: back after hours, the track should show what happened), from a stream of their own
          if (x < 0.0016 * k) {
            c.mode = 'out';
            c.v = 0;
            c.o = (Math.sign(c.o) || 1) * (RACE.at(T, T.w, c.s) / 2 + 5);
            RACE.say(R, 'out', c);
            /* off the road, where a car that went off stands */ if (rnd() < 0.5 && !R.test) {
              R.flag = 'sc';
              R.clearT = R.t + T.lap * 1.6;
            } else {
              R.flag = 'fcy';
              R.clearT = R.t + 57;
            }
          } else if (x < 0.02 * k) c.lost = 4 + rnd() * 14;
        }
      }
      RACE.order(R);
      if (R.flag === 'end' && RACE.flagged(R)) R.over = true;
    }
    this.settle(R);
  },
  /* the safety car back in its place at the end of the pits: nobody sees it drive there */
  /* the safety car put back in its place (RACE.box: past the last garage, never as far as the lane's way out). It was put 16 m past the
     last garage, which on a pit lane whose garages end near its way out is in the lane where it bends back to the track: a car leaving
     the pits stood behind it for good (the user, 2026-12-08, at the base after the paint). One standing elsewhere is put right too */
  home(R) {
    const S = R.sc,
      T = R.T,
      b = RACE.box(R, S);
    if (S.mode === 'pit' && !S.out && (S.pit !== 1 || Math.abs(S.ss - b) < 0.5)) return;
    Object.assign(S, { mode: 'pit', out: false, pit: 1, v: 0, hold: 1e9, p: Math.floor(S.p / T.L) * T.L + b });
    RACE.fix(R, S);
    S.o = RACE.lane(R, S, S.ss);
  },
  crossed(T, a, b, s) {
    const L = T.L,
      x = ((s % L) + L) % L;
    return Math.floor((b - x) / L) > Math.floor((a - x) / L);
  },
  fixS(R, c) {
    const L = R.T.L;
    c.s = ((c.p % L) + L) % L;
    c.k = Math.min(R.T.N - 1, Math.floor(c.s / R.T.ds));
    c.ss = c.s > L / 2 ? c.s - L : c.s;
  },
  /* a lap ended at t: its time too, as RACE keeps it (the user, 2026-12-08: after time away the last lap was the one before it, and the next on the
     screen was timed from then — ten minutes) */
  lap(R, c, was, t = R.t) {
    const L = R.T.L,
      n = Math.floor(c.p / L);
    if (n > Math.floor(was / L) && !c.sc) {
      if (n > 1 && c.lapT != null) {
        c.last = t - c.lapT;
        if (!c.best || c.last < c.best) c.best = c.last;
      }
      c.lapT = t;
    }
    c.lap = Math.max(c.lap, n);
    if (R.flag === 'end' && !c.done) {
      c.done = true;
      c.endT = t;
    } else if (!c.done && t > R.go + R.len && (c === R.first || R.win >= 0)) {
      if (R.win < 0) {
        R.win = c.i;
        R.endT = t;
        R.flag = 'end';
      }
      c.done = true;
      c.endT = t;
    }
  },
  /* after a safety car: the field one behind the other, the leader's lap first */
  bunch(R) {
    const A = R.cars.filter(c => c.mode === 'race' && !c.done).sort((a, b) => b.p - a.p);
    if (!A.length) return;
    const L = R.T.L,
      f = A[0];
    A.forEach((c, i) => {
      if (f.p - c.p < L * 0.9) {
        if (f.p - i * 14 > c.p + 1) c.lapT = null;
        c.p = f.p - i * 14;
      }
      this.fixS(R, c);
    });
  }, // a car brought up to the queue in a moment: its lap is not timed (the user's 6-hour race had best laps of 31–60 s on a lap of 83)
  /* back on the screen: every car on the road where the laps put it, none in another, those in the pits in their box */
  settle(R, kept) {
    const T = R.T,
      A = R.all.filter(c => c.mode === 'race' && !c.sc).sort((a, b) => b.p - a.p);
    for (let i = 1; i < A.length; i++) {
      const a = A[i - 1],
        c = A[i];
      if (Math.abs(RACE.apart(T, c.s, a.s)) < (kept ? 5 : 8.5) && (!kept || Math.abs(c.o - a.o) < 2.1)) {
        c.p = Math.min(c.p, a.p - (kept ? 5 : 8.5));
        RACE.fix(R, c);
      }
    }
    const boxed = new Set(); // a garage with a car before it already: its team mate waits behind (in the box it would stand inside the other); one parked has a place of its own (RACE.park)
    for (const c of R.all) {
      RACE.fix(R, c);
      c.err = null;
      c.att = -1;
      c.wait = 0;
      c.to = null;
      c.vx = c.vz = c.w = 0;
      if (!kept) {
        c.u = 0;
        c.D = 0;
        c.h = 0;
      }
      if (c.mode === 'race' && kept) {
      } else if (c.mode === 'race') {
        c.o = RACE.at(T, T.line, c.s);
        c.v = RACE.at(T, T.v, c.s) * this.pace(R, c) * 0.95;
      } else if (c.mode === 'pit' && !c.sc && !kept) {
        const park = c.call && c.call.park;
        if (park) RACE.slot(R, c);
        const b = RACE.box(R, c),
          two = boxed.has(c.team);
        boxed.add(c.team);
        c.p = Math.floor(c.p / T.L) * T.L + b - (two && !park ? 7 : 0) + (b < 0 ? T.L : 0);
        RACE.fix(R, c);
        c.pit = park ? 3 : two ? 0 : 1;
        c.v = 0;
        c.hold = c.call ? c.call.hold : 10;
        c.stop = Math.max(0, c.hold - Math.max(0, c.lost || 0));
        c.o = RACE.lane(R, c, c.ss);
      }
      c.lost = 0;
      RACE.pose(R, c);
      c.px = c.x;
      c.pz = c.z;
      c.pa = c.a;
    }
  },

  /* ---- the race as plain data ---- */
  KEEP: [
    'p',
    'o',
    'v',
    'u',
    'D',
    'h',
    'lap',
    'mode',
    'rating',
    'tid',
    'tyre',
    'wear',
    'fuel',
    'crew',
    'dv',
    'kit',
    'dr',
    'stint',
    'stops',
    'hurt',
    'off',
    'best',
    'last',
    'lapT',
    'done',
    'endT',
    'call',
    'pit',
    'stop',
    'hold',
    'seen',
    'form',
    'launch',
    'dirt',
  ],
  save(R) {
    const one = c => {
      const o = {};
      for (const k of this.KEEP) if (c[k] !== undefined) o[k] = c[k];
      if (o.dirt) o.dirt = o.dirt.map(q => q.map(v => Math.round(v * 1000) / 1000));
      if (o.mode === 'free' || o.mode === 'back' || o.mode === 'esc') o.mode = 'race';
      return o;
    };
    return {
      t: R.t,
      r: R.r,
      len: R.len,
      go: R.go,
      rolling: R.rolling || 0,
      darkT: R.darkT,
      flag: R.flag,
      scT: R.scT || 0,
      clearT: R.clearT,
      over: R.over,
      win: R.win,
      endT: R.endT,
      w: R.w,
      must: R.must,
      cars: R.cars.map(one),
      sc: Object.assign(one(R.sc), { out: R.sc.out, on: R.sc.on }),
      mk: R.mk || [],
      mkN: R.mkN || 0,
    };
  },
  /* a rolling start's R.go is only a guess: its formation goes on after a load */
  load(R, D) {
    for (const k of [
      't',
      'r',
      'len',
      'go',
      'rolling',
      'darkT',
      'flag',
      'scT',
      'clearT',
      'over',
      'win',
      'endT',
      'w',
      'must',
    ])
      R[k] = D[k];
    R.mk = Array.isArray(D.mk)
      ? D.mk.filter(q => Array.isArray(q) && q.length >= 9 && q.every(Number.isFinite)).slice(-RACE.MK)
      : [];
    R.mkN = Number.isFinite(D.mkN) ? D.mkN : R.mk.length;
    /* the marks' notes checked as they come in: a code from outside with mk not a list of lists threw every frame (the review, 2026-12-11) */ D.cars.forEach(
      (d, i) => Object.assign(R.cars[i], d)
    );
    Object.assign(R.sc, D.sc);
    if (R.flag === 'grid' && R.t > R.go && !R.rolling) R.flag = 'green';
    for (const c of R.cars) {
      if (c.mode === 'grid' && R.t > R.go) c.mode = 'race';
      if (c.best < R.T.lap * 0.9) c.best = 0;
    }
    RACE.order(R);
    this.settle(R, true);
    if (R.test || (R.sc.mode === 'pit' && !R.sc.out && R.sc.pit === 1)) this.home(R);
    if (R.flag === 'green') RACE.clean(R);
    return R;
  }, // a save with a car out under green (SIM.ahead left it on the road): taken away   // a save where the safety car stands in the lane's way out (SIM.home); at the base it stays in
  /* a save is a career (at the base before the first race there is no event yet); its cars made whole on the way in — a code from outside with a garage
     that is no list, or a car of no model, threw in the paddock twice a second (the review, 2026-12-10) */
  valid: S => {
    if (S && S.team && typeof S.team === 'object' && typeof MODEL !== 'undefined') {
      const t = S.team,
        ok = c => !!c && typeof c === 'object' && !!MODEL[c.type],
        up = c =>
          Object.assign(c, {
            up: Object.assign({ engine: 0, aero: 0, chassis: 0 }, c.up && typeof c.up === 'object' ? c.up : {}),
          });
      t.garage = (Array.isArray(t.garage) ? t.garage.filter(ok) : []).map(up);
      if (Array.isArray(t.cars)) t.cars = t.cars.map(c => up(ok(c) ? c : { type: 'box' }));
    }
    return !!(
      S &&
      S.v &&
      S.track &&
      S.team &&
      (S.event || S.mode === 'base') &&
      (S.race ? Array.isArray(S.race.cars) : true)
    );
  },
  /* 1 → 2: the career — a race of before goes on as the team's first event */
  MIGRATE: {
    /* 8 → 9: the team's garage, the cars it keeps beside the two in its seats (none: every one bought before was traded in) */
    8: S => {
      if (S.team && !S.team.garage) S.team.garage = [];
      S.v = 9;
      return S;
    },
    /* 7 → 8: the stat a person's training goes to, chosen by the player (none: the weakest, as before) */
    7: S => {
      for (const p of (S.team && S.team.staff) || []) if (p.tk === undefined) p.tk = null;
      for (const p of (S.team && S.team.market) || []) if (p.tk === undefined) p.tk = null;
      S.v = 8;
      return S;
    },
    /* 6 → 7: rolling starts (R.rolling, a car's launch, an event's start) and a car parked after the flag as pit 3 */
    6: S => {
      if (S.race) {
        S.race.rolling = 0;
        for (const c of S.race.cars) {
          if (c.call && c.call.park && c.pit === 1) c.pit = 3;
          if (c.launch === undefined) c.launch = null;
        }
        if (S.event && !S.event.start) S.event.start = 'standing';
      }
      S.v = 7;
      return S;
    },
    /* 5 → 6: the other teams, the series */
    5: S => {
      if (!S.team.world) WORLD.make(S.team);
      S.v = 6;
      return S;
    },
    /* 4 → 5: the team's own cars and paint */
    4: S => {
      if (!S.team.cars) GARAGE.start(S.team);
      S.v = 5;
      return S;
    },
    /* 3 → 4: the base — the team's buildings as a new team has them; the player goes on with the race on */
    3: S => {
      if (!S.team.hq) BASE.start(S.team);
      S.mode = S.mode || 'race';
      S.v = 4;
      return S;
    },
    /* 2 → 3: people — the two ratings become two drivers (and a crew, an engineer, a manager) */
    2: S => {
      const t = S.team,
        r = t.drivers || [0.3, 0.26];
      delete t.drivers;
      t.staff = [];
      t.market = [];
      PEOPLE.start(t);
      PEOPLE.of(t, 'driver').forEach((p, k) => {
        p.s.pace = r[k] || p.s.pace;
        p.wage = PEOPLE.pay('driver', PEOPLE.ov(p));
      });
      S.v = 3;
      return S;
    },
    1: S =>
      Object.assign(S, {
        v: 2,
        team: Object.assign(CAREER.team(S.track.seed), { pitch: [], drivers: [S.rating, S.rating] }),
        event: {
          seed: S.track.seed,
          es: S.track.seed,
          track: S.track,
          name: CAREER.name(S.track.seed, S.track.biome),
          mins: Math.round(S.race.len / 60),
          str: 0.2,
          n: S.cars,
          drivers: [S.rating, S.rating],
          purse: 0,
          fee: 0,
          club: true,
        },
        offer: null,
      }),
  },
};
