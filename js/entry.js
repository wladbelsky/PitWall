'use strict';
/* ===== Who races: teams, how good their drivers are, the numbers on their cars =====
   Pure. A rating is 0 … 1. A car's number follows its driver (the user's idea): a team that has just begun has 98 and 99, the best
   there is have 1 and 2; nobody shares a number. Later the ratings come from the game: the player's own drivers, the rivals.    */
const ENTRY = {
  /* ratings → numbers 1 … 99, all different: the better driver has the smaller one */
  numbers(R) {
    const o = R.map((_, i) => i).sort((a, b) => R[b] - R[a] || a - b),
      N = o.map(i => 1 + Math.round((1 - clamp(R[i], 0, 1)) * 98)),
      out = [];
    for (let k = 0, p = 0; k < N.length; k++) p = N[k] = Math.max(N[k], p + 1);
    for (let k = N.length - 1, q = 100; k >= 0; k--) q = N[k] = Math.min(N[k], q - 1);
    o.forEach((i, k) => {
      out[i] = N[k];
    });
    return out;
  },
  /* a field of n cars, in teams of two alike but for the number, in the order they start. mine: the player's two drivers.
     → [{ type (CARS_OF), paint (a seed for LIVERY.roll), rim, dark (the rims' colour), rating, no, mine }] */
  // the bodies: the first seven by the same draw as before the eighth came (so a seed's field is the one it was), the eighth, `blade`, by a stream of its own, a team in eight
  roll(seed, n, mine = [0, 0], str, teams) {
    // str 0 … 1: how strong the rivals are (left out: from the back of the grid to the very best)
    const lo = str === undefined ? 0.08 : lerp(0.02, 0.42, str),
      hi = str === undefined ? 0.95 : lerp(0.62, 0.98, str);
    const r = mulberry32(seed * 131 + 7),
      K = Object.keys(CARS_OF).filter(k => k !== 'blade'),
      rb = mulberry32(seed ^ 0xb1ade),
      out = [],
      T = Math.ceil(n / 2);
    for (let t = 0; t < T; t++) {
      if (t && teams && teams[t - 1]) {
        for (const e of WORLD.cars(teams[t - 1], r)) if (out.length < n) out.push(Object.assign(e, { team: t }));
        continue;
      }
      const car = {
          type: ((k, b) => (b < 1 / 8 ? 'blade' : k))(K[Math.floor(r() * K.length)], rb()),
          paint: Math.floor(r() * 1e6),
          rim: Math.floor(r() * 5),
          dark: Math.floor(r() * 4),
        },
        s = lerp(lo, hi, clamp((t - 1 + r() * 0.8) / (T - 1), 0, 1));
      for (let k = 0; k < 2 && out.length < n; k++) {
        const u = r();
        out.push({
          ...car,
          mine: !t,
          slot: t ? -1 : k,
          team: t,
          tid: t ? -t : 0,
          rating: t ? clamp(s + (u - 0.5) * 0.1, 0.02, 0.97) : mine[k],
        });
      }
    }
    this.numbers(out.map(c => c.rating)).forEach((no, i) => {
      out[i].no = no;
      out[i].q = out[i].rating + (r() - 0.5) * 0.22;
    });
    return out.sort((a, b) => b.q - a.q); // qualifying goes by skill, and by luck
  },
};
