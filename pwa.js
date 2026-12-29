/* Abide Assembly PWA: service worker, install prompt, app quick links.
   Plain and quiet by design. Dismissing the prompt hides it for 30 days. */
(function () {
  'use strict';
  var DISMISS_KEY = 'abide-install-dismissed';
  var DISMISS_DAYS = 30;

  var isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  var ua = window.navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () { /* site still works without it */ });
    });
  }

  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name); } catch (e) {}
  }

  function dismissedRecently() {
    try {
      var t = parseInt(localStorage.getItem(DISMISS_KEY) || '0', 10);
      return t && (Date.now() - t) < DISMISS_DAYS * 24 * 60 * 60 * 1000;
    } catch (e) { return false; }
  }
  function rememberDismissal() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
  }

  var style = document.createElement('style');
  style.textContent =
    '.abide-install{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;' +
    'background:#2a141c;color:#f7ecda;border:1px solid rgba(233,162,59,.55);border-radius:18px;padding:14px 16px;' +
    'box-shadow:0 18px 50px rgba(0,0,0,.55);font-family:Archivo,system-ui,sans-serif;max-width:520px;margin:0 auto}' +
    '.abide-install h2{font-size:1.05rem;margin:0 28px 4px 0;line-height:1.25}' +
    '.abide-install p{margin:0;color:#e9d9bf;font-size:.94rem;line-height:1.45}' +
    '.abide-install .row{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}' +
    '.abide-install button{font:inherit;font-weight:700;border-radius:999px;padding:11px 18px;cursor:pointer;border:1px solid rgba(247,236,218,.4);background:transparent;color:#f7ecda}' +
    '.abide-install .go{background:linear-gradient(120deg,#e9a23b,#f2762e);color:#241006;border-color:transparent}' +
    '.abide-install .x{position:absolute;top:6px;right:6px;border:0;background:transparent;color:#c9b299;font-size:1.25rem;line-height:1;padding:10px}' +
    '.abide-appbar{position:fixed;left:0;right:0;bottom:0;z-index:9998;display:flex;background:rgba(22,9,13,.96);' +
    'border-top:1px solid rgba(247,236,218,.16);padding-bottom:env(safe-area-inset-bottom,0px);font-family:Archivo,system-ui,sans-serif}' +
    '.abide-appbar a{flex:1;text-align:center;color:#f7ecda;text-decoration:none;font-weight:700;font-size:.86rem;padding:13px 4px}' +
    '.abide-appbar a:active{color:#e9a23b}' +
    'body.abide-app{padding-bottom:64px}';
  document.head.appendChild(style);

  /* Installed app: simple bottom links to the four things people open most. */
  if (isStandalone) {
    document.body.classList.add('abide-app');
    var bar = document.createElement('nav');
    bar.className = 'abide-appbar';
    bar.setAttribute('aria-label', 'Abide app links');
    bar.innerHTML =
      '<a href="/visit.html">Visit Sun 4 PM</a>' +
      '<a href="/#sermons">Sermons</a>' +
      '<a href="/#prayer">Prayer</a>' +
      '<a href="/give.html">Give</a>';
    document.body.appendChild(bar);
    return; /* never show install prompt inside the installed app */
  }

  if (dismissedRecently()) return;
  if (!isIOS && !isAndroid) return; /* desktop visitors are not nagged */

  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showPrompt();
  });
  window.addEventListener('appinstalled', function () {
    rememberDismissal();
    track('pwa_installed');
    hidePrompt();
  });

  var box = null;
  function hidePrompt() { if (box && box.parentNode) box.parentNode.removeChild(box); box = null; }

  function showPrompt() {
    if (box || dismissedRecently()) return;
    box = document.createElement('div');
    box.className = 'abide-install';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Add Abide to your home screen');
    var how = isIOS
      ? 'Tap Share, then Add to Home Screen. Sundays 4 PM, sermons, prayer and giving stay one tap away.'
      : 'Add Abide to your home screen. Sundays 4 PM, sermons, prayer and giving stay one tap away.';
    box.innerHTML =
      '<button class="x" type="button" aria-label="Close">&times;</button>' +
      '<h2>Keep Abide on your phone</h2><p>' + how + '</p>' +
      '<div class="row">' +
      (deferredPrompt ? '<button class="go" type="button">Install app</button>' : '') +
      '<button class="later" type="button">Not now</button></div>';
    document.body.appendChild(box);
    track('pwa_install_prompt_shown');

    box.querySelector('.x').addEventListener('click', function () { rememberDismissal(); hidePrompt(); });
    box.querySelector('.later').addEventListener('click', function () { rememberDismissal(); hidePrompt(); });
    var go = box.querySelector('.go');
    if (go) go.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') track('pwa_install_accepted');
        deferredPrompt = null;
        rememberDismissal();
        hidePrompt();
      });
    });
  }

  /* iPhone Safari never fires beforeinstallprompt, so show the steps after a short pause.
     Android without the event yet gets the same gentle card with menu steps. */
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (!box && !deferredPrompt && isIOS) showPrompt();
    }, 6000);
  });
})();
