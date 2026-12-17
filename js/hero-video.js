/* Hero background loop: picks the desktop or phone cut and starts it
   once the page has loaded. Moved out of index.html so the CSP can
   forbid inline scripts. */
(function () {
  var v = document.getElementById("heroVideo");
  // Both files are 16:9 now; the narrow one is the same cut set
  // larger, at 1280x720, for a band about 390px wide. Same query the
  // stylesheet uses to shorten that band.
  var isNarrow = window.matchMedia("(max-aspect-ratio: 4/3)").matches;
  var src = isNarrow ? "assets/video/hero-loop-mobile.mp4?v=20261218" : "assets/video/hero-loop.mp4?v=20261218";

  // The loop is decorative — 1.6MB on a desktop, 650KB on a phone —
  // so fetching it up front only starves the real content of
  // bandwidth; it waits until the rest has loaded. Its first frame
  // is the GK mark, not black, so it fades in once it is actually
  // playing instead of popping onto the empty band.
  function start() {
    v.addEventListener("playing", function () {
      v.classList.add("is-playing");
    }, { once: true });
    v.src = src;
    var playPromise = v.play();
    if (playPromise) playPromise.catch(function () {});
  }

  var started = false;
  function startOnce() {
    if (started) return;
    started = true;
    start();
  }

  if (document.readyState === "complete") startOnce();
  else {
    window.addEventListener("load", startOnce, { once: true });
    // Don't let one slow or hanging request keep the loop off the
    // page entirely: load fires late or never in that case.
    setTimeout(startOnce, 3000);
  }
})();
    
