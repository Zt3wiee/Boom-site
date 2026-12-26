/** Runs in <head>, before the first paint: tells the browser which picture is "the same" on the old and the new page, so
    it grows into the project and shrinks back again. It only adds a style rule for the length of the change and never
    touches the page itself. Browsers without page transitions ignore it. */
export const PAGE_MOTION = `(function(){
  if (!('onpagereveal' in window) || !document.adoptedStyleSheets) return;
  var sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);
  function slug(url){ var m = url && new URL(url, location.href).pathname.match(/\\/work\\/([^\\/]+)\\/?$/); return m && m[1]; }
  function seen(el){ var r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }
  function name(e, other){
    if (!e.viewTransition) return;
    var there = slug(other), sel = '';
    if (there && there !== slug(location.href)){
      var link = '[href$="/work/' + CSS.escape(there) + '/"]';
      sel = ['.wcard' + link + ' .wcover', '.card' + link + ' .sw', '.kin-card' + link + ' .kin-sw'].filter(function(s){
        var all = document.querySelectorAll(s); return all.length === 1 && seen(all[0]);
      })[0] || '';
    }
    if (!sel && slug(location.href)){
      var cell = document.querySelector('.cell.on .cell-hit');
      if (cell && seen(cell)) sel = '.cell.on .cell-hit';
    }
    if (sel) sheet.replaceSync(sel + '{view-transition-name:work-pic}');
    var clear = function(){ sheet.replaceSync(''); };
    e.viewTransition.finished.then(clear, clear);
  }
  /* arriving from another page: hold the first paint until the picture's part of the page has been read */
  var from = window.navigation && navigation.activation && navigation.activation.from, hold;
  var id = slug(location.href) ? 'reelTrack' : from && slug(from.url) && (/\\/work\\/?$/.test(location.pathname) ? 'workGrid' : 'work');
  if (from && id){
    hold = document.createElement('link');
    hold.rel = 'expect'; hold.href = '#' + id; hold.setAttribute('blocking', 'render');
    document.head.appendChild(hold);
  }
  addEventListener('pageswap', function(e){ name(e, e.activation && e.activation.entry && e.activation.entry.url); });
  addEventListener('pagereveal', function(e){ if (hold) hold.remove(); var a = window.navigation && navigation.activation; name(e, a && a.from && a.from.url); });
})()`
