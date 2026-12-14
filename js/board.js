'use strict';
/* ===== A plain table of the race, for looking into the model (?board=1); the real HUD is stage 7 ===== */
const BOARD = {
  el: null,
  t: 0,
  update(dt) {
    if (!QS.has('board') || (this.t -= dt) > 0) return;
    this.t = 0.5;
    const R = ACTION.R,
      f = R.first;
    if (!R.rank) return;
    if (!this.el) {
      this.el = document.createElement('pre');
      this.el.id = 'board';
      document.body.appendChild(this.el);
    }
    const tm = s =>
        (s < 0 ? '-' : '') + Math.floor(Math.abs(s) / 60) + ':' + String(Math.floor(Math.abs(s) % 60)).padStart(2, '0'),
      left = R.len - (R.t - R.go),
      wx = R.w;
    const head = `${R.flag.toUpperCase().padEnd(6)} ${tm(Math.max(0, left))} left   ${wx.kind} · wet ${(wx.wet * 100) | 0}%   lap ${f ? f.lap : 0}`;
    const rows = R.rank.map(c => {
      const g =
          !f || c === f
            ? 'leader'
            : f.p - c.p > R.T.L
              ? '+' + Math.floor((f.p - c.p) / R.T.L) + ' lap'
              : '+' + ((f.p - c.p) / Math.max(20, c.v || 40)).toFixed(1) + 's',
        st =
          c.mode === 'pit'
            ? c.pit === 1
              ? 'STOP ' + Math.max(0, c.hold - c.stop).toFixed(0) + 's'
              : c.pit === 3
                ? 'PARKED'
                : 'PIT'
            : c.mode === 'out' || c.mode === 'gone'
              ? 'OUT'
              : c.mode === 'free'
                ? 'SPIN'
                : c.call
                  ? 'BOX ' + c.call.why[0]
                  : '';
      return `${String(c.pos).padStart(2)} ${String(c.no).padStart(2)}${c.mine ? '*' : ' '} ${g.padStart(8)}  ${c.tyre} ${String((c.wear * 100) | 0).padStart(3)}%  ${String(c.fuel | 0).padStart(3)}kg  d${c.dr + 1} ${tm(c.stint).padStart(5)}  ${c.stops}  ${st}`;
    });
    this.el.textContent = [head, ' P  #       gap  tyre    fuel  drv  stint  st', ...rows].join(
      String.fromCharCode(10)
    );
  },
};
