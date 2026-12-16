'use strict';
/* ===== The settings in a browser (in Wallpaper Engine the wallpaper's properties are the settings) =====
   As in the sibling wallpapers (../Danger Close js/settings.js; the user, 2026-12-05): every property of project.json (js/properties.js,
   made by tools/gen_properties.py), fed through the same wallpaperPropertyListener ('web': it is not Wallpaper Engine) and kept in
   localStorage — but no music: Pit Wall does not listen to it. Below them the save (js/transfer.js), the app (APP, js/main.js), a reset.
   What the address names wins over what is kept (?cam= ?hud= ?q= ?hour= …). A gear at the top right opens it (body.web makes room for
   it on a telephone). Left out under automated tests unless the address asks for it with ?cfg: the tests set what they need. */
(function () {
  if (CFG.we || window.wallpaperRegisterAudioListener || (navigator.webdriver && !QS.has('cfg'))) return;
  /* only what differs from the default is kept, so a new default reaches whoever never chose (v1 kept everything: the team manager stayed
     'all' after the default became 'off'); v1 is read once without its defaults and without that old one */
  const KEY = 'pw.settings.v2',
    OLD = 'pw.settings.v1',
    SKIP = ['schemecolor', 'savecode', 'taskbar'],
    URLK = {
      camera: 'cam',
      follow: 'follow',
      labels: 'labels',
      start: 'start',
      hud: 'hud',
      manager: 'manager',
      wait: 'wait',
      quality: 'q',
      timemode: 'hour',
      fixedhour: 'hour',
    };
  const store = {
    load() {
      try {
        const s = localStorage.getItem(KEY);
        if (s) return JSON.parse(s) || {};
        const o = JSON.parse(localStorage.getItem(OLD) || '{}') || {},
          p = o.props || {};
        for (const k of Object.keys(p))
          if (!WE_PROPERTIES[k] || p[k] === WE_PROPERTIES[k].value || (k === 'manager' && p[k] === 'all')) delete p[k];
        const o2 = { props: p };
        localStorage.setItem(KEY, JSON.stringify(o2));
        localStorage.removeItem(OLD);
        return o2;
      } catch (e) {
        return {};
      }
    },
    save(o) {
      try {
        localStorage.setItem(KEY, JSON.stringify(o));
      } catch (e) {
        /* storage unavailable */
      }
    },
    clear() {
      try {
        localStorage.removeItem(KEY);
        localStorage.removeItem(OLD);
        localStorage.removeItem('pw.quality');
      } catch (e) {
        /* ignore */
      }
    },
  };
  const saved = store.load(),
    vals = {};
  for (const [k, p] of Object.entries(WE_PROPERTIES))
    if (!SKIP.includes(k)) vals[k] = saved.props && k in saved.props ? saved.props[k] : p.value;
  if (!(saved.props && 'quality' in saved.props))
    try {
      vals.quality = localStorage.getItem('pw.quality') || vals.quality;
    } catch (e) {
      /* the default */
    }
  const persist = () => {
      const o = {};
      for (const k in vals) if (vals[k] !== WE_PROPERTIES[k].value) o[k] = vals[k];
      store.save({ props: o });
    },
    apply = obj => window.wallpaperPropertyListener.applyUserProperties(obj, 'web');
  const initial = {};
  for (const k in vals) if (!QS.has(URLK[k])) initial[k] = { value: vals[k] };
  apply(initial);

  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const condFn = c => {
    try {
      return new Function('v', 'return (' + c.replace(/(\w+)\.value/g, 'v["$1"]') + ');');
    } catch (e) {
      return () => true;
    }
  };
  /* by name, not by `order`: Wallpaper Engine numbers the properties anew each time the wallpaper is published. One in no group goes to the last */
  const GROUPS = [
    ['The race', ['camera', 'follow', 'labels', 'hud', 'start']],
    ['The team', ['manager', 'wait']],
    ['Picture and time', ['quality', 'timemode', 'fixedhour']],
  ];

  /* ---- the drawer ---- */
  document.body.classList.add('web');
  const gear = el('button', 'cfg-gear', '⚙');
  gear.id = 'cfgGear';
  gear.title = 'Settings';
  const drawer = el('div', 'cfg');
  drawer.id = 'cfg';
  const head = el('div', 'cfg-head');
  head.append(el('span', 'cfg-title', 'SETTINGS'), el('span', 'cfg-sub', 'this browser'));
  const close = el('button', 'cfg-x', '✕');
  head.append(close);
  const body = el('div', 'cfg-body');
  drawer.append(head, body);
  document.body.append(gear, drawer);
  gear.onclick = () => {
    drawer.classList.toggle('open');
    app();
  };
  close.onclick = () => drawer.classList.remove('open');

  const rows = [],
    entries = Object.entries(WE_PROPERTIES)
      .filter(([k]) => !SKIP.includes(k))
      .sort((a, b) => a[1].order - b[1].order);
  const named = GROUPS.flatMap(([, keys]) => keys);
  for (const [i, [gname, keys]] of GROUPS.entries()) {
    const items = entries.filter(([k]) => keys.includes(k) || (i === GROUPS.length - 1 && !named.includes(k)));
    if (!items.length) continue;
    body.append(el('div', 'cfg-sec', gname));
    for (const [k, p] of items) {
      const row = el('div', 'cfg-row'),
        lab = el('label', 'cfg-lab', p.text);
      let ctrl,
        out = null;
      const set = v => {
        vals[k] = v;
        persist();
        apply({ [k]: { value: v } });
        refresh();
      };
      if (p.type === 'slider') {
        const step = p.fraction ? Math.pow(10, -(p.precision || 1)) : 1;
        ctrl = el('input');
        Object.assign(ctrl, { type: 'range', min: p.min, max: p.max, step, value: vals[k] });
        out = el('span', 'cfg-val', String(vals[k]));
        ctrl.oninput = () => {
          out.textContent = ctrl.value;
        };
        ctrl.onchange = () => set(parseFloat(ctrl.value));
      } else if (p.type === 'bool') {
        ctrl = el('input');
        ctrl.type = 'checkbox';
        ctrl.checked = !!vals[k];
        ctrl.onchange = () => set(ctrl.checked);
        row.classList.add('cfg-bool');
      } else {
        ctrl = el('select');
        for (const o of p.options) {
          const op = el('option', null, o.label);
          op.value = o.value;
          ctrl.append(op);
        }
        ctrl.value = vals[k];
        ctrl.onchange = () => set(ctrl.value);
      }
      ctrl.classList.add('cfg-ctl');
      ctrl.dataset.k = k;
      row.append(lab, ctrl);
      if (out) row.append(out);
      body.append(row);
      rows.push({ row, cond: p.condition ? condFn(p.condition) : null });
    }
  }

  /* the save: out of the game and into it */
  /* filled once the page has started (init waits for every script, so that these settings are in before the career is resumed): whether
     there is a career to save is known only then */
  const io = el('div');
  body.append(el('div', 'cfg-sec', 'Save'), io);
  const saves = () => {
    if (SAVEIO.can()) {
      for (const [a, label] of SAVEIO.rows()) {
        const b = el('button', 'cfg-btn', label);
        b.dataset.io = a;
        b.onclick = () => SAVEIO.act(a);
        io.append(b);
      }
      io.append(el('div', 'cfg-note', SAVEIO.note()));
    } else {
      const b = el('button', 'cfg-btn', 'IMPORT FROM A FILE');
      b.onclick = () => SAVEIO.act('loadfile');
      io.append(
        b,
        el(
          'div',
          'cfg-note',
          'A free race (?seed= in the address) keeps nothing; a save imported here starts the career at the plain address.'
        )
      );
    }
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', saves, { once: true });
  else saves();

  /* the app: installed from here where the browser hands the question over, else from its own menu */
  const appSec = el('div', 'cfg-sec', 'App'),
    appBtn = el('button', 'cfg-btn'),
    appNote = el(
      'div',
      'cfg-note',
      'Installed, it opens full screen with its own icon, and without a connection once it has run.'
    );
  appBtn.onclick = () => {
    appInstall();
    setTimeout(app, 500);
  };
  body.append(appSec, appBtn, appNote);
  function app() {
    const show = APP.on && !APP.installed;
    for (const e of [appSec, appBtn, appNote]) e.style.display = show ? '' : 'none';
    appBtn.disabled = !APP.ask;
    appBtn.textContent = APP.ask ? 'INSTALL AS AN APP' : 'INSTALL: IN THE BROWSER’S MENU';
  }
  app();

  /* the welcome again (js/hello.js) */
  const hello = el('button', 'cfg-btn', 'SHOW THE WELCOME');
  hello.onclick = () => {
    drawer.classList.remove('open');
    HELLO.open('hello');
  };
  body.append(el('div', 'cfg-sec', 'Help'), hello);
  const reset = el('button', 'cfg-btn cfg-reset', 'RESET THE SETTINGS');
  reset.onclick = () => {
    store.clear();
    location.reload();
  };
  body.append(reset, el('div', 'cfg-note', 'The settings only: the career stays.'));
  function refresh() {
    for (const r of rows) r.row.style.display = !r.cond || r.cond(vals) ? '' : 'none';
  }
  refresh();
})();
