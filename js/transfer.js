'use strict';
/* ===== A save out of the game and into it (the user, 2026-12-05: as ../Motherbase does it, without the cloud) =====
   The code GAME.exportCode makes (PW1.<base64>.<sum>, js/save.js). In a browser: a file down and a file up, the clipboard both ways, a
   QR code and a picture of one. In Wallpaper Engine (no file dialog, no keyboard): COPY tries the clipboard, the QR code is for a phone's
   camera, and a code pasted into the "Import save code" property is taken in — once (pw.prop.savecode), since WE sends every property at
   each start (its "Import save QR", a picture picked, is gone: the user, 2026-12-08). A code is always looked at first and asked about (SAVEIO.ask) before it replaces the
   career; GAME.importCode keeps the present one as a snapshot.
   The QR code holds the short code (PW3.<digits>: the state deflated and its checksum, as decimal digits — QR.digits) behind the game's
   address, so a phone's camera opens the page with the save in its #fragment (never sent to a server) and the page offers it (fromLink).
   A race under way is too much for one code (some 4.7 kB packed against 2.9 kB a code holds); between races it fits: a finished race is
   left out (slim) and the paddock opens over a fresh one. Where the buttons are: the SERIES panel of the paddock, and in a browser the
   settings (js/settings.js). */
