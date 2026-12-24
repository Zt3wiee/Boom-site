(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var htmlEl = document.documentElement;


  /* ---------- belt rail geometry ---------- */
  var R = 17, PAD = 70, CX = 44, W = 88;
  var svg = document.getElementById('railsvg');
  var bg = document.getElementById('beltbg'), bA = document.getElementById('barA'), bB = document.getElementById('barB');
  var wTop = document.getElementById('wTop'), wBot = document.getElementById('wBot');
  var total = 0, H = 800;

  function buildBelt(){
    /* a case page runs without the vertical rail -- its own belt is horizontal */
    if (!svg) return;
    H = window.innerHeight;
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('preserveAspectRatio','none');
    var t = PAD, b = H - PAD;
    var d = 'M '+(CX+R)+' '+t+' L '+(CX+R)+' '+b+
            ' A '+R+' '+R+' 0 0 1 '+(CX-R)+' '+b+
            ' L '+(CX-R)+' '+t+
            ' A '+R+' '+R+' 0 0 1 '+(CX+R)+' '+t+' Z';
    [bg,bA,bB].forEach(function(p){ p.setAttribute('d', d); });
    wTop.querySelector('circle').setAttribute('cy', t);
    wTop.querySelector('line').setAttribute('y1', t-R); wTop.querySelector('line').setAttribute('y2', t+R);
    wTop.querySelector('line').setAttribute('x1', CX);  wTop.querySelector('line').setAttribute('x2', CX);
    wBot.querySelector('circle').setAttribute('cy', b);
    wBot.querySelector('line').setAttribute('y1', b-R); wBot.querySelector('line').setAttribute('y2', b+R);
    wBot.querySelector('line').setAttribute('x1', CX);  wBot.querySelector('line').setAttribute('x2', CX);
    total = bA.getTotalLength();
    var bar = Math.max(46, total * 0.11);
    bA.style.strokeDasharray = bar + ' ' + (total - bar);
    bB.style.strokeDasharray = bar + ' ' + (total - bar);
    wTop.style.transformOrigin = CX + 'px ' + t + 'px';
    wBot.style.transformOrigin = CX + 'px ' + b + 'px';
  }

  var travel = 0, target = 0;
  function onScroll(){
    var y = window.scrollY || 0;
    var max = Math.max(1, document.body.scrollHeight - window.innerHeight);
    target = y * 0.62;
    var pct = Math.min(1, y / max);

  }

  function tick(){
    travel += (target - travel) * 0.12;
    if (total){
      bA.style.strokeDashoffset = (-travel) + '';
      bB.style.strokeDashoffset = (-travel - total/2) + '';
      var deg = (travel / (2*Math.PI*R)) * 360;
      wTop.style.transform = 'rotate('+deg+'deg)';
      wBot.style.transform = 'rotate('+deg+'deg)';
    }
    if (mTotal){
      mA.style.strokeDashoffset = (-travel) + '';
      mB.style.strokeDashoffset = (-travel - mTotal/2) + '';
      var mdeg = (travel / (2*Math.PI*MR)) * 360;
      mwL.style.transform = 'rotate('+mdeg+'deg)';
      mwR.style.transform = 'rotate('+mdeg+'deg)';
    }
    requestAnimationFrame(tick);
  }

  /* ---------- the same belt, laid flat for narrow screens ----------
     Identical construction to the vertical rail: one stadium loop, two dashed
     bars half a period apart, a wheel at each end turning with the travel. */
  var mSvg = document.getElementById('mbeltsvg');
  var mBg = document.getElementById('mbg'), mA = document.getElementById('mbarA'),
      mB = document.getElementById('mbarB'),
      mwL = document.getElementById('mwL'), mwR = document.getElementById('mwR');
  var mTotal = 0, MR = 8;

  function buildMBelt(){
    if (!mSvg || !mSvg.clientWidth) return;
    var W = mSvg.clientWidth, H = 26, CY = H / 2, PAD = 14;
    var l = PAD + MR, r = W - PAD - MR;
    if (r <= l) return;
    mSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var d = 'M ' + l + ' ' + (CY - MR) +
            ' L ' + r + ' ' + (CY - MR) +
            ' A ' + MR + ' ' + MR + ' 0 0 1 ' + r + ' ' + (CY + MR) +
            ' L ' + l + ' ' + (CY + MR) +
            ' A ' + MR + ' ' + MR + ' 0 0 1 ' + l + ' ' + (CY - MR) + ' Z';
    [mBg, mA, mB].forEach(function(p){ p.setAttribute('d', d); });
    [[mwL, l], [mwR, r]].forEach(function(w){
      var g = w[0], cx = w[1];
      g.querySelector('circle').setAttribute('cx', cx);
      g.querySelector('circle').setAttribute('cy', CY);
      var ln = g.querySelector('line');
      ln.setAttribute('x1', cx - MR); ln.setAttribute('x2', cx + MR);
      ln.setAttribute('y1', CY);      ln.setAttribute('y2', CY);
      g.style.transformOrigin = cx + 'px ' + CY + 'px';
    });
    mTotal = mA.getTotalLength();
    var bar = Math.max(38, mTotal * 0.11);
    mA.style.strokeDasharray = bar + ' ' + (mTotal - bar);
    mB.style.strokeDasharray = bar + ' ' + (mTotal - bar);
  }

  buildBelt(); buildMBelt(); onScroll();
  window.addEventListener('resize', function(){ buildBelt(); buildMBelt(); onScroll(); });
  window.addEventListener('scroll', onScroll, {passive:true});
  if (!reduce) tick();
  else if (bA){ bA.style.strokeDashoffset=0; bB.style.strokeDashoffset=-total/2; }

  /* ---------- rail label + chameleon accent ---------- */
  var railBoxEl = document.getElementById('railLabel');
  var labels = railBoxEl ? JSON.parse(railBoxEl.dataset.labels || '{}') : {};
  var railtext = document.getElementById('railtext');
  var root = document.documentElement;

  // which stage of the circle are we in? whichever section owns the viewport's middle.
  var railBox = railBoxEl;
  var stageIds = ['hero','why','how','what','work','voices','findwhy','who','talk'];
  var stages = stageIds.map(function(id){ return document.getElementById(id); }).filter(Boolean);
  var lastLabel = '';

  /* Inner pages have no homepage sections -- only the shared footer, whose id is
     in stageIds, so the rail was reading TALK on every one of them. Off the
     homepage the rail is not a progress track: it just names the page. */
  if (!railtext){ stages = []; }
  else if (!document.getElementById('hero')){
    var pageLab = document.querySelector('.eyebrow, .stage span:last-child');
    railtext.textContent = pageLab ? pageLab.textContent.trim() : 'BOOM';
    railBox.classList.remove('big');
    stages = [];
  }

  function markStage(){
    var mid = window.innerHeight * 0.5, best = null;
    for (var i = 0; i < stages.length; i++){
      var r = stages[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid){ best = stages[i]; break; }
      if (r.top > mid && !best) break;
      if (r.bottom <= mid) best = stages[i];
    }
    if (!stages.length) return;
    if (!best) best = stages[0];
    var lab = labels[best.id] || 'BOOM';
    if (lab === lastLabel) return;
    lastLabel = lab;
    railtext.textContent = lab;
    railBox.classList.toggle('big', lab === 'WHY' || lab === 'HOW' || lab === 'WHAT');
  }
  window.addEventListener('scroll', markStage, {passive:true});
  window.addEventListener('resize', markStage);
  markStage();

  /* ---------- voices carousel ----------
     Four quotes, three in view. Left to itself the dwell is owned by the fill
     animation on the active dash, and its animationend drives the advance -- so
     the bar and the belt can never drift apart, and pausing one pauses both.
     The reader can also drive it: the dashes are buttons, the arrow keys work,
     and the rail can be dragged or swiped. The moment they do, the belt stops
     advancing on its own -- a carousel that keeps moving after you have chosen
     a slide is arguing with you. */
  (function(){
    var track = document.getElementById('vtrack');
    var wrap  = document.getElementById('vdots');
    var dots  = wrap ? [].slice.call(wrap.children) : [];
    if (!track || !dots.length || reduce) return;
    var n = dots.length, i = 0, manual = false;
    var off = false, hid = false, hov = false, foc = false;

    function step(){
      var card = track.children[0];
      if (!card) return 0;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 22;
      return card.getBoundingClientRect().width + gap;
    }
    function place(anim, extra){
      if (!anim) track.style.transition = 'none';
      track.style.transform = 'translateX(' + (-i * step() + (extra || 0)) + 'px)';
      if (!anim){ void track.offsetWidth; track.style.transition = ''; }
    }
    function arm(){
      var k = i % n;
      for (var q = 0; q < n; q++){
        dots[q].classList.toggle('on', q === k);
        if (q === k) dots[q].setAttribute('aria-current', 'true');
        else dots[q].removeAttribute('aria-current');
      }
      if (manual) return;
      var f = dots[k].firstElementChild;
      if (f){ f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; }
    }
    function advance(){
      i++;
      place(true);
      if (i >= n) setTimeout(function(){ i = 0; place(false); }, 780);
      arm();
    }
    /* independent reasons to stop; any one of them holds the belt */
    function sync(){ wrap.classList.toggle('hold', off || hid || hov || foc); }
    function takeOver(){
      if (manual) return;
      manual = true;
      wrap.classList.add('manual');
    }
    function go(k){
      takeOver();
      k = ((k % n) + n) % n;
      if (i >= n){ i = i % n; place(false); }
      i = k;
      place(true);
      arm();
    }

    wrap.addEventListener('animationend', function(e){
      if (e.animationName === 'vfill' && !manual) advance();
    });
    dots.forEach(function(d, k){
      d.addEventListener('click', function(){ go(k); });
    });
    wrap.addEventListener('keydown', function(e){
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var k = (((i % n) + d) % n + n) % n;
      go(k);
      dots[k].focus();
    });

    /* drag and swipe: the rail follows the finger, and lets go at a third of a card */
    var down = false, x0 = 0, dx = 0;
    track.addEventListener('pointerdown', function(e){
      if (e.button) return;
      down = true; x0 = e.clientX; dx = 0;
      track.classList.add('drag');
      track.setPointerCapture && track.setPointerCapture(e.pointerId);
    });
    track.addEventListener('pointermove', function(e){
      if (!down) return;
      dx = e.clientX - x0;
      place(false, dx);
    });
    function release(){
      if (!down) return;
      down = false;
      track.classList.remove('drag');
      var t = step() / 3;
      if (Math.abs(dx) > t) go((i % n) + (dx < 0 ? 1 : -1));
      else { takeOver(); place(true); }
      dx = 0;
    }
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);

    track.addEventListener('pointerenter', function(){ hov = true;  sync(); });
    track.addEventListener('pointerleave', function(){ hov = false; sync(); });
    track.addEventListener('focusin',      function(){ foc = true;  sync(); });
    track.addEventListener('focusout',     function(){ foc = false; sync(); });
    document.addEventListener('visibilitychange', function(){ hid = document.hidden; sync(); });
    window.addEventListener('resize', function(){ place(false); });

    /* only run while the section is actually on screen */
    var sec = document.getElementById('voices');
    if (sec && 'IntersectionObserver' in window){
      off = true; sync();
      new IntersectionObserver(function(es){
        off = !es[0].isIntersecting; sync();
      }, {threshold: 0.15}).observe(sec);
    }

    place(false);
    arm();
  })();

  /* ---------- the larger photo ----------
     A native <dialog>, so Escape and the backdrop come free and focus is
     trapped without us writing a trap. */
  (function(){
    var lb = document.getElementById('photoLb');
    if (!lb) return;
    var opener = null;
    var btns = [].slice.call(document.querySelectorAll('[data-lb]'));

    /* On a phone the thumbnail already fills the column, so opening it would
       show the same picture at the same size. Disable rather than hide: the
       button stops being focusable and stops claiming to do something. */
    var small = window.matchMedia('(max-width: 860px)');
    function fit(){ btns.forEach(function(b){ b.disabled = small.matches; }); }
    small.addEventListener ? small.addEventListener('change', fit)
                           : small.addListener(fit);
    fit();

    btns.forEach(function(btn){
      btn.addEventListener('click', function(){
        if (btn.disabled) return;
        opener = btn;
        document.body.classList.add('lb-open');
        if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
      });
    });
    /* click outside the picture closes it: the dialog box is the picture, so
       anything landing outside its own rectangle is the backdrop */
    lb.addEventListener('click', function(e){
      var r = lb.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right ||
          e.clientY < r.top  || e.clientY > r.bottom) lb.close();
    });
    lb.addEventListener('close', function(){
      document.body.classList.remove('lb-open');
      if (opener) opener.focus();
    });
  })();

  /* ---------- the reel ----------
     The pictures ride the belt. Moving the reel rolls the band and turns the
     wheels by the same distance, so the belt is carrying them rather than
     sitting under them decoratively. Click a neighbour, drag, or arrow-key. */
  (function(){
    var track = document.getElementById('reelTrack');
    if (!track) return;
    var band  = document.getElementById('reelBand');
    var now   = document.getElementById('reelNow');
    var reel  = track.closest('.reel');
    /* ---------- an endless belt ----------
       A conveyor has no first or last frame, so the set is cloned either side
       of the real one and the reel simply keeps travelling. When it walks off
       one end it is put back a set-width with no transition, which is invisible
       because the frame under it is identical. Nothing is ever disabled and
       nothing snaps backwards. */
    var real = [].slice.call(track.children);
    var m = real.length;
    if (m > 1){
      var pre = document.createDocumentFragment(), post = document.createDocumentFragment();
      real.forEach(function(c){
        [pre, post].forEach(function(frag){
          var d = c.cloneNode(true);
          d.classList.remove('on');
          d.setAttribute('aria-hidden', 'true');
          var hit = d.querySelector('.cell-hit');
          if (hit) hit.tabIndex = -1;
          frag.appendChild(d);
        });
      });
      track.insertBefore(pre, real[0]);
      track.appendChild(post);
    }
    var cells = [].slice.call(track.children);
    var n = cells.length, i = m > 1 ? m : 0;
    /* the belt only ever rolls one way, so its travel is an accumulator rather
       than a distance from the first frame -- a silent reset must not rewind it */
    var rollAcc = 0, lastX = 0;

    function centre(k){
      var cell = cells[k];
      if (!cell) return 0;
      /* centre the active cell in the viewport, whatever its width */
      return (window.innerWidth / 2) - (cell.offsetLeft + cell.offsetWidth / 2);
    }
    function go(k, quiet){
      k = Math.max(0, Math.min(n - 1, k));
      i = k;
      cells.forEach(function(c, x){ c.classList.toggle('on', x === k); });
      var x = centre(k);
      if (!quiet) rollAcc += (lastX - x);
      lastX = x;
      track.style.transform = 'translateX(' + x + 'px)';
      if (reel) reel.style.setProperty('--roll', rollAcc.toFixed(1));
      if (now) now.textContent = String((m > 1 ? k % m : k) + 1).padStart(2, '0');
      if (quiet){ track.style.transition = 'none'; void track.offsetWidth; track.style.transition = ''; }
    }
    /* once a move has finished, put the reel back in the middle set if it has
       wandered into a clone -- same picture, same position on screen */
    track.addEventListener('transitionend', function(e){
      if (e.target !== track || e.propertyName !== 'transform' || m < 2) return;
      if (i < m) go(i + m, true);
      else if (i >= m * 2) go(i - m, true);
    });
    var prev = document.getElementById('reelPrev');
    var next = document.getElementById('reelNext');
    var lb   = document.getElementById('reelLb');
    var lbSt = document.getElementById('rlbStage');
    var lbNow= document.getElementById('rlbNow');

    function openLb(){
      if (!lb || !lbSt) return;
      var src = cells[i].querySelector('img');
      lbSt.innerHTML = '';
      if (src){
        var im = document.createElement('img');
        im.src = src.currentSrc || src.src; im.alt = '';
        lbSt.appendChild(im);
      } else {
        /* placeholder plate, so the mechanism is judgeable before photography */
        var d = document.createElement('div');
        d.innerHTML = '<span class="cell-n">' + String(i + 1).padStart(2, '0') + '</span>';
        lbSt.appendChild(d);
      }
      if (lbNow) lbNow.textContent = String(i + 1).padStart(2, '0');
      document.body.classList.add('lb-open');
      if (lb.showModal) lb.showModal();
    }
    if (lb){
      lb.addEventListener('close', function(){ document.body.classList.remove('lb-open'); });
      /* the picture is the only thing worth keeping open -- anywhere else in
         the black, including the dialog's own backdrop, closes */
      lb.addEventListener('click', function(e){
        if (e.target.closest('.lb-x')) return;
        if (e.target.tagName === 'IMG') return;
        lb.close();
      });
      lb.addEventListener('keydown', function(e){
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault(); stop(); go(i + d); openLb();
      });
    }

    cells.forEach(function(c, k){
      c.querySelector('.cell-hit').addEventListener('click', function(e){
        e.preventDefault();
        /* the neighbour moves the reel; the one already centred opens */
        stop();
        if (k !== i) go(k); else openLb();
      });
      c.querySelector('.cell-hit').addEventListener('keydown', function(e){
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault(); stop(); go(i + d);
        cells[i].querySelector('.cell-hit').focus();
      });
    });

    /* drag the reel like the belt it is */
    var down = false, x0 = 0, base = 0, moved = 0;
    track.addEventListener('pointerdown', function(e){
      if (e.button) return;
      stop();
      down = true; moved = 0; x0 = e.clientX; base = centre(i);
      track.style.transition = 'none';
    });
    window.addEventListener('pointermove', function(e){
      if (!down) return;
      moved = e.clientX - x0;
      var x = base + moved;
      track.style.transform = 'translateX(' + x + 'px)';
      if (reel) reel.style.setProperty('--roll', (rollAcc + (lastX - x)).toFixed(1));
    });
    window.addEventListener('pointerup', function(){
      if (!down) return;
      down = false; track.style.transition = '';
      var step = cells[0] ? cells[0].offsetWidth * 0.4 : 200;
      if (Math.abs(moved) > step) go(i + (moved < 0 ? 1 : -1)); else go(i);
    });

    if (prev) prev.addEventListener('click', function(){ stop(); go(i - 1); });
    if (next) next.addEventListener('click', function(){ stop(); go(i + 1); });

    /* a trackpad swipe is the first thing a designer reaches for, and the reel
       is not a scroll container, so it did nothing at all */
    var lockWheel = 0;
    reel.addEventListener('wheel', function(e){
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      var t = Date.now();
      if (t - lockWheel < 420) return;
      lockWheel = t;
      stop();
      go(i + (e.deltaX > 0 ? 1 : -1));
    }, {passive: false});

    /* ---------- the belt runs on its own ----------
       A conveyor that only moves when you push it is not a conveyor. It walks
       to the last frame and walks back, which is what a belt does and what
       keeps prev / next honest -- there is no seam where 06 whips back to 01.
       It idles while you are hovering it, while the lightbox is open and while
       it is off-screen, and the moment anyone takes hold of it -- a wheel, a
       drag, a swipe, a key -- it hands over for good rather than fighting. */
    var DWELL = 4200, timer = 0, held = false, seen = true, manual = false;
    function stop(){ manual = true; clearTimeout(timer); timer = 0; }
    function arm(){
      clearTimeout(timer);
      if (manual || reduce || m < 2) return;
      if (held || !seen || document.body.classList.contains('lb-open')) return;
      timer = setTimeout(step, DWELL);
    }
    function step(){ go(i + 1); arm(); }
    /* only where a pointer really hovers -- a tap fires enter and never leave,
       which would park the belt for good */
    if (window.matchMedia('(hover:hover)').matches){
      reel.addEventListener('pointerenter', function(){ held = true; arm(); });
      reel.addEventListener('pointerleave', function(){ held = false; arm(); });
    }
    reel.addEventListener('focusin',  function(){ held = true; arm(); });
    reel.addEventListener('focusout', function(){ held = false; arm(); });
    if (lb){
      lb.addEventListener('close', arm);
      /* nothing should be moving behind an open picture */
      var lbWatch = new MutationObserver(arm);
      lbWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    if (window.IntersectionObserver){
      new IntersectionObserver(function(es){
        seen = es[0].isIntersecting; arm();
      }, { threshold: 0.35 }).observe(reel);
    } else { seen = true; }
    document.addEventListener('visibilitychange', function(){
      seen = !document.hidden; arm();
    });

    window.addEventListener('resize', function(){ go(i, true); });
    lastX = centre(i);
    go(i, true);
    arm();
    /* fonts and images settle after first paint and change offsetLeft */
    window.addEventListener('load', function(){ go(i, true); });
  })();

  /* ---------- the pulley hubs follow the cursor ----------
     Nothing is added to the mark and nothing is taken away: the hub already
     sits off-centre and already travels that circle. All this changes is the
     angle it stops at. Touch keeps the CSS spin, since there is no pointer to
     follow, and reduced motion keeps both still. */
  (function(){
    var svg = document.querySelector('.pulley-h2 .pulley');
    if (!svg || reduce) return;
    if (!window.matchMedia('(hover:hover)').matches) return;
    var wheels = [].slice.call(svg.querySelectorAll('.pw'));
    if (!wheels.length) return;
    svg.classList.add('track');

    var st = wheels.map(function(){ return { a: 0, t: 0 }; });
    var mx = 0, my = 0, aiming = false, seen = true, running = false;

    window.addEventListener('pointermove', function(e){
      mx = e.clientX; my = e.clientY; aiming = true; start();
    }, {passive: true});
    /* pointer gone: hold the angle it was last at. Easing back to a fixed
       angle looked like the thing had died. */
    document.addEventListener('pointerleave', function(){
      aiming = false;
      st.forEach(function(s){ s.t = s.a; });
    });

    if (window.IntersectionObserver){
      new IntersectionObserver(function(es){
        seen = es[0].isIntersecting;
        if (seen) start();
      }, { threshold: 0 }).observe(svg);
    }

    /* the loop runs while the section is on screen and stops when it is not --
       stopping it on "settled" instead raced with the next pointermove and the
       hubs would stick at the previous angle */
    function start(){ if (!running && seen){ running = true; requestAnimationFrame(frame); } }

    function frame(){
      if (!seen){ running = false; return; }
      wheels.forEach(function(w, i){
        var b = w.getBoundingClientRect();
        if (!b.width) return;
        var cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        var s = st[i];
        if (aiming) s.t = Math.atan2(my - cy, mx - cx) * 180 / Math.PI;
        /* turn the short way round, never the long way */
        var d = ((s.t - s.a + 540) % 360) - 180;
        s.a += d * 0.16;
        w.querySelector('.porb').style.transform = 'rotate(' + s.a.toFixed(2) + 'deg)';
      });
      requestAnimationFrame(frame);
    }
    start();
  })();

  /* ---------- the case-page title bar ----------
     Parks under the nav once the h1 is gone, so you always know which project
     you are three screens into. */
  (function(){
    var bar = document.getElementById('caseBar');
    var h1  = document.querySelector('.case-head h1');
    if (!bar || !h1) return;
    var nav = document.querySelector('header');
    function fit(){ bar.style.top = (nav ? nav.getBoundingClientRect().height : 0) + 'px'; }
    fit();
    window.addEventListener('resize', fit);
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function(es){
      var gone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
      bar.classList.toggle('on', gone);
      bar.setAttribute('aria-hidden', gone ? 'false' : 'true');
    }, {threshold: 0}).observe(h1);
  })();

  /* ---------- reveal ---------- */
  var darkObs = new IntersectionObserver(function(es){
    var on = false;
    es.forEach(function(e){
      var r = e.target.getBoundingClientRect();
      if (r.top <= 70 && r.bottom >= 70) on = true;
    });
    document.body.classList.toggle('darknav', on);
  }, {threshold:[0,0.01,0.2,0.5,0.9,1], rootMargin:'0px'});
  ['play'].forEach(function(id){ var el=document.getElementById(id); if(el) darkObs.observe(el); });
  window.addEventListener('scroll', function(){
    var on = ['play'].some(function(id){
      var el = document.getElementById(id); if(!el) return false;
      var r = el.getBoundingClientRect(); return r.top <= 70 && r.bottom >= 70;
    });
    document.body.classList.toggle('darknav', on);
  }, {passive:true});

  var rev = new IntersectionObserver(function(es){
    es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add('in'); rev.unobserve(e.target); } });
  }, {threshold:0.12});
  document.querySelectorAll('.reveal').forEach(function(el){ rev.observe(el); });

  /* ---------- work archive filters ----------
     Filtering never leaves the archive; only opening a project does. */
  (function(){
    var grid = document.getElementById('workGrid');
    if (!grid) return;
    var chips = Array.prototype.slice.call(document.querySelectorAll('.wchip'));
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.wcard, .card'));
    var empty = document.getElementById('workEmpty');
    /* A case page can send you here scoped to one client -- "all 11 for
       7-teahouse" -- which is a filter on this page rather than a page of its
       own. The station chips keep working inside it, and the way out is a
       button, not the back arrow. */
    var cbox = document.getElementById('workClient');
    var ckey = document.getElementById('workClientK');
    var cx   = document.getElementById('workClientX');
    var client = '';
    try { client = new URLSearchParams(location.search).get('client') || ''; } catch (e) {}

    function apply(cat){
      var shown = 0;
      cards.forEach(function(c){
        var on = (cat === 'all' || c.dataset.cat === cat) &&
                 (!client || c.dataset.client === client);
        c.classList.toggle('hid', !on);
        if (on) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    }
    function scope(name){
      client = name || '';
      if (cbox) cbox.hidden = !client;
      if (ckey && client && ckey.dataset.tpl) ckey.textContent = ckey.dataset.tpl.replace('{c}', client);
      var live = chips.filter(function(c){ return c.getAttribute('aria-pressed') === 'true'; })[0];
      apply(live ? live.dataset.cat : 'all');
      try {
        var u = new URL(location.href);
        if (client) u.searchParams.set('client', client); else u.searchParams.delete('client');
        history.replaceState(null, '', u);
      } catch (e) {}
    }
    if (cx) cx.addEventListener('click', function(){ scope(''); });
    if (client) scope(client);
    chips.forEach(function(ch){
      ch.addEventListener('click', function(){
        chips.forEach(function(o){ o.setAttribute('aria-pressed', String(o === ch)); });
        apply(ch.dataset.cat);
        try {
          var u = new URL(location.href);
          if (ch.dataset.cat === 'all') u.searchParams.delete('c');
          else u.searchParams.set('c', ch.dataset.cat);
          history.replaceState(null, '', u);
        } catch (e) {}
      });
    });
    /* a filtered view should survive being shared or reloaded */
    var pre = new URLSearchParams(location.search).get('c');
    if (pre){
      var m = chips.filter(function(c){ return c.dataset.cat === pre; })[0];
      if (m) m.click();
    }
  })();

  /* ---------- decorative drift ----------
     The marks themselves are hover-driven now (scroll-linked motion in a narrow
     margin column read as jitter). This only feeds the decorative kit, which
     drifts far enough from the text to be atmosphere rather than movement. */
  (function(){
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!document.querySelector('.deco-i')) return;
    var t = false;
    function f(){ t = false; document.documentElement.style.setProperty('--sy', (window.scrollY || 0).toFixed(0)); }
    window.addEventListener('scroll', function(){ if (!t){ t = true; requestAnimationFrame(f); } }, {passive:true});
    f();
  })();

  /* ---------- inner-page section activation ----------
     Marks whichever section owns the upper-middle of the viewport, so its
     number and rule go live. Deliberately not a second progress rail -- the
     belt on the left already does that job. */
  (function(){
    var secs = [].slice.call(document.querySelectorAll('.abt, .svc'));
    if (!secs.length) return;
    function mark(){
      var line = window.innerHeight * 0.42, best = null;
      secs.forEach(function(s){
        var r = s.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) best = s;
      });
      secs.forEach(function(s){ s.classList.toggle('sec-live', s === best); });
    }
    mark();
    window.addEventListener('scroll', mark, {passive:true});
    window.addEventListener('resize', mark);
  })();

  /* ---------- footer year ----------
     the build stamps the year, this corrects it if the site has been sitting
     unrebuilt across a new year */
  (function(){
    var y = document.getElementById('fyear');
    if (!y) return;
    var since = y.dataset.since || '2017', now = String(new Date().getFullYear());
    y.textContent = now === since ? ('\u00a9 ' + since) : ('\u00a9 ' + since + '\u2013' + now);
  })();

  /* ---------- why quiz ----------
     Q1 x Q3 pick the diagnosis, Q2 picks the prescription: 27 outputs from 12
     written pieces, and every one says something the visitor did not choose. */
  var quiz = document.getElementById('quiz');
  var steps = Array.prototype.slice.call(document.querySelectorAll('.qstep'));
  var qdots = [].slice.call(document.querySelectorAll('#qprog .qdot'));
  var DX = [], RX = [];
  if (quiz){
    try { DX = JSON.parse(quiz.dataset.dx || '[]'); RX = JSON.parse(quiz.dataset.rx || '[]'); }
    catch (err) { DX = []; RX = []; }
  }
  var answers = [];
  function show(i){
    steps.forEach(function(s,n){ s.classList.toggle('on', n===i); });
    /* every step up to and including the current one stays filled */
    qdots.forEach(function(d,n){ d.classList.toggle('on', n <= i); });
  }
  document.querySelectorAll('.qopt').forEach(function(o){
    o.addEventListener('click', function(){
      var step = parseInt(o.closest('.qstep').dataset.step, 10);
      answers[step] = parseInt(o.dataset.i, 10);
      if (step < steps.length - 2){ show(step + 1); return; }
      var dx = (DX[answers[0]] || [])[answers[2]] || '';
      var rx = RX[answers[1]] || '';
      document.getElementById('qres').textContent = dx;
      document.getElementById('qrx').textContent = rx;
      show(steps.length - 1);
    });
  });
  var qreset = document.getElementById('qreset');
  if (qreset) qreset.addEventListener('click', function(){ answers = []; show(0); });

  /* ---------- nav: the toggle, seen from above ---------- */
  var navFx = (function(){
    var nav = document.getElementById('nav');
    if (!nav) return null;
    var links = Array.prototype.slice.call(nav.querySelectorAll('a.nl'));
    if (!links.length) return null;
    var NSU = 'http://www.w3.org/2000/svg';
    function mk(n, a){ var e = document.createElementNS(NSU, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

    var H = 14, R = 3.5, PAD = 3, uid = 0;
    var BLUE = [0,75,234], RED = [221,13,35], YEL = [253,225,31];
    function rgb(c){ return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
    function lerpc(a, b, t){
      return 'rgb(' + Math.round(a[0]+(b[0]-a[0])*t) + ',' +
                      Math.round(a[1]+(b[1]-a[1])*t) + ',' +
                      Math.round(a[2]+(b[2]-a[2])*t) + ')';
    }
    function ease(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; }

    var slots = links.map(function(a){
      var box = document.createElement('span');
      box.className = 'nfx';
      box.setAttribute('aria-hidden', 'true');
      var svg = mk('svg', {viewBox: '0 0 100 ' + H});
      var gid = 'ntg' + (uid++);
      var defs = mk('defs', {});
      var lg = mk('linearGradient', {id: gid, x1:'0', y1:'0', x2:'1', y2:'0'});
      var s0 = mk('stop', {offset:'0', 'stop-color':'#004BEA'});
      var s1 = mk('stop', {offset:'1', 'stop-color':'#DD0D23'});
      lg.appendChild(s0); lg.appendChild(s1); defs.appendChild(lg); svg.appendChild(defs);

      var trk   = mk('line',   {'class':'ntrk',  x1:PAD, y1:H/2, x2:96, y2:H/2});
      var paint = mk('line',   {'class':'npaint',x1:PAD, y1:H/2, x2:96, y2:H/2, stroke:'url(#'+gid+')'});
      var knob  = mk('circle', {'class':'nknob', cy:H/2, r:R, fill:'none', stroke:'#004BEA'});
      svg.appendChild(trk); svg.appendChild(paint); svg.appendChild(knob);
      box.appendChild(svg); a.appendChild(box);

      var st = {a:a, svg:svg, trk:trk, paint:paint, knob:knob, stop0:s0,
                here:false, hover:false, p:0, dir:1, fade:0, w:100};
      a.addEventListener('mouseenter', function(){ st.hover = true; a.classList.add('lit'); });
      a.addEventListener('mouseleave', function(){ st.hover = false; a.classList.remove('lit'); });
      a.addEventListener('focus',      function(){ st.hover = true; a.classList.add('lit'); });
      a.addEventListener('blur',       function(){ st.hover = false; a.classList.remove('lit'); });
      return st;
    });

    function measureAll(){
      slots.forEach(function(st){
        var w = Math.max(30, st.a.getBoundingClientRect().width);
        st.w = w;
        st.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
        st.trk.setAttribute('x2', w - PAD);
      });
    }
    measureAll();
    window.addEventListener('resize', measureAll);

    /* the anti-stick guard: mouseleave can be missed when the pointer moves
       fast or the layout shifts under it, so every frame we ask the document
       what is actually under the cursor and switch off anything that is not. */
    var px = -1, py = -1;
    window.addEventListener('pointermove', function(e){ px = e.clientX; py = e.clientY; }, {passive:true});
    window.addEventListener('blur', function(){ px = -1; py = -1; });
    document.addEventListener('visibilitychange', function(){ if (document.hidden){ px = -1; py = -1; } });
    function guard(){
      if (px < 0){ slots.forEach(function(st){ if (st.hover){ st.hover = false; st.a.classList.remove('lit'); } }); return; }
      var el = document.elementFromPoint(px, py);
      slots.forEach(function(st){
        if (st.hover && !(el && st.a.contains(el))){ st.hover = false; st.a.classList.remove('lit'); }
      });
    }

    function render(st, dark){
      var w = st.w, x0 = PAD + R, x1 = w - PAD - R, span = Math.max(1, x1 - x0);
      var e = ease(Math.max(0, Math.min(1, st.p)));
      var x = x0 + span * e;
      var cool = dark ? YEL : BLUE;                 /* the blue role */
      st.stop0.setAttribute('stop-color', rgb(cool));

      if (st.hover){
        var col = lerpc(cool, RED, e);
        var arrived = e > 0.985;
        st.svg.style.opacity = (0.32 + 0.68 * st.fade).toFixed(3);
        st.paint.setAttribute('opacity', st.p > 0.012 ? 1 : 0);
        st.paint.setAttribute('x2', Math.max(x0 + 0.01, x).toFixed(2));
        st.knob.setAttribute('stroke', col);
        st.knob.setAttribute('fill', arrived ? col : 'none');
        st.knob.setAttribute('r', (R * (arrived ? 1.12 : 1)).toFixed(2));
      } else if (st.here){
        /* where you are: quiet, all blue, no red — the journey is over */
        st.svg.style.opacity = (0.32 + 0.34 * st.fade).toFixed(3);
        st.paint.setAttribute('opacity', st.p > 0.012 ? 1 : 0);
        st.paint.setAttribute('x2', Math.max(x0 + 0.01, x).toFixed(2));
        st.knob.setAttribute('stroke', rgb(cool));
        st.knob.setAttribute('fill', st.p > 0.97 ? rgb(cool) : 'none');
        st.knob.setAttribute('r', R.toFixed(2));
      } else {
        st.svg.style.opacity = (0.32 * (1 - st.fade) + 0.32 * st.fade).toFixed(3);
        st.paint.setAttribute('opacity', st.p > 0.012 ? 1 : 0);
        st.paint.setAttribute('x2', Math.max(x0 + 0.01, x).toFixed(2));
        st.knob.setAttribute('stroke', 'currentColor');
        st.knob.setAttribute('fill', 'none');
        st.knob.setAttribute('r', R.toFixed(2));
      }
      st.knob.setAttribute('cx', x.toFixed(2));
      /* at rest the track is solid blue; only a hover paints the red in */
      st.paint.style.stroke = st.hover ? '' : rgb(cool);
    }

    return {
      tick: function(dt){
        guard();
        var dark = document.body.classList.contains('darknav');
        for (var i = 0; i < slots.length; i++){
          var st = slots[i];
          if (st.hover){
            st.p += dt * 0.0019 * st.dir;
            if (st.p > 1){ st.p = 1; st.dir = -1; }
            if (st.p < 0){ st.p = 0; st.dir = 1; }
            st.fade += (1 - st.fade) * Math.min(1, dt * 0.02);
          } else {
            var tp = st.here ? 1 : 0;
            st.p += (tp - st.p) * Math.min(1, dt * 0.011);
            st.dir = 1;
            st.fade += (tp - st.fade) * Math.min(1, dt * 0.012);
          }
          render(st, dark);
        }
      },
      setHere: function(hash){
        /* The page stamps its own key on <html data-page>, which is the only
           reliable signal: pathname matching breaks under any base path, and
           breaks entirely in the standalone review files, where the nav looked
           dead on every inner page. Pathname stays as the fallback. */
        var pageKey = document.documentElement.getAttribute('data-page') || '';
        var path = location.pathname.replace(/\/+$/, '/');
        slots.forEach(function(st){
          var href = st.a.getAttribute('href') || '';
          var on;
          if (pageKey){
            on = st.a.getAttribute('data-key') === pageKey;
          } else if (href.indexOf('#') > -1){
            on = hash && href.indexOf('#' + hash) > -1;
          } else {
            var p = href.replace(/\/+$/, '/');
            on = p.length > 4 && path.indexOf(p) === 0;
          }
          st.here = !!on;
          st.a.classList.toggle('here', !!on);
        });
      }
    };
  })();

  /* the nav points at separate pages, so 'here' is settled by the URL once at load,
     not by which homepage section you happen to be scrolled to */
  if (navFx) navFx.setHere('');

  if (navFx && !reduce){
    var navLast = performance.now();
    (function navLoop(now){
      var d = Math.min(48, now - navLast); navLast = now;
      navFx.tick(d);
      requestAnimationFrame(navLoop);
    })(navLast);
  }

  /* ---------- the hero intro: two wheels collide into the mark ----------
     The logo already is the story — a blue wheel and a red wheel with a belt
     strung between them. So the intro flies them in along the belt axis, hits
     them together at the midpoint, and recoils them onto the exact hub
     coordinates of the mark's own two wheels. The crossfade to the real mark
     is invisible because the rings are already sitting where its wheels are. */
  (function(){
    var hmark = document.getElementById('hmark');
    var intro = document.getElementById('introSvg');
    if (!hmark || !intro) return;
    var glyph = hmark.querySelector('svg:not(.intro)');
    if (!glyph) return;
    if (reduce){ intro.remove(); return; }

    /* measured off the mark itself, in its own viewBox units */
    var A = {x: 286.53, y: 587.27};   /* lower-left wheel  -> blue */
    var B = {x: 333.78, y: 537.37};   /* upper-right wheel -> red  */
    var RING_R = 14.68, RING_W = 13.44;

    var NSU = 'http://www.w3.org/2000/svg';
    function mk(n, a){ var e = document.createElementNS(NSU, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

    var MID = {x: (A.x+B.x)/2, y: (A.y+B.y)/2};
    var ux = B.x-A.x, uy = B.y-A.y;
    var L = Math.sqrt(ux*ux + uy*uy); ux /= L; uy /= L;
    var HALF = L/2;

    var flash = mk('circle', {cx:MID.x, cy:MID.y, r:0, fill:'none', stroke:'#231A15', 'stroke-width':3.2, opacity:0});
    var wA = mk('circle', {cx:A.x, cy:A.y, r:RING_R, fill:'none', stroke:'#004BEA', 'stroke-width':RING_W});
    var wB = mk('circle', {cx:B.x, cy:B.y, r:RING_R, fill:'none', stroke:'#DD0D23', 'stroke-width':RING_W});
    intro.appendChild(flash); intro.appendChild(wA); intro.appendChild(wB);

    function easeIn(t){ return t*t*2/(1+t); }
    function easeOut(t){ return 1 - Math.pow(1-t, 3); }

    glyph.style.opacity = 0;
    var t0 = performance.now(), IN = 0.78, OUT = 0.42, FADE = 0.34;

    (function step(now){
      var t = (now - t0)/1000;
      if (t < IN){
        var k = easeIn(t/IN), d = 118*(1-k);
        wA.setAttribute('cx', MID.x - ux*d); wA.setAttribute('cy', MID.y - uy*d);
        wB.setAttribute('cx', MID.x + ux*d); wB.setAttribute('cy', MID.y + uy*d);
        wA.setAttribute('r', RING_R); wB.setAttribute('r', RING_R);
      } else if (t < IN + OUT){
        var k2 = easeOut((t-IN)/OUT);
        var over = 1 + 0.16*Math.sin(Math.PI*Math.min(1, k2*1.25));
        var d2 = HALF * k2 * over;
        wA.setAttribute('cx', MID.x - ux*d2); wA.setAttribute('cy', MID.y - uy*d2);
        wB.setAttribute('cx', MID.x + ux*d2); wB.setAttribute('cy', MID.y + uy*d2);
        var pop = 1 + 0.35*(1-k2);
        wA.setAttribute('r', RING_R*pop); wB.setAttribute('r', RING_R*pop);
        flash.setAttribute('r', (6 + 70*k2).toFixed(1));
        flash.setAttribute('opacity', (0.7*(1-k2)).toFixed(3));
      } else {
        var k3 = Math.min(1, (t - IN - OUT)/FADE);
        wA.setAttribute('cx', A.x); wA.setAttribute('cy', A.y); wA.setAttribute('r', RING_R);
        wB.setAttribute('cx', B.x); wB.setAttribute('cy', B.y); wB.setAttribute('r', RING_R);
        flash.setAttribute('opacity', 0);
        glyph.style.opacity = k3;
        intro.style.opacity = 1 - k3;
        if (k3 >= 1){ intro.remove(); return; }
      }
      requestAnimationFrame(step);
    })(t0);
  })();

  /* ---------- the logo handoff: the hero mark becomes the nav mark ----------
     Both marks are the same drawing on the same viewBox, so this lands exactly
     rather than approximately. The nav mark stays hidden until the flying one
     arrives, so there is never a frame with two logos on screen. At rest the
     real hero mark is on show, so the collision intro and the belt animation
     play; the flying copy only takes over once the page starts to move. */
  (function(){
    if (reduce) return;
    var hmark = document.getElementById('hmark');
    var navMk = document.querySelector('header .mk');
    if (!hmark || !navMk) return;
    var navSvg = navMk.querySelector('svg');
    if (!navSvg || !navMk.innerHTML) return;

    var fly = document.createElement('div');
    fly.id = 'flymark';
    fly.setAttribute('aria-hidden', 'true');
    fly.innerHTML = navMk.innerHTML;
    fly.style.opacity = 0;
    document.body.appendChild(fly);

    /* the hero mark's resting place, in document coordinates */
    var home = null;
    function measure(){
      var was = hmark.classList.contains('handing');
      if (was) hmark.classList.remove('handing');
      var r = hmark.getBoundingClientRect();
      home = {left: r.left, top: r.top + window.scrollY, w: r.width, h: r.height};
      if (was) hmark.classList.add('handing');
    }
    measure();
    window.addEventListener('resize', measure);

    var HEADPAD = 20;
    function frame(){
      if (!home || !home.w){ measure(); requestAnimationFrame(frame); return; }
      var sr = navMk.getBoundingClientRect();
      var span = Math.max(1, home.top + home.h - sr.height - HEADPAD);
      var t = Math.max(0, Math.min(1, window.scrollY / span));

      if (t <= 0.0015){
        /* at rest: the live mark, so the intro and the belt keep running */
        hmark.classList.remove('handing');
        fly.style.opacity = 0;
        navSvg.style.opacity = 0;
        requestAnimationFrame(frame);
        return;
      }

      hmark.classList.add('handing');
      var e = t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
      var scale = sr.width / home.w;
      var hx = home.left, hy = home.top - window.scrollY;
      var x = hx + (sr.left - hx) * e;
      var y = hy + (sr.top  - hy) * e;
      var sc = 1 + (scale - 1) * e;

      fly.style.width = home.w + 'px';
      fly.style.left = x.toFixed(2) + 'px';
      fly.style.top  = y.toFixed(2) + 'px';
      fly.style.transform = 'scale(' + sc.toFixed(4) + ')';

      var landed = e > 0.995;
      fly.style.opacity = landed ? 0 : 1;
      navSvg.style.opacity = landed ? 1 : 0;
      requestAnimationFrame(frame);
    }
    navSvg.style.opacity = 0;
    requestAnimationFrame(frame);
  })();

  /* ---------- cursor: the eccentric wheel, resolving to the ticked wheel ----------
     Idle is boom-21-wheel-eccentric: the red inner circle sits off-centre, and the
     offset points where the hand is going. Hover resolves it to boom-12-wheel-ticked:
     the circle slides to the hub and turns blue, four red ticks snap out past the rim.
     Library geometry at r30, scaled to a 14px wheel. */
  (function(){
    if (reduce) return;
    if (!window.matchMedia('(pointer:fine)').matches) return;

    var NSU = 'http://www.w3.org/2000/svg';
    function mk(n, a){ var e = document.createElementNS(NSU, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

    var K = 14/30;
    var R_OUT = 30 * K, R_IN = 13.5 * K, R_MID = 20.125 * K, OFF = 8.25 * K, SW = 2.5 * K * 1.15;

    var host = document.createElement('div');
    host.id = 'wcur';
    host.setAttribute('aria-hidden', 'true');
    var svg = mk('svg', {viewBox: '-44 -44 88 88'});
    var outer = mk('circle', {'class':'wc-out', cx:0, cy:0, r:R_OUT.toFixed(2), 'stroke-width':SW.toFixed(2)});
    var mid   = mk('circle', {'class':'wc-mid', cx:0, cy:0, r:R_IN.toFixed(2),  'stroke-width':SW.toFixed(2), opacity:0});
    var inner = mk('circle', {'class':'wc-in',  cx:OFF.toFixed(2), cy:0, r:R_IN.toFixed(2), 'stroke-width':SW.toFixed(2)});
    svg.appendChild(outer); svg.appendChild(mid); svg.appendChild(inner);
    host.appendChild(svg);
    document.body.appendChild(host);
    document.body.classList.add('wcur-hide-native');

    function chan(v){ v /= 255; return v <= 0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }
    function groundIsLight(node){
      var e = node;
      while (e && e.nodeType === 1){
        var bg = getComputedStyle(e).backgroundColor;
        var m = bg && bg.match(/rgba?\(([^)]+)\)/);
        if (m){
          var v = m[1].split(',').map(parseFloat);
          var a = v.length > 3 ? v[3] : 1;
          if (a > 0.5){
            var L = 0.2126*chan(v[0]) + 0.7152*chan(v[1]) + 0.0722*chan(v[2]);
            return L > 0.34;
          }
        }
        e = e.parentElement;
      }
      return true;
    }

    var tx=-300, ty=-300, cx=-300, cy=-300;
    var vx=0, vy=0, ang=0, angT=0, morph=0, hot=false, seen=false;
    var wasSolid=false, pulse=0;

    document.addEventListener('pointermove', function(e){
      if (e.pointerType !== 'mouse') return;
      var nx = e.clientX, ny = e.clientY;
      vx = vx*0.72 + (nx - tx)*0.28; vy = vy*0.72 + (ny - ty)*0.28;
      tx = nx; ty = ny;
      if (!seen){ cx = tx; cy = ty; seen = true; }
      /* unconditional: window blur hides the cursor, and if the pointer was
         already inside the page when you switched away, no mouseenter fires
         when you come back — so any movement has to be able to restore it */
      document.body.classList.add('wcur-on');
    }, {passive:true});

    document.addEventListener('mouseleave', function(){ document.body.classList.remove('wcur-on'); });
    document.addEventListener('mouseenter', function(){ if (seen) document.body.classList.add('wcur-on'); });
    window.addEventListener('blur', function(){ document.body.classList.remove('wcur-on'); });
    window.addEventListener('focus', function(){ if (seen) document.body.classList.add('wcur-on'); });
    document.addEventListener('visibilitychange', function(){
      if (!document.hidden && seen) document.body.classList.add('wcur-on');
    });

    /* Three states, not two. Solid things (buttons, cards, the wordmark) earn the
       full ticked wheel. Text links only get a dot — the wheel over a word is noise. */
    var SOLID_SEL = 'button, .cta, .card, .chip, .fchip, .qopt, .st, .ba, .mk, .langtog';
    var TEXT_SEL  = 'a, [role="link"]';
    var shrink = 0;
    var DOT_OUT = 4.4, DOT_IN = 1.9;

    (function loop(){
      var dx = tx - cx, dy = ty - cy;
      cx += dx * 0.55; cy += dy * 0.55;
      host.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';

      var under = seen ? document.elementFromPoint(tx, ty) : null;
      var solid = !!(under && under.closest && under.closest(SOLID_SEL));
      var textish = !solid && !!(under && under.closest && under.closest(TEXT_SEL));
      hot = solid || textish;
      document.body.classList.toggle('wcur-hot', hot);
      document.body.classList.toggle('wcur-dot', textish);
      if (under) document.body.classList.toggle('wcur-ink', !groundIsLight(under));

      morph  += ((solid   ? 1 : 0) - morph)  * 0.16;
      shrink += ((textish ? 1 : 0) - shrink) * 0.20;
      var m = morph, sh = shrink;

      /* the needle only moves when the hand does — no idle drift */
      if (Math.abs(vx) + Math.abs(vy) > 0.6) angT = Math.atan2(vy, vx);
      var da = ((angT - ang + Math.PI*3) % (Math.PI*2)) - Math.PI;
      ang += da * 0.16;

      /* over text the whole wheel collapses to a dot in a ring */
      var rOut = (R_OUT * (1 + 0.06*m)) * (1 - sh) + DOT_OUT * sh;
      var rIn  = R_IN * (1 - sh) + DOT_IN * sh;
      outer.setAttribute('r', rOut.toFixed(2));
      inner.setAttribute('r', rIn.toFixed(2));
      inner.style.fill = sh > 0.5 ? 'var(--wc-b)' : 'none';

      var off = OFF * (1 - m) * (1 - sh);
      inner.setAttribute('cx', (Math.cos(ang) * off).toFixed(2));
      inner.setAttribute('cy', (Math.sin(ang) * off).toFixed(2));
      inner.style.stroke = m < 0.5 ? 'var(--wc-b)' : 'var(--wc-a)';

      /* the middle ring opens out from the hub — 21-eccentric becomes
         09-concentric. No spikes: the ticked version put four red marks
         outside the rim and straight across whatever word was underneath.
         One kick outward on arrival, then still. A looping animation on a
         thing that follows your eye competes with the page for attention;
         a reaction tied to an event does not. */
      if (solid && !wasSolid) pulse = 1;
      wasSolid = solid;
      pulse *= 0.9;
      if (pulse < 0.004) pulse = 0;
      var g = m * (1 - sh);
      mid.setAttribute('r', (R_IN + (R_MID - R_IN) * g + pulse * 3.6).toFixed(2));
      mid.setAttribute('opacity', g.toFixed(3));
      requestAnimationFrame(loop);
    })();
  })();

  /* ---------- the contact form ----------
     Posts to /api/contact, the Pages Function in functions/api/. Three screens
     sit in front of it and none of them asks the reader to prove anything: a
     honeypot field, a clock (nobody writes a message in 2.5 seconds), and
     Turnstile when a site key is configured. If the post fails for any reason
     it falls back to composing the mail client with everything already filled
     in, so the form is never a dead end. ---------------------------------- */
  (function(){
    var form = document.getElementById('talkForm');
    if (!form) return;
    var ENDPOINT = form.dataset.endpoint || '';

    /* the qualifier chips — one row, multi-select, no wizard */
    var topicField = form.querySelector('input[name="topic"]');
    var chips = Array.prototype.slice.call(form.querySelectorAll('.fchip'));
    function syncTopic(){
      if (!topicField) return;
      topicField.value = chips.filter(function(c){ return c.getAttribute('aria-pressed') === 'true'; })
                              .map(function(c){ return c.dataset.chip; }).join(', ');
    }
    chips.forEach(function(c){
      c.addEventListener('click', function(){
        c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        syncTopic();
      });
    });

    /* ---------- the ask handle ----------
       Every page-end CTA sits directly above this form, so a plain #talk jump
       lands on something already on screen -- a link that appears to do
       nothing. Clicking one instead does what the form was about to ask for:
       it sets the topic the link already knows, and puts the cursor in the
       message box. The href stays #talk so it still works without JS. */
    (function(){
      var talk = document.getElementById('talk');
      var links = Array.prototype.slice.call(document.querySelectorAll('a[href="#talk"]'));
      if (!talk || !links.length) return;
      var msg = form.querySelector('textarea[name="message"]');
      links.forEach(function(a){
        a.addEventListener('click', function(e){
          e.preventDefault();
          talk.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          var want = a.getAttribute('data-topic') || '';
          if (want) chips.forEach(function(c){
            if (c.dataset.chip === want && c.getAttribute('aria-pressed') !== 'true') c.click();
          });
          if (!msg) return;
          var go = function(){ try { msg.focus({ preventScroll: true }); } catch (err) { msg.focus(); } };
          if (reduce) go(); else setTimeout(go, 620);
        });
      });
    })();

    /* first keystroke in the form. Not a timer on the reader -- it exists to
       catch scripts that fill every field and fire in the same tick. */
    var t0 = 0;
    form.addEventListener('input', function(){ if (!t0) t0 = Date.now(); });

    var note = document.getElementById('talkMsg');
    var lab  = form.querySelector('.ff-send .lab');
    var labText = lab ? lab.textContent : '';
    function say(text, bad){
      if (!note) return;
      note.textContent = text || '';
      note.classList.toggle('err', !!bad);
    }
    function mailto(name, email, message, topic){
      var subject = 'Website enquiry \u2014 ' + name + (topic ? ' \u2014 ' + topic : '');
      var body = message + '\n\n\u2014\n' + name + '\n' + email + (topic ? '\n' + topic : '');
      window.location.href = 'mailto:hi@boominno.com' +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);
    }

    form.addEventListener('submit', function(e){
      e.preventDefault();
      var d = new FormData(form);
      var name = (d.get('name') || '').toString().trim();
      var email = (d.get('email') || '').toString().trim();
      var message = (d.get('message') || '').toString().trim();
      var topic = (d.get('topic') || '').toString().trim();
      if (!name || !email || !message){
        say('', false);
        var first = form.querySelector('input:invalid, textarea:invalid') ||
                    form.querySelector('input, textarea');
        if (first) first.focus();
        return;
      }
      if (!ENDPOINT){ mailto(name, email, message, topic); return; }

      var tok = form.querySelector('[name="cf-turnstile-response"]');
      form.classList.add('sending');
      if (lab && form.dataset.sending) lab.textContent = form.dataset.sending;
      say('', false);

      fetch(ENDPOINT, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: name, email: email, message: message, topic: topic,
          company: (d.get('company') || '').toString(),
          ms: t0 ? Date.now() - t0 : -1,
          token: tok ? tok.value : '',
          lang: document.documentElement.getAttribute('data-lang') || 'en',
          page: location.pathname
        })
      }).then(function(r){
        if (!r.ok) throw new Error(String(r.status));
        form.reset();
        Array.prototype.forEach.call(form.querySelectorAll('.fchip'), function(c){
          c.setAttribute('aria-pressed', 'false');
        });
        syncTopic();
        t0 = 0;
        /* a token is single-use: without this the next send is refused */
        if (window.turnstile && window.turnstile.reset) window.turnstile.reset();
        say(form.dataset.sent, false);
      })['catch'](function(){
        say(form.dataset.err, true);
        mailto(name, email, message, topic);
      })['then'](function(){
        form.classList.remove('sending');
        if (lab) lab.textContent = labText;
      });
    });
  })();
})();
