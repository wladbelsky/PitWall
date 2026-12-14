'use strict';
/* ===== Between two places: a television's wipe =====
   Every move between the base and a race loads the page again (GAME.write). The very first start shows the splash (its shaders take
   their time); a move shuts two frames from the corners (top left, bottom right) over the picture with the game's mark between them and where it goes, and the
   page loaded behind them opens them once its own shaders are warm (main.js step, where the splash would go). That this is a move, and
   where to, is left in sessionStorage for the few lines in index.html that run before anything is drawn (the user, 2026-12-05).     */
const WIPE = {
  el: document.getElementById('wipe'),
  key: 'pw.wipe',
  T: 760,
  /* where a state saved by GAME.write takes the player: three lines under the mark */
  say(S) {
    if (S.mode === 'base')
      return { lb: 'BACK TO', to: 'HEADQUARTERS', mt: S.team && S.team.name ? S.team.name.toUpperCase() : '' };
    const e = S.event;
    if (!e) return { lb: '', to: '', mt: '' };
    const B = BIOMES[e.track && e.track.biome];
    return {
      lb: 'NEXT RACE',
      to: e.name,
      mt: [CAREER.len(e.mins), B && B.name.toUpperCase(), e.n + ' CARS'].filter(Boolean).join(' · '),
    };
  },
  /* shut the frames over the picture, then fn (the page loaded again); without the markup fn at once. say: the three lines, else where S is */
  close(S, fn, say) {
    const e = this.el,
      w = say || this.say(S);
    try {
      sessionStorage.setItem(this.key, JSON.stringify(Object.assign({ at: Date.now() }, w)));
    } catch (x) {
      /* the next page shows the splash */
    }
    if (!e) {
      fn();
      return;
    }
    for (const k in w) e.querySelector('.' + k).textContent = w[k];
    e.classList.add('on', 'go');
    void e.offsetWidth;
    e.classList.add('shut');
    setTimeout(fn, this.T);
  },
  /* the page is ready: open what the previous one shut */
  open() {
    const e = this.el,
      H = document.documentElement;
    if (!e || !H.classList.contains('wiping')) return;
    e.classList.add('on', 'shut');
    H.classList.remove('wiping');
    void e.offsetWidth;
    e.classList.add('go');
    void e.offsetWidth;
    e.classList.remove('shut');
    setTimeout(() => e.classList.remove('on', 'go'), 900);
  },
};
