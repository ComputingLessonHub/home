/* How a page arrives in the one page trials (onepage.js, onepage-teacher.js):
   the card that was pressed fills along its bottom edge while the page loads
   out of sight, then grows into it, and going back shrinks the page into the
   card again. Both ends answer the press where it was made, which a line at
   the top of the window did not.

   The fill is a guess, since nothing can say how far a page has got: quick
   at first, slower towards nine tenths, and only full once the page is drawn.

   Everything here plays with element.animate, because style.css stops every
   CSS transition for reduced motion and every school machine asks for that.
   What happens next runs off timers, not the animations' own finish, which a
   hidden tab never gets.

   Where there is no card to grow from (Back, a refresh, a pop-up that has
   closed) open and shut fade instead, and the caller shows its line. */
(function(){
  "use strict";
  const GROW_MS = 420, SHRINK_MS = 320, FADE_MS = 220;
  const READY_MS = 110;       // the fill running to the end, while the page is painted once
  const EASE = "cubic-bezier(.3,0,.15,1)";

  /* What was pressed last, and what to call the card it is on: the whole
     card or row rather than the small button in it. Anything else pressed,
     such as + Build new, is its own card. */
  const CARDS = ".lessonCard, .result-card, .lessonpill, .dash-row, .prof-lesson, .prof-open-row";
  let last = null, lastAt = 0;
  document.addEventListener("click", (e) => {
    const t = e.target.closest && (e.target.closest(CARDS) || e.target.closest("button, a"));
    last = t || null; lastAt = Date.now();
  }, true);
  const pressed = () => Date.now() - lastAt < 1000 ? last : null;

  /* Where a card is now, or null if it cannot be seen. One drawn again since
     (a list refreshed) is found by its lesson. */
  function boxOf(card){
    if (!card) return null;
    if (!card.isConnected){
      const id = card.dataset && card.dataset.lesson;
      card = id ? Array.from(document.querySelectorAll(".lessonpill")).find(c => c.dataset.lesson === id) : null;
      if (!card) return null;
    }
    const r = card.getBoundingClientRect();
    if (r.width < 20 || r.height < 10 || r.bottom < 8 || r.top > innerHeight - 8) return null;
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
             radius: parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0 };
  }

  /* Laid over the card rather than put in it, so a list that redraws itself
     does not take it away, and nothing about the card has to change. */
  function fill(card){
    if (!boxOf(card)) return null;
    const over = document.createElement("div");
    over.className = "pg-fill";
    over.setAttribute("role", "status");
    over.innerHTML = '<span class="sr-only">Loading</span><i></i>';
    if (card.matches(".btn-primary")) over.classList.add("light");
    const bar = over.querySelector("i");
    const place = () => {
      const b = boxOf(card);
      over.hidden = !b;
      if (b) over.style.cssText = "left:" + b.left + "px;top:" + b.top + "px;width:" + b.width + "px;height:" +
                                  b.height + "px;border-radius:" + b.radius + "px";
    };
    place();
    document.body.appendChild(over);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    const keep = setInterval(place, 200);
    let run = null;
    try{ run = bar.animate([{ transform:"scaleX(0)" }, { transform:"scaleX(.9)" }],
                           { duration: 4000, easing:"cubic-bezier(.1,.7,.3,1)", fill:"both" }); }catch(e){}
    return {
      finish(){
        try{
          const at = getComputedStyle(bar).transform;
          run.cancel();
          bar.animate([{ transform: at }, { transform:"none" }], { duration: READY_MS, easing:"ease-out", fill:"both" });
        }catch(e){}
      },
      drop(){
        clearInterval(keep);
        window.removeEventListener("scroll", place, true);
        window.removeEventListener("resize", place);
        over.remove();
      }
    };
  }

  /* All but see-through for a moment first. A page kept hidden has never been
     painted, and painting it in the first frame of the move is a stutter. */
  function ready(node, then){
    node.style.visibility = "visible";
    node.style.opacity = ".001";
    return setTimeout(() => { node.style.visibility = node.style.opacity = ""; then(); }, READY_MS);
  }
  /* The move is held on its first frame until the browser has drawn two, and
     only then let go. A lesson coming on screen takes a slow machine a third
     of a second to draw the first time, and a move already running by then
     jumped from the card straight to the end. */
  function whenDrawn(then){
    let gone = false;
    const go = () => { if (!gone){ gone = true; then(); } };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 600);       // a tab out of sight draws nothing
  }

  /* A little shade on what is behind, or a pale page growing over a pale page
     has no edge to see. */
  function shade(z, from, to, ms){
    const s = document.createElement("div");
    s.className = "pg-shade";
    s.style.zIndex = z;
    document.body.appendChild(s);
    play(s, [[{ opacity: from }, { opacity: to }]], ms, EASE, () => s.remove());
  }
  /* The first set of frames moves to the easing given; a second, the fade, is
     kept to the clock. Eased along with the move, it spent half its time
     half seen, with the words of both pages showing through each other. */
  function play(node, frames, ms, easing, then){
    (node.pgRuns || []).forEach(a => { try{ a.cancel(); }catch(e){} });
    const mine = node.pgRuns = [];
    try{ frames.forEach((f, i) => mine.push(node.animate(f, { duration: ms, easing: i ? "linear" : easing, fill:"both" }))); }catch(e){}
    mine.forEach(a => a.pause());
    whenDrawn(() => {
      if (node.pgRuns !== mine) return;         // sent back the other way meanwhile
      mine.forEach(a => a.play());
      setTimeout(() => {
        if (node.pgRuns !== mine) return;
        then();
        mine.forEach(a => { try{ a.cancel(); }catch(e){} });
        node.pgRuns = [];
      }, ms + 40);
    });
  }
  function insetOf(node, b){
    const n = node.getBoundingClientRect();
    const px = (v) => Math.max(0, Math.round(v)) + "px ";
    return "inset(" + px(b.top - n.top) + px(n.right - b.right) + px(n.bottom - b.bottom) + px(b.left - n.left) +
           "round " + b.radius + "px)";
  }
  const FULL = "inset(0px 0px 0px 0px round 0px)";

  function open(node, card, z, then){
    const b = boxOf(card);
    if (!b){ play(node, [[{ opacity: 0 }, { opacity: 1 }]], FADE_MS, "ease-out", then); return; }
    shade(z, 0, 1, GROW_MS);
    play(node, [[{ clipPath: insetOf(node, b) }, { clipPath: FULL }],
                [{ opacity: .01 }, { opacity: 1, offset: .18 }, { opacity: 1 }]], GROW_MS, EASE, then);
  }
  function shut(node, card, z, then){
    const b = boxOf(card);
    if (!b){ play(node, [[{ opacity: 1 }, { opacity: 0 }]], FADE_MS, "ease-out", then); return; }
    shade(z, 1, 0, SHRINK_MS);
    play(node, [[{ clipPath: FULL }, { clipPath: insetOf(node, b) }],
                [{ opacity: 1 }, { opacity: 1, offset: .72 }, { opacity: 0 }]], SHRINK_MS, EASE, then);
  }

  window.pageGrow = { pressed, fill, ready, open, shut };
})();
