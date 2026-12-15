/* One page (trial). The home page stays loaded and a lesson opens inside it,
   in a frame, rather than the browser leaving for lesson.html. Off unless
   this browser has hub_onepage set, which only the hidden switch does: five
   presses on the logo at the top of the home page, inside three seconds.

   The lesson page goes in a frame rather than being merged into this page
   because it is fifteen thousand lines of scripts that each assume they own
   the window. preview.html already runs it in a frame for every builder
   preview, so that is a shape it is known to work in.

   Frames are kept once opened, up to KEEP of them, so going from today's
   lesson to last week's feedback and back finds today's lesson exactly where
   it was left, typing and scroll included.

   Home stays on screen while a lesson loads out of sight over it, and the
   card that was pressed fills up meanwhile. Once the lesson has been drawn
   the card grows into it as the tabs travel up to its bar, both at once, and
   going home shrinks it back (onepage-grow.js). */
(function(){
  "use strict";
  const KEY = "hub_onepage";
  const KEEP = 3;
  const on = () => { try{ return localStorage.getItem(KEY) === "1"; }catch(e){ return false; } };

  /* The switch. A logo is the one thing on the page nobody has a reason to
     press five times. */
  let presses = [];
  function flip(){
    const now = !on();
    try{ now ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); }catch(e){}
    note(now ? "One page trial is on" : "One page trial is off");
    if (!now) dropAll();
  }
  function note(text){
    const n = document.createElement("div");
    n.className = "op-note"; n.textContent = text;
    document.body.appendChild(n);
    setTimeout(() => n.remove(), 2200);
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest(".brandtitle")) return;
    const t = Date.now();
    presses = presses.filter(p => t - p < 3000).concat(t);
    if (presses.length >= 5){ presses = []; flip(); }
  });

  const frames = [];        // { url, frame }, most recently used last
  let showing = null;       // the entry on screen, or null for home
  let pending = null;       // the entry still loading, with whatever was there still on screen
  let holder = null;

  function makeHolder(){
    if (holder) return holder;
    holder = document.createElement("div");
    holder.id = "opHolder";
    document.body.appendChild(holder);
    return holder;
  }

  const WAIT_MS = 6000;     // then it is shown as it is, its own dots and all
  const TELL_MS = 150;      // a lesson quicker than this needs no fill
  const SHADE_Z = 49;       // under the lessons (onepage.css)
  /* The card a lesson was opened from, looked for again each time because
     the list is drawn afresh as often as not. */
  function cardOf(entry){
    return Array.from(document.querySelectorAll("a[href]")).find(a =>
      a.getAttribute("href") === entry.url && a.getClientRects().length) || null;
  }
  function drawn(frame){
    try{
      const doc = frame.contentDocument;
      if (!doc || doc.readyState === "loading" || doc.URL === "about:blank") return false;
      const wait = doc.getElementById("loadScreen");
      return !!doc.getElementById("stage") && !!wait && wait.hidden;
    }catch(e){ return true; }
  }
  function loadingLine(){
    const line = document.createElement("div");
    line.className = "op-line";
    line.setAttribute("role", "status");
    line.innerHTML = '<span class="sr-only">Loading</span><i></i>';
    document.body.appendChild(line);
    try{
      line.querySelector("i").animate([{ transform:"translateX(-100%)" }, { transform:"translateX(350%)" }],
        { duration: 1100, iterations: Infinity, easing: "ease-in-out" });
    }catch(e){}
    return line;
  }

  /* The tab bar travels from where it sits on the home page to the top
     strip. Measured before and after the class changes and played with
     element.animate, because style.css stops every CSS transition for
     reduced motion and every school machine asks for reduced motion. */
  /* Each tab is moved on its own from where it was to where it lands, so the
     row stays centred all the way rather than sliding in from the left.
     Transforms only: they run off the main thread, which matters because a
     lesson page starting up is the busiest thing this site does. */
  const MOVE_MS = 560;
  function moveBar(change){
    const bar = document.getElementById("tabs");
    if (!bar || bar.hidden){ change(); return; }
    const buttons = [...bar.querySelectorAll("button")];
    const before = buttons.map(b => b.getBoundingClientRect());
    change();
    buttons.forEach((b, i) => {
      const a = b.getBoundingClientRect(), was = before[i];
      if (!a.width || !was.width) return;
      const dx = was.left + was.width / 2 - (a.left + a.width / 2);
      const dy = was.top + was.height / 2 - (a.top + a.height / 2);
      try{
        b.animate([
          { transform: `translate(${dx}px,${dy}px) scale(${was.width / a.width},${was.height / a.height})` },
          { transform: "none" }
        ], { duration: MOVE_MS, delay: i * 25, easing: "cubic-bezier(.45,0,.2,1)", fill: "backwards" });
      }catch(e){}
    });
  }
  /* The lesson's bar keeps its middle free for the tabs, as wide as they
     really are, and the tabs sit on the middle of its first row. */
  function fitBar(entry){
    const bar = document.getElementById("tabs");
    try{
      const doc = entry.frame.contentDocument;
      if (!bar || !doc || !doc.documentElement.classList.contains("in-shell")) return;
      doc.documentElement.style.setProperty("--op-tabs-w", (bar.offsetWidth + 24) + "px");
      if (innerWidth <= 640){ document.body.style.removeProperty("--op-tabs-top"); return; }
      const start = doc.querySelector(".topbar > .bar-start");
      if (!start) return;
      const r = start.getBoundingClientRect();
      document.body.style.setProperty("--op-tabs-top", Math.round(r.top + r.height / 2 - bar.offsetHeight / 2) + "px");
    }catch(e){}
  }
  window.addEventListener("resize", () => { if (showing) fitBar(showing); });

  function lessonIdOf(url){
    try{ return new URL(url, location.href).searchParams.get("id"); }catch(e){ return null; }
  }

  function make(url){
    const frame = document.createElement("iframe");
    frame.className = "op-frame";
    frame.title = "Lesson";
    const entry = { url, frame };
    frame.src = url;
    makeHolder().appendChild(frame);
    return entry;
  }
  function stopWaiting(entry){
    clearInterval(entry.timer);
    if (entry.line){ entry.line.remove(); entry.line = null; }
    if (entry.fill){ entry.fill.drop(); entry.fill = null; }
    document.body.classList.remove("op-wait");
    pending = null;
  }
  function giveUp(){
    if (!pending) return;
    const entry = pending;
    stopWaiting(entry);
    entry.frame.remove();
  }

  function open(url, fromHistory){
    if (pending && pending.url === url) return;
    giveUp();
    if (showing && showing.url === url) return;
    if (!fromHistory){
      const id = lessonIdOf(url);
      history.pushState({ op: url }, "", "index.html?lesson=" + encodeURIComponent(id || ""));
    }
    const kept = frames.find(f => f.url === url);
    if (kept){ reveal(kept); return; }
    const entry = pending = make(url);
    document.body.classList.add("op-wait");
    const began = Date.now();
    entry.timer = setInterval(() => {
      const waited = Date.now() - began;
      /* the line is for a lesson with no card in sight: a refresh, or Forward */
      if (waited > TELL_MS && !entry.line && !entry.fill){
        entry.fill = showing ? null : window.pageGrow.fill(cardOf(entry));
        if (!entry.fill) entry.line = loadingLine();
      }
      if (!drawn(entry.frame) && waited < WAIT_MS) return;
      clearInterval(entry.timer);
      if (entry.fill) entry.fill.finish();
      entry.timer = window.pageGrow.ready(entry.frame, () => {
        stopWaiting(entry);
        watch(entry);
        reveal(entry);
      });
    }, 50);
  }
  /* The lesson page can name itself after it is drawn, and its bar changes
     height from page to page, so both are watched rather than read once. */
  function watch(entry){
    try{
      const doc = entry.frame.contentDocument;
      new MutationObserver(() => { if (showing === entry) document.title = doc.title; })
        .observe(doc.head, { subtree: true, childList: true, characterData: true });
      new ResizeObserver(() => { if (showing === entry) fitBar(entry); }).observe(doc.querySelector(".topbar") || doc.body);
    }catch(e){}
  }
  function reveal(entry){
    const was = showing;
    showing = entry;
    const at = frames.indexOf(entry);
    if (at >= 0) frames.splice(at, 1);
    frames.push(entry);
    /* Last in the holder is on top, but moving a frame in the page would
       load it again, so the one arriving is lifted instead. */
    frames.forEach(f => { f.frame.style.zIndex = f === entry ? 2 : 1; f.frame.inert = f !== entry; });
    entry.frame.classList.add("on");
    if (was) fitBar(entry);
    else moveBar(() => { leaveGap(true); document.body.classList.add("op-in"); fitBar(entry); });
    window.pageGrow.open(entry.frame, was ? null : cardOf(entry), SHADE_Z, () => {
      if (was && showing === entry) was.frame.classList.remove("on");
    });
    try{ document.title = entry.frame.contentDocument.title || document.title; }catch(e){}
    try{ entry.frame.focus(); }catch(e){}
    while (frames.length > KEEP){
      /* The oldest goes. Taking the frame out of the page unloads it, which
         is when the lesson page saves on its own way out. */
      const i = frames.findIndex(f => f !== showing && f !== was);
      if (i < 0) break;
      frames.splice(i, 1)[0].frame.remove();
    }
  }
  /* The tabs leaving for the top would let everything under them jump up,
     and the scroll bar going would shift it sideways, both seen through the
     fade. Their room is kept for them until they are back. */
  function leaveGap(out){
    const bar = document.getElementById("tabs");
    const old = document.getElementById("opGap");
    if (old) old.remove();
    document.body.style.paddingRight = "";
    if (!out || !bar || bar.hidden) return;
    const look = getComputedStyle(bar);
    const gap = document.createElement("div");
    gap.id = "opGap";
    gap.style.height = bar.offsetHeight + "px";
    gap.style.margin = look.marginTop + " 0 " + look.marginBottom;
    const scroll = innerWidth - document.documentElement.clientWidth;
    if (scroll > 0) document.body.style.paddingRight = scroll + "px";
    bar.parentNode.insertBefore(gap, bar);
  }

  function home(fromHistory, tab){
    const waiting = !!pending;
    giveUp();
    if (!showing){
      if (waiting && !fromHistory) history.pushState({ op: null }, "", tab ? "index.html?tab=" + tab : "index.html");
      if (tab) pickTab(tab);
      return;
    }
    const was = showing;
    showing = null;
    was.frame.inert = true;
    moveBar(() => { document.body.classList.remove("op-in"); leaveGap(false); });
    /* After the tab that was pressed has changed the list, so the lesson does
       not shrink towards a card on its way out. */
    setTimeout(() => {
      if (showing === was) return;
      window.pageGrow.shut(was.frame, cardOf(was), SHADE_Z, () => {
        if (showing !== was) was.frame.classList.remove("on");
        if (!showing && !pending) lookAgain();
      });
    }, 0);
    document.title = homeTitle;
    if (!fromHistory) history.pushState({ op: null }, "", tab ? "index.html?tab=" + tab : "index.html");
    if (tab) pickTab(tab);
    /* A lesson just finished may have moved to Past, so look again, quietly,
       once the lesson is back in its card: the list being drawn afresh under
       it took that card away. */
    function lookAgain(){
      try{
        const r = document.getElementById("refTab");
        window.hubOnePage.quiet = true;
        if (r && !r.hidden) r.click();
      }catch(e){}
      window.hubOnePage.quiet = false;
    }
  }
  function pickTab(tab){
    const id = { lessons:"tabLessons", results:"tabResults", homework:"tabHome", practice:"tabPractice" }[tab];
    const b = id && document.getElementById(id);
    if (b) b.click();
  }

  /* Sign-out has to take every lesson frame with it, or the next student
     at this computer could press Back into the last one's lesson. */
  function dropAll(){
    giveUp();
    leaveGap(false);
    if (showing){
      document.title = homeTitle;
      history.replaceState({ op: null }, "", "index.html");
    }
    frames.splice(0).forEach(f => f.frame.remove());
    showing = null;
    document.body.classList.remove("op-in");
  }

  const homeTitle = document.title;

  /* A lesson card, a result card or anything else that leads to a lesson.
     Guests (a cover lesson reached through Forgot password) keep the old
     way: their sign-in is a different thing and nothing here was tried
     against it. */
  document.addEventListener("click", (e) => {
    if (!on() || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank") return;
    const href = a.getAttribute("href");
    if (!/^lesson\.html\?id=/.test(href) || /[?&]guest=/.test(href)) return;
    e.preventDefault();
    open(href);
  });

  /* A tab pressed while a lesson is showing brings home back first; the
     tab's own handler then runs as it always has. */
  document.addEventListener("click", (e) => {
    if (!showing && !pending) return;
    const b = e.target.closest && e.target.closest("#tabs button");
    if (b && b.id !== "refTab") home(false);
  }, true);

  window.addEventListener("popstate", (e) => {
    if (!on()) return;
    const url = e.state && e.state.op;
    if (url) open(url, true); else home(true);
  });

  /* Called by the lesson page inside the frame, for its Home links. */
  window.hubOnePage = {
    home(href){
      let tab = null;
      try{ tab = new URL(href || "index.html", location.href).searchParams.get("tab"); }catch(e){}
      home(false, tab);
    },
    on
  };

  /* Wrap the sign-out tidy-up so it takes the frames too. forgetEverything
     is a global function declaration, so every caller reaches this one. */
  function wrapForget(){
    const f = window.forgetEverything;
    if (typeof f !== "function" || f.opWrapped) return;
    const w = function(){ dropAll(); return f.apply(this, arguments); };
    w.opWrapped = true;
    window.forgetEverything = w;
  }

  function start(){
    wrapForget();
    /* the tabs can arrive, or change width, with a lesson already up */
    const bar = document.getElementById("tabs");
    if (bar && "ResizeObserver" in window) new ResizeObserver(() => { if (showing) fitBar(showing); }).observe(bar);
    if (!on()) return;
    /* Arriving at index.html?lesson= (a refresh inside a lesson, or Back
       from somewhere else) opens that lesson again. */
    const id = new URLSearchParams(location.search).get("lesson");
    if (id && localStorage.getItem("hub_token")){
      const url = "lesson.html?id=" + encodeURIComponent(id);
      history.replaceState({ op: null }, "", "index.html");
      open(url);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
