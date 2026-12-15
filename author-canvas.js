/* The new builder layout: the lesson page large in the middle, a settings
   panel coming in from the right for whatever is clicked.

   It sits beside the old layout rather than replacing it, switched from the
   ⋯ menu and remembered per browser (hub_builder_ui), until the old one is
   retired. Nothing here changes what a lesson is: every edit lands in the
   same `lesson` object through the same fields the old editors write, so a
   lesson saved from either layout is the same lesson.

   The preview side is edit-mode.js, inside the lesson page. It reaches here
   through preview.html as hubPick, hubUnpick, hubEdit, hubEditDone and hubAdd.

   It works at every width; canvas.css has the narrow forms of the panel. */
(function(){
  const KEY = "hub_builder_ui";
  let want = false;
  try{ want = localStorage.getItem(KEY) === "canvas"; }catch(e){}
  const root = document.documentElement;
  /* At every width: below 1100px the compact builder's own bar (Options,
     Slides and Documents in the ⋯ menu) is kept, and canvas.css narrows the
     panel, or on a phone lays it over the preview. */
  const active = () => want;

  /* The lesson page in the preview reads this as it starts. sessionStorage
     is shared by the frames of this tab and by nothing else, so the old
     layout in another tab is never put into edit mode by this one. */
  function tellFrames(){
    try{
      if (active()) sessionStorage.setItem("hub_canvas", "1");
      else sessionStorage.removeItem("hub_canvas");
    }catch(e){}
    root.dataset.ui = active() ? "canvas" : "";
  }
  tellFrames();

  function switchLayout(){
    try{ localStorage.setItem(KEY, want ? "" : "canvas"); }catch(e){}
    /* A fresh start rather than swapping the page round in place: the
       preview has to load again in or out of edit mode anyway. */
    location.reload();
  }

  /* ---------- the panel ----------
     The old list is still drawn in full by render(). Here it is cut down to
     the one task that is open: everything that is not that card, or on the
     way up to it, is hidden. Working from whatever render() drew, rather
     than drawing a panel of its own, is what keeps every task's editor
     exactly the editor it has always been. */
  function openCard(list){
    return Array.from(list.querySelectorAll(".bcard")).find(c =>
      c.__block && c.__block.type !== "page" && c.__block.folded === false) || null;
  }
  function trimPanel(){
    if (!active()) return;
    const list = document.getElementById("list");
    if (!list) return;
    list.querySelectorAll(".cv-hide").forEach(x => x.classList.remove("cv-hide"));
    const c = pageMode ? null : openCard(list);
    root.classList.toggle("cv-open", !!c || pageMode);
    root.classList.toggle("cv-pagemode", pageMode);
    closeButton(list);
    if (pageMode){
      /* the page's own settings: everything that is not one of its tasks,
         less its title and subtitle, which are typed on the page */
      list.querySelectorAll(".bcard").forEach(x => x.classList.add("cv-hide"));
      return;
    }
    if (!c) return;
    /* A task's heading and instruction line are typed on the page above it. */
    if (BRIEF_KEYS[c.__block.type]){
      BRIEF_KEYS[c.__block.type].forEach(k => c.querySelectorAll(
        ':scope > .bbody > .bfield[data-key="' + k + '"], :scope > .bbody > .optrow > .optlink[data-key="' + k + '"]')
        .forEach(f => f.classList.add("cv-hide")));
      c.querySelectorAll(":scope > .bbody > .optrow").forEach(r => {
        if (!r.querySelector(".optlink:not(.cv-hide)")) r.classList.add("cv-hide");
      });
    }
    /* What a task has on the page is not offered again here, where a second
       copy could fall out of step with it. A line in its place says where it
       went, so a panel with little else left in it does not look broken. */
    const keys = ON_PAGE[c.__block.type];
    if (keys){
      /* a question with a code box in it is still written in the panel (see
         headField in edit-mode.js) */
      const codeInPrompt = /<pre[\s>]/i.test(c.__block.prompt || "");
      c.querySelectorAll(".bfield[data-key]").forEach(f => {
        const k = f.dataset.key;
        if (keys.indexOf(k) >= 0 && !(k === "prompt" && codeInPrompt)) f.classList.add("cv-hide");
      });
    }
    /* controls the page has as well: adding and taking away a question */
    if (c.__block.type === "quiz"){
      c.querySelectorAll(".qsub-head button").forEach(x => x.classList.add("cv-hide"));
      c.querySelectorAll(":scope > .bbody > button").forEach(x => { if (/question/i.test(x.textContent)) x.classList.add("cv-hide"); });
    }
    const said = NOTES[c.__block.type];
    if (said && !c.querySelector(".cv-note")){
      const body = c.querySelector(":scope > .bbody");
      if (body){
        const note = document.createElement("p");
        note.className = "hint cv-note";
        note.textContent = said;
        body.prepend(note);
      }
    }
    if (c.__block.type === "text") c.classList.add("cv-onpage");
    for (let at = c; at && at !== list; at = at.parentElement){
      Array.from(at.parentElement.children).forEach(sib => {
        if (sib !== at && !sib.classList.contains("cv-close")) sib.classList.add("cv-hide");
      });
    }
  }
  function closeButton(list){
    if (list.querySelector(":scope > .cv-close")) return;
    const x = document.createElement("button");
    x.type = "button";
    x.className = "cv-close";
    x.title = "Close (Esc)";
    x.setAttribute("aria-label", "Close the settings");
    x.textContent = "✕";
    x.addEventListener("click", closePanel);
    list.prepend(x);
  }

  /* Pages are gone between on the preview's progress bar, and the open
     page's title and subtitle are typed at the top of it. What else a page
     has (its lock, its switches, moving, copying and deleting it) is in the
     panel, which opens on the page when its title is clicked. */
  let pageMode = false;
  /* the heading and instruction fields each kind has on the page (see
     BRIEF in edit-mode.js) */
  const BRIEF_KEYS = {};
  ["pastelink","ide","web","scratch","extension","group","choice","image","photoshop","blender",
   "embed","video","pdfview","frame","link","notes","helper","mindmap","revise","board","poster",
   "pixels","boardgame","hangman","noughts","wordsearch","crossword","trace","logic","quest","swipe","storyboard","keywords","label",
   "hotspot","binary","binadd","table","password","caesar","quiz"]
    .forEach(t => { BRIEF_KEYS[t] = ["title", "heading", "task", "note"]; });
  BRIEF_KEYS.question = ["heading"];
  BRIEF_KEYS.boss = ["title"];
  /* which builder page a preview step is: previewStepOf, run backwards */
  function pageAtStep(step){
    for (let i = 0; i < lesson.blocks.length; i++){
      if (previewStepOf(i) <= step && step < previewStepOf(i + 1)) return lesson.blocks[i];
    }
    return null;
  }
  function followPage(step){
    const p = pageAtStep(step);
    if (!p || p.type !== "page" || p === openPageRef) return;
    /* not tellPreview: the preview is already on it */
    openPageRef = p;
    render();
  }
  function pagePanel(){
    if (!openPageRef) return;
    pageMode = true;
    render();
  }
  function addPageAtEnd(){
    if (typeof addPage === "function") addPage();
  }

  function closePanel(){
    pageMode = false;
    const page = typeof openPageRef !== "undefined" ? openPageRef : null;
    const fold = (arr) => (arr || []).forEach(b => {
      if (!b || b.type === "page") return;
      b.folded = true;
      if (b.blocks) fold(b.blocks);
      if (b.options) b.options.forEach(o => fold(o.blocks));
    });
    if (page) fold(page.blocks);
    render();
    const frame = document.getElementById("prev");
    try{ frame.contentWindow.postMessage({ hubUnpickDown: true }, location.origin); }catch(e){}
  }

  /* ---------- edits made on the page itself ---------- */
  const HEADING_IN_HEADING = ["text", "question", "frame", "link", "pastelink", "pdfview"];
  /* What each kind has on the page now, so the panel does not offer a
     second copy of it to fall out of step with. */
  const ON_PAGE = {
    mc: ["prompt", "options"], order: ["prompt", "items"],
    short: ["prompt"], blanks: ["prompt", "text"], pick: ["prompt"],
    quiz: ["quizq", "quizopts"], table: ["grid"], label: ["labelpic"], hotspot: ["hotspotpic"],
    ide: ["starter"], web: ["html", "css", "js"]
  };
  const NOTES = {
    text: "Type the heading and the paragraph on the page. Select words there to format them.",
    mc: "Write the question and the options on the page. The tick marks the right answer.",
    order: "Write the instruction and the items on the page, in the right order.",
    short: "Write the question on the page. The answers it accepts are set here.",
    blanks: "Write the instruction and the sentence on the page. Extra wrong words for the dropdowns are set here.",
    pick: "Write the question and the words on each card on the page. A card's picture is set here.",
    ide: "Type the starter code into the editor on the page. What they can do with it, the checklist and the hints are set here.",
    web: "Type each file's starting code into the editor on the page. Which files they have, and what they can do, are set here.",
    label: "Draw the boxes and type their words on the picture on the page. The picture itself is chosen here.",
    hotspot: "Place the right spot on the picture on the page. The picture itself is chosen here.",
    table: "Type into the table on the page. Click a cell there to make it an answer box, add a picture or change its row or column.",
    quiz: "Write the questions and their options on the page. Hints and the pass mark are set here."
  };
  function apply(edit){
    const b = compiledBlocks.get(edit.id);
    if (!b) return false;
    const v = edit.value;
    switch (edit.field){
      case "title":
        /* the field a task's heading is drawn from (the lesson page's
           brief.title for each kind) */
        if (HEADING_IN_HEADING.indexOf(b.type) >= 0) b.heading = v; else b.title = v;
        break;
      /* Fields the page edits under their own names. Lists come whole when a
         line is added, removed or moved, and one line at a time as it is
         typed in ("options.2"). */
      case "prompt": case "answer": case "text": case "rich":
      case "starter": case "html": case "css": case "js":
        b[edit.field] = v;
        break;
      case "brieftext":
        /* the line under a heading: a video, an embedded page or a quiz
           keeps it as its note, everything else as its task */
        b[["embed", "video", "quiz"].indexOf(b.type) >= 0 ? "note" : "task"] = v;
        break;
      case "spots":
        if (Array.isArray(v)) b.spots = JSON.parse(JSON.stringify(v));
        break;
      case "hotspot":
        if (v && typeof v === "object"){
          ["x", "y", "r", "w", "h", "rot", "ratio"].forEach(k => { if (typeof v[k] === "number") b[k] = v[k]; });
          if (v.ry) b.ry = v.ry; else delete b.ry;
          b.shape = v.shape === "rect" ? "rect" : "circle";
        }
        break;
      case "table":
        if (v && typeof v === "object"){
          ["head", "rows", "widths", "lines"].forEach(k => { if (Array.isArray(v[k])) b[k] = JSON.parse(JSON.stringify(v[k])); });
          b.sideHead = !!v.sideHead;
        }
        break;
      case "options": case "items": case "questions":
        if (Array.isArray(v)) b[edit.field] = v.slice();
        break;
      case "html":
        /* An older paragraph kept its heading inside its HTML, and the page
           took it out to draw it. Written back without it, the heading
           would be lost, so it moves to where newer ones keep it first. */
        if (b.type === "text" && b.heading === undefined){
          const was = document.createElement("div");
          was.innerHTML = b.html || "";
          const h = was.querySelector("h2");
          b.heading = h ? h.textContent : (b.title || "");
        }
        b.html = v;
        break;
      case "picWidth":
        b.size = "custom"; b.width = v;
        break;
      case "align":
        b.align = v === "left" ? "" : v;
        break;
      default: {
        const m = /^(options|items)\.(\d+)$/.exec(edit.field);
        if (!m || !Array.isArray(b[m[1]])) return false;
        b[m[1]][Number(m[2])] = v;
      }
    }
    /* Not schedulePreview: the page already shows this, and reloading it
       under the teacher's caret is the one thing typing on it cannot have.
       The next refresh, for any reason, compiles from `lesson` and so has it. */
    saveDraft();
    return true;
  }

  /* Where in the lesson a new task goes when a + on the page is pressed. */
  function addAt(spot){
    /* an empty page: its first task */
    if (spot.page){ if (openPageRef) openTaskPicker(openPageRef.blocks || (openPageRef.blocks = [])); return; }
    const ref = compiledBlocks.get(spot.after || spot.before);
    if (!ref) return;
    let hit = null;
    (function walk(arr, holder){
      (arr || []).forEach(b => {
        if (hit || !b) return;
        if (b === ref){ hit = { arr, holder }; return; }
        if (b.blocks) walk(b.blocks, b);
        if (b.options) b.options.forEach(o => walk(o.blocks, b));
      });
    })(lesson.blocks, null);
    if (!hit) return;
    const i = hit.arr.indexOf(ref) + (spot.after ? 1 : 0);
    const inside = hit.holder && hit.holder.type !== "page" ? hit.holder.type : undefined;
    openTaskPicker(hit.arr, inside, i);
  }

  window.addEventListener("message", (e) => {
    if (!active()) return;
    const frame = document.getElementById("prev");
    if (!frame || e.source !== frame.contentWindow || !e.data) return;
    const d = e.data;
    /* a task picked on the page leaves the page's own settings; the task's
       panel is opened by author-extras.js, which may already have drawn it */
    if (d.hubPick && pageMode){ pageMode = false; trimPanel(); }
    if (d.hubUnpick) closePanel();
    else if (d.hubEdit) apply(d.hubEdit);
    /* the panel catches up once the teacher is done with that text */
    else if (d.hubEditDone){
      if (root.classList.contains("cv-open")) render();
      /* a line added, taken away or moved changes the page, so it is drawn
         again; typing in a line never asks for this */
      if (d.hubEditDone.reload) schedulePreview();
    }
    else if (d.hubAdd) addAt(d.hubAdd);
    else if (d.hubPageShown !== undefined) followPage(Number(d.hubPageShown) || 0);
    else if (d.hubPagePick) pagePanel();
    else if (d.hubPageAdd) addPageAtEnd();
    else if (d.hubPageEdit && openPageRef){
      openPageRef[d.hubPageEdit.field === "task" ? "task" : "title"] = d.hubPageEdit.value;
      saveDraft();
    }
    /* hubPick is author-extras.js's, which opens the task; trimPanel follows */
  });

  function setUp(){
    tellFrames();
    const menu = document.getElementById("moreMenu");
    if (menu){
      const b = document.createElement("button");
      b.type = "button";
      b.id = "cvSwitch";
      b.textContent = want ? "Back to the old layout" : "Try the new layout";
      b.addEventListener("click", switchLayout);
      menu.appendChild(b);
    }
    if (!active()) return;
    const list = document.getElementById("list");
    if (list) new MutationObserver(trimPanel).observe(list, { childList: true });
    trimPanel();
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !root.classList.contains("cv-open")) return;
      if (document.querySelector(".modal-back:not([hidden])")) return;
      closePanel();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setUp);
  else setUp();
})();
