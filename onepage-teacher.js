/* One page for teachers (trial). The console stays loaded, and the pages a
   teacher goes to from it open inside it rather than in its place. Off
   unless this browser has hub_onepage_teacher set, which only five presses
   on the version number in the Changelog pop-up does.

   Every way out of the console already goes through consoleNav.go
   (teacher.js), so that is the one place that asks whether to open in here.
   The pages go in a frame rather than being merged into admin.html: each is
   thousands of lines of script that owns its window, with names in common.

   The side menu stays where it is, except over marking and the builder,
   which need the width: there it is a drawer, behind the three lines in that
   page's own bar, and the logo beside them leads back to the console.

   There is one frame, and it is thrown away on leaving, so nothing is ever
   left open out of sight. Three things a page load used to do for free have
   to be done here:

     Unsaved work  leaving a page that holds any asks first
                   (teacherPageState in author.html and work.html)
     Fresh lists   once something has been saved in the frame, the console
                   reads its lists again on the way back (saved, refresh)
     Back          each opening is a step in the history, marked with tp, so
                   Back and a refresh both land where they should

   Classic script in the head: the console's own names (show, openModal, cat
   and so on) are read when they are used, never as this loads. */
(function(){
  "use strict";
  const KEY = "hub_onepage_teacher";
  /* Offline there is no side menu and no marking, so there is nothing to try. */
  const offline = () => !!(window.HUB && window.HUB.OFFLINE);
  const on = () => { try{ return !offline() && localStorage.getItem(KEY) === "1"; }catch(e){ return false; } };

  /* full: the page takes the whole width and the side menu folds away. */
  const PAGES = {
    "author.html":        { label:"Lesson builder", full:true },
    "work.html":          { label:"Marking",        full:true },
    "lessonpreview.html": { label:"Preview",        full:false },
    "studentview.html":   { label:"Student view",   full:false }
  };
  const pageOf = (url) => PAGES[String(url).split(/[?#]/)[0]] || null;
  let showing = null;         // { url, label, full, frame, layer }, or null for the console
  let savedSince = false;     // something was saved in the frame since the lists were read
  let consoleTitle = "";
  let managing = "";          // the lesson whose Manage was open on the way in

  function state(){
    let s = null;
    /* Still loading, so nobody has typed anything: the builder counts itself
       changed while it lays a lesson out. */
    if (!showing.layer.classList.contains("on")) return { unsaved:false, name:"" };
    try{ s = showing.frame.contentWindow.teacherPageState(); }catch(e){}
    return s || { unsaved:false, name:"" };
  }
  function focusFrame(){
    if (!showing) return false;
    try{ showing.frame.contentWindow.focus(); }catch(e){}
    return true;
  }
  function viewNow(){ return VIEWS.find(v => $(v) && !$(v).hidden) || ""; }
  function step(extra){
    const was = Object.assign({}, history.state || { view: viewNow() });
    delete was.tp; delete was.modal;
    try{ history.pushState(Object.assign(was, extra), "", location.pathname + location.search); }catch(e){}
  }

  /* ---------- putting a page up and taking it away ----------
     The console stays on screen while the page loads out of sight above it.
     The card or row that was pressed fills up meanwhile and then grows into
     the page (onepage-grow.js). Shown as it loaded, it was a blank sheet,
     then the page's own dots, then the page: the flash this trial exists to
     be rid of. */
  const SHADE_Z = 69;         // under the page (onepage-teacher.css)
  const WAIT_MS = 6000;       // then it is shown as it is, its own dots and all
  const TELL_MS = 150;        // a page quicker than this needs no fill
  /* Has this page finished drawing, the lesson in any frame of its own
     included? */
  const WAITING = ".loadscreen:not([hidden]), #loadPane:not([hidden]), .lpv-wait:not([hidden])";
  function drawn(frame, deep){
    try{
      const doc = frame.contentDocument, win = frame.contentWindow;
      if (!doc) return true;       // somebody else's page in a frame: not ours to wait for
      if (doc.readyState !== "complete" || doc.URL === "about:blank") return false;
      if (Array.from(doc.querySelectorAll(WAITING)).some(n => n.getClientRects().length)) return false;
      if (deep >= 3) return true;
      /* only the site's own pages shown inside this one: the work being
         marked (given its address without a src) and the previews */
      return Array.from(doc.querySelectorAll('#workFrame, iframe[src*="preview.html"], iframe[src*="lesson.html"], iframe[src*="index.html"]')).every(f =>
        !f.getClientRects().length || win.getComputedStyle(f).visibility === "hidden" || drawn(f, deep + 1));
    }catch(e){ return true; }
  }

  function put(url, fromHistory, card){
    const page = pageOf(url);
    const last = showing;
    if (!last) consoleTitle = document.title;
    const layer = el("div","tp-layer" + (page.full ? " full" : ""));
    const frame = document.createElement("iframe");
    frame.className = "tp-frame";
    frame.title = page.label;
    frame.setAttribute("allow", "fullscreen");
    const entry = showing = { url: url, label: page.label, full: page.full, frame: frame, layer: layer, last: last,
      /* the card this page goes back to: one opened from another page goes
         back to the card that one came from */
      card: last ? last.card : card || null };
    layer.appendChild(frame);
    document.body.appendChild(layer);
    frame.src = url;
    document.body.classList.add("tp-wait");
    const began = Date.now();
    entry.timer = setInterval(() => {
      const waited = Date.now() - began;
      if (waited > TELL_MS && !entry.line && !entry.fill){
        entry.fill = last ? null : window.pageGrow.fill(entry.card);
        if (!entry.fill) entry.line = loadingLine();
      }
      if (!drawn(frame, 0) && waited < WAIT_MS) return;
      clearInterval(entry.timer);
      if (entry.fill) entry.fill.finish();
      entry.timer = window.pageGrow.ready(layer, () => reveal(entry));
    }, 50);
    if (!fromHistory) step({ tp: url });
  }
  function loadingLine(){
    const line = el("div","tp-line");
    line.setAttribute("role", "status");
    line.appendChild(el("span","sr-only","Loading"));
    const run = el("i","");
    line.appendChild(run);
    document.body.appendChild(line);
    try{
      run.animate([{ transform:"translateX(-100%)" }, { transform:"translateX(350%)" }],
                  { duration: 1100, iterations: Infinity, easing: "ease-in-out" });
    }catch(e){}
    return line;
  }
  function stopWaiting(entry){
    clearInterval(entry.timer);
    if (entry.line) entry.line.remove();
    if (entry.fill) entry.fill.drop();
    document.body.classList.remove("tp-wait");
  }
  function reveal(entry){
    stopWaiting(entry);
    if (showing !== entry) return;
    entry.layer.classList.add("on");
    document.body.classList.toggle("tp-full", entry.full);
    window.pageGrow.open(entry.layer, entry.last ? null : entry.card, SHADE_Z, () => {
      if (entry.last){ entry.last.layer.remove(); entry.last = null; }
      /* only now is the console out of sight behind it */
      if (showing === entry) document.body.classList.add("tp-in");
    });
    /* Each page names itself, and may again as another version is picked. */
    try{
      const doc = entry.frame.contentDocument;
      const copy = () => { if (showing === entry) document.title = doc.title || entry.label; };
      new MutationObserver(copy).observe(doc.head, { subtree:true, childList:true, characterData:true });
      copy();
    }catch(e){}
    focusFrame();
  }
  function takeAway(){
    const entry = showing;
    if (!entry) return;
    showing = null;
    stopWaiting(entry);
    if (window.consoleMenu) window.consoleMenu.close();
    document.body.classList.remove("tp-in", "tp-full");
    document.title = consoleTitle;
    [entry.last, entry].forEach(x => {
      if (!x) return;
      if (!x.layer.classList.contains("on")){ x.layer.remove(); return; }
      x.layer.classList.add("going");
      window.pageGrow.shut(x.layer, x.card, SHADE_Z, () => x.layer.remove());
    });
  }

  /* Everything that leaves a page comes through here. */
  function leaving(then){
    if (!showing || !state().unsaved){ then(); return; }
    if (window.consoleMenu) window.consoleMenu.close();
    openModal(box => {
      box.appendChild(el("h2","","That is not saved yet"));
      box.appendChild(el("p","modal-text", "“" + (state().name || showing.label) +
        "” has changes that have not been saved. Stay to save them, or leave and lose them."));
      const stay = el("button","btn-primary modal-cta","Stay here");
      stay.addEventListener("click", async () => { await closeModal(); focusFrame(); });
      const lose = el("button","btn-ghost modal-stay","Leave and lose the changes");
      lose.addEventListener("click", async () => { await closeModal(); then(); });
      box.appendChild(stay); box.appendChild(lose);
    });
  }

  async function go(url){
    if (showing && showing.url === url) return;
    const card = window.pageGrow.pressed();      // asked before anything else is pressed
    /* A pop-up has its own step in the history, and closing one is only over
       when that step has been stepped off. */
    const from = lastManaged();
    if (!$("tmodal").hidden) await closeModal();
    if (!showing) managing = from;
    leaving(() => put(url, false, card));
  }
  /* Back to whichever console screen the page was opened from. */
  function home(){
    leaving(() => {
      if (!showing) return;
      takeAway();
      step({});
      backToManage(refresh());
    });
  }
  /* On a narrow screen Manage is a pop-up, which closed as the page opened
     from it, so it is put back. On a wider one it is a panel that has stayed
     where it was, scroll and all: that is only drawn again when something
     was saved, since the lesson in it may be what changed. */
  async function backToManage(ready){
    const id = managing;
    managing = "";
    const saved = await ready;
    if (!id || showing || !$("tmodal").hidden) return;
    if (saved || $("manageView").hidden) manageLesson(id);
  }
  /* Only when something was saved: a look at a class's work and back again
     should find the console exactly as it was. */
  async function refresh(){
    if (!savedSince) return false;
    savedSince = false;
    window.dispatchEvent(new Event("hubsaved"));
    try{ workCache = { key:"", rows:[], t:0 }; }catch(e){}
    try{ await loadCatalogue(true); }catch(e){ return true; }
    if (showing || !$("tmodal").hidden) return true;
    const v = viewNow();
    if (v === "progressView") openProgressView(true);
    else if (v === "studentView" && window.studentProfile) window.studentProfile.reopen(window.studentProfile.username());
    else if (window.consoleUI) window.consoleUI.repaint();
    return true;
  }

  /* The side menu leads to the rest of the console. Caught before the item's
     own handler, which then shows its screen as it always does. The step
     added is an empty one, because show() fills an empty step in rather than
     adding another after it. Changelog and Settings are pop-ups and open over
     whatever is on screen. */
  document.addEventListener("click", (e) => {
    if (!showing || !e.target.closest) return;
    const item = e.target.closest("#rail .rail-item[data-go], #rail .rail-brand");
    if (!item || item.dataset.go === "log" || item.dataset.go === "settings") return;
    if (state().unsaved){
      e.preventDefault(); e.stopPropagation();
      leaving(() => { out(); item.click(); });
      return;
    }
    out();
  }, true);
  function out(){
    takeAway();
    managing = "";
    try{ history.pushState(null, "", location.pathname + location.search); }catch(err){}
    setTimeout(refresh, 0);
  }

  window.addEventListener("popstate", (e) => {
    if (!on()) return;
    /* a pop-up closing, which the console sees to */
    if (pendingBacks.length || !$("tmodal").hidden) return;
    const st = e.state;
    if (!st || !st.view) return;
    const next = st.tp && pageOf(st.tp) ? st.tp : "";
    if (showing && showing.url === next) return;
    if (showing && state().unsaved){
      /* Back has already happened by the time it is heard about. The page's
         own step goes back on, and is stepped off for good only if they
         choose to leave. */
      step({ tp: showing.url });
      /* Asked once the console's own Back handler has had its turn: that
         takes away whatever pop-up it finds, this one included. */
      setTimeout(() => leaving(() => {
        if (next){ put(next); return; }
        takeAway(); step({}); backToManage(refresh());
      }), 0);
      return;
    }
    if (next){ put(next, true); return; }
    if (showing){ takeAway(); backToManage(refresh()); }
  });

  /* ---------- the switch ---------- */
  let presses = [];
  document.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest(".changesnow")) return;
    const t = Date.now();
    presses = presses.filter(p => t - p < 3000).concat(t);
    if (presses.length < 5) return;
    presses = [];
    flip();
  });
  function flip(){
    const tell = (w, o) => window.hubUI.toast(w, o);
    if (offline()){ tell("The one page trial needs the server."); return; }
    const now = !on();
    if (!now && showing && state().unsaved){
      tell("Save “" + (state().name || showing.label) + "” first, then switch the trial off.", { kind:"error" });
      return;
    }
    try{ now ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); }catch(e){}
    if (!now) takeAway();
    tell(now ? "One page trial is on" : "One page trial is off");
  }

  /* ---------- a refresh with a page open ----------
     The step in the history outlives the refresh, so it says what was open.
     Waits for the console to be signed in and drawn, since the page opens
     over it and Back has to find it there. */
  function reopen(){
    const want = on() && history.state && history.state.tp;
    if (!want || !pageOf(want)) return;
    const timer = setInterval(() => {
      const v = window.consoleReady && window.consoleMenu ? viewNow() : "";
      if (!v || v === "keyView" || v === "whoView" || !$("loadScreen").hidden) return;
      clearInterval(timer);
      if (!showing && history.state && history.state.tp === want) put(want, true);
    }, 80);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", reopen);
  else reopen();

  window.teacherPage = {
    on: on,
    takes: (url) => on() && !!pageOf(url),
    open: go,
    home: home,
    menu: () => window.consoleMenu.open(),
    /* Is the side menu on screen beside the page, logo and name included? */
    beside: () => !!showing && !showing.full && matchMedia("(min-width:901px)").matches,
    saved: () => { if (showing) savedSince = true; },
    focusFrame: focusFrame
  };
})();
