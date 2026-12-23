/* Nexvia redesign preview: shared behaviour. Every page reads fully without it. */
(() => {
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = still ? 'instant' : 'smooth';

  /* Preview bar */
  const bar = $('.bar');
  try { if (sessionStorage.getItem('bar') === 'off') bar.hidden = true; } catch {}
  $('.bar__x', bar).addEventListener('click', () => { bar.hidden = true; try { sessionStorage.setItem('bar', 'off'); } catch {} });

  /* Header menus */
  const header = $('.site-header');
  if (header) {
    const nav = $('.nav', header), burger = $('.burger', header), tops = $$('button.nav__top', nav), wide = matchMedia('(min-width: 1100px)');
    const set = (b, on) => b.setAttribute('aria-expanded', on);
    const closeSubs = keep => tops.forEach(b => b !== keep && set(b, false));
    const open = on => { nav.classList.toggle('is-open', on); set(burger, on); if (!on) closeSubs(); };
    burger.addEventListener('click', () => open(burger.getAttribute('aria-expanded') !== 'true'));
    tops.forEach(b => {
      b.addEventListener('click', e => {
        /* A mouse has already opened the menu by hovering, so a click must not shut it */
        const on = b.getAttribute('aria-expanded') !== 'true' || (wide.matches && e.detail > 0 && matchMedia('(hover: hover)').matches);
        closeSubs(b); set(b, on);
      });
      const li = b.parentElement;
      li.addEventListener('pointerenter', e => { if (wide.matches && e.pointerType === 'mouse') { closeSubs(b); set(b, true); } });
      li.addEventListener('pointerleave', e => { if (wide.matches && e.pointerType === 'mouse') set(b, false); });
    });
    header.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const b = tops.find(x => x.getAttribute('aria-expanded') === 'true');
      if (b) { closeSubs(); b.focus(); } else if (nav.classList.contains('is-open')) { open(false); burger.focus(); }
    });
    document.addEventListener('click', e => { if (!header.contains(e.target)) open(false); });
    header.addEventListener('focusout', e => { if (e.relatedTarget && !header.contains(e.relatedTarget)) open(false); });
  }

  /* Reveal and progress fallbacks for browsers without scroll-driven animations */
  if (!still && !CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rise > *').forEach(el => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); io.observe(el); } });
  }
  const progress = $('.progress');
  if (progress && (still || !CSS.supports('animation-timeline: scroll()'))) {
    const f = () => { progress.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight)})`; };
    addEventListener('scroll', f, { passive: true }); f();
  }

  /* Current section for the article contents and the product section menu */
  $$('[data-spy]').forEach(menu => {
    const links = $$('a[href^="#"]', menu), targets = links.map(a => document.getElementById(a.hash.slice(1))), now = $('.toc__now', menu), list = $('ul', menu);
    let last = -2;
    const f = () => {
      let i = -1;
      targets.forEach((t, n) => { if (t && t.getBoundingClientRect().top < innerHeight * .32) i = n; });
      if (i === last) return; last = i;
      links.forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      if (now) now.textContent = i < 0 ? '' : links[i].textContent;
      if (list && i >= 0) list.scrollTo({ left: links[i].offsetLeft - (list.clientWidth - links[i].offsetWidth) / 2, behavior });
    };
    let queued = false;
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; f(); }); } }, { passive: true });
    f();
  });
  const toc = $('.toc details');
  if (toc) {
    const wide = matchMedia('(min-width: 1000px)'), sync = () => { toc.open = wide.matches; };
    sync(); wide.addEventListener('change', sync);
    toc.addEventListener('click', e => { if (e.target.closest('ol a') && !wide.matches) toc.open = false; });
    /* On desktop the contents list never collapses, so the summary leaves the tab order */
    const s = $('summary', toc), tab = () => { s.tabIndex = wide.matches ? -1 : 0; };
    tab(); wide.addEventListener('change', tab);
  }

  /* Read more */
  $$('.rm').forEach(b => {
    const rest = b.previousElementSibling, about = b.dataset.about || '';
    const label = on => b.setAttribute('aria-label', `Read ${on ? 'less' : 'more'} about ${about}`);
    label(false);
    b.addEventListener('click', () => { const on = rest.classList.toggle('is-open'); b.setAttribute('aria-expanded', on); label(on); });
  });

  /* Step lines: wait below the fold, then draw once */
  if (!still) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px', threshold: .15 });
    $$('.path, .split, .check5').forEach(l => { [...(l.tBodies ? l.tBodies[0].rows : l.children)].forEach((li, i) => li.style.setProperty('--i', i)); if (l.getBoundingClientRect().top > innerHeight) { l.classList.add('armed'); io.observe(l); } });
  }

  /* Count up once. The final figure is already in the page */
  if (!still) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, end = el.textContent, m = end.match(/[\d,.]+/)[0], to = parseFloat(m.replace(/,/g, '')), dp = (m.split('.')[1] || '').length, t0 = performance.now();
      el.style.minWidth = el.offsetWidth + 'px';
      const tick = t => {
        const p = Math.min((t - t0) / 1300, 1), v = to * (1 - (1 - p) ** 4);
        el.textContent = p < 1 ? end.replace(m, v.toLocaleString('en-AU', { minimumFractionDigits: dp, maximumFractionDigits: dp })) : end;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), { threshold: .6 });
    $$('[data-count]').forEach(el => io.observe(el));
  }

  /* Client logos: the second copy of each row is made here, so the page lists each logo once */
  if (!still) $$('.marquee').forEach(m => {
    $$('.marquee__track', m).forEach(t => { const c = t.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $$('img', c).forEach(i => { i.alt = ''; }); t.after(c); });
    m.classList.add('is-ready', 'is-off');
    new IntersectionObserver(es => m.classList.toggle('is-off', !es[0].isIntersecting)).observe(m);
    const b = $('.marquee__pause', m);
    if (b) b.addEventListener('click', () => { b.textContent = m.classList.toggle('is-paused') ? 'Play logos' : 'Pause logos'; });
  });

  /* How it works: the card fills in as each step passes the middle of the screen */
  $$('.how').forEach(s => {
    if (!matchMedia('(min-width: 961px)').matches) return;
    const steps = $$('.step', s), rows = $$('.job__row', s), rail = $('.how__rail', s);
    const set = i => {
      steps.forEach((x, n) => x.classList.toggle('is-on', n === i));
      rows.forEach((x, n) => { x.classList.toggle('is-on', n <= i); x.classList.toggle('is-now', n === i); });
      rail.style.setProperty('--p', (i + 1) / steps.length);
    };
    set(0);
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && set(steps.indexOf(e.target))), { rootMargin: '-50% 0px -50% 0px' });
    steps.forEach(x => { io.observe(x); x.addEventListener('click', e => { if (!e.target.closest('a')) x.scrollIntoView({ block: 'center', behavior }); }); });
  });

  /* Boxed colour sections open to the full width once, when they come into view */
  if (!still) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-wide'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -45% 0px' });
    $$('.panel').forEach(p => io.observe(p));
  }

  /* Seven steps: the card passing just under the numbered bar is the current one, in both places */
  $$('.acts').forEach(s => {
    const bar = $('.acts__bar', s), list = $('.flow7', s), links = $$('a', list), cards = links.map(a => document.getElementById(a.hash.slice(1)));
    let io;
    const set = i => {
      links.forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      cards.forEach((c, n) => c.classList.toggle('card--teal', n === i));
      if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: links[i].parentElement.offsetLeft - (list.clientWidth - links[i].offsetWidth) / 2, behavior });
    };
    const watch = () => {
      const h = bar.offsetHeight, line = Math.round(parseFloat(getComputedStyle(bar).top) + h + 72);
      s.style.setProperty('--bar', h + 'px');
      io?.disconnect();
      io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && set(cards.indexOf(e.target))), { rootMargin: `-${line}px 0px -${Math.max(0, innerHeight - line - 1)}px 0px` });
      cards.forEach(c => io.observe(c));
    };
    set(0);
    new ResizeObserver(watch).observe(bar);
    addEventListener('resize', watch);
  });

  /* Product tour: turns every five seconds. Only the Pause button stops it for good. It waits while a
     picture is open, during a swipe, and while someone is moving through it with the keyboard */
  $$('.tour').forEach(t => {
    const track = $('.tour__track', t), slides = $$('.tour__slide', t), pills = $$('[role=tab]', t), bars = $$('.tour__bars i', t), btn = $('.tour__play', t), list = $('.tabs', t);
    let now = 0, wanted = !still, visible = false, held = false, tabbing = false, moving = 0, timer;
    const paint = i => {
      now = i;
      slides.forEach((x, n) => { x.classList.toggle('is-on', n === i); $('.tour__shot', x).tabIndex = n === i ? 0 : -1; });
      pills.forEach((x, n) => { x.setAttribute('aria-selected', n === i); x.tabIndex = n === i ? 0 : -1; });
      bars.forEach((x, n) => { x.className = n < i ? 'is-done' : n === i ? 'is-now' : ''; });
      list.scrollTo({ left: pills[i].offsetLeft - (list.clientWidth - pills[i].offsetWidth) / 2, behavior });
    };
    const go = i => { moving = Date.now(); track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft - (track.clientWidth - slides[i].offsetWidth) / 2, behavior }); paint(i); };
    const play = () => { t.classList.toggle('is-playing', wanted && visible && !held); btn.textContent = wanted ? 'Pause' : 'Play'; };
    const hold = on => { held = on; play(); };
    pills.forEach((p, i) => {
      p.addEventListener('click', () => go(i));
      p.addEventListener('keydown', e => {
        const n = { ArrowRight: (i + 1) % pills.length, ArrowLeft: (i - 1 + pills.length) % pills.length, Home: 0, End: pills.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault(); go(n); pills[n].focus({ preventScroll: true });
      });
    });
    /* A click on a slide at the side brings it to the middle. Only the middle one opens large */
    slides.forEach((s, i) => s.addEventListener('click', e => { if (i !== now) { e.stopPropagation(); go(i); } else hold(true); }, true));
    document.addEventListener('close', e => { if (e.target.matches('.lb')) hold(false); }, true);
    btn.addEventListener('click', () => { wanted = !wanted; play(); });
    track.addEventListener('touchstart', () => hold(true), { passive: true });
    ['touchend', 'touchcancel'].forEach(n => track.addEventListener(n, () => hold(false), { passive: true }));
    document.addEventListener('keydown', e => { tabbing = e.key === 'Tab'; });
    document.addEventListener('pointerdown', () => { tabbing = false; });
    t.addEventListener('focusin', e => { if (tabbing && e.target !== btn) hold(true); });
    t.addEventListener('focusout', () => { if (!$('.lb[open]')) hold(false); });
    track.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(() => {
      if (Date.now() - moving < 900) return;
      const mid = c => { const r = c.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - innerWidth / 2); };
      const i = slides.reduce((a, x, n) => mid(x) < mid(slides[a]) ? n : a, 0);
      if (i !== now) paint(i);
    }, 120); }, { passive: true });
    t.addEventListener('animationend', e => { if (e.animationName === 'fill') go((now + 1) % slides.length); });
    new IntersectionObserver(es => { visible = es.at(-1).isIntersecting; play(); }, { threshold: .15 }).observe(track);
    paint(0); play();
  });

  /* Lightbox. The picture grows out of its place on the page where view transitions exist */
  const zooms = $$('[data-zoom]');
  if (zooms.length) {
    const lb = document.createElement('dialog');
    lb.className = 'lb'; lb.setAttribute('aria-label', 'Larger image');
    lb.innerHTML = '<img alt=""><p></p><button type="button" aria-label="Close larger image"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2 2 14"/></svg></button>';
    document.body.append(lb);
    const big = $('img', lb), cap = $('p', lb);
    let from;
    const morph = (a, b, change) => {
      if (still || !document.startViewTransition) return change();
      a.style.viewTransitionName = 'shot';
      const t = document.startViewTransition(() => { a.style.viewTransitionName = ''; change(); b.style.viewTransitionName = 'shot'; });
      t.finished.finally(() => { b.style.viewTransitionName = ''; });
    };
    zooms.forEach(z => z.addEventListener('click', async () => {
      from = $('img', z); big.src = z.dataset.zoom; big.alt = from.alt; cap.textContent = $('figcaption', z.closest('figure'))?.textContent || '';
      try { await big.decode(); } catch {}
      morph(from, big, () => lb.showModal());
    }));
    const close = () => { if (lb.open) morph(big, from, () => lb.close()); };
    lb.addEventListener('click', e => { if (e.target !== big) close(); });
    lb.addEventListener('cancel', e => { e.preventDefault(); close(); });
  }

  /* Copy link */
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const ok = $('.share__ok', b.closest('.share'));
    try { await navigator.clipboard.writeText(location.href.split('#')[0]); ok.textContent = 'Link copied'; } catch { ok.textContent = 'Copy the link from the address bar'; }
    setTimeout(() => { ok.textContent = ''; }, 2500);
  }));

  /* Phone call to action: on after the hero, off beside the closing one */
  const sticky = $('.sticky');
  if (sticky) {
    const seen = new Map(), io = new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.isIntersecting)); sticky.classList.toggle('is-on', ![...seen.values()].some(Boolean)); });
    ['.hero', '.cta', '.site-footer'].forEach(s => $(s) && io.observe($(s)));
  }

  /* Job budget panel. Forecast per line = the largest of original, committed and actual, plus approved variations */
  $$('.dash').forEach(root => {
    const MAX = 165000, START = { con: 500000, orig: [135000, 135000, 150000, 0], com: [0, 84000, 150000, 0], act: [72000, 60000, 122000, 0], vary: [0, 0, 0, 0] };
    const EV = [
      { r: 1, k: 'com', n: 32000, to: '.d-c', msg: 'Purchase order: $32,000 committed to Materials. Margin holds at $80,000.' },
      { r: 2, k: 'act', n: 34000, to: '.d-a', msg: 'Bill: Subcontractors now $6,000 over budget. Margin drops to $74,000.' },
      { r: 0, k: 'act', n: 8400, to: '.d-a', msg: 'Timesheet: $8,400 of Labour used. Margin holds at $74,000.' },
      { r: 3, k: 'vary', n: 22000, con: 30000, to: '.d-f', msg: 'Variation: $30,000 on the contract, $22,000 on the forecast. Margin $82,000.' }];
    const INTRO = 'Job under way: contract value $500,000, original budget $420,000.';
    const money = n => '$' + n.toLocaleString('en-AU'), sum = a => a.reduce((x, y) => x + y, 0);
    const rows = $$('[data-r]', root), slips = $$('.d-slip', root), panel = $('.d-panel', root), fly = $('.d-fly', root), btn = $('.d-btn', root), out = {};
    $$('[data-o]', root).forEach(e => { out[e.dataset.o] = e; });
    if (still) return;
    let step = 1, timer, due = 0, left, running = false, seen = false, paused = false;
    const put = (el, t) => { if (el.textContent === t) return; el.textContent = t; if (running) el.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 600 }); };
    const render = k => {
      const s = structuredClone(START);
      EV.slice(0, k).forEach(e => { s.con += e.con || 0; s[e.k][e.r] += e.n; });
      const fc = s.orig.map((o, i) => Math.max(o, s.com[i], s.act[i]) + s.vary[i]), mar = s.con - sum(fc);
      put(out.con, money(s.con)); put(out.fc, money(sum(fc))); put(out.mar, money(mar)); put(out.pct, (mar / s.con * 100).toFixed(1) + '%');
      put(out.orig, money(sum(s.orig))); put(out.com, money(sum(s.com))); put(out.act, money(sum(s.act))); put(out.tfc, money(sum(fc))); put(out.msg, k ? EV[k - 1].msg : INTRO);
      rows.forEach((r, i) => {
        const [o, c, a, f] = [s.orig[i], s.com[i], s.act[i], fc[i]], barTo = (q, v) => { $(q, r).style.transform = `scaleX(${v / MAX})`; };
        r.classList.toggle('is-over', a > o);
        put($('.d-o', r), money(o)); put($('.d-c', r), money(c)); put($('.d-a', r), money(a)); put($('.d-f', r), money(f));
        barTo('.d-fc', f); barTo('.d-com', c); barTo('.d-ovr', a); barTo('.d-act', Math.min(a, o));
        $('.d-tick', r).style.transform = `translateX(${(o / MAX - 1) * 100}%)`;
      });
    };
    const docs = k => slips.forEach((s, i) => { s.classList.toggle('is-out', i >= k); s.classList.toggle('is-now', i === k - 1); });
    const send = k => {
      const e = EV[k], p = panel.getBoundingClientRect(), a = slips[k].parentNode.getBoundingClientRect(), t = $(e.to, rows[e.r]).getBoundingClientRect();
      fly.textContent = '+' + money(e.n);
      const w = fly.offsetWidth, h = fly.offsetHeight, x0 = a.left - p.left + (a.width - w) / 2, y0 = a.top - p.top + 20;
      const x1 = Math.min(t.right - p.left - w + 10, p.width - w - 6), y1 = t.top - p.top + (t.height - h) / 2, at = (x, y, s) => `translate3d(${x}px,${y}px,0) scale(${s})`;
      fly.animate([{ transform: at(x0, y0, .8), opacity: 0 }, { transform: at(x0, y0 - 8, 1), opacity: 1, offset: .2, easing: 'cubic-bezier(.22,1,.36,1)' }, { transform: at(x1, y1, 1), opacity: 1, offset: .85 }, { transform: at(x1, y1, .9), opacity: 0 }], { duration: 1200 });
    };
    const T = [[4200, () => { docs(0); render(0); }]];
    EV.forEach((e, k) => T.push([k ? 1900 : 1500, () => docs(k + 1)], [600, () => send(k)], [700, () => render(k + 1)]));
    const wait = ms => { due = performance.now() + ms; timer = setTimeout(() => { T[step][1](); step = (step + 1) % T.length; wait(T[step][0]); }, ms); };
    const sync = () => {
      const go = seen && !paused && !document.hidden;
      if (go === running) return;
      running = go;
      if (go) wait(left); else { clearTimeout(timer); left = Math.max(0, due - performance.now()); }
    };
    root.classList.add('is-live'); docs(0); render(0); left = T[1][0];
    btn.addEventListener('click', () => { paused = !paused; btn.toggleAttribute('data-paused', paused); $('span', btn).textContent = paused ? 'Play animation' : 'Pause animation'; sync(); });
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; sync(); }, { threshold: .2 }).observe(root);
  });
})();
