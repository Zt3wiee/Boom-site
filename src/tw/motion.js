/* How things arrive on scroll. Only what is still below the screen is ever hidden, and only by this file,
   so nothing flashes and nothing stays invisible if a script does not load. */
(function(){
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  if (/[?&]edit=/.test(location.search)) return; /* the page editor shows sections still */

  var EASE = 'cubic-bezier(.22,1,.36,1)';
  /* these hold a row or list: their children arrive one after another instead.
     .abt-body already lands paragraph by paragraph (global.css). */
  var HOLDERS = '.stations, .svcs, .abt-body';
  var PARTS = '.st, .svcs-row, .card, .kin-card';

  var els = [].slice.call(document.querySelectorAll('main .reveal, ' + PARTS)).filter(function(el){
    return !el.matches(HOLDERS) && el.getBoundingClientRect().top >= window.innerHeight;
  });
  els.forEach(function(el){ el.classList.add('mo-wait'); });

  /* The lines of a headline as the browser actually broke them, or null if it holds more than words. */
  function linesOf(el){
    var lines = [], top = null, range = document.createRange();
    for (var i = 0; i < el.childNodes.length; i++){
      var node = el.childNodes[i];
      if (node.nodeType === 8) continue;
      if (node.nodeName === 'BR'){ top = null; continue; }
      if (node.nodeType !== 3) return null;
      var at = 0;
      Array.from(node.data).forEach(function(ch){
        range.setStart(node, at); range.setEnd(node, at += ch.length);
        var r = range.getClientRects()[0];
        if (r && r.width && (top === null || Math.abs(r.top - top) > r.height / 2)){ lines.push(''); top = r.top; }
        if (lines.length) lines[lines.length - 1] += ch;
      });
    }
    return lines.map(function(l){ return l.trim(); }).filter(Boolean);
  }

  function rise(el, delay){
    el.animate([{opacity: 0, transform: 'translateY(26px)'}, {}], {duration: 620, delay: delay, easing: EASE, fill: 'backwards'});
  }

  function headline(el, delay){
    var lines = linesOf(el);
    if (!lines || !lines.length) return rise(el, delay);
    var original = [].slice.call(el.childNodes), last;
    el.replaceChildren.apply(el, lines.map(function(text, i){
      var line = document.createElement('span'), inner = document.createElement('span');
      line.className = 'mo-line'; inner.textContent = text; line.appendChild(inner);
      last = inner.animate([{transform: 'translateY(118%)'}, {transform: 'none'}],
        {duration: 720, delay: delay + i * 90, easing: EASE, fill: 'backwards'});
      return line;
    }));
    /* put the real headline back, so it still wraps when the window changes */
    last.onfinish = last.oncancel = function(){ el.replaceChildren.apply(el, original); };
  }

  /* the area above the screen counts too, so a fast scroll or a jump never leaves something hidden behind it */
  var obs = new IntersectionObserver(function(entries){
    var n = 0;
    entries.forEach(function(e){
      if (!e.isIntersecting) return;
      var el = e.target, delay = Math.min(n++, 5) * 80;
      obs.unobserve(el);
      el.classList.remove('mo-wait');
      if (e.boundingClientRect.bottom < 0) return; /* already scrolled past: just show it */
      if (el.nodeName === 'H2') headline(el, delay); else rise(el, delay);
    });
  }, {rootMargin: '1000000px 0px -7% 0px'});
  els.forEach(function(el){ obs.observe(el); });
})();