const SAVEIO = {
  URL: 'https://wladbelsky.github.io/PitWall/',
  pend: null,
  link: null,
  input: null,
  imgIn: null,
  box: null,
  toastEl: null,
  askEl: null,
  why(e) {
    return (
      {
        format: 'That is not a save code.',
        checksum: 'The save code is damaged: its checksum does not match.',
        state: 'The save code holds a career this version cannot run.',
      }[e] || 'The save could not be imported.'
    );
  },
  name(ext = 'txt') {
    const d = new Date(),
      p = n => String(n).padStart(2, '0');
    return `pit-wall-save-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
  },
  /* a career to move: none in a free race (?seed: nothing is saved there) */
  can() {
    return typeof GAME !== 'undefined' && !GAME.free && !!GAME.team;
  },
  /* what a click can do here: [act, label] — files and pasting only where there is a file dialog and a keyboard */
  rows() {
    const we = CFG.we;
    return [
      we ? null : ['savefile', 'EXPORT TO A FILE'],
      we ? null : ['loadfile', 'IMPORT FROM A FILE'],
      ['savecopy', 'COPY THE SAVE CODE'],
      we ? null : ['loadpaste', 'IMPORT A COPIED CODE'],
      ['saveqr', 'SHOW AS A QR CODE'],
      we ? null : ['loadqr', 'IMPORT FROM A QR IMAGE'],
    ].filter(Boolean);
  },
  note() {
    return (
      (CFG.we
        ? 'To import here: paste a save code into the wallpaper’s “Import save code” property.'
        : 'A save moves between browsers, the installed app and Wallpaper Engine as a file or as a code.') +
      ' Importing keeps your present career as a backup.'
    );
  },
  act(a) {
    if (!this.can() && a.startsWith('save')) {
      this.say('A free race keeps nothing to export.');
      return;
    }
    ({
      savefile: () => this.download(),
      loadfile: () => this.pick(),
      savecopy: () => this.copy(),
      loadpaste: () => this.paste(),
      saveqr: () => this.qr(),
      loadqr: () => this.pickImage(),
    })[a]();
  },

  /* a line at the bottom of the screen for a few seconds: what came of it */
  say(text) {
    if (!this.toastEl) {
      const e = (this.toastEl = document.createElement('div'));
      e.id = 'toast';
      document.body.appendChild(e);
    }
    const e = this.toastEl;
    e.textContent = text;
    e.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => e.classList.remove('on'), 4500);
    return text;
  },
  download() {
    const a = document.createElement('a'),
      url = URL.createObjectURL(new Blob([GAME.exportCode()], { type: 'text/plain' }));
    a.href = url;
    a.download = this.name();
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    this.say(`Save exported to ${a.download}.`);
    return a.download;
  },
  async copy() {
    const s = GAME.exportCode();
    let ok = false;
    try {
      await navigator.clipboard.writeText(s);
      ok = true;
    } catch (e) {
      try {
        const t = document.createElement('textarea');
        t.value = s;
        t.style.position = 'fixed';
        t.style.opacity = '0';
        document.body.appendChild(t);
        t.select();
        ok = document.execCommand('copy');
        t.remove();
      } catch (e2) {
        ok = false;
      }
    }
    this.say(
      ok
        ? `Save code copied: ${s.length.toLocaleString('en-US')} characters.`
        : 'The save code could not be copied here.'
    );
    return ok;
  },
  pick() {
    if (!this.input) {
      const i = (this.input = document.createElement('input'));
      i.type = 'file';
      i.accept = '.txt,text/plain';
      i.id = 'saveFile';
      i.style.display = 'none';
      i.onchange = () => {
        const f = i.files && i.files[0];
        if (f)
          f.text().then(
            t => this.offerAny(t),
            () => this.say('That file could not be read.')
          );
      };
      document.body.appendChild(i);
    }
    this.input.value = '';
    this.input.click();
  },
  async paste() {
    let t = null;
    try {
      t = await navigator.clipboard.readText();
    } catch (e) {
      this.say('The clipboard cannot be read here: import a file instead.');
      return null;
    }
    return this.offerAny(t);
  },

  /* a code looked at; a good one is asked about before it replaces the career */
  offer(code) {
    const r = SAVE.importCode(code, s => SIM.valid(s));
    if (!r.state) {
      this.say(this.why(r.error));
      return r;
    }
    this.ask(r.state, code);
    return r;
  },
  ask(S, code) {
    if (!this.askEl) {
      const e = (this.askEl = document.createElement('div'));
      e.id = 'ask';
      e.hidden = true;
      document.body.appendChild(e);
      e.addEventListener('click', ev => {
        const b = ev.target.closest('[data-a]');
        if (!b) return;
        e.hidden = true;
        if (b.dataset.a === 'yes' && this.code) {
          const r = GAME.importCode(this.code);
          if (!r.state) this.say(this.why(r.error));
        }
        this.code = null;
      });
    }
    const t = S.team,
      W = t && t.world,
      e = x => String(x == null ? '' : x).replace(/[&<>"'`]/g, ch => '&#' + ch.charCodeAt(0) + ';'),
      n = x => Number(x) || 0,
      L = t && LICENCE[n(t.lic)]; // everything from the code is text here, never markup
    const where = S.mode === 'race' && S.event ? (S.race ? 'racing at ' : 'after ') + e(S.event.name) : 'at the base';
    this.code = code;
    this.askEl.innerHTML =
      `<div class="box"><div class="t">IMPORT THIS SAVE?</div><div class="nm">${t ? e(t.name) : 'A team'}</div>` +
      (t
        ? `<div class="sub">${CAREER.money(n(t.money))} · licence ${L ? L.name : '?'} · reputation ${n(t.rep)} · ${n(t.races)} ${n(t.races) === 1 ? 'race' : 'races'}${W ? ` · season ${n(W.season)}, round ${n(W.round)}` : ''} · ${where}.</div>`
        : '') +
      '<div class="sub">Your present career is kept as a backup.</div><div class="two"><button data-a="yes">IMPORT</button><button data-a="no" class="ghost">CANCEL</button></div></div>';
    this.askEl.hidden = false;
  },
  /* the "Import save code" property of Wallpaper Engine: a code not seen before is offered (tick, once the game is up) */
  prop(v) {
    this.pend = String(v == null ? '' : v);
  },
  take() {
    const code = (this.pend || '').replace(/\s+/g, '');
    this.pend = null;
    if (!code) return;
    const key = code.length + ':' + code.slice(-8);
    let was = null;
    try {
      was = localStorage.getItem('pw.prop.savecode');
    } catch (e) {
      /* asked again */
    }
    if (was === key) return;
    try {
      localStorage.setItem('pw.prop.savecode', key);
    } catch (e) {
      /* asked again next time */
    }
    this.offerAny(code);
  },
  /* main.js step, once the picture is up: what came while it was not */
  tick() {
    if (this.link) {
      const l = this.link;
      this.link = null;
      this.offerAny(l);
    }
    if (this.pend !== null) this.take();
  },

  /* ---- by QR code ---- */
  async pipe(data, cs) {
    return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(cs)).arrayBuffer());
  },
  hex(sum) {
    return Uint8Array.from(sum.match(/../g), h => parseInt(h, 16));
  },
  /* a finished race is not carried: the paddock opens over a fresh one (GAME.tick) — so the code fits between races */
  slim(S) {
    return S.mode === 'race' && S.event && S.event.done ? Object.assign({}, S, { race: null, homeT: 0 }) : S;
  },
  async short() {
    const json = JSON.stringify(this.slim(GAME.state())),
      z = await this.pipe(json, new CompressionStream('deflate-raw')),
      b = new Uint8Array(z.length + 4);
    b.set(z);
    b.set(this.hex(SAVE.sum(json)), z.length);
    return 'PW3.' + QR.digits(b);
  },
  /* a short code as the long one (PW1): null — not a short code, '' — damaged */
  async expand(code) {
    const m = /^PW3\.(\d+)$/.exec(code);
    if (!m) return null;
    try {
      const b = QR.bytes(m[1]);
      if (!b || b.length < 5) return '';
      const z = Uint8Array.from(b.slice(0, -4)),
        sum = Array.from(b.slice(-4), x => x.toString(16).padStart(2, '0')).join('');
      const json = new TextDecoder().decode(await this.pipe(z, new DecompressionStream('deflate-raw')));
      return SAVE.sum(json) === sum ? 'PW1.' + SAVE.b64(json) + '.' + sum : '';
    } catch (e) {
      return '';
    }
  },
  /* any text a save may come as: a long code, a short one, a link with one in it */
  async offerAny(text) {
    let t = String(text == null ? '' : text);
    const i = t.indexOf('#save=');
    if (i >= 0) t = t.slice(i + 6);
    t = t.replace(/\s+/g, '');
    if (/^PW3\./.test(t)) {
      const c = await this.expand(t);
      if (!c) {
        const e = c === null ? 'format' : 'checksum';
        this.say(this.why(e));
        return { error: e };
      }
      t = c;
    }
    return this.offer(t);
  },
  /* the page opened by a scanned code: the save is in the address, taken out of it at once (offered by tick) */
  fromLink() {
    const m = /#save=([^&]+)/.exec(location.hash || '');
    if (!m) return;
    this.link = m[1];
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {
      /* stays in the address */
    }
  },
  paint(q, cv) {
    const px = clamp(Math.floor(1000 / (q.n + 8)), 3, 12),
      c = cv.getContext('2d');
    cv.width = cv.height = (q.n + 8) * px;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#000';
    for (let y = 0; y < q.n; y++)
      for (let x = 0; x < q.n; x++) if (q.m[y * q.n + x]) c.fillRect((x + 4) * px, (y + 4) * px, px, px);
  },
  async qr() {
    let code;
    try {
      code = await this.short();
    } catch (e) {
      this.say('A save cannot be packed for a QR code here.');
      return null;
    }
    const q = QR.make([
      [this.URL + '#save=PW3.', 'Byte'],
      [code.slice(4), 'Numeric'],
    ]); // the address in byte mode, the save's digits in numeric mode
    if (!q) {
      this.say(
        GAME.mode === 'race' && ACTION.R && !ACTION.R.over
          ? 'A race under way is too much for one QR code: copy the save code or export a file — or make the QR code between races.'
          : 'This career is too big for one QR code: copy the save code or export a file.'
      );
      return null;
    }
    if (!this.box) {
      const b = (this.box = document.createElement('div'));
      b.id = 'qrbox';
      b.innerHTML =
        '<div class="box"><canvas></canvas><div class="t"></div><div class="two"><button data-a="img">SAVE THE IMAGE</button><button data-a="x" class="ghost">CLOSE</button></div></div>';
      document.body.appendChild(b);
      b.querySelector('[data-a=x]').onclick = () => {
        b.hidden = true;
      };
      b.querySelector('[data-a=img]').onclick = () => {
        const a = document.createElement('a');
        a.href = b.querySelector('canvas').toDataURL('image/png');
        a.download = this.name('png');
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
      };
    }
    this.paint(q, this.box.querySelector('canvas'));
    this.box.querySelector('[data-a=img]').hidden = !!CFG.we;
    this.box.querySelector('.t').textContent =
      'Point your phone’s camera at it. The game opens there with this save and asks before loading it.';
    this.box.hidden = false;
    return q;
  },
  /* a picture of a code → the save in it, offered */
  async fromImage(src) {
    let text = null;
    try {
      const cv = document.createElement('canvas'),
        w = src.naturalWidth || src.width,
        h = src.naturalHeight || src.height;
      cv.width = w;
      cv.height = h;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.drawImage(src, 0, 0);
      if (typeof BarcodeDetector !== 'undefined')
        try {
          const r = await new BarcodeDetector({ formats: ['qr_code'] }).detect(cv);
          if (r && r[0]) text = r[0].rawValue;
        } catch (e) {
          /* our own reader then */
        }
      if (!text) text = QR.read(c.getImageData(0, 0, w, h).data, w, h);
    } catch (e) {
      text = null;
    }
    if (!text) {
      this.say('No save found in that picture. Use the saved QR image or a screenshot of it.');
      return { error: 'format' };
    }
    return this.offerAny(text);
  },
  pickImage() {
    if (!this.imgIn) {
      const i = (this.imgIn = document.createElement('input'));
      i.type = 'file';
      i.accept = 'image/*';
      i.id = 'saveQr';
      i.style.display = 'none';
      i.onchange = () => {
        const f = i.files && i.files[0];
        if (f)
          createImageBitmap(f).then(
            b => this.fromImage(b),
            () => this.say('That picture could not be opened.')
          );
      };
      document.body.appendChild(i);
    }
    this.imgIn.value = '';
    this.imgIn.click();
  },
};
