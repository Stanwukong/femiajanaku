import { LoadingScreen } from "@/components/layout/LoadingScreen";

/*
 * The first-visit intro. A full-screen cover where FEMI draws itself and
 * fills into the logo while the page loads underneath; once the page has
 * finished loading (and the mark has had time to finish), the cover slides
 * away and the page's own entrance animations play.
 *
 * It all hangs off classes on <html>, set by two tiny inline scripts, so it
 * covers the page before first paint and never fights React's hydration:
 *   intro-on   the cover is up; CSS animations inside <main> wait
 *   intro-out  the cover is leaving
 * Once per tab (sessionStorage), never under reduced motion, and without
 * JavaScript nothing happens at all, since the cover only shows on intro-on.
 */

/** Runs before the cover is parsed: decide whether to show it at all. */
const DECIDE = `(function(){try{if(sessionStorage.getItem("intro-seen")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;document.documentElement.classList.add("intro-on")}catch(e){}})();`;

/**
 * Runs right after it: wait for the page to finish loading and for the mark
 * to finish drawing (MIN), but never longer than MAX, then let it go.
 */
const RELEASE = `(function(){var h=document.documentElement;if(!h.classList.contains("intro-on"))return;var t0=performance.now(),MIN=2200,MAX=6000,gone=false;function go(){if(gone)return;gone=true;setTimeout(function(){h.classList.add("intro-out");h.classList.remove("intro-on");try{sessionStorage.setItem("intro-seen","1")}catch(e){}setTimeout(function(){h.classList.remove("intro-out")},900)},Math.max(0,MIN-(performance.now()-t0)))}if(document.readyState==="complete")go();else{addEventListener("load",go,{once:true});setTimeout(go,MAX)}})();`;

export function IntroScreen() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
      <div className="intro" aria-hidden="true">
        <LoadingScreen />
      </div>
      <script dangerouslySetInnerHTML={{ __html: RELEASE }} />
    </>
  );
}
