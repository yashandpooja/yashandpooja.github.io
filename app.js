(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const frame = $('frame'), scenesEl = $('scenes'), gate = $('gate'), openBtn = $('openBtn');
  const hint = $('hint'), dotsEl = $('dots'), loading = $('loading');
  const soundBtn = $('sound'), backBtn = $('back'), replayBtn = $('replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG = 'img/';
  const LOAD_TIMEOUT = 25000; // never leave the guest stuck on a dead network

  // Cream pages look wrong if the band colour is averaged from leaves, so pin it.
  // how each page arrives, by target scene index (going back uses the same style in reverse)
  const TRANSITION = { 1: 'zoom', 2: 'slide', 3: 'dark', 4: 'rise', 5: 'veil', 6: 'zoom' };
  const TEXT_SCALE = { family: .86 };
  const EDGE_FIX = { family: { top: '#f7f2e7' }, closing: { top: '#f7f2e7' } };

  // Real text for screen readers and search; the pretty text lives in the artwork.
  const SR = {
    cover: 'Yash and Pooja. 30th and 31st January 2027. Vedik Resort, Surat.',
    family: 'We cordially invite you to the wedding celebrations of Yash Mundhra, son of Sunita and Rajendra Kumar ji Mundhra, and Pooja Jhanwar, daughter of Kanta and Kailash Chand ji Jhanwar.',
    mayra: 'Mayra. Saturday 30th January 2027, 1:00 PM onwards. Venue: Mantra Hall.',
    sangeet: 'Sangeet. Saturday 30th January 2027, 6:30 PM onwards. Venue: Vatika Lawn.',
    carnival: 'Carnival. Sunday 31st January 2027, 9:00 AM onwards. Venue: Club Lawn.',
    wedding: 'Wedding. Sunday 31st January 2027, 6:00 PM onwards. Venue: Kesar Bagh.',
    closing: 'Sharing our love. No gifts, only blessings. #PYaarHoGaya'
  };

  // Ambient drift per scene: [colours, count, kind, size px]. Kept small on purpose.
  const FX = {
    cover: [['#f2a0b6', '#f7c58f', '#fbe3e8'], 9, 'fall', 9],
    family: [['#eab7a3', '#f4d9b8', '#a9bd7b'], 8, 'fall', 9],
    mayra: [['#f6a623', '#ff8a1f', '#ffd166'], 10, 'fall', 10],
    sangeet: [['#ffffff', '#cfe0ff', '#f6e7b4'], 16, 'twinkle', 9],
    carnival: [['#ff6fa5', '#ffd23f', '#3bb8b0', '#ffffff'], 10, 'fall dot', 8],
    wedding: [['#d1304a', '#ef7b8c', '#f8c7a8'], 10, 'fall', 10],
    closing: [['#f2a0b6', '#9fb872', '#f7c58f'], 8, 'fall', 9]
  };

  // Extra scenery drawn with CSS/SVG only (no images, so it adds almost no weight).
  const mk2 = (cls, css, html) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = css; if (html) e.innerHTML = html; return e; };
  const R = (a, b) => a + Math.random() * (b - a);
  const bird = (top, dur, delay, w) => mk2('bird', `top:${top}%;width:${w}px;animation-duration:${dur}s;animation-delay:${delay}s`,
    '<svg viewBox="0 0 24 10"><path d="M1 8Q6 1 12 6Q18 1 23 8"/></svg>');
  const fly = (left, top, col, dur, delay) => mk2('bf', `left:${left}%;top:${top}%;--c:${col};animation-duration:${dur}s;animation-delay:${delay}s`,
    '<svg viewBox="0 0 20 16"><g class="wg"><ellipse cx="6" cy="6" rx="6" ry="5"/><ellipse cx="14" cy="6" rx="6" ry="5"/><ellipse cx="7" cy="12" rx="4" ry="3.5"/><ellipse cx="13" cy="12" rx="4" ry="3.5"/></g></svg>');
  const glow = (left, top, size, col, dur, delay) => mk2('gl', `left:${left}%;top:${top}%;width:${size}%;--c:${col};animation-duration:${dur}s;animation-delay:${delay}s`);
  const beam = (left, a1, a2, dur, delay) => mk2('bm', `left:${left}%;--a1:${a1}deg;--a2:${a2}deg;animation-duration:${dur}s;animation-delay:${delay}s`);
  const lantern = n => Array.from({ length: n }, (_, i) => { const d = R(18, 28);
    return mk2('ln', `left:${R(6, 90)}%;--dx:${R(-30, 30).toFixed(0)}px;animation-duration:${d}s;animation-delay:${-R(0, d)}s`); });
  const EXTRA = {
    cover: () => [glow(50, -6, 70, 'rgba(255,236,170,.9)', 8, 0), bird(9, 30, -4, 26), bird(16, 38, -17, 20), bird(5, 44, -28, 16)],
    family: () => [glow(8, 0, 22, 'rgba(255,200,120,.8)', 5, 0), glow(40, 0, 22, 'rgba(255,200,120,.8)', 6, -2), glow(70, 0, 24, 'rgba(255,190,120,.8)', 7, -4),
      fly(20, 62, '#f2a0b6', 17, -3), fly(68, 70, '#f7c58f', 21, -9)],
    mayra: () => [glow(10, 58, 80, 'rgba(255,170,60,.7)', 8, 0), fly(72, 30, '#ffb347', 19, -5)],
    sangeet: () => [beam(-6, -18, -6, 10, 0), beam(60, 18, 6, 12, -4), glow(25, 62, 60, 'rgba(150,180,255,.7)', 9, 0)],
    carnival: () => [glow(-10, 55, 70, 'rgba(255,120,170,.6)', 7, 0), glow(45, 66, 70, 'rgba(255,214,90,.6)', 9, -3), fly(15, 40, '#ff6fa5', 16, -2)],
    wedding: () => [glow(15, 38, 70, 'rgba(255,190,110,.7)', 8, 0), ...lantern(6)],
    closing: () => [fly(18, 55, '#f2a0b6', 18, -2), fly(72, 62, '#f7c58f', 22, -8), glow(40, 0, 60, 'rgba(255,240,200,.8)', 8, 0)]
  };

  function drift(key) {
    const [cols, n, kind, size] = FX[key];
    const box = document.createElement('div'); box.className = 'fx';
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i'), r = Math.random;
      const c = cols[i % cols.length], s = size * (.7 + r() * .7);
      el.style.setProperty('--c', c); el.style.setProperty('--s', s.toFixed(1) + 'px');
      if (kind === 'twinkle') {
        el.className = 'tw'; el.style.left = (4 + r() * 92) + '%'; el.style.top = (3 + r() * 62) + '%';
        const d = 3 + r() * 4; el.style.animationDuration = d + 's'; el.style.animationDelay = (-r() * d) + 's';
      } else {
        const d = 16 + r() * 14; el.className = 'p ' + kind.replace('fall', '').trim();
        el.style.left = (r() * 96) + '%'; el.style.setProperty('--dx', ((r() - .5) * 60).toFixed(0) + 'px');
        el.style.animationDuration = d + 's'; el.style.animationDelay = (-r() * d) + 's';
      }
      box.appendChild(el);
    }
    if (EXTRA[key]) EXTRA[key]().forEach(e => box.appendChild(e));
    return box;
  }

  const pct = (v, d) => (v / d * 100) + '%';
  const place = (el, v) => {
    el.style.left = pct(v.x, 1350); el.style.top = pct(v.y, 2400); el.style.width = pct(v.w, 1350);
  };
  const mk = (src, cls) => {
    const i = new Image(); i.decoding = 'async'; i.alt = ''; if (cls) i.className = cls; i.src = src + '?v=' + VER; return i;
  };
  const decode = i => (i.decode ? i.decode() : new Promise(r => { i.onload = r; })).catch(() => {});
  // two animation frames: the browser has really painted what we just attached
  const painted = () => new Promise(r => { setTimeout(r, 500); requestAnimationFrame(() => requestAnimationFrame(r)); }); // 500 ms cap: a throttled tab must never stall navigation
  const withTimeout = p => Promise.race([p, new Promise(r => setTimeout(r, LOAD_TIMEOUT))]);

  // ---- scenes: build detached, decode fully, only then show -------------------
  const cache = new Map();
  function prepare(i) {
    if (i < 0 || i >= SCENES.length) return null;
    if (cache.has(i)) return cache.get(i);
    const s = SCENES[i], edge = Object.assign({}, s.edge, EDGE_FIX[s.k]);
    const el = document.createElement('section');
    el.className = 'scene'; el.dataset.i = i;
    el.style.background = `linear-gradient(${edge.top} 50%,${edge.bot} 50%)`;
    el.style.setProperty('--top', edge.top); el.style.setProperty('--bot', edge.bot);
    const art = document.createElement('div'); art.className = 'art';
    const imgs = [mk(`${IMG}${s.k}-base.webp`, 'base')];
    art.appendChild(imgs[0]); // base first so everything else paints above it
    for (const L of s.layers) {
      // wrapper carries the one-off entrance, the image keeps its endless idle motion
      const w = document.createElement('div'); w.className = 'w e' + L.e; place(w, L); w.style.setProperty('--d', L.d + 's');
      const im = mk(`${IMG}${s.k}-${L.n}.webp`, 'l ' + L.a); w.appendChild(im); art.appendChild(w); imgs.push(im);
    }
    const t = mk(`${IMG}${s.k}-text.webp`, 't');
    const k = TEXT_SCALE[s.k] || 1, tx = s.text; // shrink wide text blocks so side crop never touches them
    place(t, { x: tx.x + tx.w * (1 - k) / 2, y: tx.y + tx.h * (1 - k) / 2, w: tx.w * k }); imgs.push(t);
    imgs.forEach(im => { if (!im.parentNode) art.appendChild(im); }); // layer images already live in their wrappers
    if (!reduced && FX[s.k]) art.appendChild(drift(s.k));
    const sr = document.createElement('p'); sr.className = 'sr'; sr.textContent = SR[s.k];
    el.append(art, sr);
    const p = withTimeout(Promise.all(imgs.map(decode))).then(() => el);
    cache.set(i, p);
    return p;
  }
  function trim(keep) { for (const k of [...cache.keys()]) if (!keep.includes(k)) cache.delete(k); }

  // ---- state ------------------------------------------------------------------
  let idx = 0, busy = true, started = false, current = null;

  function renderDots() {
    dotsEl.innerHTML = '';
    SCENES.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `${s.l}, scene ${i + 1} of ${SCENES.length}`);
      b.addEventListener('click', e => { e.stopPropagation(); go(i); });
      dotsEl.appendChild(b);
    });
  }
  function syncDots() {
    [...dotsEl.children].forEach((b, i) => i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    const last = idx === SCENES.length - 1;
    hint.hidden = idx !== 0;
    replayBtn.hidden = !last;
    backBtn.disabled = idx === 0;
  }

  async function go(to) {
    if (!started || busy || to === idx || to < 0 || to >= SCENES.length) return;
    busy = true;
    const dir = to > idx ? 1 : -1;
    const slow = setTimeout(() => { hint.hidden = false; hint.textContent = 'Loading…'; }, 300);
    const next = await prepare(to);
    clearTimeout(slow); hint.textContent = 'Tap or swipe';
    const old = current;
    next.style.opacity = '0';
    scenesEl.appendChild(next);
    await painted();
    const type = reduced ? 'fade' : (TRANSITION[to] || 'fade');
    const D = reduced ? 1 : ({ rise: 1500, slide: 1400, zoom: 1600, dark: 1700, veil: 1900, fade: 1200 })[type];
    const soft = 'cubic-bezier(.3,.6,.2,1)', glide = 'cubic-bezier(.65,0,.25,1)';
    const run = (el, frames, opt) => el.animate(frames, Object.assign({ duration: D, easing: soft }, opt)).finished;
    const anims = []; let veil = null, inAt = 0;
    const mkVeil = (css) => { veil = document.createElement('div'); veil.className = 'veil'; veil.style.cssText = css; frame.appendChild(veil); return veil; };
    const edge = SCENES[to].edge;
    if (type === 'rise') {            // new page glides up over the old one, old drifts away slowly
      anims.push(run(next, { transform: [`translateY(${dir * 100}%)`, 'none'] }, { easing: glide }));
      if (old) anims.push(run(old, { transform: ['none', `translateY(${-dir * 14}%)`], opacity: [1, .55] }, { fill: 'forwards', easing: glide }));
      inAt = D * .55;
    } else if (type === 'slide') {    // horizontal page turn
      anims.push(run(next, { transform: [`translateX(${dir * 100}%)`, 'none'] }, { easing: glide }));
      if (old) anims.push(run(old, { transform: ['none', `translateX(${-dir * 30}%)`], opacity: [1, .5] }, { fill: 'forwards', easing: glide }));
      inAt = D * .5;
    } else if (type === 'zoom') {     // gently fly through the old page into the new one
      anims.push(run(next, { opacity: [0, 0, 1], transform: ['scale(.92)', 'scale(.92)', 'none'] }, { offset: undefined }));
      if (old) anims.push(run(old, { opacity: [1, 0], transform: ['none', 'scale(1.14)'] }, { fill: 'forwards' }));
      inAt = D * .45;
    } else if (type === 'dark') {     // dips through the night colour, like house lights going down
      mkVeil('background:#0b1630');
      anims.push(run(veil, { opacity: [0, 1, 1, 0], offset: [0, .38, .55, 1] }, { easing: 'linear' }));
      anims.push(run(next, { opacity: [0, 0, 1, 1], offset: [0, .45, .55, 1] }, { easing: 'linear' }));
      if (old) anims.push(run(old, { opacity: [1, 1, 0, 0], offset: [0, .4, .5, 1] }, { fill: 'forwards', easing: 'linear' }));
      inAt = D * .55;
    } else if (type === 'veil') {     // a soft band of colour sweeps across and carries the page change
      const c = edge.top;
      mkVeil(`left:0;width:220%;background:linear-gradient(90deg,transparent,${c} 32%,${c} 68%,transparent)`);
      anims.push(run(veil, { transform: ['translateX(-100%)', 'translateX(55%)'] }, { easing: 'cubic-bezier(.45,0,.35,1)' }));
      anims.push(run(next, { opacity: [0, 0, 1, 1], offset: [0, .46, .54, 1] }, { easing: 'linear' }));
      if (old) anims.push(run(old, { opacity: [1, 1, 0, 0], offset: [0, .44, .52, 1] }, { fill: 'forwards', easing: 'linear' }));
      inAt = D * .5;
    } else {
      anims.push(run(next, { opacity: [0, 1], transform: [`translateY(${dir * 22}px)`, 'none'] }));
      if (old) anims.push(run(old, { opacity: [1, 0] }, { fill: 'forwards' }));
    }
    next.style.opacity = '';
    setTimeout(() => next.classList.add('in'), inAt); // characters and text enter once the page is mostly there
    await Promise.race([Promise.all(anims).catch(() => {}), new Promise(r => setTimeout(r, D + 600))]);
    if (veil) veil.remove();
    if (old) old.remove();
    current = next; idx = to;
    trim([idx, idx + 1]);
    syncDots(); busy = false;
    prepare(idx + 1); // warm the next scene while the guest reads this one
  }

  // ---- gate -------------------------------------------------------------------
  async function openGate() {
    if (started || openBtn.disabled) return;
    started = true; openBtn.disabled = true;
    startMusic(); // must run inside the tap itself or iPhones refuse to play
    const D = reduced ? 0.01 : 1;
    openBtn.animate({ opacity: [1, 0] }, { duration: 300 * D, fill: 'forwards' });
    $('gateSeal').animate({ opacity: [1, 0] }, { duration: 900 * D, fill: 'forwards' });
    $('gbg').animate({ opacity: [1, 0] }, { duration: 900 * D, delay: 200 * D, fill: 'forwards' });
    const ease = 'cubic-bezier(.45,0,.25,1)';
    $('doorL').animate({ transform: ['rotateY(0deg)', 'rotateY(-108deg)'] }, { duration: 2600 * D, delay: 300 * D, easing: ease, fill: 'forwards' });
    $('doorR').animate({ transform: ['rotateY(0deg)', 'rotateY(108deg)'] }, { duration: 2600 * D, delay: 300 * D, easing: ease, fill: 'forwards' });
    setTimeout(() => current.classList.add('in'), 1900 * D);
    await gate.animate({ opacity: [1, 0] }, { duration: 1000 * D, delay: 2300 * D, fill: 'forwards' }).finished.catch(() => {});
    gate.remove();
    idx = 0; busy = false; syncDots();
    dotsEl.hidden = false; hint.hidden = false; backBtn.hidden = false;
    prepare(1);
  }

  // ---- input: tap or swipe ----------------------------------------------------
  let down = null;
  // Tap effect: a ripple ring plus petals and stars in the current scene's colours.
  const burst = (x, y, big) => {
    if (reduced || frame.querySelectorAll('.spark,.ring').length > 70) return;
    const r = frame.getBoundingClientRect(), px = x - r.left, py = y - r.top;
    const cols = (FX[SCENES[idx] && SCENES[idx].k] || FX.cover)[0].concat(['#ffd166', '#ffffff']);
    const ring = document.createElement('i'); ring.className = 'ring';
    ring.style.cssText = `left:${px}px;top:${py}px;--c:${cols[0]}`; frame.appendChild(ring);
    ring.animate({ transform: ['scale(.2)', `scale(${big ? 6 : 4})`], opacity: [.9, 0] }, { duration: big ? 1100 : 800, easing: 'cubic-bezier(.2,.7,.3,1)' })
      .finished.then(() => ring.remove(), () => ring.remove());
    const n = big ? 26 : 16;
    for (let k = 0; k < n; k++) {
      const d = document.createElement('i'), a = R(0, Math.PI * 2), dist = R(40, big ? 200 : 130), fall = R(50, 130), s = R(7, 14);
      d.className = 'spark' + (k % 3 === 0 ? ' star' : '');
      d.style.cssText = `left:${px}px;top:${py}px;--s:${s.toFixed(1)}px;--c:${cols[k % cols.length]}`;
      frame.appendChild(d);
      const dx = Math.cos(a) * dist, dy = Math.sin(a) * dist;
      d.animate({
        transform: ['translate(0,0) rotate(0deg) scale(.3)', `translate(${dx * .7}px,${dy * .7 - 14}px) rotate(${R(60, 200)}deg) scale(1)`, `translate(${dx}px,${dy + fall}px) rotate(${R(220, 480)}deg) scale(.55)`],
        opacity: [1, 1, 0], offset: [0, .35, 1]
      }, { duration: R(1000, 1600), easing: 'cubic-bezier(.2,.6,.4,1)' }).finished.then(() => d.remove(), () => d.remove());
    }
  };
  frame.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  frame.addEventListener('pointercancel', () => { down = null; });
  frame.addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = performance.now() - down.t;
    down = null;
    if (e.target.closest('button')) return;
    if (!started) return; // the gate opens only from its own button
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) > 40) { go(idx + ((ay > ax ? dy : dx) < 0 ? 1 : -1)); return; }
    if (ax < 12 && ay < 12 && dt < 700) { burst(e.clientX, e.clientY, false); go(idx + 1); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !started) openGate();
    else if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); go(idx + 1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(idx - 1); }
  });
  openBtn.addEventListener('click', openGate);
  gate.addEventListener('click', e => { if (!started && !openBtn.disabled) burst(e.clientX, e.clientY, true); openGate(); }); // tap anywhere on the gate
  backBtn.addEventListener('click', () => go(idx - 1));
  replayBtn.addEventListener('click', () => go(0));

  // ---- music: starts from the Open tap (phones block autoplay), never blocks the page
  let audio = null, wantSound = true;
  function startMusic() {
    if (typeof MUSIC === 'undefined' || !MUSIC) return;
    audio = new Audio(); audio.loop = true; audio.preload = 'none'; audio.volume = .6;
    audio.addEventListener('error', () => { soundBtn.hidden = true; audio = null; });
    audio.src = MUSIC;
    soundBtn.hidden = false;
    audio.play().catch(() => { wantSound = false; soundBtn.classList.add('muted'); });
  }
  soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (!audio) return;
    wantSound = audio.paused;
    if (wantSound) audio.play().catch(() => {}); else audio.pause();
    soundBtn.classList.toggle('muted', !wantSound);
    soundBtn.setAttribute('aria-label', wantSound ? 'Turn music off' : 'Turn music on');
  });
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) audio.pause(); else if (wantSound) audio.play().catch(() => {});
  });

  // ---- boot: gate first, then cover, then enable the button ------------------
  async function boot() {
    renderDots();
    const place2 = (el, v) => { place(el, v); el.style.height = 'auto'; };
    const gi = { doorL: 'left', doorR: 'right', gateFrame: 'frame', gateSeal: 'seal' };
    const gsrc = { doorL: 'gate-left', doorR: 'gate-right', gateFrame: 'gate-frame', gateSeal: 'gate-seal' };
    const gbg = document.createElement('div'); gbg.className = 'gbg'; gbg.id = 'gbg';
    gate.insertBefore(gbg, gate.firstChild);
    const els = Object.keys(gi).map(id => {
      const el = $(id); el.src = `${IMG}${gsrc[id]}.webp?v=${VER}`; place2(el, GATE[gi[id]]); return el;
    });
    const coverP = prepare(0); // starts downloading alongside the gate
    await withTimeout(Promise.all(els.map(decode)));
    gate.hidden = false;
    await painted();
    loading.classList.add('off'); setTimeout(() => loading.remove(), 500);
    current = await coverP;
    scenesEl.appendChild(current);
    openBtn.textContent = 'Tap anywhere to open'; openBtn.disabled = false;
  }
  boot();
})();
