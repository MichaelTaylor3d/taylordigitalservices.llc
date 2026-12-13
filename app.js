/* Taylor Digital Services: progressive enhancement only. The page is
   complete without this file; everything here is motion and interaction. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var calm = reduce.matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var io = 'IntersectionObserver' in window;

  /* ---------- network canvas: a live topology with routed packets ---------- */
  function network() {
    var cv = $('#net');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var hero = cv.parentNode;
    var W = 0, H = 0, nodes = [], edges = [], adj = [], packets = [];
    var mouse = { x: -1e4, y: -1e4 };
    var running = false, visible = true, raf = 0, t0 = performance.now();
    var BLUE = '74,168,240', MINT = '151,224,196';

    function build() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var gap = W < 700 ? 84 : 112;
      nodes = []; edges = []; adj = []; packets = [];
      for (var y = -gap / 2; y < H + gap; y += gap) {
        for (var x = -gap / 2; x < W + gap; x += gap) {
          if (Math.random() < 0.28) continue;
          nodes.push({
            bx: x + (Math.random() - 0.5) * gap * 0.7,
            by: y + (Math.random() - 0.5) * gap * 0.7,
            x: 0, y: 0, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.3,
            hub: Math.random() < 0.08
          });
        }
      }
      nodes.forEach(function () { adj.push([]); });
      var seen = {};
      nodes.forEach(function (a, i) {
        var near = [];
        nodes.forEach(function (b, j) {
          if (i === j) return;
          var d = Math.hypot(a.bx - b.bx, a.by - b.by);
          if (d < gap * 1.55) near.push([d, j]);
        });
        near.sort(function (p, q) { return p[0] - q[0]; });
        near.slice(0, 3).forEach(function (n) {
          var j = n[1], k = i < j ? i + ':' + j : j + ':' + i;
          if (seen[k]) return;
          seen[k] = 1;
          edges.push([i, j]);
          adj[i].push(j); adj[j].push(i);
        });
      });
      var count = calm ? 0 : Math.min(22, Math.floor(edges.length / 5));
      for (var p = 0; p < count; p++) packets.push(spawn());
      step(t0);
    }

    function spawn() {
      var a = Math.floor(Math.random() * nodes.length);
      var nb = adj[a];
      if (!nb || !nb.length) return { a: 0, b: 0, t: 1, v: 0 };
      return { a: a, b: nb[Math.floor(Math.random() * nb.length)], t: Math.random(), v: 0.004 + Math.random() * 0.006 };
    }

    function step(now) {
      var s = (now - t0) / 1000;
      var i, n;
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        n.x = n.bx + (calm ? 0 : Math.sin(s * n.sp + n.ph) * 5);
        n.y = n.by + (calm ? 0 : Math.cos(s * n.sp * 0.8 + n.ph) * 5);
      }
      ctx.clearRect(0, 0, W, H);

      // edges: one batched path, plus brighter edges near the pointer
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(' + BLUE + ',0.10)';
      ctx.beginPath();
      for (i = 0; i < edges.length; i++) {
        var a = nodes[edges[i][0]], b = nodes[edges[i][1]];
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      if (mouse.x > -1e3) {
        ctx.strokeStyle = 'rgba(' + MINT + ',0.28)';
        ctx.beginPath();
        for (i = 0; i < edges.length; i++) {
          var c = nodes[edges[i][0]], d = nodes[edges[i][1]];
          if (Math.hypot((c.x + d.x) / 2 - mouse.x, (c.y + d.y) / 2 - mouse.y) < 150) {
            ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y);
          }
        }
        ctx.stroke();
      }

      // nodes
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var near = Math.hypot(n.x - mouse.x, n.y - mouse.y) < 150;
        ctx.fillStyle = near ? 'rgba(' + MINT + ',0.9)' : 'rgba(' + BLUE + ',' + (n.hub ? 0.7 : 0.35) + ')';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.hub ? 2.6 : 1.5, 0, 6.283);
        ctx.fill();
        if (n.hub) {
          ctx.strokeStyle = 'rgba(' + BLUE + ',0.25)';
          ctx.beginPath(); ctx.arc(n.x, n.y, 6, 0, 6.283); ctx.stroke();
        }
      }

      // packets: travel an edge, then route to a random neighbour
      for (i = 0; i < packets.length; i++) {
        var p = packets[i];
        p.t += p.v;
        if (p.t >= 1) {
          var nb = adj[p.b];
          if (!nb || !nb.length) { packets[i] = spawn(); continue; }
          var next = nb[Math.floor(Math.random() * nb.length)];
          if (next === p.a && nb.length > 1) next = nb[(nb.indexOf(next) + 1) % nb.length];
          p.a = p.b; p.b = next; p.t = 0;
        }
        var A = nodes[p.a], B = nodes[p.b];
        var x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
        var tt = Math.max(0, p.t - 0.18);
        var tx = A.x + (B.x - A.x) * tt, ty = A.y + (B.y - A.y) * tt;
        var g = ctx.createLinearGradient(tx, ty, x, y);
        g.addColorStop(0, 'rgba(' + MINT + ',0)');
        g.addColorStop(1, 'rgba(' + MINT + ',0.85)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = 'rgba(' + MINT + ',1)';
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill();
      }
      ctx.lineWidth = 1;
    }

    function loop(now) {
      step(now);
      raf = running ? requestAnimationFrame(loop) : 0;
    }
    function sync() {
      var should = !calm && visible && !document.hidden;
      if (should && !running) { running = true; raf = requestAnimationFrame(loop); }
      else if (!should && running) { running = false; cancelAnimationFrame(raf); raf = 0; }
    }

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (cv.clientWidth !== W || cv.clientHeight !== H) build(); }, 150);
    });
    hero.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      if (calm) step(performance.now());
    });
    hero.addEventListener('pointerleave', function () {
      mouse.x = mouse.y = -1e4;
      if (calm) step(performance.now());
    });
    document.addEventListener('visibilitychange', sync);
    if (io) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }).observe(hero);
    reduce.addEventListener && reduce.addEventListener('change', function (e) {
      calm = e.matches; build(); sync();
    });
    build();
    sync();
  }

  /* ---------- terminal: an illustrative pipeline run ---------- */
  function terminal() {
    var fig = $('#term');
    if (!fig) return;
    var body = $('.term-body', fig), btn = $('.term-rerun', fig);
    var finalHTML = body.innerHTML;
    if (calm) return; // the static, finished run is already in the markup
    var stages = [
      ['understand ', 'workflows · constraints · risk'],
      ['architect  ', 'review gates · infra as code'],
      ['build      ', 'agents implement + test'],
      ['harden     ', 'review · enable · hand off']
    ];
    var cmd = 'engage --mode ai-first';
    var frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    var timers = [], started = false;

    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function prompt() { return '<span class="p">~/your-org</span> <span class="k">$</span> '; }

    function run() {
      timers.forEach(clearTimeout); timers = [];
      btn.hidden = true;
      var done = [], typed = 0, spin = 0;
      function render(extra) {
        body.innerHTML = prompt() + esc(cmd.slice(0, typed)) + (typed < cmd.length ? '<span class="cursor"></span>' : '') +
          (done.length ? '\n' + done.join('\n') : '') + (extra ? '\n' + extra : '');
      }
      function type() {
        typed++; render();
        if (typed < cmd.length) later(type, 28 + Math.random() * 40);
        else later(function () { stage(0); }, 350);
      }
      function stage(i) {
        if (i === stages.length) {
          done.push('<span class="g">✓ handed off. your team runs it.</span>');
          render('<span class="p">~/your-org</span> <span class="k">$</span> <span class="cursor"></span>');
          btn.hidden = false;
          return;
        }
        var s = [stages[i][0], stages[i][1].trim().padEnd(30)], ticks = 0, n = 10 + Math.floor(Math.random() * 8);
        (function tick() {
          spin = (spin + 1) % frames.length;
          render('<span class="m">▸ ' + s[0] + '</span> ' + s[1] + '  <span class="run">' + frames[spin] + '</span>');
          if (++ticks < n) later(tick, 80);
          else {
            done.push('<span class="m">▸ ' + s[0] + '</span> ' + s[1] + '  <span class="ok">ok</span>');
            render();
            later(function () { stage(i + 1); }, 180);
          }
        })();
      }
      type();
    }

    btn.addEventListener('click', run);
    reduce.addEventListener && reduce.addEventListener('change', function (e) {
      if (e.matches) { timers.forEach(clearTimeout); body.innerHTML = finalHTML; btn.hidden = true; }
    });
    // keep the static run visible until the terminal scrolls into view
    if (io) {
      var ob = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting && !started) { started = true; ob.disconnect(); run(); }
      }, { threshold: 0.4 });
      ob.observe(fig);
    } else run();
  }

  /* ---------- services: accessible tabs (WAI-ARIA tabs pattern) ---------- */
  function tabs() {
    $$('[data-tabs]').forEach(function (root) {
      var list = $$('[role=tab]', root);
      var panels = list.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
      function select(i, focus) {
        list.forEach(function (t, j) {
          var on = i === j;
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
          panels[j].hidden = !on;
        });
        if (focus) list[i].focus();
        // keep the selected tab visible when the tab row scrolls (narrow screens)
        var bar = list[i].parentNode, b = bar.getBoundingClientRect(), r = list[i].getBoundingClientRect();
        if (r.left < b.left || r.right > b.right) bar.scrollLeft += r.left - b.left - 4;
      }
      list.forEach(function (t, i) {
        t.addEventListener('click', function () { select(i, false); });
        t.addEventListener('keydown', function (e) {
          var k = e.key, n = list.length, to = -1;
          if (k === 'ArrowRight' || k === 'ArrowDown') to = (i + 1) % n;
          else if (k === 'ArrowLeft' || k === 'ArrowUp') to = (i - 1 + n) % n;
          else if (k === 'Home') to = 0;
          else if (k === 'End') to = n - 1;
          if (to > -1) { e.preventDefault(); select(to, true); }
        });
      });
      select(0, false);
      // links elsewhere on the page (the hero practice strip) can open a tab
      $$('[data-open-tab]').forEach(function (a) {
        var i = list.indexOf(document.getElementById(a.getAttribute('data-open-tab')));
        if (i > -1) a.addEventListener('click', function () { select(i, false); });
      });
    });
  }

  /* ---------- method: the pipeline advances stage by stage ---------- */
  function pipeline() {
    var root = $('[data-pipe]');
    if (!root) return;
    var steps = $$('.pstep', root), heads = $$('.pstep-head', root);
    var toggle = $('.pipe-toggle', root);
    var cur = 0, timer = 0, playing = !calm, inView = false;
    var DWELL = 2600;

    function setFill(i) {
      var node = $('.node', steps[i]);
      var rp = root.getBoundingClientRect(), rn = node.getBoundingClientRect();
      var p = rp.width ? (rn.left + rn.width / 2 - rp.left) / rp.width : 1;
      $('.pipe-fill', root).style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(4));
    }
    function show(i) {
      cur = i;
      steps.forEach(function (s, j) {
        s.classList.toggle('active', j === i);
        s.classList.toggle('done', j < i);
        if (j === i) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      });
      setFill(i);
    }
    function schedule() {
      clearTimeout(timer);
      if (playing && inView && !document.hidden) timer = setTimeout(function () { show((cur + 1) % steps.length); schedule(); }, DWELL);
    }
    function setPlaying(on) {
      playing = on;
      toggle.textContent = on ? 'Pause' : 'Play';
      toggle.setAttribute('aria-label', on ? 'Pause pipeline animation' : 'Play pipeline animation');
      schedule();
    }
    heads.forEach(function (h, i) {
      h.addEventListener('click', function () { show(i); setPlaying(false); });
    });
    toggle.addEventListener('click', function () { setPlaying(!playing); });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('resize', function () { setFill(cur); });
    if (!calm) toggle.hidden = false;
    show(0);
    setPlaying(playing);
    if (io) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; schedule(); }, { threshold: 0.35 }).observe(root);
    else { inView = true; schedule(); }
  }

  /* ---------- method: the redacted middle stays redacted ---------- */
  function declassify() {
    var fig = $('#redact');
    if (!fig) return;
    var btn = $('.declass', fig), msg = $('#declass-msg');
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Access denied: clearance required' : 'Request declassification';
      msg.hidden = !open;
      fig.classList.remove('denied');
      if (open && !calm) { void fig.offsetWidth; fig.classList.add('denied'); }
    });
  }

  /* ---------- scroll reveal, spotlight, active nav ---------- */
  function reveal() {
    var els = $$('.reveal');
    if (calm || !io) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var ob = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var sib = $$('.reveal', e.target.parentNode).indexOf(e.target);
        e.target.style.transitionDelay = Math.min(sib, 5) * 60 + 'ms';
        e.target.classList.add('in');
        ob.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (e) { ob.observe(e); });
  }

  function spotlight() {
    $$('.wcard, .pcard').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  function activeNav() {
    if (!io) return;
    var links = $$('nav a[href^="#"]');
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var ob = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var a = map[e.target.id];
        if (!a) return;
        if (e.isIntersecting) {
          links.forEach(function (l) { l.classList.remove('is-active'); l.removeAttribute('aria-current'); });
          a.classList.add('is-active'); a.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) ob.observe(s); });
  }

  network();
  terminal();
  tabs();
  pipeline();
  declassify();
  reveal();
  spotlight();
  activeNav();
})();
