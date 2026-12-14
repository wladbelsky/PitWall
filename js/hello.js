'use strict';
/* ===== The welcome (the user, 2026-12-06) =====
   Once, on the first start: what the game is and how it behaves (a race goes on while the wallpaper is closed, …). In Wallpaper Engine a
   question comes first — what do you want from it: to play, something in between, to watch — each answered with what to set in the
   wallpaper's properties, then DONE and the welcome. In a browser only the welcome (its settings can show it again). Kept in localStorage
   (`pw.hello`). In Wallpaper Engine, untouched for two minutes, it goes by itself for good (the mouse may never reach a wallpaper). Left out under automation unless the address asks (?hello; ?hello=we: the Wallpaper Engine's way in a browser). */
const HELLO = {
  KEY: 'pw.hello',
  el: null,
  t: 0,
  state: null,
  idle: 0,
  IDLE: 120,
  seen() {
    try {
      return localStorage.getItem(this.KEY) === '1';
    } catch (e) {
      return true;
    }
  },
  we() {
    return QS.get('hello') === 'we' || !!(CFG.we || window.wallpaperRegisterAudioListener);
  },
  /* from the frame loop: a moment after the picture is up, once a page */
  tick(dt) {
    if (this.el && !this.el.hidden) {
      if (this.we() && (this.idle += dt) > this.IDLE) this.act('go');
      return;
    } // in Wallpaper Engine the mouse may never reach it: it goes by itself, for good
    if (this.state || (this.t += dt) < 2.5) return;
    this.state = 'checked';
    if (this.seen() || (navigator.webdriver && !QS.has('hello')) || GAME.leaving) return;
    this.open(this.we() ? 'ask' : 'hello');
  },
  CHOICE: {
    play: {
      t: 'TO PLAY',
      rows: [
        ['Team manager', 'Off (team waits)', 'the default: nothing is decided without you'],
        ['Race graphics', 'on'],
        ['Driver labels', 'on'],
        ['Camera in a race', 'Broadcast, or Behind your car'],
      ],
      note: 'Between races the strip at the top of the screen is yours: click it to enter a race, hire people, buy and paint cars, build.',
    },
    mid: {
      t: 'SOMEWHERE IN BETWEEN',
      rows: [
        [
          'Team manager',
          'Races & sponsors',
          'the races and the sponsors go on by themselves; the people, the cars and the base stay yours',
        ],
        ['Manager waits, s', 'how long you have to pick a race before he does'],
        ['Race graphics', 'on'],
      ],
      note: 'Look in now and then to hire, upgrade and build: the calendar never stops.',
    },
    watch: {
      t: 'TO WATCH',
      rows: [
        ['Team manager', 'Runs everything', 'races, people, sponsors, licences: all by itself'],
        ['Camera in a race', 'Broadcast, or Helicopter'],
        ['Race graphics', 'off for a clean picture, on to follow the race'],
        ['Driver labels', 'as you like'],
      ],
      note: 'The team grows by itself, and you can take over any time.',
    },
  },
  open(what) {
    if (!this.el) {
      const e = (this.el = document.createElement('div'));
      e.id = 'hello';
      e.hidden = true;
      document.body.appendChild(e);
      e.addEventListener('click', ev => {
        const b = ev.target.closest('[data-h]');
        if (b) this.act(b.dataset.h);
      });
      for (const k of ['pointermove', 'pointerdown', 'keydown'])
        addEventListener(
          k,
          () => {
            this.idle = 0;
          },
          { passive: true }
        );
    }
    const we = this.we(),
      set = we ? 'the wallpaper’s properties in Wallpaper Engine' : 'the settings (the gear at the top right)';
    let h;
    if (what === 'ask')
      h =
        '<div class="t">WHAT DO YOU WANT FROM THIS WALLPAPER?</div><div class="sub">Pit Wall can be a game, a race to look at, or a little of both. Pick one, and we say what to set.</div>' +
        '<div class="pick"><button data-h="play">I WANT TO PLAY</button><button data-h="mid">SOMEWHERE IN BETWEEN</button><button data-h="watch">I WANT TO WATCH</button></div>';
    else if (this.CHOICE[what]) {
      const C = this.CHOICE[what];
      h =
        `<div class="t">${C.t}</div><div class="sub">In Wallpaper Engine select this wallpaper, and in its properties on the right set:</div><div class="rows">` +
        C.rows
          .map(([k, v, w]) => `<div class="kv"><span>${k}</span><b>${v}</b>${w ? `<i>${w}</i>` : ''}</div>`)
          .join('') +
        `</div><div class="sub">${C.note}</div><div class="two"><button data-h="done">DONE</button><button data-h="ask" class="ghost">BACK</button></div>`;
    } else
      h =
        '<div class="t">WELCOME TO THE PIT WALL</div><div class="sub">You run a GT team. The races drive themselves; your part is the team — which race to enter, who drives, the cars, their paint, the base.</div><ul>' +
        '<li><b>The race goes on without you.</b> Close the wallpaper, turn the computer off: when it is back, what happened meanwhile is worked out — laps, stops, the result. A 24-hour race takes 24 hours.</li>' +
        '<li><b>Between races</b> everything is in the strip at the top:<ul class="in"><li><b>NEXT RACE</b> — choose the next event</li><li><b>TEAM</b> — hire, train and seat your drivers, pit crew, engineers and manager</li>' +
        '<li><b>CARS</b> — buy, upgrade and paint your cars</li><li><b>BASE</b> — build up your headquarters</li><li><b>SERIES</b> — the championship table and your save</li></ul></li>' +
        '<li><b>Licences</b> unlock longer races, all the way up to 24 hours. Earn the reputation, pay the fee, and the next one is yours.</li>' +
        '<li><b>In a race</b> sit back, watch and cheer your two cars on. The director cuts to the action: fights for a place, a spin into the gravel, a crash into the barrier. The races follow real racing rules — yellow flags, the safety car, pit stops, the weather — and anything can happen. Your pit wall calls the stops and tells you on the radio how it is going.</li>' +
        `<li><b>While you are away</b> the team waits for your word — or let the team manager take over, from picking the next race to running everything. Choose under <i>Team manager</i> in ${set}.</li>` +
        `<li><b>Your career</b> is kept on this computer (${we ? 'in Wallpaper Engine' : 'in this browser'}); SERIES → the save code or its QR code moves it.</li></ul>` +
        '<div class="tag">Build the team. Race the clock. <span>Win the title.</span></div><div class="two"><button data-h="go">LET’S GO</button></div>';
    this.state = what;
    this.el.innerHTML = `<div class="box">${h}</div>`;
    this.el.hidden = false;
  },
  act(a) {
    if (a === 'go') {
      this.el.hidden = true;
      this.state = 'closed';
      try {
        localStorage.setItem(this.KEY, '1');
      } catch (e) {
        /* storage unavailable: it shows again */
      }
      return;
    }
    this.open(a === 'done' ? 'hello' : a);
  },
};
