/* The lesson page as the new builder's canvas.

   Only inside the builder's preview, and only when the builder has said it is
   using the new layout (sessionStorage hub_canvas, which the preview's frames
   share with the builder's tab). The page is drawn by exactly the code a
   student gets; this file then makes parts of it editable where they sit and
   tells the builder what changed. It never redraws anything itself: a
   redraw would throw the caret away mid-word, so the builder writes the
   change into the lesson without reloading the preview, and only reloads it
   once the teacher has finished with that piece of text.

   Messages go to window.parent, which is preview.html, which passes them up. */
(function(){
  let on = false;
  try{ on = sessionStorage.getItem("hub_canvas") === "1"; }catch(e){}
  if (!on || window.parent === window || window.parent.parent === window.parent) return;
  if (new URLSearchParams(location.search).get("builder") === null) return;

  const up = (data) => {
    try{ window.parent.postMessage(data, location.origin === "null" ? "*" : location.origin); }catch(e){}
  };
  document.documentElement.classList.add("canvasedit");
  /* Kept in here rather than in style.css: a student's page never needs a
     line of it, and this file is only ever active inside the builder. */
  const css = document.createElement("style");
  css.textContent = `
    .canvasedit .pg-item{position:relative; border-radius:8px; outline:1px solid transparent;
      outline-offset:6px; transition:outline-color .12s; cursor:pointer}
    .canvasedit .pg-item:hover{outline-color:color-mix(in srgb, var(--amber, #DC8A3E) 45%, transparent)}
    .canvasedit .pg-item.cv-picked{outline:2px solid var(--amber, #DC8A3E)}
    .canvasedit .cv-text{cursor:text; border-radius:3px}
    .canvasedit .cv-text:focus{outline:1px dashed var(--muted, #888); outline-offset:3px}
    .canvasedit .pg-item:not(.cv-picked) > .cv-blank:empty:not(:focus){display:none}
    .canvasedit .ide-tag{display:none}
    .canvasedit #briefTitle, .canvasedit #briefText{min-width:6em; cursor:text}
    .canvasedit .cv-addpage{flex:none; width:24px; height:24px; margin-left:6px; border-radius:50%; border:1px dashed var(--muted, #888);
      background:var(--panel, #fff); color:var(--text, #222); font:600 14px/1 var(--body, sans-serif); cursor:pointer; padding:0}
    .canvasedit .cv-emptyadd{display:block; margin:48px auto; padding:14px 22px; border:1.5px dashed var(--line-2, #ccc);
      border-radius:var(--rad-md, 12px); background:var(--panel, #fff); color:var(--text, #222); font:600 15px/1.2 var(--body, sans-serif); cursor:pointer}
    .canvasedit .cv-emptyadd:hover{border-style:solid; border-color:var(--amber, #DC8A3E); color:var(--amber-dark, #a85f1c)}
    .canvasedit .cv-addpage:hover{border-style:solid; border-color:var(--amber, #DC8A3E)}
    .canvasedit .cv-text:empty::before{content:attr(data-cv-empty); color:var(--muted, #888); font-weight:400}
    .canvasedit .pg-item:not(:has(> .pg-h)) > section > .prose:empty::before{content:"Type here"; color:var(--muted, #888)}
    .canvasedit .rt.cv-rt{position:relative; border:none; background:none; box-shadow:none; border-radius:0; overflow:visible}
    .canvasedit .cv-rt .rt-box{min-height:1.6em; padding:0; background:none; cursor:text}
    .canvasedit .cv-rt .rt-box:focus{outline:1px dashed var(--muted, #888); outline-offset:3px; background:none}
    .canvasedit .cv-rt .rt-bar{position:absolute; bottom:100%; left:-8px; top:auto; z-index:30; margin-bottom:8px;
      width:max-content; max-width:calc(100vw - 24px); background:var(--panel, #fff); border:1px solid var(--line, #ccc);
      border-radius:6px; box-shadow:0 4px 14px rgba(0,0,0,.12)}
    .canvasedit .cv-rt.cv-below .rt-bar{bottom:auto; top:100%; margin:8px 0 0}
    .canvasedit .cv-head .rt-box{font:inherit; font-weight:800; margin:0 0 8px}
    .canvasedit .cv-head .rt-box p{margin:0}
    /* small, but drawn as the site draws its buttons: the soft line, the
       body font and amber on hover */
    .canvasedit .cv-tool{font:600 12px/1.2 var(--body, sans-serif); padding:4px 9px; min-height:0; min-width:0;
      border:1.5px solid var(--line-2, #ccc); border-radius:var(--rad-sm, 8px); background:var(--panel, #fff); color:var(--text, #222);
      cursor:pointer; box-shadow:none}
    .canvasedit .cv-tool:hover{border-color:var(--amber, #DC8A3E); color:var(--amber-dark, #a85f1c)}
    .canvasedit .cv-tools{display:inline-flex; gap:4px; margin-left:auto; padding-left:8px; opacity:0; transition:opacity .12s}
    .canvasedit .pg-item:hover .cv-tools, .canvasedit .pg-item.cv-picked .cv-tools{opacity:1}
    .canvasedit .cv-tick.on{background:var(--mint, #2e9b6a); border-color:var(--mint, #2e9b6a); color:#fff}
    .canvasedit .opt{display:flex; align-items:center}
    .canvasedit .opt.cv-right{box-shadow:inset 3px 0 0 var(--mint, #2e9b6a)}
    .canvasedit .cv-more{display:inline-block; margin:8px 0 0}
    .canvasedit .cv-hint{font-size:12px; color:var(--muted, #888); margin:6px 0 0}
    .canvasedit .cv-order .order-item{display:flex; align-items:center; gap:8px; cursor:default}
    .canvasedit .cv-order .txt{flex:1}
    .canvasedit .cv-num{color:var(--muted, #888); min-width:1.6em}
    .canvasedit .pg-item:not(.cv-picked) .cv-more{opacity:.0}
    .canvasedit .pg-item:hover .cv-more{opacity:1}
    .canvasedit .cv-quizq{border:1px solid var(--line, #ddd); border-radius:8px; padding:10px 12px; margin:0 0 10px}
    .canvasedit .cv-quizhead{display:flex; align-items:center; margin:0 0 4px}
    .canvasedit .cv-quiz .qtext{font-weight:700; margin:0 0 8px}
    .canvasedit .cv-quiz .opt{padding:6px 10px}
    .canvasedit .cv-quiz .opt > .cv-text{flex:1}
    .canvasedit .pick-card{position:relative}
    .canvasedit .pick-card .cv-tools{position:absolute; top:6px; right:6px}
    .canvasedit .pick-card.cv-right{box-shadow:0 0 0 2px var(--mint, #2e9b6a)}
    .canvasedit .cv-table .tt td, .canvasedit .cv-table .tt th{cursor:text; min-width:3.5rem; vertical-align:top}
    .canvasedit .cv-table .tt .cv-text{display:block; min-height:1.3em}
    .canvasedit .cv-table .tt td.tt-fill{background:none; padding:5px; vertical-align:middle}
    /* the scroller measured a fraction shorter than the table and cut its
       bottom edge off */
    .canvasedit .cv-table .tt-scroll{padding-bottom:2px}
    .canvasedit .cv-ttbox{display:block; border:1.5px dashed var(--muted, #999); border-radius:4px; padding:3px 6px}
    .canvasedit .cv-tt-on{outline:2px solid var(--amber, #DC8A3E); outline-offset:-2px}
    .canvasedit .cv-ttbar{display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:8px 0 0}
    .canvasedit .cv-ttbar .cv-more{margin:0}
    .canvasedit .cv-tool.on{background:color-mix(in srgb, var(--amber, #DC8A3E) 14%, var(--panel, #fff)); border-color:var(--amber, #DC8A3E); color:var(--amber-dark, #a85f1c)}
    .canvasedit .cv-ttpop{position:fixed; z-index:60; width:360px; max-height:calc(100vh - 16px); overflow:auto; max-width:calc(100vw - 16px);
      background:var(--panel, #fff); color:var(--text, #222); border:1px solid var(--line, #ccc);
      border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.14); padding:8px 10px; font-size:13px}
    .canvasedit .cv-ttrow{display:flex; flex-wrap:wrap; align-items:center; gap:4px; margin:0 0 5px}
    .canvasedit .cv-ttrow:last-child{margin:0}
    .canvasedit .cv-ttlab{width:84px; flex:none; font-size:11px; color:var(--muted, #888)}
    .canvasedit .cv-ttinput{flex:1; min-width:0; font:13px/1.2 var(--body, sans-serif); padding:4px 6px;
      border:1.5px solid var(--line-2, #ccc); border-radius:var(--rad-sm, 8px); background:var(--panel, #fff); color:var(--text, #222)}
    .canvasedit .cv-seg.on{background:color-mix(in srgb, var(--amber, #DC8A3E) 14%, var(--panel, #fff)); border-color:var(--amber, #DC8A3E); color:var(--amber-dark, #a85f1c)}
    .canvasedit .cv-danger{border-color:var(--red, #c0392b); color:var(--red, #c0392b)}
    .canvasedit .cv-labelpic, .canvasedit .cv-hotpic{cursor:crosshair; touch-action:none}
    .canvasedit .cv-lspot{position:absolute; box-sizing:border-box; border:2px solid var(--amber, #DC8A3E);
      background:rgba(255,255,255,.88); border-radius:4px; cursor:move; display:flex; align-items:center; justify-content:center}
    .canvasedit .cv-lspot.cv-ghost{border-style:dashed; background:rgba(255,255,255,.4)}
    .canvasedit .cv-lword{font-size:13px; color:#222; padding:0 4px; cursor:text; outline:none; min-width:2em; text-align:center}
    .canvasedit .cv-lspot .cv-x{position:absolute; top:-10px; right:-10px; padding:0 5px; font-size:11px; background:#fff; color:#222}
    .canvasedit .cv-grip.cv-corner{position:absolute; right:-6px; bottom:-6px; width:12px; height:12px; border-radius:2px;
      background:var(--amber, #DC8A3E); border:2px solid #fff; cursor:nwse-resize}
    .canvasedit .cv-ring{position:absolute; aspect-ratio:1; border:3px solid var(--amber, #DC8A3E); border-radius:50%;
      background:rgba(220,138,62,.18); cursor:move; box-sizing:border-box}
    .canvasedit .cv-ring[data-shape=rect]{border-radius:3px; aspect-ratio:auto}
    .canvasedit .cv-ring[data-shape=oval]{aspect-ratio:auto}
    .canvasedit .cv-ring .cv-corner{right:0; bottom:0}
    .canvasedit .hotspottask .hotspot-pin, .canvasedit .hotspottask .hotspot-check, .canvasedit .labeltask .label-side > .btn-primary{display:none}
    /* the picture is what is being worked on, so it gets the whole width and
       the words to drag wait underneath it */
    .canvasedit .labeltask .label-layout{display:flex; flex-direction:column; align-items:stretch}
    .canvasedit .labeltask .label-pic{max-width:none; width:100%}
    .canvasedit .cv-pic{position:relative; cursor:grab; touch-action:none}
    .canvasedit .cv-pic:active{cursor:grabbing}
    .canvasedit .cv-resize{position:absolute; right:-6px; bottom:-6px; width:14px; height:14px;
      background:var(--panel, #fff); border:2px solid var(--amber, #DC8A3E); border-radius:3px;
      cursor:nwse-resize; touch-action:none; opacity:0}
    .canvasedit .pg-item:hover .cv-resize, .canvasedit .pg-item.cv-picked .cv-resize{opacity:1}
    .canvasedit .pg-item[data-cv-where]::after{content:"Drop on the " attr(data-cv-where);
      position:absolute; top:-26px; left:50%; transform:translateX(-50%); font-size:12px;
      background:var(--text, #222); color:var(--panel, #fff); padding:2px 8px; border-radius:4px}
    .canvasedit .cv-add{display:block; width:28px; height:28px; margin:2px auto; padding:0;
      border:1px solid var(--line, #ccc); border-radius:50%; background:var(--panel, #fff);
      color:var(--muted, #888); font-size:18px; line-height:1; cursor:pointer; opacity:0;
      transition:opacity .12s}
    .canvasedit .cv-add:hover, .canvasedit .cv-add:focus-visible,
    .canvasedit .pg-item:hover + .cv-add{opacity:1; border-color:var(--amber, #DC8A3E); color:var(--amber, #DC8A3E)}
  `;
  document.head.appendChild(css);

  /* What the teacher types is the lesson's HTML, so what the page added to
     it for drawing comes off again: the address put on a picture kept by id,
     and the scroller put round a table. */
  function cleanHtml(holder){
    const copy = holder.cloneNode(true);
    copy.querySelectorAll("img[data-img]").forEach(img => img.removeAttribute("src"));
    /* tuneColours() mirrors a teacher's colours for dark mode as the page is
       drawn, keeping the colour they chose in data-colour-was. Taken as it
       stands, dark red would come back as the pale red shown on a dark page
       and be saved over the real one. */
    copy.querySelectorAll("[data-colour-was]").forEach(n => {
      n.style.color = n.dataset.colourWas;
      n.removeAttribute("data-colour-was");
    });
    copy.querySelectorAll(".rt-tscroll").forEach(box => {
      while (box.firstChild) box.parentNode.insertBefore(box.firstChild, box);
      box.remove();
    });
    copy.querySelectorAll("[contenteditable]").forEach(x => x.removeAttribute("contenteditable"));
    return copy.innerHTML;
  }

  function idOf(node){
    const item = node && node.closest && node.closest(".pg-item");
    return item && item.dataset.blockId || "";
  }

  let picked = "";
  function pick(id){
    if (id === picked) return;
    picked = id;
    document.querySelectorAll(".pg-item.cv-picked").forEach(x => x.classList.remove("cv-picked"));
    if (id){
      const item = Array.from(document.querySelectorAll(".pg-item")).find(x => x.dataset.blockId === id);
      if (item) item.classList.add("cv-picked");
    }
    up(id ? { hubPick: id } : { hubUnpick: true });
  }

  /* Text that can be typed into where it is. Each kind says which field of
     the task it is; the builder decides what that field is called on each
     kind of task. */
  function makeEditable(node, field){
    if (node.__cv) return;
    node.__cv = true;
    node.contentEditable = "true";
    node.spellcheck = true;
    node.classList.add("cv-text");
    node.dataset.cvField = field;
    if (field === "title") node.dataset.cvEmpty = "Add a heading";
    if (field === "brieftext") node.dataset.cvEmpty = "Add an instruction";
    let sent = false;
    node.addEventListener("input", () => {
      sent = true;
      const value = field === "html" ? cleanHtml(node) : node.innerText.replace(/\n+$/, "");
      up({ hubEdit: { id: idOf(node), field, value } });
    });
    node.addEventListener("blur", () => {
      if (sent) up({ hubEditDone: { id: idOf(node) } });
      sent = false;
    });
    /* A heading is one line, so Enter finishes it rather than adding one. */
    if (field === "title"){
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter"){ e.preventDefault(); node.blur(); }
      });
    }
  }

  /* A paragraph becomes the builder's own formatting box, put where the
     paragraph was and dressed as it: the same editor the panel used, so the
     bar has the same buttons and writes the same HTML, and there are not two
     editors to keep in step. Its bar shows only while the paragraph is being
     written in, floating above it rather than pushing the page down.

     A picture pasted in is uploaded by the builder, which is this frame's
     builder, two pages up (preview.html is between), and holds the sign-in; it is the same function the panel's
     box calls. */
  function makeRich(prose){
    if (prose.__cv) return;
    makeRichAt(prose, idOf(prose), "html", cleanHtml(prose), { boxClass: "prose", placeholder: "Type here" });
  }
  /* Any rich field drawn on the page: `node` is replaced by the editor,
     which starts from `html` (the lesson's own, never what the page drew
     from it) and sends `field` up as it changes. */
  function makeRichAt(node, id, field, html, o){
    if (node.__cv || typeof window.richText !== "function") return null;
    node.__cv = true;
    const top = window.parent.parent;
    const ed = window.richText(html || "", (out) => {
      remember(id, field, out);
      up({ hubEdit: { id, field, value: out } });
    }, {
      barOnFocus: true,
      rows: 1,
      lists: o.lists,
      upload: (top && typeof top.pasteUpload === "function") ? (f, cb) => top.pasteUpload(f, cb) : undefined,
      imageSrc: (imgId) => (typeof pictureSrc === "function") ? pictureSrc({ imgId }) : ""
    });
    ed.classList.add("cv-rt");
    if (o.wrapClass) ed.classList.add(o.wrapClass);
    const box = ed.querySelector(".rt-box");
    if (box){
      if (o.boxClass) box.classList.add(o.boxClass);
      box.dataset.placeholder = o.placeholder || "Type here";
    }
    node.replaceWith(ed);
    /* Above the paragraph unless that would put the bar behind the page's
       own top edge (the progress strip, or the top of the scrolling stage),
       in which case it hangs below instead. Measured each time it opens,
       since the paragraph moves as the page scrolls. */
    const place = () => {
      const bar = ed.querySelector(".rt-bar");
      if (!bar) return;
      let edge = 0;
      for (let n = ed.parentElement; n && n !== document.body; n = n.parentElement){
        const o = getComputedStyle(n).overflowY;
        if (o === "auto" || o === "scroll"){ edge = n.getBoundingClientRect().top; break; }
      }
      /* the lesson's title bar and its progress strip (#tracker) both sit
         over the top of the page */
      document.querySelectorAll("#tracker, header, .topbar").forEach(x => {
        const r = x.getBoundingClientRect();
        if (r.height && r.top < 200) edge = Math.max(edge, r.bottom);
      });
      ed.classList.toggle("cv-below", ed.getBoundingClientRect().top - bar.offsetHeight - 12 < edge);
    };
    ed.addEventListener("focusin", () => requestAnimationFrame(place));
    /* the panel catches up once the paragraph is left, not on every key */
    ed.addEventListener("focusout", (e) => {
      const to = e.relatedTarget;
      if (to && (ed.contains(to) || (to.closest && to.closest(".rt-palette, .rt-menu")))) return;
      up({ hubEditDone: { id } });
    });
    return ed;
  }

  /* ---------- what the lesson really says ----------
     The page shows a task the way a student sees it, which is not always
     what was written: a question is folded onto one line for its heading,
     a list is shuffled. So an editor starts from the lesson itself, the
     copy the preview was drawn from (hub_preview), with anything typed
     here since laid over it, because typing on the page does not reload
     the preview and that copy is not written again until it does. */
  const typed = {};
  function remember(id, field, value){ (typed[id] = typed[id] || {})[field] = value; }
  let cache = null;
  function lessonBlocks(){
    if (cache) return cache;
    cache = new Map();
    let data = null;
    try{ data = JSON.parse(localStorage.getItem("hub_preview") || "null"); }catch(e){}
    (function walk(arr){
      (arr || []).forEach(b => {
        if (!b) return;
        if (b.id) cache.set(b.id, b);
        if (b.blocks) walk(b.blocks);
        if (b.options && b.type === "choice") b.options.forEach(o => walk(o.blocks));
      });
    })(data && data.blocks);
    return cache;
  }
  function blockOf(id){
    const b = lessonBlocks().get(id);
    if (!b) return null;
    return Object.assign(JSON.parse(JSON.stringify(b)), typed[id] || {});
  }

  /* Which field a task's heading on the page is. A question-like task puts
     its question there; most others their own title. A prompt holding a code
     box is left to the panel: the page draws the code apart from the words,
     and writing back only the words would lose it. */
  const PROMPT_HEAD = ["mc", "short", "order", "blanks", "pick"];
  function headField(b){
    if (!b) return "";
    if (PROMPT_HEAD.indexOf(b.type) >= 0) return /<pre[\s>]/i.test(b.prompt || "") ? "" : "prompt";
    return "title";
  }

  /* A small control drawn on the page for the teacher, never for a class. */
  function tool(cls, text, title, run){
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cv-tool " + cls;
    b.textContent = text;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("mousedown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); run(); });
    return b;
  }
  /* A change to a list redraws the page, as a new option or a removed one
     changes what is on it; typing in a line does not. */
  function sendList(id, field, list, extra){
    remember(id, field, list);
    up({ hubEdit: { id, field, value: list } });
    if (extra) Object.keys(extra).forEach(k => { remember(id, k, extra[k]); up({ hubEdit: { id, field: k, value: extra[k] } }); });
    up({ hubEditDone: { id, reload: true } });
  }

  /* One line of a list typed into where it sits. Enter is a new line inside
     it, as everywhere else on the page; the words are kept as HTML because
     an option can hold a picture as well. */
  function lineEditable(node, id, field, list, k){
    node.contentEditable = "true";
    node.classList.add("cv-text");
    node.dataset.cvEmpty = "Type here";
    node.addEventListener("click", (e) => e.preventDefault());   // not the radio behind it
    node.addEventListener("input", () => {
      list[k] = cleanHtml(node);
      remember(id, field, list);
      up({ hubEdit: { id, field: field + "." + k, value: list[k] } });
    });
    node.addEventListener("blur", () => up({ hubEditDone: { id } }));
  }

  /* Multiple choice: the options are typed into, the tick marks the right
     one, and options are added and taken away here. */
  function decorateMC(item, b){
    const opts = item.querySelector(".opts");
    if (!opts || opts.__cv) return;
    opts.__cv = true;
    const list = (b.options || []).slice();
    const right = Number(b.answer);
    Array.from(opts.querySelectorAll(":scope > .opt")).forEach((lab, k) => {
      lab.classList.toggle("cv-right", k === right);
      const words = lab.querySelector(":scope > span");
      if (words) lineEditable(words, b.id, "options", list, k);
      const tools = document.createElement("span");
      tools.className = "cv-tools";
      tools.appendChild(tool("cv-tick" + (k === right ? " on" : ""), "✓",
        k === right ? "The right answer" : "Make this the right answer",
        () => sendList(b.id, "options", list, { answer: k })));
      tools.appendChild(tool("cv-del", "✕", "Remove this option", () => {
        list.splice(k, 1);
        /* the right answer keeps pointing at the same option */
        let ans = right;
        if (k < right) ans = right - 1;
        else if (k === right) ans = 0;
        sendList(b.id, "options", list, { answer: Math.max(0, Math.min(ans, list.length - 1)) });
      }));
      lab.appendChild(tools);
    });
    opts.after(tool("cv-more", "+ Add an option", "Add an option", () => {
      /* with words in it: an empty option is left out of the compiled
         lesson, so it would never reach the page to be typed into */
      list.push("Option " + (list.length + 1));
      sendList(b.id, "options", list);
    }));
  }

  /* Put in order: a student gets the list shuffled, but it is written in
     the right order, so that is how it is shown to edit. */
  function decorateOrder(item, b){
    const holder = item.querySelector(".order-list");
    if (!holder || holder.__cv) return;
    holder.__cv = true;
    const list = (b.items || []).slice();
    holder.innerHTML = "";
    holder.classList.add("cv-order");
    list.forEach((text, k) => {
      const row = document.createElement("div");
      row.className = "order-item";
      const num = document.createElement("span");
      num.className = "cv-num";
      num.textContent = (k + 1) + ".";
      row.appendChild(num);
      const words = document.createElement("span");
      words.className = "txt";
      words.innerHTML = text;
      lineEditable(words, b.id, "items", list, k);
      row.appendChild(words);
      const tools = document.createElement("span");
      tools.className = "cv-tools";
      if (k > 0) tools.appendChild(tool("cv-up", "↑", "Move up", () => {
        [list[k - 1], list[k]] = [list[k], list[k - 1]]; sendList(b.id, "items", list);
      }));
      if (k < list.length - 1) tools.appendChild(tool("cv-down", "↓", "Move down", () => {
        [list[k + 1], list[k]] = [list[k], list[k + 1]]; sendList(b.id, "items", list);
      }));
      tools.appendChild(tool("cv-del", "✕", "Remove this item", () => {
        list.splice(k, 1); sendList(b.id, "items", list);
      }));
      row.appendChild(tools);
      holder.appendChild(row);
    });
    const note = document.createElement("p");
    note.className = "cv-hint";
    note.textContent = "Written in the right order. Students see it shuffled.";
    holder.after(note);
    note.after(tool("cv-more", "+ Add an item", "Add an item", () => {
      list.push("Item " + (list.length + 1)); sendList(b.id, "items", list);
    }));
  }

  /* Pick one: each card's words are typed on the card; its picture and
     the words a screen reader says for it stay in the panel, where the
     picture is uploaded. Cards are added and taken away here. */
  function decoratePick(item, b){
    const grid = item.querySelector(".pick-grid");
    if (!grid || grid.__cv) return;
    grid.__cv = true;
    const list = JSON.parse(JSON.stringify(b.options || []));
    const right = Number(b.answer);
    Array.from(grid.querySelectorAll(":scope > .pick-card")).forEach((card, k) => {
      card.classList.toggle("cv-right", k === right);
      const foot = card.querySelector(".pick-foot");
      let words = card.querySelector(".pick-words");
      if (!words && foot){
        words = document.createElement("span");
        words.className = "pick-words";
        foot.appendChild(words);
      }
      if (words){
        words.contentEditable = "true";
        words.classList.add("cv-text");
        words.dataset.cvEmpty = "Words on the card";
        words.addEventListener("click", (e) => e.preventDefault());
        words.addEventListener("input", () => {
          list[k] = Object.assign({}, list[k], { text: words.innerText.replace(/\n+$/, "") });
          remember(b.id, "options", list);
          up({ hubEdit: { id: b.id, field: "options", value: list } });
        });
        words.addEventListener("blur", () => up({ hubEditDone: { id: b.id } }));
      }
      const tools = document.createElement("span");
      tools.className = "cv-tools";
      tools.appendChild(tool("cv-tick" + (k === right ? " on" : ""), "✓",
        k === right ? "The right answer" : "Make this the right answer",
        () => sendList(b.id, "options", list, { answer: k })));
      tools.appendChild(tool("cv-del", "✕", "Remove this card", () => {
        list.splice(k, 1);
        let ans = right;
        if (k < right) ans = right - 1; else if (k === right) ans = 0;
        sendList(b.id, "options", list, { answer: Math.max(0, Math.min(ans, list.length - 1)) });
      }));
      card.appendChild(tools);
    });
    grid.after(tool("cv-more", "+ Add a card", "Add a card", () => {
      list.push({ text: "Card " + (list.length + 1) });
      sendList(b.id, "options", list);
    }));
  }

  /* Fill the gaps: the sentence is written on the page in the formatting
     box, answers in double brackets, exactly as the panel had it. What is
     saved keeps every answer inside [[ ]] as plain words, never HTML: the
     marking reads them out of the brackets and compares them as typed (the
     long note on EDITORS.blanks in author-editors.js has why). */
  function decorateBlanks(item, b){
    const box = item.querySelector(".blanks");
    /* Once per task, marked on the task. The editor that replaces the
       sentence keeps the blanks class for its look, so a mark on the box
       let every pass find it as a new sentence and wrap it again, without
       end: it took the tab down. */
    if (!box || item.__cvBlanks) return;
    item.__cvBlanks = true;
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const raw = String(b.text || "");
    const shown = b.rich
      ? raw.replace(/\[\[(.*?)\]\]/g, (_, g) => "[[" + esc(g) + "]]")
      : esc(raw).replace(/\r?\n/g, "<br>");
    const ed = makeRichAt(box, b.id, "__blanks", shown, { boxClass: "blanks", placeholder: "The [[cat]] sat on the [[mat]]." });
    if (!ed) return;
    /* makeRichAt sends the HTML as it is; a sentence needs its brackets
       flattened first, so this box sends its own */
    const area = ed.querySelector(".rt-box");
    area.addEventListener("input", () => {
      const holder = document.createElement("div");
      const text = cleanHtml(area).replace(/\[\[([\s\S]*?)\]\]/g, (_, g) => {
        holder.innerHTML = g.replace(/<br\s*\/?>/gi, " ");
        return "[[" + holder.textContent.replace(/\s+/g, " ").trim() + "]]";
      });
      remember(b.id, "text", text);
      up({ hubEdit: { id: b.id, field: "text", value: text } });
      up({ hubEdit: { id: b.id, field: "rich", value: true } });
    });
    const note = document.createElement("p");
    note.className = "cv-hint";
    note.textContent = "Put each answer in double brackets: [[like this]]. Students get a dropdown there.";
    ed.after(note);
  }

  /* A quiz shows a student one question at a time. To write it, every
     question is laid out at once: its words in a formatting box, its
     options with a tick for each right one (a question can have more than
     one), and questions added and taken away. Hints and the pass mark stay
     in the panel. */
  function decorateQuiz(item, b){
    const section = item.querySelector(":scope > section");
    if (!section || section.__cv) return;
    section.__cv = true;
    const qs = JSON.parse(JSON.stringify(b.questions || []));
    const send = (reload) => {
      remember(b.id, "questions", qs);
      up({ hubEdit: { id: b.id, field: "questions", value: qs } });
      if (reload) up({ hubEditDone: { id: b.id, reload: true } });
    };
    const rights = (q) => Array.isArray(q.answers) ? q.answers.slice()
      : (q.answer === undefined || q.answer === null ? [] : [Number(q.answer)]);
    section.innerHTML = "";
    section.classList.add("cv-quiz");
    qs.forEach((q, qi) => {
      const card = document.createElement("div");
      card.className = "cv-quizq";
      const top = document.createElement("div");
      top.className = "cv-quizhead";
      const num = document.createElement("span");
      num.className = "cv-num";
      num.textContent = "Question " + (qi + 1);
      top.appendChild(num);
      const qtools = document.createElement("span");
      qtools.className = "cv-tools";
      qtools.appendChild(tool("cv-del", "✕", "Remove this question", () => { qs.splice(qi, 1); send(true); }));
      top.appendChild(qtools);
      card.appendChild(top);

      const ask = document.createElement("div");
      card.appendChild(ask);
      section.appendChild(card);
      const ed = makeRichAt(ask, b.id, "__quiz", q.q || "", { boxClass: "qtext", lists: false, placeholder: "Type the question" });
      if (ed){
        ed.querySelector(".rt-box").addEventListener("input", (e) => {
          q.q = cleanHtml(e.currentTarget);
          send(false);
        });
      }

      const opts = document.createElement("div");
      opts.className = "opts";
      const right = rights(q);
      (q.options || []).forEach((text, k) => {
        const row = document.createElement("div");
        row.className = "opt" + (right.indexOf(k) >= 0 ? " cv-right" : "");
        const words = document.createElement("span");
        words.innerHTML = text;
        words.contentEditable = "true";
        words.classList.add("cv-text");
        words.dataset.cvEmpty = "Type an option";
        words.addEventListener("input", () => { q.options[k] = cleanHtml(words); send(false); });
        words.addEventListener("blur", () => up({ hubEditDone: { id: b.id } }));
        row.appendChild(words);
        const tools = document.createElement("span");
        tools.className = "cv-tools";
        const on = right.indexOf(k) >= 0;
        tools.appendChild(tool("cv-tick" + (on ? " on" : ""), "✓",
          on ? "A right answer: press to unmark it" : "Mark as a right answer", () => {
            let now = rights(q);
            /* never none: like the panel, the last right answer stays */
            if (on && now.length <= 1) return;
            now = on ? now.filter(x => x !== k) : now.concat(k).sort((x, y) => x - y);
            q.answers = now; delete q.answer;
            send(true);
          }));
        tools.appendChild(tool("cv-del", "✕", "Remove this option", () => {
          q.options.splice(k, 1);
          q.answers = rights(q).filter(x => x !== k).map(x => x > k ? x - 1 : x);
          if (!q.answers.length) q.answers = [0];
          delete q.answer;
          send(true);
        }));
        row.appendChild(tools);
        opts.appendChild(row);
      });
      card.appendChild(opts);
      card.appendChild(tool("cv-more", "+ Add an option", "Add an option", () => {
        q.options = (q.options || []).concat("Option " + ((q.options || []).length + 1));
        send(true);
      }));
    });
    section.appendChild(tool("cv-more", "+ Add a question", "Add a question", () => {
      qs.push({ q: "", options: ["Option 1", "Option 2"], answers: [0] });
      send(true);
    }));
  }

  /* ---------- Table ----------
     Built on the page as the table itself: every cell is typed into where it
     sits, an answer box is drawn as a dashed box with its answer in it, and
     everything else about a cell is in a small pop-up that opens beside it
     when it is clicked. That pop-up holds only what applies to that one cell,
     where the old editor kept every setting for the table on show at once.

     A change of shape (a row or column added or taken away, a cell turned
     into a box) redraws the page, so the cell that was open is noted in
     sessionStorage and opened again on the new copy. */
  const TT_WIDTH_NAMES = [["", "Auto"], ["narrow", "Narrow"], ["medium", "Medium"], ["wide", "Wide"], ["wider", "Wider"]];
  let ttPop = null;
  function closeTtPop(){
    if (ttPop){ ttPop.remove(); ttPop = null; }
    document.querySelectorAll(".cv-tt-on").forEach(x => x.classList.remove("cv-tt-on"));
  }
  function decorateTable(item, b){
    const section = item.querySelector(":scope > section.tabletask");
    if (!section || section.__cv) return;
    section.__cv = true;
    const T = {
      head: Array.isArray(b.head) ? b.head.slice() : [],
      rows: JSON.parse(JSON.stringify(Array.isArray(b.rows) ? b.rows : [])),
      widths: Array.isArray(b.widths) ? b.widths.slice() : [],
      lines: Array.isArray(b.lines) ? b.lines.slice() : [],
      sideHead: !!b.sideHead
    };
    const cols = () => Math.max(T.head.length, ...T.rows.map(r => (r || []).length), 1);
    /* every row as wide as the widest, so a column added is a column */
    function square(){
      const n = cols();
      while (T.head.length < n) T.head.push("");
      T.rows = T.rows.map(r => {
        r = (Array.isArray(r) ? r : []).map(c => (c && typeof c === "object") ? c : { t: String(c == null ? "" : c) });
        while (r.length < n) r.push({ t: "" });
        return r;
      });
      while (T.widths.length < n) T.widths.push("");
      while (T.lines.length < T.rows.length) T.lines.push(1);
    }
    if (!T.rows.length) T.rows.push([]);
    square();
    const send = (reload, keep) => {
      const value = { head: T.head, rows: T.rows, widths: T.widths, lines: T.lines, sideHead: T.sideHead };
      remember(b.id, "table", value);
      up({ hubEdit: { id: b.id, field: "table", value: JSON.parse(JSON.stringify(value)) } });
      if (reload){
        try{
          if (keep) sessionStorage.setItem("cv_tt", JSON.stringify({ id: b.id, r: keep.r, c: keep.c }));
          else sessionStorage.removeItem("cv_tt");
        }catch(e){}
        up({ hubEditDone: { id: b.id, reload: true } });
      }
    };
    const addRow = (at) => { T.rows.splice(at, 0, Array.from({ length: cols() }, () => ({ t: "" }))); T.lines.splice(at, 0, 1); };
    const dropRow = (r) => { if (T.rows.length > 1){ T.rows.splice(r, 1); T.lines.splice(r, 1); } };
    const addCol = (at) => { T.head.splice(at, 0, ""); T.widths.splice(at, 0, ""); T.rows.forEach(row => row.splice(at, 0, { t: "" })); };
    const dropCol = (c) => { if (cols() > 1){ T.head.splice(c, 1); T.widths.splice(c, 1); T.rows.forEach(row => row.splice(c, 1)); } };

    /* A line of words typed into a cell. Plain words, as the table has
       always kept them: an answer is compared as typed. */
    function typeInto(node, placeholder, onText){
      node.contentEditable = "true";
      node.classList.add("cv-text");
      node.dataset.cvEmpty = placeholder;
      node.addEventListener("input", () => { onText(node.innerText.replace(/\n+$/, "")); send(false); });
      node.addEventListener("blur", () => up({ hubEditDone: { id: b.id } }));
    }

    section.innerHTML = "";
    section.classList.add("cv-table");
    const scroller = document.createElement("div");
    scroller.className = "tt-scroll";
    const table = document.createElement("table");
    table.className = "tt";
    const thead = document.createElement("thead");
    const htr = document.createElement("tr");
    T.head.forEach((h, c) => {
      const th = document.createElement("th");
      th.dataset.r = "-1"; th.dataset.c = String(c);
      const words = document.createElement("span");
      words.textContent = h || "";
      typeInto(words, "Heading", (t) => { T.head[c] = t; });
      th.appendChild(words);
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    T.rows.forEach((row, r) => {
      const tr = document.createElement("tr");
      row.forEach((cell, c) => {
        const side = T.sideHead && c === 0 && !cell.fill;
        const td = document.createElement(side ? "th" : "td");
        td.dataset.r = String(r); td.dataset.c = String(c);
        if (cell.imgId || cell.url){
          const img = document.createElement("img");
          img.className = "tt-pic";
          img.src = typeof pictureSrc === "function" ? pictureSrc(cell) : (cell.url || "");
          img.alt = "";
          td.appendChild(img);
        }
        const words = document.createElement("span");
        words.textContent = cell.t || "";
        if (cell.fill){
          td.classList.add("tt-fill");
          words.className = "cv-ttbox";
          typeInto(words, "Answer, or leave empty", (t) => { cell.t = t; });
        } else {
          typeInto(words, "", (t) => { cell.t = t; });
        }
        td.appendChild(words);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    scroller.appendChild(table);
    section.appendChild(scroller);

    const bar = document.createElement("div");
    bar.className = "cv-ttbar";
    bar.appendChild(tool("cv-more", "+ Row", "Add a row at the bottom", () => { addRow(T.rows.length); send(true); }));
    bar.appendChild(tool("cv-more", "+ Column", "Add a column on the right", () => { addCol(cols()); send(true); }));
    const sideBtn = tool("cv-more" + (T.sideHead ? " on" : ""), "First column is headings",
      "The first column names each row", () => { T.sideHead = !T.sideHead; send(true); });
    sideBtn.setAttribute("aria-pressed", T.sideHead ? "true" : "false");
    bar.appendChild(sideBtn);
    const note = document.createElement("span");
    note.className = "cv-hint";
    note.textContent = "Click a cell to make it an answer box, add a picture or change its row or column.";
    bar.appendChild(note);
    section.appendChild(bar);

    /* ---- the pop-up for one cell ---- */
    function openPop(cellEl){
      closeTtPop();
      const r = Number(cellEl.dataset.r), c = Number(cellEl.dataset.c);
      cellEl.classList.add("cv-tt-on");
      const pop = document.createElement("div");
      pop.className = "cv-ttpop";
      pop.addEventListener("mousedown", (e) => e.stopPropagation());
      const line = (label) => {
        const row = document.createElement("div");
        row.className = "cv-ttrow";
        if (label){ const l = document.createElement("span"); l.className = "cv-ttlab"; l.textContent = label; row.appendChild(l); }
        pop.appendChild(row);
        return row;
      };
      const keep = { r, c };
      if (r < 0){
        const h = document.createElement("p");
        h.className = "cv-hint";
        h.textContent = "Leave every heading empty for a table with no heading row.";
        pop.appendChild(h);
      } else {
        const cell = T.rows[r][c];
        const kind = line("This cell");
        const wordsBtn = tool("cv-seg" + (!cell.fill ? " on" : ""), "Words", "Words they read", () => {
          if (!cell.fill) return; cell.fill = false; delete cell.also; send(true, keep);
        });
        const boxBtn = tool("cv-seg" + (cell.fill ? " on" : ""), "Answer box", "A box they type into", () => {
          if (cell.fill) return; cell.fill = true; send(true, keep);
        });
        kind.appendChild(wordsBtn); kind.appendChild(boxBtn);
        if (cell.fill){
          const also = line("Also accept");
          const input = document.createElement("input");
          input.className = "cv-ttinput";
          input.placeholder = "Other right answers, with commas between";
          input.value = (cell.also || []).join(", ");
          input.addEventListener("input", () => {
            const list = input.value.split(",").map(x => x.trim()).filter(Boolean);
            if (list.length) cell.also = list; else delete cell.also;
            send(false);
          });
          also.appendChild(input);
        }
        const pic = line("Picture");
        if (cell.imgId || cell.url){
          pic.appendChild(tool("", "Remove picture", "Take the picture out of this cell", () => {
            delete cell.imgId; delete cell.url; send(true, keep);
          }));
        } else {
          const file = document.createElement("input");
          file.type = "file"; file.accept = "image/*"; file.hidden = true;
          const said = document.createElement("span");
          said.className = "cv-hint";
          file.addEventListener("change", () => {
            const f = file.files && file.files[0];
            const top = window.parent.parent;
            if (!f || !top || typeof top.uploadPicture !== "function") return;
            said.textContent = "Uploading…";
            /* the builder's own upload, which shrinks it and holds the sign-in */
            top.uploadPicture(f, "", (made, why) => {
              if (!made){ said.textContent = why || "That picture could not be saved."; return; }
              cell.imgId = made.id; delete cell.url;
              send(true, keep);
            });
          });
          pic.appendChild(file);
          pic.appendChild(tool("", "Add a picture", "Put a picture above this cell's words", () => file.click()));
          pic.appendChild(said);
        }
        const tall = line("Row height");
        const hs = document.createElement("select");
        hs.className = "cv-ttinput";
        [1, 2, 3, 4, 5, 6].forEach(n => {
          const o = document.createElement("option");
          o.value = String(n); o.textContent = n === 1 ? "One line" : n + " lines";
          hs.appendChild(o);
        });
        hs.value = String(Math.min(Math.max(parseInt(T.lines[r], 10) || 1, 1), 6));
        hs.addEventListener("change", () => { T.lines[r] = Number(hs.value); send(true, keep); });
        tall.appendChild(hs);
      }
      const wide = line("Column width");
      const ws = document.createElement("select");
      ws.className = "cv-ttinput";
      TT_WIDTH_NAMES.forEach(([v, name]) => {
        const o = document.createElement("option");
        o.value = v; o.textContent = name;
        ws.appendChild(o);
      });
      ws.value = T.widths[c] || "";
      ws.addEventListener("change", () => { T.widths[c] = ws.value; send(true, keep); });
      wide.appendChild(ws);

      const rowsLine = line("Rows");
      if (r >= 0) rowsLine.appendChild(tool("", "Add above", "Add a row above", () => { addRow(r); send(true, { r: r + 1, c }); }));
      rowsLine.appendChild(tool("", "Add below", "Add a row below", () => { addRow(r + 1); send(true, keep); }));
      if (r >= 0 && T.rows.length > 1) rowsLine.appendChild(tool("cv-danger", "Delete", "Delete this row", () => { dropRow(r); send(true); }));
      const colsLine = line("Columns");
      colsLine.appendChild(tool("", "Add left", "Add a column to the left", () => { addCol(c); send(true, { r, c: c + 1 }); }));
      colsLine.appendChild(tool("", "Add right", "Add a column to the right", () => { addCol(c + 1); send(true, keep); }));
      if (cols() > 1) colsLine.appendChild(tool("cv-danger", "Delete", "Delete this column", () => { dropCol(c); send(true); }));

      document.body.appendChild(pop);
      /* under the cell, or above it if the page has no room below; again on
         every scroll, so it stays with its cell rather than shutting when
         typing moves the page */
      pop.__place = () => {
        const at = cellEl.getBoundingClientRect();
        const ph = pop.offsetHeight, pw = pop.offsetWidth;
        const W = window.innerWidth, H = window.innerHeight - 70;   // above the bottom bar
        let top, left;
        if (at.bottom + 6 + ph <= H){ top = at.bottom + 6; left = at.left; }
        else if (at.top - 6 - ph >= 8){ top = at.top - 6 - ph; left = at.left; }
        /* A short preview has room neither above nor below, and clamped
           into the window it sat on top of the very cell it was for. Beside
           the cell instead, on whichever side has the room. */
        else {
          top = Math.max(8, Math.min(at.top, H - ph));
          left = (W - at.right - 8 >= pw) ? at.right + 8 : Math.max(8, at.left - 8 - pw);
        }
        pop.style.top = top + "px";
        pop.style.left = Math.max(8, Math.min(left, W - pw - 8)) + "px";
      };
      pop.__place();
      ttPop = pop;
    }
    table.addEventListener("focusin", (e) => {
      const cellEl = e.target.closest && e.target.closest("td, th");
      if (cellEl && (!ttPop || !cellEl.classList.contains("cv-tt-on"))) openPop(cellEl);
    });
    table.addEventListener("click", (e) => {
      const cellEl = e.target.closest && e.target.closest("td, th");
      if (!cellEl) return;
      if (!cellEl.classList.contains("cv-tt-on")) openPop(cellEl);
      /* a click on the cell but not its words still puts the caret in them */
      const words = cellEl.querySelector(".cv-text");
      if (words && e.target !== words && !words.contains(e.target)) words.focus();
    });
    /* the cell that was open before a redraw opens again on the new copy */
    try{
      const was = JSON.parse(sessionStorage.getItem("cv_tt") || "null");
      if (was && was.id === b.id){
        sessionStorage.removeItem("cv_tt");
        const again = table.querySelector('[data-r="' + was.r + '"][data-c="' + was.c + '"]');
        if (again) setTimeout(() => { again.scrollIntoView({ block: "center" }); openPop(again); }, 60);
      }
    }catch(e){}
  }
  document.addEventListener("mousedown", (e) => {
    if (ttPop && !(e.target.closest && e.target.closest(".cv-ttpop, .cv-table"))) closeTtPop();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTtPop(); }, true);
  document.addEventListener("scroll", () => { if (ttPop && ttPop.__place) ttPop.__place(); }, true);
  /* and when the page narrows: clicking a cell opens the builder's panel,
     which shrinks the preview, and the cell moves out from under it */
  window.addEventListener("resize", () => { if (ttPop && ttPop.__place) ttPop.__place(); });

  /* ---------- Code ----------
     The starter program is typed into the editor the class will see, with
     its colours, indents and line numbers, rather than into a plain box in
     the panel. What is typed is the starter, so it is sent as the starter;
     a web task sends whichever file's tab is open. Code carried in from an
     earlier task (startFrom) is not the teacher's to type, so that is left
     alone, and a read-only example is made writable here only. */
  const WEB_FIELD = { "index.html": "html", "style.css": "css", "script.js": "js" };
  function decorateCode(item, b){
    const sec = item.querySelector("section.ide");
    if (!sec || sec.__cv) return;
    const ta = sec.querySelector("textarea");
    if (!ta) return;
    sec.__cv = true;
    if (b.type === "ide" && b.startFrom) return;
    ta.readOnly = false;
    sec.classList.add("cv-code");
    ta.addEventListener("input", () => {
      let field = "starter";
      if (b.type === "web"){
        const tab = sec.querySelector(".web-file.on");
        field = tab && WEB_FIELD[tab.dataset.file];
        if (!field) return;   // a file a student added is not a starter
      }
      remember(b.id, field, ta.value);
      up({ hubEdit: { id: b.id, field: field, value: ta.value } });
    });
    ta.addEventListener("focus", () => pick(b.id));
    ta.addEventListener("blur", () => up({ hubEditDone: { id: b.id } }));
    const hint = document.createElement("p");
    hint.className = "cv-hint";
    hint.textContent = b.type === "web"
      ? "Type the starting code for each file here. Running it works as it will for the class."
      : "Type the starter code here. Running it works as it will for the class.";
    sec.after(hint);
  }

  /* ---------- Shapes on a picture ----------
     Label a picture and Click the right spot are both set by placing things
     on the picture, so they are placed on the picture here, where it is the
     size the class sees. Everything is kept in per cent of the picture, as
     the task always has, so nothing depends on how wide the preview is.

     drag(el, onMove, onDone) runs a pointer drag and hands back how far it
     has gone, as a share of the picture. */
  const clampPct = (n) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
  function dragOn(holder, handle, onMove, onDone){
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      handle.setPointerCapture(e.pointerId);
      const r = holder.getBoundingClientRect();
      const x0 = e.clientX, y0 = e.clientY;
      let moved = false;
      const move = (ev) => {
        moved = true;
        onMove((ev.clientX - x0) / r.width * 100, (ev.clientY - y0) / r.height * 100);
      };
      const done = () => {
        handle.removeEventListener("pointermove", move);
        onDone(moved);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", done, { once: true });
      handle.addEventListener("pointercancel", done, { once: true });
    });
  }
  function grip(cls, title){
    const g = document.createElement("span");
    g.className = "cv-grip " + cls;
    g.title = title;
    return g;
  }

  /* ---------- Label a picture ----------
     Each box is drawn where it sits, with its word typed inside it. Drag a
     box to move it, its corner to size it, ✕ to take it away, and drag
     across an empty part of the picture to draw a new one. */
  function decorateLabel(item, b){
    if (b.layout === "list") return;
    const holder = item.querySelector(".labeltask .label-pic");
    if (!holder || holder.__cv) return;
    holder.__cv = true;
    holder.classList.add("cv-labelpic");
    const spots = JSON.parse(JSON.stringify(Array.isArray(b.spots) ? b.spots : []));
    const send = (reload) => {
      remember(b.id, "spots", spots);
      up({ hubEdit: { id: b.id, field: "spots", value: JSON.parse(JSON.stringify(spots)) } });
      up({ hubEditDone: { id: b.id, reload: !!reload } });
    };
    holder.querySelectorAll(".label-spot").forEach(x => x.remove());
    const place = (box, sp) => {
      box.style.left = sp.x + "%"; box.style.top = sp.y + "%";
      box.style.width = sp.w + "%"; box.style.height = sp.h + "%";
    };
    function draw(sp, i){
      const box = document.createElement("div");
      box.className = "cv-lspot";
      place(box, sp);
      const words = document.createElement("span");
      words.className = "cv-lword";
      words.textContent = sp.answer || "";
      words.contentEditable = "true";
      words.dataset.cvEmpty = "Word";
      words.addEventListener("pointerdown", (e) => e.stopPropagation());
      words.addEventListener("keydown", (e) => { if (e.key === "Enter"){ e.preventDefault(); words.blur(); } });
      words.addEventListener("input", () => {
        sp.answer = words.textContent.trim();
        remember(b.id, "spots", spots);
        up({ hubEdit: { id: b.id, field: "spots", value: JSON.parse(JSON.stringify(spots)) } });
      });
      words.addEventListener("blur", () => up({ hubEditDone: { id: b.id } }));
      box.appendChild(words);
      const x = tool("cv-x", "✕", "Take this box away", () => { spots.splice(i, 1); send(true); });
      x.addEventListener("pointerdown", (e) => e.stopPropagation());
      box.appendChild(x);
      const corner = grip("cv-corner", "Drag to change its size");
      box.appendChild(corner);
      let start = null;
      dragOn(holder, box, (dx, dy) => {
        if (!start) start = { x: sp.x, y: sp.y };
        sp.x = clampPct(Math.min(start.x + dx, 100 - sp.w));
        sp.y = clampPct(Math.min(start.y + dy, 100 - sp.h));
        place(box, sp);
      }, (moved) => { start = null; if (moved) send(false); else words.focus(); });
      let size = null;
      dragOn(holder, corner, (dx, dy) => {
        if (!size) size = { w: sp.w, h: sp.h };
        sp.w = clampPct(Math.max(4, Math.min(size.w + dx, 100 - sp.x)));
        sp.h = clampPct(Math.max(3, Math.min(size.h + dy, 100 - sp.y)));
        place(box, sp);
      }, (moved) => { size = null; if (moved) send(false); });
      holder.appendChild(box);
    }
    spots.forEach(draw);

    /* drawing a new box across the empty picture */
    holder.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".cv-lspot")) return;
      e.preventDefault();
      pick(b.id);
      const r = holder.getBoundingClientRect();
      const ax = (e.clientX - r.left) / r.width * 100, ay = (e.clientY - r.top) / r.height * 100;
      const ghost = document.createElement("div");
      ghost.className = "cv-lspot cv-ghost";
      holder.appendChild(ghost);
      let sp = null;
      holder.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const bx = (ev.clientX - r.left) / r.width * 100, by = (ev.clientY - r.top) / r.height * 100;
        sp = { x: clampPct(Math.min(ax, bx)), y: clampPct(Math.min(ay, by)),
               w: clampPct(Math.abs(bx - ax)), h: clampPct(Math.abs(by - ay)) };
        place(ghost, sp);
      };
      const done = () => {
        holder.removeEventListener("pointermove", move);
        ghost.remove();
        /* a click, or a scrap too small to drop a word in, makes a box of a
           useful size where it was pressed */
        if (!sp || sp.w < 3 || sp.h < 2)
          sp = { x: clampPct(Math.min(ax, 82)), y: clampPct(Math.min(ay, 92)), w: 18, h: 8 };
        sp.answer = "Label " + (spots.length + 1);
        spots.push(sp);
        send(true);
      };
      holder.addEventListener("pointermove", move);
      holder.addEventListener("pointerup", done, { once: true });
      holder.addEventListener("pointercancel", done, { once: true });
    });
    const hint = document.createElement("p");
    hint.className = "cv-hint";
    hint.textContent = spots.length
      ? "Drag across the picture for another box. Type each box's word in it; the words to drag are made from them."
      : "Drag across the picture to draw a box, then type the word that goes in it.";
    holder.closest(".label-layout").after(hint);
  }

  /* ---------- Click the right spot ----------
     The right spot is drawn on the picture: drag it to move it, its corner
     to size it, or click anywhere on the picture to move it there. Circle or
     rectangle is a switch beneath. A turn or an oval set in the old editor
     is kept, and a circle sized here keeps its shape. */
  function decorateHotspot(item, b){
    const holder = item.querySelector(".hotspottask .hotspot-pic");
    if (!holder || holder.__cv) return;
    holder.__cv = true;
    holder.classList.add("cv-hotpic");
    const img = holder.querySelector("img");
    const H = { x: Number(b.x) || 50, y: Number(b.y) || 50, r: Number(b.r) || 8, ry: Number(b.ry) || 0,
                w: Number(b.w) || 16, h: Number(b.h) || 12, shape: b.shape === "rect" ? "rect" : "circle",
                rot: Number(b.rot) || 0, ratio: Number(b.ratio) || 0 };
    const ratio = () => H.ratio || (img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1);
    const send = (reload) => {
      if (!H.ratio && img && img.naturalWidth) H.ratio = img.naturalHeight / img.naturalWidth;
      remember(b.id, "hotspot", H);
      up({ hubEdit: { id: b.id, field: "hotspot", value: Object.assign({}, H) } });
      up({ hubEditDone: { id: b.id, reload: !!reload } });
    };
    const ring = document.createElement("div");
    ring.className = "cv-ring";
    const corner = grip("cv-corner", "Drag to change its size");
    ring.appendChild(corner);
    holder.appendChild(ring);
    const paint = () => window.hotspotRing(ring, Object.assign({}, H, { ratio: ratio() }));
    if (img && !img.complete) img.addEventListener("load", paint);
    paint();
    let start = null;
    dragOn(holder, ring, (dx, dy) => {
      if (!start) start = { x: H.x, y: H.y };
      H.x = clampPct(start.x + dx); H.y = clampPct(start.y + dy);
      paint();
    }, (moved) => { start = null; if (moved) send(false); });
    let size = null;
    dragOn(holder, corner, (dx, dy) => {
      if (!size) size = { r: H.r, ry: H.ry, w: H.w, h: H.h };
      if (H.shape === "rect"){
        H.w = clampPct(Math.max(2, size.w + 2 * dx));
        H.h = clampPct(Math.max(2, size.h + 2 * dy));
      } else {
        const grow = Math.max(1, size.r + dx) / size.r;
        H.r = clampPct(size.r * grow);
        if (size.ry) H.ry = clampPct(size.ry * grow);
      }
      paint();
    }, (moved) => { size = null; if (moved) send(false); });
    holder.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".cv-ring")) return;
      e.preventDefault();
      pick(b.id);
      const r = holder.getBoundingClientRect();
      H.x = clampPct((e.clientX - r.left) / r.width * 100);
      H.y = clampPct((e.clientY - r.top) / r.height * 100);
      paint();
      send(false);
    });
    const bar = document.createElement("div");
    bar.className = "cv-ttbar";
    [["circle", "Circle"], ["rect", "Rectangle"]].forEach(([shape, name]) => {
      const btn = tool("cv-seg" + (H.shape === shape ? " on" : ""), name, "Make the right spot a " + name.toLowerCase(), () => {
        if (H.shape === shape) return;
        H.shape = shape;
        bar.querySelectorAll(".cv-seg").forEach(x => x.classList.toggle("on", x === btn));
        paint(); send(false);
      });
      bar.appendChild(btn);
    });
    const hint = document.createElement("span");
    hint.className = "cv-hint";
    hint.textContent = "Drag the shape, or click the picture to move it there. Its corner changes the size. Anywhere inside counts as right.";
    bar.appendChild(hint);
    holder.after(bar);
  }

  /* A picture can be dragged to the left, the middle or the right of the
     page, and made bigger or smaller from the handle in its corner. Both
     write the settings the builder already has (align, size and width), so
     the panel and the picture always agree. */
  function makePicture(item){
    const fig = item.querySelector("figure.picfig");
    if (!fig || fig.__cv) return;
    fig.__cv = true;
    fig.classList.add("cv-pic");
    const img = fig.querySelector("img");
    if (img) img.draggable = false;
    const grip = document.createElement("span");
    grip.className = "cv-resize";
    grip.title = "Drag to make it bigger or smaller";
    fig.appendChild(grip);

    const page = () => item.getBoundingClientRect();
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      pick(item.dataset.blockId);
      grip.setPointerCapture(e.pointerId);
      const start = fig.getBoundingClientRect();
      const x0 = e.clientX;
      let pct = 0;
      const move = (ev) => {
        const w = Math.max(60, start.width + (ev.clientX - x0));
        pct = Math.min(100, Math.max(10, Math.round(w / page().width * 100)));
        item.querySelector("section.picture").style.setProperty("--pic-w", pct + "%");
        fig.classList.add("sized");
      };
      const done = () => {
        grip.removeEventListener("pointermove", move);
        if (pct) up({ hubEdit: { id: item.dataset.blockId, field: "picWidth", value: pct + "%" } });
        up({ hubEditDone: { id: item.dataset.blockId } });
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", done, { once: true });
      grip.addEventListener("pointercancel", done, { once: true });
    });

    fig.addEventListener("pointerdown", (e) => {
      if (e.target === grip || e.button !== 0) return;
      e.preventDefault();
      pick(item.dataset.blockId);
      fig.setPointerCapture(e.pointerId);
      const x0 = e.clientX;
      let moved = false, where = "";
      const move = (ev) => {
        const dx = ev.clientX - x0;
        if (!moved && Math.abs(dx) < 6) return;
        moved = true;
        fig.style.transform = "translateX(" + dx + "px)";
        const r = page(), f = fig.getBoundingClientRect();
        const mid = (f.left + f.width / 2 - r.left) / r.width;
        where = mid < 0.36 ? "left" : mid > 0.64 ? "right" : "centre";
        item.dataset.cvWhere = where;
      };
      const done = () => {
        fig.removeEventListener("pointermove", move);
        fig.style.transform = "";
        delete item.dataset.cvWhere;
        if (!moved || !where) return;
        fig.classList.remove("pic-centre", "pic-right");
        if (where !== "left") fig.classList.add("pic-" + where);
        up({ hubEdit: { id: item.dataset.blockId, field: "align", value: where } });
        up({ hubEditDone: { id: item.dataset.blockId } });
      };
      fig.addEventListener("pointermove", move);
      fig.addEventListener("pointerup", done, { once: true });
      fig.addEventListener("pointercancel", done, { once: true });
    });
  }

  /* A + between tasks, and one after the last, asking the builder to add a
     task there. It is a gap in the page rather than a row of its own, so the
     page keeps its shape until it is hovered. */
  function addButton(afterId, beforeId){
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cv-add";
    b.title = "Add a task here";
    b.setAttribute("aria-label", "Add a task here");
    b.textContent = "+";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      up({ hubAdd: { after: afterId || "", before: beforeId || "" } });
    });
    return b;
  }

  /* Which kinds draw a heading and an instruction line above themselves,
     from the builder's BLANK templates. The ones written as a question
     (headField) are not here: their question is their heading. */
  const BRIEF = {};
  ["picture","pastelink","ide","web","scratch","question","quiz","extension","group","choice",
   "image","photoshop","blender","embed","video","pdfview","frame","link","notes","helper",
   "mindmap","revise","board","poster","pixels","boardgame","hangman","noughts","wordsearch","crossword","trace","logic","quest",
   "swipe","boss","storyboard","keywords","label","hotspot","binary","binadd","table",
   "password","caesar"].forEach(t => { BRIEF[t] = [true, true]; });
  BRIEF.text = [true, false];
  ["question", "boss"].forEach(t => { BRIEF[t] = [true, false]; });
  delete BRIEF.picture;       // a picture's words are its caption, under it

  /* ---------- the page itself ----------
     The page's title and subtitle are the ones at the top of the lesson,
     typed where they are; the progress bar is how pages are gone between,
     with a + at its end for a new one. The builder follows whichever page
     is on show, so the panel and the page never disagree about it. */
  function pageBits(){
    const title = document.getElementById("briefTitle");
    const text = document.getElementById("briefText");
    if (title && !title.__cv){
      title.__cv = true;
      title.contentEditable = "true";
      title.classList.add("cv-text");
      title.dataset.cvEmpty = "Untitled page";
      title.addEventListener("keydown", (e) => { if (e.key === "Enter"){ e.preventDefault(); title.blur(); } });
      title.addEventListener("input", () => up({ hubPageEdit: { field: "title", value: title.innerText.trim() } }));
      title.addEventListener("focus", () => up({ hubPagePick: true }));
    }
    if (text && !text.__cv){
      text.__cv = true;
      text.contentEditable = "true";
      text.classList.add("cv-text");
      text.dataset.cvEmpty = "Add a subtitle";
      text.addEventListener("input", () => up({ hubPageEdit: { field: "task", value: text.innerText.replace(/\n+$/, "") } }));
      text.addEventListener("focus", () => up({ hubPagePick: true }));
    }
    /* an empty subtitle is still somewhere to type one */
    if (text) text.hidden = false;
    const brief = document.getElementById("brief");
    if (brief) brief.hidden = false;
    const tracker = document.getElementById("tracker");
    if (tracker && !tracker.querySelector(".cv-addpage")){
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "cv-addpage";
      plus.textContent = "+";
      plus.title = "Add a page at the end";
      plus.setAttribute("aria-label", "Add a page at the end");
      plus.addEventListener("click", (e) => { e.stopPropagation(); up({ hubPageAdd: true }); });
      tracker.appendChild(plus);
    }
  }
  /* A page with nothing on it yet has one button, to put the first task on it:
  the + between tasks needs a task to sit beside. */
  function emptyPages(){
    document.querySelectorAll("section.pagegroup").forEach(group => {
      const empty = !group.querySelector(".pg-item");
      let btn = group.querySelector(":scope > .cv-emptyadd");
      if (empty && !btn){
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cv-emptyadd";
        btn.textContent = "+ Add a task";
        btn.addEventListener("click", (e) => { e.stopPropagation(); up({ hubAdd: { page: true } }); });
        group.appendChild(btn);
      } else if (!empty && btn) btn.remove();
    });
  }
  /* which page is on show, told to the builder each time it changes */
  let shownStep = -1;
  function followSteps(){
    try{
      const at = Number(sessionStorage.getItem("hub_preview_step") || 0);
      if (at !== shownStep){ shownStep = at; up({ hubPageShown: at }); }
    }catch(e){}
  }

  function decorate(){
    pageBits();
    emptyPages();
    followSteps();
    document.querySelectorAll(".pg-item").forEach(item => {
      if (!item.dataset.blockId) return;
      const b = blockOf(item.dataset.blockId);
      let h = item.querySelector(":scope > .pg-h");
      const head = headField(b);
      /* No question written yet draws no heading, and then there would be
         nowhere on the page to write one. */
      /* once per task: after the first pass the heading is an editor and
         no longer a .pg-h, and asking again made a second one */
      const firstPass = !item.__cvHead;
      item.__cvHead = true;
      if (!h && head === "prompt" && firstPass){
        h = document.createElement("h3");
        h.className = "pg-h";
        item.prepend(h);
      }
      if (h && !h.__cv && firstPass){
        if (b && b.type === "text") makeEditable(h, "title");
        else if (head === "prompt"){
          makeRichAt(h, b.id, "prompt", b.prompt || "",
            { wrapClass: "cv-head", boxClass: "pg-h", lists: false, placeholder: "Type the question" });
        }
        else if (head === "title" && b) makeEditable(h, "title");
      }
      /* Every kind with a heading or an instruction line has both on the
         page, empty ones included: an empty line shows only while its task
         is picked, so the page reads as the class will see it otherwise. */
      if (b && firstPass && BRIEF[b.type] && head !== "prompt"){
        if (!h && BRIEF[b.type][0]){
          h = document.createElement("h3");
          h.className = "pg-h cv-blank";
          item.prepend(h);
          makeEditable(h, "title");
        }
        if (BRIEF[b.type][1]){
          let line = item.querySelector(":scope > .pg-t");
          if (!line){
            line = document.createElement("p");
            line.className = "pg-t cv-blank";
            if (h) h.after(line); else item.prepend(line);
          }
          makeEditable(line, "brieftext");
        }
      }
      if (b && b.type === "mc") decorateMC(item, b);
      if (b && b.type === "order") decorateOrder(item, b);
      if (b && b.type === "pick") decoratePick(item, b);
      if (b && b.type === "blanks") decorateBlanks(item, b);
      if (b && b.type === "quiz") decorateQuiz(item, b);
      if (b && b.type === "table") decorateTable(item, b);
      if (b && b.type === "label") decorateLabel(item, b);
      if (b && b.type === "hotspot") decorateHotspot(item, b);
      if (b && (b.type === "ide" || b.type === "web")) decorateCode(item, b);
      const prose = item.querySelector(":scope > section > .prose:not(.rt-box)");
      if (prose) makeRich(prose);
      makePicture(item);
      /* a + under every task on the page; the first one also gets one above */
      if (!item.__cvAdd){
        item.__cvAdd = true;
        const next = item.nextElementSibling;
        const nextId = next && next.dataset ? next.dataset.blockId || "" : "";
        item.after(addButton(item.dataset.blockId, nextId));
        const prev = item.previousElementSibling;
        if (!prev || !prev.classList.contains("cv-add")) item.before(addButton("", item.dataset.blockId));
      }
    });
    /* A task with no heading still needs somewhere to type one. Paragraphs
       only for now: other kinds keep their titles in the panel until each
       kind is moved across. */
    if (picked){
      const item = Array.from(document.querySelectorAll(".pg-item")).find(x => x.dataset.blockId === picked);
      if (item) item.classList.add("cv-picked");
    }
  }

  document.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const t = e.target;
    /* the + buttons, and a table cell's pop-up, which sits outside its task */
    if (t.closest && t.closest(".cv-add, .cv-ttpop")) return;
    /* anything outside a task, other than the lesson's own controls, puts
       the panel away */
    const item = t.closest && t.closest(".pg-item");
    if (item && item.dataset.blockId){ pick(item.dataset.blockId); return; }
    if (t.closest && t.closest("button, a, input, select, textarea, .navbar, .progress, .topbar")) return;
    pick("");
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
    pick("");
  });
  /* The builder picking a task, or putting the panel away, is told down here
     so the outline follows it. */
  window.addEventListener("message", (e) => {
    if (e.source !== window.parent || !e.data) return;
    /* set quietly: telling the builder back what it has just said would
       bounce between the two */
    if (e.data.hubFocus){
      picked = e.data.hubFocus;
      document.querySelectorAll(".pg-item").forEach(x => x.classList.toggle("cv-picked", x.dataset.blockId === picked));
    }
    if (e.data.hubUnpickDown){ picked = ""; document.querySelectorAll(".cv-picked").forEach(x => x.classList.remove("cv-picked")); }
  });

  const start = () => {
    decorate();
    new MutationObserver(() => decorate()).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
