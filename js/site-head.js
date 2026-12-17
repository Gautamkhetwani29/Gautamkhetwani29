/* Runs in <head>, before anything paints. Kept as a file rather than
   inline <script> blocks so the Content-Security-Policy can forbid inline
   scripts entirely.

   Google Analytics and the Meta Pixel load only on the live domain. On
   localhost, Netlify previews or anyone's copy of the page they stay off,
   so testing never shows up as visits, audiences or leads. */
document.documentElement.classList.add("js");

(function () {
  var LIVE_HOSTS = ["gautamkhetwani.com", "www.gautamkhetwani.com"];
  var live = LIVE_HOSTS.indexOf(location.hostname) !== -1;
  window.GK_TRACKING_LIVE = live;
  if (!live) return;

  // Google Analytics 4
  var GA_ID = "G-RETDKV9XN0";
  var ga = document.createElement("script");
  ga.async = true;
  ga.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(ga);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);

  // Meta Pixel (Meta's standard loader)
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0";
    n.queue = []; t = b.createElement(e); t.async = !0;
    t.src = v; s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init", "2801493300305449");
  window.fbq("track", "PageView");
})();
