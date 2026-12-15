/* =====================================================================
   author-editors.js, what each kind of task asks a teacher for in the
   lesson builder, and the list of tasks on a page.

   card() in author.html draws the line every task has (its name, the grip
   and the buttons down the right) and hands the body to editTask(), which
   looks the task's kind up in EDITORS. Each editor only says what boxes its
   kind of task needs; the kit it is given takes care of how they look:

     F, R, PY      a plain box, a formatted box, a Python editor
     toggleRow     a row of on/off buttons
     pickRow       one of several
     listField     a list of lines that can be added to and taken away
     settings(fn)  anything added inside fn goes under the task's folded
                   Settings line rather than in the body
     add(node)     put something of the editor's own in, wherever the kit
                   is currently adding
     redraw()      draw this one task again, and nothing else

   A box whose label ends "(optional)" and has nothing in it is shown as a
   small "+ Heading" link instead, and becomes the box once pressed. Most
   tasks are written without most of their optional parts, and a column of
   empty boxes was a good part of what made a page of them so long.

   Classic script, like author.html itself, so both share the same globals.
   ===================================================================== */

/* Which tasks have their Settings open, and which optional boxes have been
   asked for while still empty. Held against the task objects themselves and
   never saved: it is only about getting around the builder. */
const SETTINGS_OPEN = new WeakSet();
const REVEALED = new WeakMap();
function isRevealed(b, key){ const s = REVEALED.get(b); return !!(s && s.has(key)); }
function unreveal(b, key){ const s = REVEALED.get(b); if (s) s.delete(key); }
function reveal(b, key){
  let s = REVEALED.get(b);
  if (!s){ s = new Set(); REVEALED.set(b, s); }
  s.add(key);
}
/* Empty the way a teacher would judge it: formatting with no words in it is
   still empty, but a picture or a table on its own is not. */
function isBlank(v){
  if (v === undefined || v === null) return true;
  const t = String(v);
  if (/<(img|table|pre)\b/i.test(t)) return false;
  return !t.replace(/<[^>]*>/g, "").replace(/&nbsp;| /g, " ").trim();
}
/* Put the cursor in a box that has just been asked for. Only a box in this
   card: a container's own cards hold boxes with the same names. */
function focusField(cardEl, key){
  if (!cardEl) return;
  const w = Array.from(cardEl.querySelectorAll('.bfield[data-key="' + key + '"]'))
    .find(f => f.closest(".bcard") === cardEl);
  if (!w) return;
  const target = w.querySelector(".rt-box, textarea, input");
  if (target) target.focus();
}

const EDITORS = {};

/* The tools an editor builds its boxes with, all adding to one task. */
function editorKit(b, body, ctx){
  let into = body;
  let setBox = null;
  const redraw = ctx.redraw;
  const add = (node) => { into.appendChild(node); return node; };
  const here = () => into;

  /* An empty optional box, shown as a link to it. Runs of them share a line,
     so a task with no heading, subheading or instruction yet has one short
     row of links where there were three empty boxes. */
  /* The other way: a shown optional box gets a cross by its label that
     empties it and folds it back to its link. */
  function optLabel(w, label, key, o){
    const optional = !o.keep && /\(optional\)\s*$/.test(label);
    if (!optional){ w.appendChild(el("label","", label)); return; }
    const row = el("div","optlabel");
    row.appendChild(el("label","", label.replace(/\s*\(optional\)\s*$/, "")));
    const x = el("button","btn-ghost bmini optremove","\u2715");
    x.type = "button";
    x.title = "Remove this";
    x.setAttribute("aria-label", "Remove " + label.replace(/\s*\(optional\)\s*$/, "").toLowerCase());
    x.addEventListener("click", () => {
      b[key] = "";
      unreveal(b, key);
      redraw(); schedulePreview();
    });
    row.appendChild(x);
    w.appendChild(row);
  }

  function tucked(label, key, o){
    if (o.keep || !/\(optional\)\s*$/.test(label)) return false;
    if (!isBlank(b[key]) || isRevealed(b, key)) return false;
    const name = label.replace(/\s*\(optional\)\s*$/, "");
    let row = into.lastElementChild;
    if (!row || !row.classList.contains("optrow")) row = add(el("div","optrow"));
    const btn = el("button","optlink","+ " + name);
    btn.type = "button";
    btn.dataset.key = key;   // the new layout hides it with its field
    btn.addEventListener("click", () => {
      reveal(b, key);
      focusField(redraw(), key);
    });
    row.appendChild(btn);
    return true;
  }

  function F(label, key, opts){
    const o = opts || {};
    if (tucked(label, key, o)) return;
    const w = el("div","bfield");
    w.dataset.key = key;
    optLabel(w, label, key, o);
    const input = o.area ? el("textarea") : el("input");
    if (o.area) input.rows = o.rows || 4;
    if (o.mono) input.className = "mono";
    if (o.placeholder) input.placeholder = o.placeholder;
    input.value = b[key] === undefined ? "" : b[key];
    input.addEventListener("input", () => {
      b[key] = o.num ? Number(input.value) : input.value;
      saveDraft(); schedulePreview();
      if (o.then) o.then();
    });
    w.appendChild(withHelp(input, o.help));
    add(w);
  }
  /* The starter code is the very thing a student opens in the editor, so it
     is written in the editor: same colours, same line numbers, same indent
     after a colon, and the same list of mistakes underneath. A plain box let
     a teacher hand out code that only looked right. */
  function PY(label, key, opts){
    const o = opts || {};
    const w = el("div","bfield");
    w.dataset.key = key;
    w.appendChild(el("label","", label));
    const shell = el("div","ide bfield-ide");
    window.pyEdit.follow(shell);
    /* As tall as the code in it, within reason: a one-line starter no
       longer sits in a box ten lines tall, and a long one is seen whole. */
    const fit = (text) => {
      const lines = String(text || "").split("\n").length;
      ed.editor.style.height = Math.max(78, Math.min(460, lines * 22 + 30)) + "px";
    };
    const ed = window.pyEdit.attach({
      value: b[key] === undefined ? "" : String(b[key]),
      onInput: () => { b[key] = ed.ta.value; fit(ed.ta.value); saveDraft(); schedulePreview(); }
    });
    fit(b[key]);
    shell.appendChild(ed.editor);
    shell.appendChild(ed.probs);
    w.appendChild(withHelp(shell, o.help));
    add(w);
  }
  function R(label, key, opts){
    const o = opts || {};
    if (tucked(label, key, o)) return;
    const w = el("div","bfield");
    w.dataset.key = key;
    optLabel(w, label, key, o);
    const ed = window.richText(b[key] || "", (html) => { b[key] = html; saveDraft(); schedulePreview(); },
                               { rows: o.rows || 4, placeholder: o.placeholder,
                                 /* A picture pasted in here goes into the
                                    database, not into the lesson's own JSON. */
                                 upload: pasteUpload,
                                 imageSrc: (id) => pictureSrc({ imgId: id }) });
    w.appendChild(withHelp(ed, o.help));
    add(w);
  }
  /* on/off buttons; each entry is [key, label, defaultOn] */
  function toggleRow(defs, label, help){
    const w = el("div","bfield");
    w.dataset.toggles = "1";
    w.appendChild(el("label","", label || "Options"));
    const row = el("div","brow");
    defs.forEach(d => {
      const key = d[0], name = d[1], onByDefault = d[2] !== false, lockOff = d[3];
      /* Some settings only make sense alongside another one. A fourth entry
         says when this one cannot be on, and it is then shown off and cannot
         be pressed, rather than being left on and quietly ignored. */
      const locked = typeof lockOff === "function" && !!lockOff();
      if (locked && b[key] !== false) b[key] = false;
      const on = !locked && (b[key] === undefined ? onByDefault : b[key] !== false && b[key] !== 0);
      const btn = el("button","btn-ghost bmini2" + (on ? " right" : ""), name + ": " + (on ? "on" : "off"));
      if (locked){
        btn.disabled = true;
        btn.title = "Turn Running on first";
      } else {
        btn.addEventListener("click", () => { b[key] = !on; redraw(); schedulePreview(); });
      }
      row.appendChild(btn);
    });
    if (help) row.appendChild(helpDot(help));
    w.appendChild(row);
    add(w);
  }
  /* One of several, chosen the way the on/off buttons are turned on: the
     picked one is filled in. A dropdown would hide the choices behind a tap,
     and there are only ever a handful of them. Each entry is [value, words];
     the first is what an older lesson with nothing stored falls back to. */
  function pickRow(label, key, defs, help){
    const w = el("div","bfield");
    w.appendChild(el("label","", label));
    const row = el("div","brow");
    const now = (b[key] === undefined || b[key] === "") ? defs[0][0] : b[key];
    defs.forEach(d => {
      const btn = el("button","btn-ghost bmini2" + (d[0] === now ? " right" : ""), d[1]);
      btn.addEventListener("click", () => { b[key] = d[0]; redraw(); schedulePreview(); });
      row.appendChild(btn);
    });
    if (help) row.appendChild(helpDot(help));
    w.appendChild(row);
    add(w);
  }
  /* onChange fires whenever a line is typed in, added or removed, for the
     lists that have something to put right once a teacher has touched them. */
  function listField(label, key, help, onChange, rich){
    const changed = () => { if (onChange) onChange(); };
    const w = el("div","bfield");
    w.dataset.key = key;
    w.appendChild(el("label","", label));
    b[key].forEach((val, k) => {
      const row = el("div","brow");
      if (rich){
        /* An answer can be a picture: a Scratch block pasted in, say, or
           words with bold or code in them. Its formatting bar only shows
           while it is being written in, or a list of four would be four
           bars. */
        const ed = window.richText(val || "", (html) => { b[key][k] = html; changed(); saveDraft(); schedulePreview(); },
                                   { rows: 1, upload: pasteUpload, imageSrc: (id) => pictureSrc({ imgId: id }) });
        ed.classList.add("rt-option");
        row.appendChild(ed);
      } else {
        const input = el("input"); input.value = val;
        input.addEventListener("input", () => { b[key][k] = input.value; changed(); saveDraft(); schedulePreview(); });
        row.appendChild(input);
      }
      if (b.answer !== undefined){
        const pick = el("button","btn-ghost bmini" + (Number(b.answer) === k ? " right" : ""), "\u2713");
        pick.title = "This is the correct answer";
        pick.addEventListener("click", () => { b.answer = k; redraw(); schedulePreview(); });
        row.appendChild(pick);
      }
      const del = el("button","btn-ghost bmini","\u2715"); del.title = "Remove";
      del.addEventListener("click", () => { b[key].splice(k, 1); changed(); redraw(); schedulePreview(); });
      row.appendChild(del);
      w.appendChild(row);
    });
    const moreBtn = el("button","btn-ghost bmini2","+ Add another");
    moreBtn.addEventListener("click", () => { b[key].push(""); changed(); redraw(); });
    if (help){
      const foot = el("div","brow");
      foot.appendChild(moreBtn);
      foot.appendChild(helpDot(help));
      w.appendChild(foot);
    } else w.appendChild(moreBtn);
    add(w);
  }

  /* Settings are gathered as the editor goes and put under one folded line
     at the bottom of the task. What a student reads stays on show; how the
     task behaves is a click away. */
  function settings(fn){
    if (!setBox) setBox = el("div","bset-body");
    const was = into;
    into = setBox;
    try{ fn(); } finally { into = was; }
  }
  function finish(){
    if (!setBox || !setBox.children.length) return;
    const wrap = el("div","bsettings");
    const open = SETTINGS_OPEN.has(b);
    /* what is in there, so the folded line says so without being opened */
    const names = [];
    Array.from(setBox.children).forEach(f => {
      const toggles = f.querySelectorAll(".brow > .bmini2");
      const lab = f.querySelector("label");
      if (f.dataset.toggles && toggles.length)
        toggles.forEach(t => names.push(String(t.textContent).replace(/:\s*(on|off)$/, "")));
      else if (lab) names.push(lab.textContent.replace(/\s*\(optional\)$/, ""));
    });
    const btn = el("button","bset-head");
    btn.type = "button";
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.appendChild(el("span","bset-arrow", open ? "▾" : "▸"));
    btn.appendChild(el("b","", "Settings"));
    const said = el("span","bset-sum", names.join(", "));
    btn.appendChild(said);
    setBox.hidden = !open;
    btn.addEventListener("click", () => {
      const now = !SETTINGS_OPEN.has(b);
      if (now) SETTINGS_OPEN.add(b); else SETTINGS_OPEN.delete(b);
      setBox.hidden = !now;
      btn.setAttribute("aria-expanded", now ? "true" : "false");
      btn.firstChild.textContent = now ? "▾" : "▸";
    });
    wrap.appendChild(btn);
    wrap.appendChild(setBox);
    body.appendChild(wrap);
  }

  return { F, R, PY, toggleRow, pickRow, listField, settings, add, here, redraw,
           paintHead: ctx.paintHead, finish };
}

/* Fill in a task's body. Called by card() for every open task. */
function editTask(b, body, ctx){
  const k = editorKit(b, body, ctx);
  const edit = EDITORS[b.type];
  if (edit) edit(b, k);
  /* Written here rather than in each editor, because in a Cover lesson every
     task can have one. */
  if (lesson.cover && b.type !== "page" && b.type !== "extension")
    k.F("Another way to explain it (optional)", "confused", { area:true, rows:3,
      help:"Shown when a student presses I am confused. Say the same idea differently, without giving the answer. Left empty, the button is not shown." });
  k.finish();
}

/* =====================================================================
   The tasks on a page
   ===================================================================== */

/* A list of tasks that takes drops, with a + between each pair for putting a
   new one exactly there and + Add task under it all. A page, extension tasks,
   a group and each side of a choice all hold one of these, and each had its
   own copy of it. get is a function because the list is drawn far more often
   than it is wired, and a box holding on to the array it had at the time
   would go on filing tasks into one that has since been thrown away. */
function childList(get, opts){
  const o = opts || {};
  const arr = get();
  const adder = o.adder !== false;
  const inner = el("div","pagekids");
  /* An empty list says nothing unless the caller has something to say: the
     + Add task under it is prompt enough, and it still takes drops. */
  if (!arr.length){
    inner.classList.add("empty");
    if (o.empty) inner.appendChild(el("p","bhelp dropzone", o.empty));
  }
  arr.forEach((child, n) => {
    if (adder && n > 0) inner.appendChild(insertHere(arr, n, o.inside));
    inner.appendChild(card(child, n, arr));
  });
  wireDropList(inner, get);
  return adder ? [inner, addTaskRow(arr, o.inside)] : [inner];
}

/* The + in the gap between two tasks. It only shows when the pointer is in
   that gap, so a page of folded tasks does not grow a column of buttons. */
function insertHere(arr, at, inside){
  const line = el("div","binsert");
  const btn = el("button","binsert-btn","+");
  btn.type = "button";
  btn.title = "Add a task here";
  btn.setAttribute("aria-label", btn.title);
  btn.addEventListener("click", (e) => { e.stopPropagation(); openTaskPicker(arr, inside, at); });
  line.appendChild(btn);
  return line;
}

/* The kinds of task the palette offers, less the ones that cannot go where
   this list is. Containers do not go inside themselves: a choice inside
   extension tasks is fine and useful, a choice inside a choice is a maze.
   Extension tasks are a page's own "finished early?" flap, so they go on a
   page and nowhere else. */
function pickableGroups(inside, target){
  /* The list being added to decides the palette: an assessment's questions
     page offers question types, every other list the lesson's tasks. */
  return taskGroups(target).map(g => ({
    name: g.name,
    kinds: g.kinds.filter(k => {
      if (inside === "choice") return k.kind !== "choice" && k.kind !== "extension";
      if (inside === "extension" || inside === "group") return k.kind !== "extension";
      return true;
    })
  })).filter(g => g.kinds.length);
}

/* Fine-line icons for the kinds of task, on a 24 unit grid and drawn in the
   current colour so they follow the theme. */
const TASK_ICONS = {
  text:      '<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>',
  question:  '<path d="M4 20h7"/><path d="M15.5 4.5l4 4L9 19H5v-4z"/>',
  short:     '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 10.5v3"/>',
  keywords:  '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H21M18 12v3M15 12v2"/>',
  quiz:      '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.6-.9 1.1v.4M12 16.6v.01"/>',
  mc:        '<circle cx="6" cy="7" r="2"/><circle cx="6" cy="17" r="2"/><path d="M11 7h9M11 17h9"/>',
  blanks:    '<path d="M3 8h5M16 8h5M3 16h18"/><rect x="9.5" y="5.5" width="5" height="5" rx="1.2"/>',
  order:     '<path d="M7 4v16M4 7l3-3 3 3M4 17l3 3 3-3M13 7h8M13 12h8M13 17h8"/>',
  table:     '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>',
  label:     '<path d="M3 12V4h8l10 10-7 7z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  hotspot:   '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="14" cy="11" r="3.5"/><path d="M14 11h.01M7 16l2.5-2.5"/>',
  pick:      '<rect x="3" y="4" width="8" height="12" rx="1.5"/><rect x="13" y="4" width="8" height="12" rx="1.5"/><circle cx="17" cy="19.5" r="1.5"/><circle cx="7" cy="19.5" r="1.5"/>',
  wordsearch: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M7 8h10M7 12.5l7 4.5"/>',
  crossword: '<path d="M3.5 9.5h17v5h-17zM9.5 3.5h5v17h-5z"/>',
  trace:     '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M10 4v16M15.5 4v16"/>',
  logic:     '<path d="M4 6h5a6 6 0 0 1 0 12H4z"/><path d="M15 12h5M1.5 9H4M1.5 15H4"/>',
  hangman:   '<path d="M4 20h8M7 20V4h8v3"/><circle cx="15" cy="10" r="2.5"/><path d="M15 12.5V17"/>',
  noughts:   '<path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  boardgame: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>',
  swipe:     '<rect x="6" y="4" width="11" height="15" rx="2" transform="rotate(10 12 12)"/><path d="M3 20h5M16 20h5"/>',
  quest:     '<path d="M3 20c4-6 14-6 18 0"/><path d="M12 15V4l6 3-6 3"/>',
  pixels:    '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
  picture:   '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>',
  embed:     '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z"/>',
  video:     '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M10.5 10.3l3.5 1.7-3.5 1.7z"/>',
  frame:     '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/>',
  pdfview:   '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 9h2M9 13h6M9 17h4"/>',
  link:      '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  notes:     '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>',
  helper:    '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.2a2 2 0 1 1 2.8 1.8c-.5.2-.8.6-.8 1.1"/><path d="M12 14h.01"/>',
  mindmap:   '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5.5" r="1.8"/><circle cx="19.5" cy="5.5" r="1.8"/><circle cx="4.5" cy="18.5" r="1.8"/><circle cx="19.5" cy="18.5" r="1.8"/><path d="M9.8 9.8 5.8 6.8M14.2 9.8l4-3M9.8 14.2l-4 3M14.2 14.2l4 3"/>',
  revise:    '<rect x="3" y="7" width="13" height="10" rx="1.5"/><path d="M8 4.5h11.5a1.5 1.5 0 0 1 1.5 1.5v8M6.5 12h6"/>',
  board:     '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M7 13c2-4 3 1 5-2s3 1 5-1M9 21l3-4 3 4"/>',
  storyboard:'<rect x="2.5" y="7" width="5.6" height="10" rx="1"/><rect x="9.2" y="7" width="5.6" height="10" rx="1"/><rect x="15.9" y="7" width="5.6" height="10" rx="1"/>',
  poster:    '<rect x="5" y="2.5" width="14" height="19" rx="1.5"/><path d="M8 6.5h8M7.5 18l3.2-4 2.3 2.6 1.7-1.9 2.3 3.3z"/>',
  boss:      '<path d="M3.5 18.5h17l1-11-5.5 4.5L12 5l-4 7-5.5-4.5zM3.5 21h17"/>',
  code:      '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  ide:       '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  web:       '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 13l-2 2 2 2M14 13l2 2-2 2"/>',
  scratch:   '<path d="M4 5h4l1 1.5h2L12 5h8v5h-8l-1 1.5H9L8 10H4z"/><path d="M4 14h4l1 1.5h2L12 14h6v5H4z"/>',
  password:  '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
  caesar:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21"/>',
  binary:    '<rect x="4" y="5" width="5" height="14" rx="2.5"/><path d="M15 7l2-2v14M14 19h6"/>',
  binadd:    '<rect x="3" y="3" width="4" height="8" rx="2"/><path d="M11 5l1.5-2v8M18 4v6M15 7h6M3 15h18M3 20h18"/>',
  choice:    '<path d="M12 21v-7M12 14 6 8M12 14l6-6M6 8V4M3.5 6.5 6 4l2.5 2.5M18 8V4M15.5 6.5 18 4l2.5 2.5"/>',
  extension: '<path d="M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.3l6-.8z"/>',
  group:     '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
  image:     '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  /* a stack of layers: a Photoshop file is read for its layers */
  photoshop: '<path d="M12 3.5l8.5 4.5L12 12.5 3.5 8z"/><path d="M3.5 12L12 16.5 20.5 12"/><path d="M3.5 16L12 20.5 20.5 16"/>',
  /* a cube: a Blender file is read for the models in it */
  blender:   '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  pastelink: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9.5 4V3h5v1M10 13.5a2 2 0 0 0 2.8 0l1.5-1.5a2 2 0 0 0-2.8-2.8M14 13.5"/><path d="M12.5 12.3a2 2 0 0 0-2.8 0l-1 1a2 2 0 0 0 2.8 2.8"/>',
  exam:      '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 15l1.5-4.5L12 15M9.5 13.5h2M15.5 11.5v3M14 13h3"/>',
  paste:     '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9.5 4V3h5v1M9 11h6M9 15h4"/>',
  bank:      '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  _:         '<rect x="4" y="4" width="16" height="16" rx="3"/>'
};
function taskIcon(kind){
  const span = el("span","tp-icon");
  span.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" '
    + 'stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + (TASK_ICONS[kind] || TASK_ICONS._) + '</svg>';
  return span;
}

/* How each kind of task is told apart in the Add a task pop-up: a hue for
   its icons and dot, and a line on what the kinds in it are for. Looked up
   by the palette's own heading, so a group added later still shows, in
   the plain grey every group had before. */
const TP_GROUP_LOOK = {
  "Copied":                 { hue: 28,  say: "A task copied from another lesson." },
  "Reading and writing":    { hue: 215, say: "Something to read, or something for them to write." },
  "Checking understanding": { hue: 152, say: "Marked for them on the page as they go." },
  "Questions":              { hue: 152, say: "The kinds of question an assessment can ask." },
  "Exam":                   { hue: 235, say: "Exam questions marked against a scheme, and groups of them." },
  "Games":                  { hue: 330, say: "Questions played as a game." },
  "Media":                  { hue: 265, say: "Pictures, video and other pages shown in the lesson." },
  "Notes and making":       { hue: 40,  say: "Drawing, notes, mind maps and posters." },
  "Coding":                 { hue: 190, say: "Python, web pages and Scratch." },
  "Cybersecurity":          { hue: 0,   say: "Passwords and ciphers." },
  "Binary":                 { hue: 95,  say: "Converting and adding in binary." },
  "Binary and logic":       { hue: 95,  say: "Binary, and circuits built from logic gates." },
  "Extra":                  { hue: 300, say: "Choices, extension tasks and groups of tasks." },
  "Handing work in":        { hue: 20,  say: "Files, links and documents they hand in." }
};

/* Every way of adding a task, in one pop-up: a grid of three across
   with a search box over it. Picking one puts it at `at` in arr, or at the
   end; with no arr at all (a lesson with no pages yet) it goes where
   addBlock would put it, which makes the first page. */
function openTaskPicker(arr, inside, at){
  const groups = pickableGroups(inside, arr);
  const where = at === undefined ? -1 : at;

  const placeKind = (kind) => {
    closeModal();
    if (!arr){ addBlock(newBlock(kind)); return; }
    newTask = kind; dragFrom = null;
    dropInto(arr, where);
    newTask = null;
  };

  openModal(box => {
    box.classList.add("taskpicker");
    const head = el("div","tp-top");
    const h = el("h2","", "");
    head.appendChild(h);
    box.appendChild(head);

    const find = el("input","tp-find");
    find.type = "search";
    find.setAttribute("aria-label", "Search");
    box.appendChild(find);
    /* The categories down the side, each a jump to its own part of the list,
       so ten of them read as ten rather than as one long scroll of boxes
       that all look alike. */
    const main = el("div","tp-main");
    const rail = el("nav","tp-rail");
    rail.setAttribute("aria-label", "Kinds of task");
    const bodyEl = el("div","tp-body");
    main.appendChild(rail); main.appendChild(bodyEl);
    box.appendChild(main);

    let tiles = [];                 // [{ btn, words, pick }]
    const tile = (kind, title, note, pick) => {
      const btn = el("button","tp-item");
      btn.type = "button";
      btn.appendChild(taskIcon(kind));
      const words = el("span","tp-words");
      words.appendChild(el("b","", title));
      if (note) words.appendChild(el("span","", note));
      btn.appendChild(words);
      btn.addEventListener("click", pick);
      tiles.push({ btn, words: (title + " " + (note || "")).toLowerCase(), pick });
      return btn;
    };
    const grid = () => el("div","tp-grid");

    /* A section: its heading, a line on what it is for, its tiles, and its
       place in the rail. The colour is carried by the icons, so the kind of
       task can be told from across the list before its name is read. */
    function section(name, fill){
      const look = TP_GROUP_LOOK[name] || {};
      const part = el("section","tp-part");
      if (look.hue != null) part.style.setProperty("--tp-hue", look.hue);
      part.appendChild(el("h3","tp-head", name));
      if (look.say) part.appendChild(el("p","tp-say", look.say));
      const g = grid();
      fill(g);
      part.appendChild(g);
      bodyEl.appendChild(part);
      const jump = el("button","tp-jump");
      jump.type = "button";
      if (look.hue != null) jump.style.setProperty("--tp-hue", look.hue);
      jump.appendChild(el("span","tp-dot"));
      jump.appendChild(el("span","tp-jname", name));
      jump.appendChild(el("span","tp-count", String(g.children.length)));
      jump.addEventListener("click", () => {
        /* instant: every school machine asks for reduced motion */
        if (bodyEl.scrollHeight > bodyEl.clientHeight) bodyEl.scrollTop = part.offsetTop;   // .tp-body is the offset parent
        /* on a phone the list does not scroll by itself; the pop-up does */
        else part.scrollIntoView({ block: "start" });
        lightRail(part);
      });
      part.__jump = jump;
      rail.appendChild(jump);
    }
    function paintTypes(){
      groups.forEach(gr => {
        const kinds = gr.kinds.filter(item => item.kind);
        if (!kinds.length) return;
        section(gr.name, g => kinds.forEach(item =>
          g.appendChild(tile(item.kind, item.label, item.note, () => placeKind(item.kind)))));
      });
    }
    /* the category being looked at, lit in the rail */
    function lightRail(only){
      const parts = Array.from(bodyEl.querySelectorAll(".tp-part:not([hidden])"));
      let on = only;
      if (!on){
        const top = bodyEl.scrollTop + 8;
        on = parts.filter(p => p.offsetTop <= top).pop() || parts[0];
        /* at the very bottom, the last ones can never reach the top */
        if (bodyEl.scrollHeight > bodyEl.clientHeight + 2 &&
            bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 2) on = parts[parts.length - 1];
      }
      rail.querySelectorAll(".tp-jump").forEach(j => j.classList.toggle("on", !!on && j === on.__jump));
    }
    bodyEl.addEventListener("scroll", () => lightRail());

    const none = el("p","hint tp-none","Nothing matches that.");
    function filter(){
      const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
      tiles.forEach(x => { x.btn.hidden = !words.every(w => x.words.includes(w)); });
      bodyEl.querySelectorAll(".tp-part").forEach(part => {
        const shown = Array.from(part.querySelectorAll(".tp-item")).filter(t => !t.hidden).length;
        part.hidden = !shown;
        if (part.__jump){
          part.__jump.hidden = !shown;
          part.__jump.querySelector(".tp-count").textContent = String(shown);
        }
      });
      lightRail();
      none.hidden = !words.length || tiles.some(x => !x.btn.hidden);
    }
    /* Something copied from another lesson goes first, whichever list is up. */
    function paintClip(){
      const c = clipGet();
      if (!c || c.what !== "task" || !c.block) return;
      const name = (LABEL[c.block.type] || c.block.type);
      const said = taskSummary(c.block);
      section("Copied", g => g.appendChild(tile("paste", "Paste: " + name, (said ? said + "  \u00B7  " : "") + (c.from ? "from " + c.from : ""),
        () => { closeModal(); clipPasteTask(arr, at === undefined ? -1 : at); })));
    }
    function paint(){
      tiles = [];
      bodyEl.innerHTML = "";
      rail.innerHTML = "";
      paintClip();
      h.textContent = "Add a task";
      find.placeholder = "Search: quiz, Python, picture…";
      paintTypes();
      bodyEl.appendChild(none);
      filter();
    }
    find.addEventListener("input", filter);
    /* Enter takes the first one left, so typing "quiz" and Enter is enough */
    find.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const first = tiles.find(x => !x.btn.hidden);
      if (first){ e.preventDefault(); first.pick(); }
    });
    paint();
    setTimeout(() => find.focus(), 0);
  });
}

/* The page's two switches, as a toggle row. */
function pageToggles(toggleRow){
  toggleRow([["taskbar","Task bar", true],
             ["extension","Extension page", false]], "This page", PAGE_SWITCH_HELP);
}
/* The task bar is on unless a teacher turns it off, because a page with
   several tasks on it is easier to get about with one than without. An
   extension page is off unless asked for: it changes nothing a student sees
   on the way through, and only moves the page's tasks out of the Progress
   tab's main columns and into "You also completed" on the tally. */
const PAGE_SWITCH_HELP = [
  "The task bar is the line of small icons down the left of the page, one "
  + "for each task, that a student can press to get straight to that task. "
  + "It is on by default, and it is not shown on a phone or where the page "
  + "holds only one task.",
  "An extension page is for students who finish early. Its tasks are left "
  + "out of the Progress tab until Include Extension Tasks is pressed, and on "
  + "a student's tally at the end they are counted under You also completed "
  + "rather than against what they got done."];

/* One menu open at a time, and a tap anywhere else shuts it. */
document.addEventListener("pointerdown", (e) => {
  document.querySelectorAll(".pv-menu").forEach(m => {
    if (m.hidden) return;
    const wrap = m.parentNode;
    if (wrap && wrap.contains(e.target)) return;
    m.hidden = true;
  });
});

/* The page being edited. Not a card: its title is the heading and its tasks
   are the list, so the tasks sit one level in rather than inside a box inside
   a box. What a page has besides its tasks (the switches, moving, copying and
   deleting it) is in the menu by its title. */
function pageView(p){
  if (!p.blocks) p.blocks = [];
  const view = el("section","pageview");
  const pages = pageList();
  const at = lesson.blocks.indexOf(p);

  const top = el("div","pv-top");
  top.appendChild(el("div","pv-eyebrow", "Page " + (pages.indexOf(p) + 1) + " of " + pages.length));
  const row = el("div","pv-row");
  const title = el("input","pv-title");
  title.value = p.title || "";
  title.placeholder = "Untitled page";
  title.setAttribute("aria-label", "Page title");
  title.addEventListener("input", () => {
    p.title = title.value;
    /* the chip for this page says its name too */
    const chip = Array.from(document.querySelectorAll("#pageStrip .pagechip"))
      .find(c => c.__page === p);
    if (chip){
      const name = title.value.trim() || "Untitled";
      const t = chip.querySelector(".t");
      if (t) t.textContent = name;
    }
    saveDraft(); schedulePreview();
  });
  row.appendChild(title);

  const tools = el("span","btools pv-tools");
  pageLockTools(p, tools);

  const wrap = el("span","menuwrap");
  const more = el("button","btn-ghost bmini pv-morebtn","⋯");
  more.type = "button";
  more.title = "More for this page";
  more.setAttribute("aria-label", more.title);
  const menu = el("div","menu pv-menu");
  menu.hidden = true;
  const taskbarOn = p.taskbar !== false;
  const extOn = p.extension === true;
  /* An assessment is built in pages too, one of which holds its questions.
     That page has question numbers instead of a task bar, and an extension
     page means nothing where nothing on it is counted. */
  const isQs = !!lesson.assessment && p === questionsPage();
  const items = [
    !isQs && [taskbarOn ? "Turn the task bar off" : "Turn the task bar on",
      () => { p.taskbar = !taskbarOn; render(); schedulePreview(); }],
    !lesson.assessment && [extOn ? "Make it an ordinary page" : "Make it an extension page",
      () => { p.extension = !extOn; render(); schedulePreview(); }],
    lesson.assessment && !isQs && ["Make this the questions page", () => makeQuestionsPage(p)],
    at > 0 && ["Move page earlier", () => { move(lesson.blocks, lesson.blocks.indexOf(p), -1); firstPageOpen(); }],
    at < lesson.blocks.length - 1 &&
      ["Move page later", () => { move(lesson.blocks, lesson.blocks.indexOf(p), 1); firstPageOpen(); }],
    ["Duplicate page", () => {
      const copy = JSON.parse(JSON.stringify(p));
      /* there is only ever one questions page */
      delete copy.questions; delete copy.qBase;
      lesson.blocks.splice(lesson.blocks.indexOf(p) + 1, 0, copy);
      tellPreview(copy); render();
    }],
    ["Copy page to paste into another lesson", () => clipCopy(p)],
    (clipGet() || {}).what === "page" &&
      ["Paste copied page after this one", () => clipPastePage(p)],
    ["Delete page", () => {
      if (isQs){
        say("Keep the questions page",
            "Every assessment needs a questions page. To use a different page for "
            + "the questions, open it and choose Make this the questions page first.");
        return;
      }
      askDelete("Page", () => {
        const i = lesson.blocks.indexOf(p);
        if (i >= 0) lesson.blocks.splice(i, 1);
        render(); schedulePreview();
      });
    }]
  ].filter(Boolean);
  items.forEach(it => {
    const b = el("button","", it[0]);
    b.type = "button";
    if (/^Delete/.test(it[0])) b.classList.add("danger");
    b.addEventListener("click", () => { menu.hidden = true; it[1](); });
    menu.appendChild(b);
  });
  menu.appendChild(el("p","pv-menu-note", lesson.assessment
    ? "Students answer everything on the questions page, and it is the only page that is marked. "
      + "Pages in front of it are gone through first, one at a time, and nothing on them is marked."
    : "The task bar is the row of icons a student uses to jump between tasks. "
      + "An extension page is for finishing early, and is counted separately."));
  more.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!menu.hidden){ menu.hidden = true; return; }
    if (window.openMenu) window.openMenu(more, menu, "This page", items);
    else menu.hidden = false;
  });
  wrap.appendChild(more);
  wrap.appendChild(menu);
  tools.appendChild(wrap);
  row.appendChild(tools);
  top.appendChild(row);

  /* A switch that is not at its usual setting says so under the title, so
     it is not only known about by opening the menu. */
  const flags = [];
  if (isQs) flags.push("Questions page");
  else if (!taskbarOn) flags.push("No task bar");
  if (extOn) flags.push("Extension page");
  if (flags.length){
    const tags = el("div","pv-flags");
    flags.forEach(f => tags.appendChild(el("span","pv-flag", f)));
    top.appendChild(tags);
  }

  /* The subtitle is a link until it is wanted, like any other optional box. */
  if (!isBlank(p.task) || isRevealed(p, "task")){
    const ed = window.richText(p.task || "", (html) => { p.task = html; saveDraft(); schedulePreview(); },
      { rows:2, placeholder:"Subtitle", upload: pasteUpload,
        imageSrc: (id) => pictureSrc({ imgId: id }) });
    ed.classList.add("pv-sub");
    const lab = el("div","optlabel pv-sublabel");
    lab.appendChild(el("label","","Subtitle"));
    const x = el("button","btn-ghost bmini optremove","\u2715");
    x.type = "button";
    x.title = "Remove the subtitle";
    x.setAttribute("aria-label", x.title);
    x.addEventListener("click", () => { p.task = ""; unreveal(p, "task"); render(); schedulePreview(); });
    lab.appendChild(x);
    top.appendChild(lab);
    top.appendChild(ed);
  } else {
    const r = el("div","optrow");
    const btn = el("button","optlink","+ Subtitle");
    btn.type = "button";
    btn.addEventListener("click", () => {
      reveal(p, "task");
      render();
      const box = document.querySelector(".pageview .pv-sub .rt-box");
      if (box) box.focus();
    });
    r.appendChild(btn);
    top.appendChild(r);
  }
  view.appendChild(top);

  childList(() => p.blocks, {}).forEach(x => view.appendChild(x));
  return view;
}

EDITORS.text = function(b, k){
  const { F, R } = k;
  F("Heading (optional)", "heading");
  R("Paragraph", "html", { rows:5 });
};

EDITORS.picture = function(b, k){
  const { F, toggleRow, pickRow, add, redraw, settings } = k;
  /* Two ways to get a picture in, and the one a teacher reaches for
     most is first. Uploading puts it in the database and hands it out
     through the API; an address points at wherever it already lives,
     which is right for a diagram in site/images and for anything on
     the web that is meant to be linked to. */
  const up = el("div","bfield");
  up.appendChild(el("label","","The picture"));
  const upRow = el("div","brow");
  const pick = el("button","btn-ghost bmini2", b.imgId ? "Replace the picture" : "Upload a picture");
  const file = el("input","sb-picker");
  file.type = "file"; file.accept = "image/*";
  const said = el("span","bhelp","");
  pick.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    if (!file.files || !file.files[0]) return;
    said.textContent = b.full === true ? "Uploading at full quality\u2026" : "Shrinking and uploading\u2026";
    said.classList.remove("warn");
    uploadPicture(file.files[0], b.alt || "", (made, why) => {
      file.value = "";
      if (!made){ said.textContent = why; said.classList.add("warn"); return; }
      b.imgId = made.id;
      b.url = "";                 // the upload is the picture now
      redraw(); schedulePreview();
    }, b.full === true);
  });
  upRow.appendChild(pick);
  /* A picture already uploaded, for this lesson or another, used again
     rather than uploaded a second time. */
  if (!OFFLINE && window.pictureLibrary){
    const reuse = el("button","btn-ghost bmini2","Choose an uploaded picture");
    reuse.addEventListener("click", () => window.pictureLibrary.open({ pick: (id) => {
      b.imgId = id; b.url = ""; redraw(); schedulePreview();
    } }));
    upRow.appendChild(reuse);
  }
  if (b.imgId){
    const drop = el("button","btn-ghost bmini2","Remove it");
    drop.addEventListener("click", () => { b.imgId = ""; redraw(); schedulePreview(); });
    upRow.appendChild(drop);
  }
  upRow.appendChild(said);
  up.appendChild(upRow);
  up.appendChild(file);
  add(up);
  /* Asked before the upload, because it decides what is uploaded: turning
     it on afterwards cannot bring back what shrinking threw away. */
  toggleRow([["full","Full quality", false]], "Uploading",
    "On: the picture is kept exactly as it was chosen, up to 3MB, so a student who copies it gets the original. "
    + "Use it for pictures students copy into Photoshop. Off: it is shrunk so it loads quickly. "
    + "This changes the next upload, so upload the picture again after turning it on.");
  if (!b.imgId)
    F("Or the address of one", "url",
      { help:"Right-click a picture on the web and choose \u201cCopy image address\u201d. A picture in the "
           + "site's own images folder is written as images/whatever.jpg." });
  const shown = pictureSrc(b);
  if (shown){
    const prev = el("div","bfield");
    const img = el("img","bpreview"); img.src = shown; img.alt = "";
    img.addEventListener("error", () => {
      img.hidden = true;
      prev.appendChild(el("p","bhelp warn", b.imgId
        ? "That upload could not be loaded back."
        : "That address did not load a picture."));
    });
    prev.appendChild(img);
    if (b.imgId) prev.appendChild(el("p","bhelp","Kept in the database, not in the public site folder."));
    add(prev);
  }
  F("Caption underneath (optional)", "caption");
  F("Instruction above it (optional)", "note");
  settings(() => {
    F("Words for a screen reader (optional)", "alt",
      { help:"Read out to anyone who cannot see the picture. The caption is used if this is left empty." });
    pickRow("How big", "size",
      [["full","Full width"],["large","Large"],["medium","Medium"],["small","Small"],["custom","Exact"]]);
    if (b.size === "custom")
      F("How wide", "width", { help:"A number of pixels, such as 320, or a share of the width, such as 60%." });
    pickRow("Beside the next task", "beside",
      [["","No, on its own"],["left","Picture on the left"],["right","Picture on the right"]],
      "Only works on a page with something after the picture. They share a line on a computer and stack on a phone.");
    /* Where it sits across the page is only a question once there is room
       either side of it. Full width has nowhere to go, and standing beside a
       task the row has already decided which side it is on. */
    if (!b.beside && b.size && b.size !== "full")
      pickRow("Where it sits", "align", [["left","Left"],["centre","Middle"],["right","Right"]]);
    toggleRow([["frame","Border", true]], "Style");
  });
};

/* A PDF shown on the page, a knowledge organiser most often. The PDF itself
   is never kept: author-pdf.js reads each page into a picture as it is
   chosen, because a picture is what every phone and iPad can show and a
   PDF is not. So the task is a list of pictures, and choosing again
   replaces the lot. */
EDITORS.pdfview = function(b, k){
  const { F, add, redraw, settings } = k;
  F("Heading (optional)", "heading");
  F("Instruction above it (optional)", "task", { area:true, rows:2 });
  const pages = Array.isArray(b.pages) ? b.pages : [];
  const up = el("div","bfield");
  up.appendChild(el("label","","The PDF"));
  const row = el("div","brow");
  const pick = el("button","btn-ghost bmini2", pages.length ? "Choose a different PDF" : "Choose a PDF");
  const file = el("input","sb-picker");
  file.type = "file"; file.accept = "application/pdf,.pdf";
  const said = el("span","bhelp","");
  pick.addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const f = file.files && file.files[0];
    file.value = "";
    if (!f) return;
    if (!window.readPdfPages){ said.textContent = "The PDF reader is missing from this page. Reload and try again."; said.classList.add("warn"); return; }
    pick.disabled = true;
    said.classList.remove("warn");
    said.textContent = "Opening the PDF…";
    try{
      const got = await window.readPdfPages(f, (n, of) => {
        said.textContent = "Saving page " + n + " of " + of + "…";
      });
      b.pages = got.pages;
      b.name = f.name;
      b.cut = got.total > got.kept ? got.total : undefined;
      redraw(); schedulePreview();
    }catch(e){
      pick.disabled = false;
      said.textContent = e.message || "That PDF could not be read.";
      said.classList.add("warn");
    }
  });
  row.appendChild(pick);
  if (pages.length){
    const drop = el("button","btn-ghost bmini2","Remove it");
    drop.addEventListener("click", () => { b.pages = []; b.name = ""; b.cut = undefined; redraw(); schedulePreview(); });
    row.appendChild(drop);
  }
  row.appendChild(said);
  up.appendChild(row);
  up.appendChild(file);
  add(up);
  if (pages.length){
    const prev = el("div","bfield");
    const strip = el("div","pdf-thumbs");
    pages.forEach((p, i) => {
      const img = el("img","pdf-thumb");
      img.src = p.imgId ? pictureSrc({ imgId: p.imgId }) : (p.src || "");
      img.alt = "Page " + (i + 1);
      strip.appendChild(img);
    });
    prev.appendChild(strip);
    const n = pages.length === 1 ? "1 page" : pages.length + " pages";
    prev.appendChild(el("p","bhelp",
      (b.name ? b.name + ", " : "") + n + ", kept as pictures so it shows on phones and iPads too."
      + (b.cut ? " It had " + b.cut + " pages, and only the first " + pages.length + " were kept." : "")));
    add(prev);
  } else {
    add(el("p","bhelp","Up to " + (window.PDF_MAX_PAGES || 10) + " pages. Each page becomes a picture, which takes a moment."));
  }
  settings(() => {
    F("Where to download it (optional)", "url",
      { help:"Adds a Download button, for printing it at home. A file in the site's files folder is written "
           + "as files/Year 9/whatever.pdf; a OneDrive link works too." });
    F("Words for a screen reader (optional)", "alt",
      { help:"What the PDF is about, read out to anyone who cannot see the pages." });
  });
};

/* A video file played on the page, placed the way a picture is. There is no
   upload: a video is too big for the database, so it is always an address,
   which can be the site's own files folder. */
EDITORS.video = function(b, k){
  const { F, toggleRow, pickRow, add, settings } = k;
  F("The address of the video", "url",
    { help:"An .mp4 or .webm file. One in the site's files folder is written as files/whatever.mp4. "
         + "For YouTube use Video instead. A OneDrive or Teams link will not play here." });
  const src = String(b.url || "").trim();
  if (src){
    const prev = el("div","bfield");
    const v = document.createElement("video");
    v.className = "bpreview"; v.src = src; v.controls = true; v.muted = true; v.preload = "metadata";
    v.addEventListener("error", () => {
      v.hidden = true;
      prev.appendChild(el("p","bhelp warn",
        "That address did not load a video this browser can play. An .avi, .wmv or .mov needs saving as .mp4 first."));
    });
    prev.appendChild(v);
    add(prev);
  }
  F("Caption underneath (optional)", "caption");
  F("Instruction above it (optional)", "note");
  settings(() => {
    pickRow("Sound", "sound", [["on","On"],["muted","Starts muted"],["off","Always muted"]],
      "Starts muted: they can turn it up with the speaker on the play bar. Always muted: it stays silent even if they try.");
    toggleRow([["autoplay","Plays by itself", false], ["loop","Loops", false], ["controls","Play bar", true]], "Playing",
      "A video that plays by itself starts silent, because browsers will not start one with sound; it pauses when it is "
      + "out of sight and carries on when it is back. With no play bar, clicking the video plays and pauses it.");
    F("Start at (seconds, optional)", "start", { placeholder:"0" });
    F("Stop at (seconds, optional)", "end", { help:"Leave empty to play to the end." });
    pickRow("How big", "size",
      [["full","Full width"],["large","Large"],["medium","Medium"],["small","Small"],["custom","Exact"]]);
    if (b.size === "custom")
      F("How wide", "width", { help:"A number of pixels, such as 320, or a share of the width, such as 60%." });
    if (b.size && b.size !== "full")
      pickRow("Where it sits", "align", [["left","Left"],["centre","Middle"],["right","Right"]]);
    toggleRow([["frame","Border", true]], "Style");
  });
};

EDITORS.pastelink = function(b, k){
  const { F } = k;
  F("Heading (optional)", "heading");
  F("What should they paste?", "task", { area:true, rows:2 });
};

EDITORS.code = function(b, k){
  const { add, redraw } = k;
  const w = el("div","bfield");
  w.appendChild(el("label","","Which kind of code?"));
  const row = el("div","brow");
  const py = el("button","btn-primary bmini2","Python");
  py.addEventListener("click", () => {
    const made = BLANK.ide();
    Object.keys(b).forEach(k => delete b[k]);
    Object.assign(b, made);
    redraw(); schedulePreview();
  });
  const web = el("button","btn-primary bmini2","HTML, CSS and JavaScript");
  web.addEventListener("click", () => {
    const made = BLANK.web();
    Object.keys(b).forEach(k => delete b[k]);
    Object.assign(b, made);
    redraw(); schedulePreview();
  });
  const blocks = el("button","btn-primary bmini2","Blocks (Scratch)");
  blocks.addEventListener("click", () => {
    const made = BLANK.scratch();
    Object.keys(b).forEach(k => delete b[k]);
    Object.assign(b, made);
    redraw(); schedulePreview();
  });
  row.appendChild(py); row.appendChild(web); row.appendChild(blocks);
  row.appendChild(helpDot("Pick one and the right options appear. You can delete the task and start again if you change your mind."));
  w.appendChild(row);
  add(w);
};

EDITORS.web = function(b, k){
  const { F, R, toggleRow, add, redraw, settings } = k;
  F("Heading (optional)", "title");
  R("Subheading (optional)", "task", { rows:2 });
  settings(() => {
    const fw = el("div","bfield");
    fw.appendChild(el("label","","Which files can they use?"));
    const frow = el("div","brow");
    if (!b.files) b.files = ["html","css","js"];
    [["html","index.html"],["css","style.css"],["js","script.js"]].forEach(pair => {
      const on = b.files.indexOf(pair[0]) >= 0;
      const btn = el("button","btn-ghost bmini2" + (on ? " right" : ""), pair[1] + ": " + (on ? "on" : "off"));
      btn.addEventListener("click", () => {
        if (on){ if (b.files.length > 1) b.files = b.files.filter(x => x !== pair[0]); }
        else b.files = ["html","css","js"].filter(x => x === pair[0] || b.files.indexOf(x) >= 0);
        redraw(); schedulePreview();
      });
      frow.appendChild(btn);
    });
    fw.appendChild(frow); add(fw);
  });
  if (b.files.indexOf("html") >= 0) F("Starting HTML", "html", { area:true, rows:6, mono:true });
  if (b.files.indexOf("css") >= 0) F("Starting CSS", "css", { area:true, rows:5, mono:true });
  if (b.files.indexOf("js") >= 0) F("Starting JavaScript", "js", { area:true, rows:5, mono:true });
  settings(() => {
    toggleRow([["run","Running", true], ["edit","Editing", true],
               ["help","Help", true], ["tooltips","Tooltips", true],
               ["autocomplete","Autocomplete", true],
               ["addFiles","Students can add files", false]],
              null,
              "With Autocomplete on, a little list of tag names, properties and words they have "
              + "already used appears as they type. Arrow keys or a tap to choose, Enter or Tab to "
              + "take it. The rest of the typing help stays either way: closing tags written for "
              + "them, brackets and quotes in pairs, and Backspace taking a whole indent.");
    F("Code must contain (optional)", "expect",
      { help:"Leave empty unless you want Continue to wait until their code has this in it." });
  });
  /* what they are marked against, in the body where it can be seen */
  checklistField(b, k);
  modelField(b, k);
};

/* Step by step instructions beside a coding task (steps.js on the lesson
   page). One box per step for what to do, an optional one for the code that
   step adds, and an optional tip. Kept short on purpose: a step that needs
   three sentences is two steps. */
function stepsField(b, k, what){
  const { add, redraw } = k;
  if (!Array.isArray(b.steps)) b.steps = [];
  const w = el("div","bfield steps-edit");
  w.dataset.key = "steps";
  w.appendChild(el("label","", "Step by step (optional)"));
  w.appendChild(el("p","bhelp", b.steps.length
    ? "Shown beside the " + what + ", one step at a time with Back and Next. Students can always move on. "
      + "Put <b> and </b> round words to make them bold, and <code> and </code> round code."
    : "Instructions shown beside the " + what + ", one step at a time with big Back and Next buttons. "
      + "Best for following a tutorial: what to do, then the code to add."));
  const changed = () => { saveDraft(); schedulePreview(); };
  b.steps.forEach((st, i) => {
    const card = el("div","steps-edit-card");
    const top = el("div","brow");
    top.appendChild(el("b","", "Step " + (i + 1)));
    const up = el("button","btn-ghost bmini","\u2191"); up.title = "Move up"; up.disabled = i === 0;
    const down = el("button","btn-ghost bmini","\u2193"); down.title = "Move down"; down.disabled = i === b.steps.length - 1;
    const del = el("button","btn-ghost bmini","\u2715"); del.title = "Remove this step";
    up.addEventListener("click", () => { b.steps.splice(i - 1, 0, b.steps.splice(i, 1)[0]); redraw(); changed(); });
    down.addEventListener("click", () => { b.steps.splice(i + 1, 0, b.steps.splice(i, 1)[0]); redraw(); changed(); });
    del.addEventListener("click", () => { b.steps.splice(i, 1); redraw(); changed(); });
    [up, down, del].forEach(x => top.appendChild(x));
    card.appendChild(top);
    const box = (key, words, opts) => {
      const input = el(opts.area ? "textarea" : "input");
      if (opts.area) input.rows = opts.rows || 2;
      if (opts.mono) input.className = "mono";
      input.placeholder = words;
      input.value = st[key] || "";
      input.addEventListener("input", () => { st[key] = input.value; changed(); });
      card.appendChild(input);
    };
    box("text", "What to do, in a sentence or two", { area:true, rows:2 });
    box("code", what === "code" ? "The code for this step (optional)" : "Blocks to use, written out (optional)", { area:true, rows:3, mono:true });
    box("tip", "A tip, such as what to do if it goes wrong (optional)", {});
    w.appendChild(card);
  });
  const more = el("button","btn-ghost bmini2", "+ Add a step");
  more.addEventListener("click", () => { b.steps.push({ text:"", code:"", tip:"" }); redraw(); changed(); });
  w.appendChild(more);
  add(w);
}

/* Block coding: the Scratch editor, starting from a project the teacher
   builds in the same editor, or from the new-project cat. */
EDITORS.scratch = function(b, k){
  const { F, R, add, redraw } = k;
  F("Heading (optional)", "title");
  R("Subheading (optional)", "task", { rows:2 });
  R("Instructions (optional)", "instructions", { rows:8,
    placeholder: "What to make, step by step. Start with the fun part: a sprite and something to draw.",
    help: "Shown in an Instructions tab beside the editor. Students see it first, and the Scratch tab pulses until they open it." });
  stepsField(b, k, "Scratch editor");
  const w = el("div","bfield");
  w.appendChild(el("label","","Starter project"));
  const has = !!(b.project && typeof b.project === "object");
  const own = has && b.own ? Object.keys(b.own).reduce((n, key) => n + String(b.own[key]).length, 0) : 0;
  w.appendChild(el("p","bhelp", has
    ? window.scratchHub.describe(b.project)
      + (own ? ", with " + Math.max(1, Math.round(own * 3 / 4 / 1024)) + "KB of your own pictures and sounds" : "")
    : "None yet: they start with the cat on a blank stage, as a new Scratch project does."));
  const row = el("div","brow");
  const edit = el("button","btn-primary bmini2", has ? "Edit the starter project" : "Build a starter project");
  edit.type = "button";
  edit.addEventListener("click", () => openScratchStarter(b, redraw));
  row.appendChild(edit);
  if (has){
    const drop = el("button","btn-ghost bmini2","Remove it");
    drop.type = "button";
    drop.addEventListener("click", () => {
      delete b.project; delete b.own;
      saveDraft(); redraw(); schedulePreview();
    });
    row.appendChild(drop);
  }
  row.appendChild(helpDot(["Opens the block editor. Build what every student starts from: sprites, "
    + "backdrops, scripts to finish off. You can also open a .sb3 file saved from Scratch.",
    "Your own pictures and sounds can go in here, up to about 300KB of them, because the starter is "
    + "kept inside the lesson. Students cannot upload or record their own. Sprites, backdrops and "
    + "sounds from the Scratch library take up no room at all."]));
  w.appendChild(row);
  add(w);
  checklistField(b, k);
};

/* The starter project's own editor, over the whole builder: the block
   editor needs the room, and a pop-up the size of the others would leave
   it unusable. Nothing changes on the task until Use this is pressed. */
function openScratchStarter(b, done){
  const back = el("div","scratch-starter");
  back.setAttribute("role", "dialog");
  back.setAttribute("aria-label", "Starter project");
  const bar = el("div","scratch-starter-bar");
  bar.appendChild(el("b","","Starter project"));
  bar.appendChild(el("span","scratch-starter-note",
    "What every student starts from. You can upload and record here; they cannot."));
  const file = document.createElement("input");
  file.type = "file"; file.accept = ".sb3"; file.hidden = true;
  const loadBtn = el("button","btn-ghost bmini2","Open a .sb3 file\u2026");
  const newBtn = el("button","btn-ghost bmini2","Start again from new");
  const useBtn = el("button","btn-primary bmini2","Use this as the starter");
  const cancelBtn = el("button","btn-ghost bmini2","Cancel");
  [loadBtn, newBtn, useBtn, cancelBtn].forEach(x => { x.type = "button"; x.disabled = true; bar.appendChild(x); });
  cancelBtn.disabled = false;
  bar.appendChild(file);
  const err = el("p","scratch-starter-err");
  err.setAttribute("role", "alert");
  err.hidden = true;
  const holder = el("div","scratch-starter-box");
  back.appendChild(bar); back.appendChild(err); back.appendChild(holder);
  document.body.appendChild(back);
  document.body.classList.add("scratch-fullpage");

  const close = () => { back.remove(); document.body.classList.remove("scratch-fullpage"); };
  const say = (text) => { err.textContent = text; err.hidden = !text; };
  const ed = window.scratchHub.mount(holder, {
    project: (b.project && typeof b.project === "object") ? b.project : null,
    own: b.own || null,
    mode: "teacher",
    limits: { project: 300000, own: 300000 }
  });
  let hs = null;
  ed.ready.then(got => {
    hs = got;
    if (!hs){ say("The block editor could not start here. Try refreshing the page."); return; }
    [loadBtn, newBtn, useBtn].forEach(x => { x.disabled = false; });
  });
  cancelBtn.addEventListener("click", close);
  loadBtn.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const f = file.files && file.files[0];
    file.value = "";
    if (!f || !hs) return;
    say("");
    f.arrayBuffer()
      .then(buf => hs.loadFile(buf))
      .catch(() => say("That file could not be opened. It needs to be a project saved from Scratch 3 (.sb3)."));
  });
  newBtn.addEventListener("click", () => { if (hs){ say(""); hs.load(null, null); } });
  useBtn.addEventListener("click", () => {
    if (!hs) return;
    const snap = hs.snapshot();
    if (!snap || snap.problem){
      say((snap && snap.problem ? snap.problem.replace(/\bsave\b/, "use as a starter") : "")
        || "The project could not be read.");
      return;
    }
    b.project = snap.project;
    if (Object.keys(snap.own || {}).length) b.own = snap.own; else delete b.own;
    saveDraft(); schedulePreview();
    close();
    if (done) done();
  });
}

EDITORS.ide = function(b, k){
  const { F, R, PY, toggleRow, add, redraw, settings } = k;
  F("Heading (optional)", "title");
  R("Subheading (optional)", "task", { rows:2 });
  /* Carrying on from an earlier task: the box below is then only what they
     see if that task was left empty. */
  {
    const earlier = earlierCodeTasks(b);
    const w = el("div","bfield");
    w.appendChild(el("label","","Start from"));
    const sel = document.createElement("select");
    const none = document.createElement("option");
    none.value = ""; none.textContent = "The starter code below";
    sel.appendChild(none);
    earlier.forEach(entry => {
      const o = document.createElement("option");
      o.value = entry.task.key;
      o.textContent = codeTaskLabel(entry);
      sel.appendChild(o);
    });
    sel.value = b.startFrom || "";
    sel.addEventListener("change", () => {
      b.startFrom = sel.value || undefined;
      saveDraft(); redraw(); schedulePreview();
    });
    const startHelp = ["Pick an earlier Python task and their code from it is put in "
                       + "here when they open this one, so they can keep building on "
                       + "it. It is fetched again each time they come back, and when "
                       + "they tick to open an extension, so it is their newest code "
                       + "rather than whatever was there when the page was drawn.",
                       "Anything they have written here themselves is left alone, and "
                       + "Reset takes them back to the earlier task rather than to an "
                       + "empty box."];
    if (!earlier.length) startHelp.unshift("Nothing to start from yet: this is the first Python task.");
    w.appendChild(withHelp(sel, startHelp));
    add(w);
    /* Nothing to write when the code comes from somewhere else: a starter box
       sitting under it only invites a teacher to fill in something a student
       will never see. */
    if (!b.startFrom) PY("Starter code", "starter");
    stepsField(b, k, "code");
  }
  /* A follow-up task's checklist can be whatever the student has not yet
     ticked on the tasks before it: a response task after a practical, or
     a catch-up task at the end of a lesson. Its own lines, if it has any,
     come after those. */
  {
    const earlier = earlierCodeTasks(b).filter(e => Array.isArray(e.task.checks) && e.task.checks.length);
    if (earlier.length || b.checksFrom){
      const w = el("div","bfield");
      w.appendChild(el("label","","Checklist lines still to do"));
      const row = el("div","brow");
      const on = !!b.checksFrom;
      const btn = el("button","btn-ghost bmini2" + (on ? " right" : ""),
        "From earlier tasks: " + (on ? "on" : "off"));
      btn.addEventListener("click", () => {
        if (on) delete b.checksFrom; else b.checksFrom = true;
        saveDraft(); redraw(); schedulePreview();
      });
      row.appendChild(btn);
      row.appendChild(helpDot(["Turn this on and the checklist starts with every line the student " +
        "has not ticked yet on the coding tasks " + (respEditing ? "in the lesson" : "before this one") +
        ", each worded as it was there. Any lines you add below come after those.",
        "Pair it with Start from, so they carry on with their own code and can see what is left to do. " +
        "A student who ticked everything is told so, and the box is theirs to improve their program."]));
      w.appendChild(row);
      add(w);
    }
  }
  settings(() => {
    toggleRow([["turtle","Turtle canvas", false],
               ["run","Running", true],
               ["edit","Editing", true], ["help","Help", true], ["tooltips","Tooltips", true],
               ["autocomplete","Autocomplete", true], ["helpful","Helpful IDE", false]],
              null,
              ["With Helpful IDE on, mistakes are explained one at a time in a yellow card under the "
              + "code: which line, what is wrong and how to fix it, with a button to jump to the line "
              + "and, where it is safe, one to fix it. It looks harder than usual for the mistakes "
              + "beginners make, such as a missing colon, a line not pushed in, capital letters on "
              + "print or if, text with no quote marks and answer == \"B\" or \"b\". When the program "
              + "stops with an error, the card says what Python meant in plain words. Best for "
              + "students who find errors hard to read.",
              "With Autocomplete on, a little list of words appears as they type: keywords, "
              + "built-in functions, what is in random or turtle, and the variables they have "
              + "made themselves. Arrow keys or a tap to choose, Enter or Tab to take it. The "
              + "rest of the typing help stays either way: brackets and quotes in pairs, and "
              + "Backspace taking a whole indent."]);
  });
  /* what they are marked against, in the body where it can be seen */
  checklistField(b, k);
  modelField(b, k);
};

EDITORS.question = function(b, k){
  const { F, R, add, redraw, settings } = k;
  F("Heading (optional)", "heading");
  R("Context (optional)", "context", { rows:3 });
  R("The question", "prompt", { rows:2 });
  settings(() => {
    const ww = el("div","bfield");
    ww.appendChild(el("label","","Recommended word count"));
    const wrow = el("div","stepper");
    const less = el("button","btn-ghost iconbtn","\u2212");
    const num = el("input"); num.type = "number"; num.className = "stepnum";
    num.value = String(b.minWords === undefined ? 20 : b.minWords);
    const more = el("button","btn-ghost iconbtn","+");
    const setW = (v) => { b.minWords = Math.max(0, v); num.value = String(b.minWords); saveDraft(); schedulePreview(); };
    less.addEventListener("click", () => setW((parseInt(num.value, 10) || 0) - 5));
    more.addEventListener("click", () => setW((parseInt(num.value, 10) || 0) + 5));
    num.addEventListener("input", () => { b.minWords = Math.max(0, parseInt(num.value, 10) || 0); saveDraft(); schedulePreview(); });
    wrow.appendChild(less); wrow.appendChild(num); wrow.appendChild(more);
    ww.appendChild(wrow);
    add(ww);

    /* How tall the answer box starts, in lines. One setting for every box in
       the task: several questions sharing a heading are usually asking for
       answers of about the same size. The box still scrolls and can be
       dragged taller, so this is how much room it looks like there is, not a
       limit on what can be written. */
    const lw = el("div","bfield");
    lw.appendChild(el("label","","Lines shown in the answer box"));
    const lrow = el("div","stepper");
    const lless = el("button","btn-ghost iconbtn","\u2212");
    const lnum = el("input"); lnum.type = "number"; lnum.className = "stepnum";
    lnum.min = "1"; lnum.max = "30";
    lnum.value = String(answerLines(b));
    const lmore = el("button","btn-ghost iconbtn","+");
    const setL = (v) => { b.lines = Math.max(1, Math.min(30, Math.round(Number(v) || 4)));
                          lnum.value = String(b.lines); saveDraft(); schedulePreview(); };
    lless.addEventListener("click", () => setL(answerLines(b) - 1));
    lmore.addEventListener("click", () => setL(answerLines(b) + 1));
    lnum.addEventListener("change", () => setL(lnum.value));
    lrow.appendChild(lless); lrow.appendChild(lnum); lrow.appendChild(lmore);
    lw.appendChild(withHelp(lrow, "How many lines of writing the box has room for before it scrolls. Four suits a sentence or two."));
    add(lw);
  });

  /* Written answers usually come in runs of two or three. Another one joins
     this task rather than becoming a task of its own: it shares the heading
     and the context already written above, and only needs its own question
     and its own recommended length. */
  if (!Array.isArray(b.extra)) b.extra = [];
  b.extra.forEach((q, k) => {
    const wrapx = el("div","bfield extraq");
    const head = el("div","brow");
    head.appendChild(el("label","","Question " + (k + 2)));
    const del = el("button","btn-ghost bmini","×");
    del.title = "Remove this question";
    /* Gone straight away, with Undo in the corner to put it back where it was. */
    del.addEventListener("click", () => {
      const gone = b.extra.splice(k, 1)[0];
      redraw(); schedulePreview(); saveDraft();
      if (window.hubUI) window.hubUI.toast("Question " + (k + 2) + " removed", { action:"Undo", onAction: () => {
        b.extra.splice(Math.min(k, b.extra.length), 0, gone);
        redraw(); schedulePreview(); saveDraft();
      } });
    });
    head.appendChild(del);
    wrapx.appendChild(head);

    const ed = window.richText(q.prompt || "", (html) => { q.prompt = html; saveDraft(); schedulePreview(); },
                               { rows:2 });
    wrapx.appendChild(ed);

    const rowx = el("div","brow");
    rowx.appendChild(el("label","","Recommended word count"));
    const st = el("div","stepper");
    const lessx = el("button","btn-ghost iconbtn","−");
    const numx = el("input"); numx.type = "number"; numx.className = "stepnum";
    numx.value = String(q.minWords === undefined ? 20 : q.minWords);
    const morex = el("button","btn-ghost iconbtn","+");
    const setx = (v) => { q.minWords = Math.max(0, v); numx.value = String(q.minWords); saveDraft(); schedulePreview(); };
    lessx.addEventListener("click", () => setx((parseInt(numx.value,10) || 0) - 5));
    morex.addEventListener("click", () => setx((parseInt(numx.value,10) || 0) + 5));
    numx.addEventListener("input", () => { q.minWords = Math.max(0, parseInt(numx.value,10) || 0); saveDraft(); schedulePreview(); });
    st.appendChild(lessx); st.appendChild(numx); st.appendChild(morex);
    rowx.appendChild(st);
    wrapx.appendChild(rowx);
    add(wrapx);
  });

  const another = el("button","btn-ghost bmini2","+ Another question");
  another.addEventListener("click", () => {
    b.extra.push({ prompt:"", minWords:20 });
    redraw(); schedulePreview();
  });
  add(another);
};

EDITORS.quiz = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  if (!b.questions) b.questions = [{ q:"", options:["",""], answer:0, hint:"" }];
  b.questions.forEach((q, qi) => {
    const box = el("div","qsub");
    const qh = el("div","qsub-head");
    qh.appendChild(el("b","", "Question " + (qi + 1)));
    if (b.questions.length > 1){
      const rm = el("button","btn-ghost bmini","\u2715"); rm.title = "Remove this question";
      rm.addEventListener("click", () => askDelete("Question " + (qi + 1), () => { b.questions.splice(qi, 1); redraw(); schedulePreview(); }));
      qh.appendChild(rm);
    }
    box.appendChild(qh);
    const qw = el("div","bfield"); qw.dataset.key = "quizq";   // the new layout writes these on the page
    qw.appendChild(el("label","","Question"));
    /* A quiz question can want a line of code or a bold word in it, so it
       gets the same formatting bar as everything else a teacher writes. */
    qw.appendChild(window.richText(q.q || "",
      (html) => { q.q = html; saveDraft(); schedulePreview(); }, { rows: 2 }));
    box.appendChild(qw);
    if (!q.answers) q.answers = [q.answer === undefined ? 0 : q.answer];
    const ow = el("div","bfield"); ow.dataset.key = "quizopts";
    const many = q.answers.length > 1;
    ow.appendChild(el("label","", many ? "Options (tick every right answer)" : "Options (tick the right one)"));
    (q.options || []).forEach((val, k) => {
      const row = el("div","brow");
      const inp = el("input"); inp.value = val;
      inp.addEventListener("input", () => { q.options[k] = inp.value; saveDraft(); schedulePreview(); });
      row.appendChild(inp);
      const isRight = q.answers.indexOf(k) >= 0;
      const pick = el("button","btn-ghost bmini" + (isRight ? " right" : ""), "\u2713");
      pick.title = isRight ? "A correct answer, click to unmark" : "Mark as a correct answer";
      pick.addEventListener("click", () => {
        const at = q.answers.indexOf(k);
        if (at >= 0){ if (q.answers.length > 1) q.answers.splice(at, 1); }
        else q.answers.push(k);
        q.answers.sort((x, y) => x - y);
        redraw(); schedulePreview();
      });
      row.appendChild(pick);
      const del = el("button","btn-ghost bmini","\u2715");
      del.addEventListener("click", () => {
        q.options.splice(k, 1);
        q.answers = q.answers.filter(a => a !== k).map(a => a > k ? a - 1 : a);
        if (!q.answers.length) q.answers = [0];
        redraw(); schedulePreview();
      });
      row.appendChild(del);
      ow.appendChild(row);
    });
    const addOpt = el("button","btn-ghost bmini2","+ Add another option");
    addOpt.addEventListener("click", () => { q.options.push(""); redraw(); });
    const optFoot = el("div","brow");
    optFoot.appendChild(addOpt);
    optFoot.appendChild(helpDot(q.answers.length > 1
      ? "Students must tick all " + q.answers.length + " to get it right."
      : "Tick a second option to make it a multiple-answer question."));
    ow.appendChild(optFoot); box.appendChild(ow);
    /* The lesson page has always been able to show this; there was simply
       nowhere to write it. */
    const yw = el("div","bfield");
    yw.appendChild(el("label","","Sentence to display when they get it right"));
    const yi = el("input"); yi.value = q.why || "";
    yi.addEventListener("input", () => { q.why = yi.value; saveDraft(); schedulePreview(); });
    yw.appendChild(yi); box.appendChild(yw);
    const hw = el("div","bfield");
    hw.appendChild(el("label","","Hint if they get it wrong"));
    const hi = el("input"); hi.value = q.hint || "";
    hi.addEventListener("input", () => { q.hint = hi.value; saveDraft(); schedulePreview(); });
    hw.appendChild(hi); box.appendChild(hw);
    add(box);
  });
  const addQ = el("button","btn-ghost bmini2","+ Add another question");
  addQ.addEventListener("click", () => { b.questions.push({ q:"", options:["",""], answer:0, hint:"", why:"" }); redraw(); schedulePreview(); });
  add(addQ);

  /* How well they have to do, and whether the rest of the page waits for
     it, is set from the eye in this card's top corner, alongside the same
     choice every other task that can be marked has. */
};

EDITORS.page = function(b, k){
  const { F, R, toggleRow, settings, add, paintHead } = k;
  /* All pages is for reading the shape of a lesson and shifting things
     about, so it leaves out everything that is writing rather than
     arranging. One page at a time is drawn by pageView() instead of a card,
     so the boxes below are only reached by a page card() draws outside
     the All pages view. */
  if (!viewAll){
    F("Title", "title", { then: paintHead });
    R("Subtitle (optional)", "task", { rows:2 });
    settings(() => pageToggles(toggleRow));
  }
  if (!b.blocks) b.blocks = [];
  childList(() => b.blocks, { adder: !viewAll,
    empty: viewAll ? "Nothing on this page yet." : "" }).forEach(add);
};

EDITORS.extension = function(b, k){
  const { F, R, add, toggleRow, settings } = k;
  F("Heading (optional)", "title");
  R("Subtitle (optional)", "task", { rows:2, help:[
    "The lesson shows “Finished early?” with a box to tick, and these open "
    + "when it is ticked. They never hold anybody up, so nobody is asked to "
    + "complete them.",
    "The subtitle is shown under “Finished early?” once they open it."] });
  /* Off unless asked for, so every extension made before this keeps the
     box a student can tick whenever they like. */
  settings(() => toggleRow([["waitForPage","Wait for the page", false]], "Opening",
    ["When this is on, the box cannot be ticked until every other task on the "
     + "page is finished, and the student is told how many are left. A quiz with "
     + "a pass mark counts once it is passed; everything else has to be right, "
     + "with every checklist line ticked. A Choose your challenge is left out, "
     + "because which level a student picks is up to them."]));
  if (!b.blocks) b.blocks = [];
  childList(() => b.blocks, { inside:"extension" }).forEach(add);
};

EDITORS.group = function(b, k){
  const { F, R, add } = k;
  F("Heading (optional)", "title");
  R("Subtitle (optional)", "task", { rows:2, help:[
    "A group keeps several tasks together as one thing. Everything in it is "
    + "on the page from the start and counts the same as it would on its own: "
    + "it is a way of building a piece of work once and dropping it into as "
    + "many lessons as you like, not a way of hiding anything.",
    "Leave both boxes empty and the tasks simply follow one another."] });
  if (!b.blocks) b.blocks = [];
  childList(() => b.blocks, { inside:"group" }).forEach(add);
};

EDITORS.choice = function(b, k){
  const { F, R, add, redraw } = k;
  F("Heading (optional)", "title");
  R("What they are choosing between", "prompt", { rows:2 });
  if (!Array.isArray(b.options)) b.options = [];
  b.options.forEach((opt, n) => {
    if (!opt.blocks) opt.blocks = [];
    const w = el("div","bfield choiceopt");
    const lab = el("div","brow");
    const name = el("input");
    name.placeholder = "Choice " + String.fromCharCode(65 + n);
    name.value = opt.label || "";
    name.addEventListener("input", () => { opt.label = name.value; saveDraft(); schedulePreview(); });
    lab.appendChild(name);
    if (b.options.length > 2){
      const del = el("button","btn-ghost bmini","×");
      del.title = "Remove this choice";
      del.addEventListener("click", () => { b.options.splice(n, 1); redraw(); schedulePreview(); });
      lab.appendChild(del);
    }
    w.appendChild(lab);
    childList(() => opt.blocks, { inside:"choice",
      empty:"What they get for this choice. Press + Add task." }).forEach(x => w.appendChild(x));
    add(w);
  });
  const another = el("button","btn-ghost bmini2","+ Another choice");
  another.addEventListener("click", () => { b.options.push({ label:"", blocks:[] }); redraw(); schedulePreview(); });
  add(another);
  k.settings(() => k.toggleRow([["swap", "Continue moves to a choice not tried yet", false]], "Options",
    "With this on, pressing Continue after one choice opens the other instead of the next page, if they have not touched it. It does this once for each choice."));
};

EDITORS.image = function(b, k){
  const { F, toggleRow, pickRow, settings } = k;
  /* A Screenshot task takes a picture, a Photoshop file or a Blender file,
     never two at once. The choice is saved as the psd and blend flags the
     lesson page reads, so `handin` only lives between a press and the
     redraw it causes. */
  if (b.handin !== undefined){
    if (b.handin === "psd") b.psd = true; else delete b.psd;
    if (b.handin === "blend") b.blend = true; else delete b.blend;
    delete b.handin;
  }
  if (b.psd === true) delete b.blend;
  const fromFile = b.psd === true ? "psd" : b.blend === true ? "blend" : "";
  F("Heading (optional)", "title"); F("Instruction (optional)", "task", { area:true, rows:2 });
  /* A checklist only means something on a task that takes a file: a
     plain screenshot has nothing in it to tick a line off. */
  if (fromFile) checklistField(b, k, fromFile);
  /* For a screenshot taken again, after feedback: Original and Updated
     tabs over the new picture, the original being the first other
     screenshot in the lesson the student has one for. Off unless asked. */
  settings(() => {
    toggleRow([["compare","Compare with an earlier screenshot", false]], "Options",
      "After pasting, the student can switch between this screenshot and their earlier one from the same lesson. " +
      "Nothing changes for a student who has no earlier screenshot.");
    /* The file stays on their computer: only the picture read from it, and
       a short account of its layers, are saved. */
    b.handin = fromFile || "picture";
    pickRow("What they hand in", "handin",
      [["picture","A screenshot"], ["psd","Photoshop file"], ["blend","Blender file"]],
      "With a file, the student chooses it instead of pasting. It is read on their computer and never saved: " +
      "only a picture and a short account of what is in it are. For Photoshop that is its layers, layer styles, " +
      "masks, text and history. For Blender it is the objects, modifiers, materials, lights, camera and animation, " +
      "and the student can add their render as the picture.");
    delete b.handin;
  });
};

EDITORS.frame = function(b, k){
  const { F, toggleRow, settings } = k;
  F("Heading (optional)", "heading");
  F("Address of the page", "url");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  settings(() => {
    F("Width", "width", { help:"A number of pixels, or something like 100%." });
    F("Height", "height");
    toggleRow([["confirm","Confirmation", false]]);
  });
};

EDITORS.embed = function(b, k){
  const { F, R, toggleRow, add, settings } = k;
  F("YouTube link, video id, or the whole embed code", "url", { area:true, rows:2 });
  const shown = toEmbed(b.url);
  const note = el("p","bhelp", shown ? "Will be embedded as: " + shown : "Paste any YouTube address, it gets tidied up automatically.");
  if (shown && !/youtube\.com\/embed\//.test(shown)) note.className = "bhelp warn";
  add(note);
  F("Heading (optional)", "title");
  R("Subheading (optional)", "note", { rows:2 });
  settings(() => {
    toggleRow([["confirm","Confirmation", false]]);
  });
};

EDITORS.link = function(b, k){
  const { F, toggleRow, settings } = k;
  F("Heading (optional)", "heading");
  F("Address", "url",
    { help: b.download ? "A file in the site's files folder is written as files/whatever.psd." : "" });
  F("Button label", "title");
  F("What to do there (optional)", "task", { area:true, rows:2 });
  settings(() => {
    /* A starter file a student opens in another program, a .psd for
       Photoshop say: the button saves it instead of opening a tab. */
    toggleRow([["download","A file to download", false], ["confirm","Confirmation", false]], "",
      "On for a starter file a student opens in another program, a .psd for Photoshop say. "
      + "The button saves the file instead of opening a new tab.");
    if (b.download)
      F("It opens in (optional)", "app",
        { placeholder:"Photoshop",
          help:"Named in the line under the button, so they know what should happen when they click the file." });
  });
};

EDITORS.mc = function(b, k){
  const { F, R, listField, settings } = k;
  R("Question", "prompt", { rows:2 });
  listField("Options (tick the right one)", "options",
    "Each option can hold a picture as well as words: paste one in, a screenshot of a Scratch block for example.",
    null, true);
  settings(() => {
    if (topicTags()) F("Topic tag", "topic", { help:"Used for Strength and Target feedback." });
  });
};

EDITORS.blanks = function(b, k){
  const { F, R, add, settings } = k;
  /* A rich box, not a line: an instruction is often a sentence or two, and
     a one-line input hid most of what was being typed. */
  R("Instruction (optional)", "prompt", { rows:2 });
  /* The sentence of a fill in the gaps, in a formatting box so it can have
     new lines, bold and code in it. What is saved keeps every answer inside
     [[ ]] as plain words, never as HTML: the marking on the lesson page, in
     the console and in progressmath all read the answers out of the brackets
     and compare them as typed, so "[[<=]]" has to stay "<=" and not become
     "&lt;=" or "<b>&lt;=</b>". Going into the box the answers are escaped
     again, or "[[<p>]]" would turn into a paragraph. A lesson written before
     this has plain text with no "rich" on it, and its new lines become line
     breaks in the box; it is only saved as HTML once it has been edited. */
  {
    const w = el("div","bfield");
    w.dataset.key = "text";
    w.appendChild(el("label","", "Sentence with gaps"));
    const raw = String(b.text || "");
    const shown = b.rich
      ? raw.replace(/\[\[(.*?)\]\]/g, (_, g) => "[[" + esc(g) + "]]")
      : esc(raw).replace(/\r?\n/g, "<br>");
    const ed = window.richText(shown, (html) => {
      const box = document.createElement("div");
      b.text = String(html || "").replace(/\[\[([\s\S]*?)\]\]/g, (_, g) => {
        box.innerHTML = g.replace(/<br\s*\/?>/gi, " ");
        return "[[" + box.textContent.replace(/\s+/g, " ").trim() + "]]";
      });
      b.rich = true;
      saveDraft(); schedulePreview();
    }, { rows: 3, upload: pasteUpload, imageSrc: (id) => pictureSrc({ imgId: id }) });
    w.appendChild(withHelp(ed, "Put the answers in double brackets: The [[cat]] sat on the [[mat]]."));
    add(w);
  }
  F("Extra wrong words for the dropdowns", "distractors");
  settings(() => {
    if (topicTags()) F("Topic tag", "topic");
  });
};

EDITORS.order = function(b, k){
  const { F, R, listField, settings } = k;
  R("Instruction (optional)", "prompt", { rows:2 });
  listField("Items in the CORRECT order", "items",
    "Students see them shuffled. Each item can hold a picture as well as words: paste one in.", null, true);
  settings(() => {
    if (topicTags()) F("Topic tag", "topic");
  });
};

/* The checklist is the same button on both kinds of coding task, and on a
   Photoshop or Blender task, whose lines are ticked from the file it is
   handed. `fromFile` says which of those two it is, empty for code. */
function checklistField(b, k, fromFile){
  const { add, toggleRow } = k;
  // once Python or web has been chosen
  const isWeb = b.type === "web";
  if (!Array.isArray(b.checks)) b.checks = [];
  const w = el("div","bfield");
  w.appendChild(el("label","","Checklist"));
  const n = b.checks.length;
  const open2 = el("button","btn-ghost bmini2",
    n ? "Edit the checklist (" + n + ")" : "+ Add a checklist");
  open2.addEventListener("click", () => checklistPopup(b, isWeb, fromFile));
  const checkRow = el("div","brow");
  checkRow.appendChild(open2);
  checkRow.appendChild(helpDot(fromFile === "blend"
    ? "Looks inside the Blender file they choose: how many models, materials, modifiers, lights, keyframes and so on. " +
      "It can tick a line on its own, or be a clue beside a line you tick yourself."
    : fromFile
    ? "Looks inside the Photoshop file they choose: how many text layers, shapes, layer styles and so on. " +
      "It can tick a line on its own, or be a clue beside a line you tick yourself."
    : "Students see these above the editor and press Check my work. Leave empty for no checklist."));
  w.appendChild(checkRow);
  add(w);
  /* A checklist kept off the page: still run, saved and marked, and still
     what the marking list and the Strength and Target are worked out from,
     but seen by nobody in the lesson, students or teachers. */
  if (n) toggleRow([["checksHidden","Hide the checklist", false]], "Checklist on the page",
    "Hidden, nobody sees the checklist in the lesson, but it still ticks itself and is still used " +
    "for the marking list and the Strength and Target in Mark work.");
}

/* A model answer program: the teacher's own finished version, which a
   student can run from a Try it button beside the checklist but never read.
   Folded to a button until there is one, like the other optional boxes. */
function modelField(b, k){
  const { F, PY, add, redraw } = k;
  const isWeb = b.type === "web";
  const keys = isWeb ? ["modelHtml","modelCss","modelJs"] : ["modelCode"];
  const has = keys.some(key => String(b[key] || "").trim());
  const help = "Students never see this code. A Try it button in the corner of the checklist "
    + "runs it in a pop-up, so they can see what the finished program should do.";
  if (!has && !isRevealed(b, "model")){
    const w = el("div","bfield");
    const row = el("div","brow");
    const btn = el("button","btn-ghost bmini2","+ Add a model answer program");
    btn.type = "button";
    btn.addEventListener("click", () => { reveal(b, "model"); redraw(); });
    row.appendChild(btn);
    row.appendChild(helpDot(help));
    w.appendChild(row);
    add(w);
    return;
  }
  if (isWeb){
    const on = b.files || ["html","css","js"];
    if (on.indexOf("html") >= 0) F("Model answer HTML", "modelHtml", { area:true, rows:5, mono:true, help });
    if (on.indexOf("css") >= 0) F("Model answer CSS", "modelCss", { area:true, rows:4, mono:true });
    if (on.indexOf("js") >= 0) F("Model answer JavaScript", "modelJs", { area:true, rows:4, mono:true });
  } else PY("Model answer program (students cannot see this code)", "modelCode", { help });
  const w = el("div","brow");
  const drop = el("button","btn-ghost bmini2","Remove the model answer");
  drop.type = "button";
  drop.addEventListener("click", () => {
    keys.forEach(key => { delete b[key]; });
    unreveal(b, "model");
    saveDraft(); redraw(); schedulePreview();
  });
  w.appendChild(drop);
  add(w);
}

EDITORS.keywords = function(b, k){
  const { F, R, add, redraw } = k;
  F("Heading (optional)", "title");
  R("Instruction (optional)", "task", { rows:2 });
  if (!Array.isArray(b.words)) b.words = [];
  const w = el("div","bfield");
  w.appendChild(el("label","","The keywords"));
  b.words.forEach((entry, k) => {
    const row = el("div","brow kwrow");
    const word = el("input");
    word.placeholder = "Keyword";
    word.value = entry.word || "";
    word.addEventListener("input", () => { entry.word = word.value; saveDraft(); schedulePreview(); });
    const hint = el("input");
    hint.placeholder = "Hint (optional)";
    hint.value = entry.hint || "";
    hint.addEventListener("input", () => { entry.hint = hint.value; saveDraft(); schedulePreview(); });
    row.appendChild(word); row.appendChild(hint);
    [["↑","Move up", () => { if (k){ b.words.splice(k-1,0,b.words.splice(k,1)[0]); redraw(); schedulePreview(); } }],
     ["↓","Move down", () => { if (k<b.words.length-1){ b.words.splice(k+1,0,b.words.splice(k,1)[0]); redraw(); schedulePreview(); } }],
     ["✕","Remove", () => { b.words.splice(k,1); redraw(); schedulePreview(); }]
    ].forEach(t => {
      const btn = el("button","btn-ghost bmini", t[0]);
      btn.title = t[1];
      btn.addEventListener("click", t[2]);
      row.appendChild(btn);
    });
    w.appendChild(row);
  });
  const addKw = el("button","btn-ghost bmini2","+ Another keyword");
  addKw.addEventListener("click", () => { b.words.push({ word:"", hint:"" }); redraw(); schedulePreview(); });
  const kwFoot = el("div","brow");
  kwFoot.appendChild(addKw);
  kwFoot.appendChild(helpDot(
    "One per row. The hint is optional and sits under the word, for anything "
    + "that needs narrowing down."));
  w.appendChild(kwFoot);
  add(w);
};

EDITORS.notes = function(b, k){
  const { F } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("Something to start them off (optional)", "starter", { area:true, rows:3 });
};

/* The help task (Photoshop or Blender). Two words for the student, and then what it
   could not answer for them: every question a student asked this task that
   it did not understand, or whose answer they said did not help, sent with
   their class and no name. Each one is wording to add to an answer in
   help-photoshop.js, or a gap to write a new one for.

   Fetched by lesson. A task's id is its place in the lesson, and moving a
   task above it changes that id, so narrowing to this one task only
   happens where the lesson has more than one help task to tell apart. */
EDITORS.helper = function(b, k){
  const { F, toggleRow, pickRow } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  pickRow("For", "topic", [["photoshop","Photoshop"], ["blender","Blender"]],
    "Decides which shortcut sheet it shows, and its QR code for an iPad. Every shortcut taught in 7.2, 8.2 and 9.2 is on it.");
  /* Only Photoshop has a file of answers for the chat, so Blender has no
     switch for it rather than one that does nothing. */
  if (b.topic !== "blender")
    toggleRow([["bot","Helper bot", true]], "Help chat",
      "On: a chat they can ask how to do things in Photoshop, as well as the shortcuts. Off: only the shortcuts and the QR code.");
  /* Always a Help button in the corner of its page, which opens a pop-up;
     there is no setting for where it goes any more. */
};

EDITORS.mindmap = function(b, k){
  const { F, toggleRow, settings } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("The idea in the middle", "centre", { help:"Left empty, they choose their own." });
  settings(() => {
    toggleRow([["lockCentre","Students cannot change the middle", false]]);
  });
};

/* A revision resource. The teacher only says which kinds are on offer:
   what goes in it comes from the student and their Knowledge Organiser,
   which is attached to the lesson as a document in the usual way. */
EDITORS.revise = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title", { help:"Also the idea in the middle of a mind map, so the unit name works well here." });
  F("Instruction", "task", { area:true, rows:2 });
  const ALL = [["cards","Flashcards"],["mindmap","Mind map"],["poster","Poster"],["quiz","Quiz questions"],["photo","Photo of paper work"]];
  if (!Array.isArray(b.kinds) || !b.kinds.length) b.kinds = ALL.map(x => x[0]);
  const w = el("div","bfield");
  w.dataset.toggles = "1";
  w.appendChild(el("label","", "What students can choose"));
  const row = el("div","brow");
  ALL.forEach(([key, name]) => {
    const on = b.kinds.indexOf(key) >= 0;
    const btn = el("button","btn-ghost bmini2" + (on ? " right" : ""), name + ": " + (on ? "on" : "off"));
    btn.addEventListener("click", () => {
      /* the last one stays on: with nothing to choose there is no task */
      if (on && b.kinds.length === 1) return;
      b.kinds = on ? b.kinds.filter(x => x !== key) : ALL.map(x => x[0]).filter(x => x === key || b.kinds.indexOf(x) >= 0);
      saveDraft(); redraw(); schedulePreview();
    });
    row.appendChild(btn);
  });
  row.appendChild(helpDot("A photo is up to two pictures of work done on paper. Once they hand it in, everything else opens on a page where they test themselves, and every go at it is counted for you in Mark work."));
  w.appendChild(row);
  add(w);
  F("How many flashcards or quiz questions to aim for", "target", { num:true,
    help:"Counted off as they write them. It never stops anyone finishing. 0 for no number." });
  F("How many branches to aim for on a mind map", "branches", { num:true,
    help:"Every box but the one in the middle counts. 0 for no number." });
  /* One to a line while it is being typed, so a comma can be part of one. */
  const ww = el("div","bfield");
  ww.appendChild(el("label","", "Key words to use (optional, one on each line)"));
  const box = el("textarea","");
  box.rows = 4;
  box.value = (Array.isArray(b.words) ? b.words : []).join("\n");
  box.placeholder = "bit\nbyte\ndenary";
  box.addEventListener("input", () => {
    b.words = box.value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 30);
    saveDraft(); schedulePreview();
  });
  ww.appendChild(box);
  ww.appendChild(el("p","hint", "Students press a word to start a card or a branch with it, and it ticks itself off once it is used. Mark work says how many they used."));
  add(ww);
  add(el("p","hint", "Put a PDF task on the same page for a knowledge organiser that sits beside their work."));
};

EDITORS.board = function(b, k){
  const { F, settings } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  settings(() => {
    F("How tall, in pixels", "height", { num:true,
      help:"What they draw is kept as the strokes themselves, not a picture, so it takes very little room." });
  });
};

/* A poster made in the lesson's own photo editor. The finished poster is
   saved as one compressed picture, so there is nothing more to set. */
EDITORS.poster = function(b, k){
  const { F } = k;
  F("Heading", "title");
  F("Instruction (optional)", "task", { area:true, rows:2,
    help:"What the poster is about, for example: make a poster that explains how to convert binary to denary." });
  F("Words already on the poster (optional)", "heading",
    { help:"The title the poster starts with, ready for them to change. Leave empty for Your title here." });
};

/* The quiz's own question editor, with the boss on top. */
EDITORS.boss = function(b, k){
  const { F, pickRow } = k;
  F("Boss name", "boss", { help:"Shown above the boss's health bar, for example The Pixel Goblin." });
  EDITORS.quiz(b, k);
  F("Hits to win", "hits", { num:true, help:"How many right answers beat the boss. Questions come round again if there are fewer." });
  F("Student hearts", "hearts", { num:true, help:"How many wrong answers before the boss wins. They can always try again." });
  F("How the boss looks", "look", { help:"goblin, dragon, robot or ghost." });
};

/* Pixel studio. The grid in the builder is the student's own grid, so what
   is drawn here is exactly what they will see; what it is for (a picture
   to copy, binary to decode, or the frames they start from) is chosen above. */
EDITORS.pixels = function(b, k){
  const { F, add, redraw, toggleRow, settings } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });

  const pick = (label, help, list, now, set) => {
    const w = el("div","bfield");
    const head = el("div","brow");
    head.appendChild(el("label","",label));
    if (help) head.appendChild(helpDot(help));
    w.appendChild(head);
    const row = el("div","brow");
    list.forEach(pair => {
      const btn = el("button","btn-ghost bmini2" + (now() === pair[0] ? " right" : ""), pair[1]);
      btn.type = "button";
      btn.addEventListener("click", () => { set(pair[0]); saveDraft(); redraw(); schedulePreview(); });
      row.appendChild(btn);
    });
    w.appendChild(row);
    add(w);
  };
  const size = () => (Number(b.w) || 8) + "x" + (Number(b.h) || 8);
  pick("Size of the grid", "Squares across by squares down. Changing it clears the drawing below.",
    [["8x8","8 \u00d7 8"],["10x10","10 \u00d7 10"],["12x12","12 \u00d7 12"],["16x16","16 \u00d7 16"],["16x12","16 \u00d7 12"],["24x24","24 \u00d7 24"]],
    size, (v) => {
      if (v === size()) return;
      const two = v.split("x").map(Number);
      b.w = two[0]; b.h = two[1];
      delete b.target; delete b.start;
    });
  pick("Colours", "Bits for each pixel. 1 bit gives black and white, 2 bits four colours, 4 bits all sixteen.",
    [["1","2 colours (1 bit)"],["2","4 colours (2 bits)"],["3","8 colours (3 bits)"],["4","16 colours (4 bits)"]],
    () => String(Number(b.depth) || 1), (v) => { b.depth = Number(v); });
  /* what the drawing is for, worked out from what the task holds, so a
     lesson written by hand opens on the right one */
  const mode = () => b.target ? (b.clue === "binary" ? "decode" : "copy")
                   : (Array.isArray(b.start) && b.start.length ? "start" : (b.drawFor || "none"));
  const want = mode();
  pick("The drawing below is", "A picture to copy is checked square by square. Binary to decode shows the same picture as rows of bits instead. Where they start is a picture or animation they open with and change.",
    [["none","Not used"],["copy","A picture to copy"],["decode","Binary to decode"],["start","Where they start"]],
    mode, (v) => {
      b.drawFor = v;
      const frames = Array.isArray(b.start) && b.start.length ? b.start : (b.target ? [b.target] : []);
      delete b.target; delete b.start; delete b.clue;
      if ((v === "copy" || v === "decode") && frames.length) b.target = frames[0];
      if (v === "decode") b.clue = "binary";
      if (v === "start" && frames.length) b.start = frames;
    });

  if (want !== "none" && window.rPixels){
    const w = el("div","bfield");
    w.appendChild(el("label","", want === "start" ? "Draw where they start" : "Draw the picture"));
    /* the student's grid, with nothing to copy and no binary, holding what
       has been drawn so far */
    const drawing = { type:"pixels", w: b.w, h: b.h, depth: 4, binary: false,
      frames: want === "start" && b.frames === true, maxFrames: b.maxFrames, fps: b.fps,
      start: want === "start" ? b.start : (b.target ? [b.target] : undefined) };
    let made = null;
    made = window.rPixels(drawing, { changed: () => {
      const v = made && made.get();
      if (!v) return;
      if (want === "start") b.start = v.frames;
      else b.target = v.frames[0];
      if (want === "decode") b.clue = "binary";
      /* the student's colours have to be able to make the picture */
      const most = Math.max.apply(null, v.frames.join("").split("").map(c => parseInt(c, 16) || 0));
      let d = Number(b.depth) || 1;
      while ((1 << d) <= most && d < 4) d++;
      if (d !== (Number(b.depth) || 1)) b.depth = d;
      saveDraft(); schedulePreview();
    }});
    w.appendChild(made.section);
    add(w);
  }

  settings(() => {
    toggleRow([["depthChoice", "They choose how many colours", false],
               ["frames", "Frames and Play", false],
               ["binary", "Show the binary button", true]]);
    if (b.frames === true){
      /* An animation to watch: drawn here under Where they start, played
         there, with nothing for them to change and nothing saved. */
      toggleRow([["viewOnly", "Watch only, no drawing", false]]);
      F("Most frames", "maxFrames", { num:true, help:"Up to 24." });
      F("Frames a second to start at", "fps", { num:true, help:"1 to 24. They can change it with the slider." });
    }
  });
};

/* Board game: the board is made from the number of squares, so all a
   teacher writes is the questions, in the quiz's own editor. */
EDITORS.boardgame = function(b, k){
  const { F } = k;
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("Squares on the board", "squares", { num:true, help:"20 to 48. About 36 makes a game of five minutes or so. Shortcuts, sharks and treasure are put in for you." });
  F("Coins to bank (optional)", "goal", { num:true, help:"Coins to collect across as many games as it takes, so they play more than once. A game earns about 10 to 15. Answering this many questions also counts, so nobody is stuck." });
  EDITORS.quiz(b, k);           // its own Heading box comes first in here
};

/* Quest: a look, a coin bank, and worlds, each a name and its own
   questions. One answer is right, picked with the round button beside it. */
EDITORS.quest = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  const tw = el("div","bfield");
  const th = el("div","brow");
  th.appendChild(el("label","","How it looks"));
  th.appendChild(helpDot("Changes the sky, the ground, the hazards and the finish. It plays the same whichever you pick."));
  tw.appendChild(th);
  const tr = el("div","brow");
  [["islands","Floating islands"],["space","Outer space"],["city","City rooftops"],["snow","Snowy peaks"]].forEach(pair => {
    const btn = el("button","btn-ghost bmini2" + ((b.theme || "islands") === pair[0] ? " right" : ""), pair[1]);
    btn.type = "button";
    btn.addEventListener("click", () => { b.theme = pair[0]; saveDraft(); redraw(); schedulePreview(); });
    tr.appendChild(btn);
  });
  tw.appendChild(tr);
  add(tw);
  F("Coins to bank (optional)", "goal", { num:true, help:"Coins to collect across levels, so they keep playing. One level earns about 50 to 70, so 150 is roughly three levels. Answering a question for every 12 coins also counts, so nobody is stuck." });
  F("What a hazard says (optional)", "hazard", { help:"Shown when a hazard knocks them back, for example: A phishing hook! Do not take the bait." });

  if (!Array.isArray(b.worlds) || !b.worlds.length) b.worlds = [{ name:"", questions: Array.isArray(b.questions) ? b.questions : [] }];
  const changed = () => { saveDraft(); schedulePreview(); };
  const input = (value, ph, set) => {
    const i = el("input"); i.type = "text"; i.value = value || ""; i.placeholder = ph;
    i.addEventListener("input", () => { set(i.value); changed(); });
    return i;
  };
  b.worlds.forEach((w, wi) => {
    if (!Array.isArray(w.questions)) w.questions = [];
    const box = el("div","quest-world");
    const head = el("div","brow");
    head.appendChild(el("b","", "World " + (wi + 1)));
    head.appendChild(input(w.name, "Its name, for example Password Peak", v => { w.name = v; }));
    if (b.worlds.length > 1){
      const rm = el("button","btn-ghost bmini2","Remove world");
      rm.type = "button";
      rm.addEventListener("click", () => askDelete("World " + (wi + 1), () => { b.worlds.splice(wi, 1); changed(); redraw(); }));
      head.appendChild(rm);
    }
    box.appendChild(head);
    w.questions.forEach((q, qi) => {
      if (!Array.isArray(q.options)) q.options = ["", ""];
      if (!Array.isArray(q.answers)) q.answers = [0];
      const qb = el("div","quest-q");
      const qh = el("div","brow");
      qh.appendChild(input(q.q, "Question " + (qi + 1), v => { q.q = v; }));
      const rm = el("button","btn-ghost bmini","\u2715"); rm.type = "button"; rm.title = "Remove this question";
      rm.addEventListener("click", () => { w.questions.splice(qi, 1); changed(); redraw(); });
      qh.appendChild(rm);
      qb.appendChild(qh);
      const group = "qw" + wi + "_" + qi + "_" + Math.random().toString(36).slice(2, 7);
      q.options.forEach((o, oi) => {
        const row = el("label","quest-opt");
        const radio = el("input"); radio.type = "radio"; radio.name = group; radio.checked = Number(q.answers[0]) === oi;
        radio.title = "The right answer";
        radio.addEventListener("change", () => { q.answers = [oi]; changed(); });
        row.appendChild(radio);
        row.appendChild(input(o, "Answer " + (oi + 1), v => { q.options[oi] = v; }));
        if (q.options.length > 2){
          const x = el("button","btn-ghost bmini","\u2715"); x.type = "button"; x.title = "Remove this answer";
          x.addEventListener("click", (ev) => { ev.preventDefault(); q.options.splice(oi, 1);
            if (Number(q.answers[0]) >= q.options.length) q.answers = [0]; changed(); redraw(); });
          row.appendChild(x);
        }
        qb.appendChild(row);
      });
      const qr = el("div","brow");
      if (q.options.length < 4){
        const more = el("button","btn-ghost bmini2","+ Answer"); more.type = "button";
        more.addEventListener("click", () => { q.options.push(""); changed(); redraw(); });
        qr.appendChild(more);
      }
      const tf = el("button","btn-ghost bmini2","True / False"); tf.type = "button";
      tf.title = "Make the answers True and False";
      tf.addEventListener("click", () => { q.options = ["True", "False"]; q.answers = [0]; changed(); redraw(); });
      qr.appendChild(tf);
      qb.appendChild(qr);
      qb.appendChild(input(q.why, "Why (optional), shown after they answer", v => { q.why = v; }));
      box.appendChild(qb);
    });
    const addQ = el("button","btn-ghost bmini2","+ Question"); addQ.type = "button";
    addQ.addEventListener("click", () => { w.questions.push({ q:"", options:["",""], answers:[0], why:"" }); changed(); redraw(); });
    box.appendChild(addQ);
    add(box);
  });
  const addW = el("button","btn-ghost bmini2","+ Another world"); addW.type = "button";
  addW.addEventListener("click", () => { b.worlds.push({ name:"", questions:[{ q:"", options:["",""], answers:[0], why:"" }] }); changed(); redraw(); });
  add(addW);
};

/* Swipe: two answers, and a pile of cards each belonging to one of them. */
EDITORS.swipe = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("Left answer", "left", { help:"What swiping left means, for example Scam or Not safe." });
  F("Right answer", "right", { help:"What swiping right means, for example Real or Safe." });
  if (!Array.isArray(b.cards)) b.cards = [];
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","Cards (" + b.cards.length + ")"));
  head.appendChild(helpDot("Each card goes to one side. The reason shows after they choose, so a wrong answer still teaches something."));
  w.appendChild(head);
  b.cards.forEach((c, i) => {
    const row = el("div","swipe-edit");
    const words = el("input"); words.type = "text"; words.value = c.text || ""; words.placeholder = "Card " + (i + 1);
    words.addEventListener("input", () => { c.text = words.value; saveDraft(); schedulePreview(); });
    const sides = el("div","brow");
    [["left", b.left || "Left"], ["right", b.right || "Right"]].forEach(pair => {
      const btn = el("button","btn-ghost bmini2" + ((c.side === "left" ? "left" : "right") === pair[0] ? " right" : ""), pair[1]);
      btn.type = "button";
      btn.addEventListener("click", () => { c.side = pair[0]; saveDraft(); redraw(); schedulePreview(); });
      sides.appendChild(btn);
    });
    const rm = el("button","btn-ghost bmini2","Remove");
    rm.type = "button";
    rm.addEventListener("click", () => { b.cards.splice(i, 1); saveDraft(); redraw(); schedulePreview(); });
    sides.appendChild(rm);
    const why = el("input"); why.type = "text"; why.value = c.why || ""; why.placeholder = "Why (optional)";
    why.addEventListener("input", () => { c.why = why.value; saveDraft(); schedulePreview(); });
    row.appendChild(words); row.appendChild(sides); row.appendChild(why);
    w.appendChild(row);
  });
  const more = el("button","btn-ghost bmini2","+ Add a card");
  more.type = "button";
  more.addEventListener("click", () => { b.cards.push({ text:"", side:"right", why:"" }); saveDraft(); redraw(); });
  w.appendChild(more);
  add(w);
};

/* Hangman: key words, each with a clue. Letters only are guessed; a space
   or a hyphen in a word is shown from the start. */
EDITORS.hangman = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  if (!Array.isArray(b.words)) b.words = [];
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","Key words (" + b.words.length + ")"));
  head.appendChild(helpDot("One word or short phrase each, played in this order. They have six wrong letters per word, and a lost word can be tried again."));
  w.appendChild(head);
  b.words.forEach((x, i) => {
    const row = el("div","swipe-edit");
    const word = el("input"); word.type = "text"; word.value = x.word || ""; word.placeholder = "Key word " + (i + 1);
    word.maxLength = 40;
    word.addEventListener("input", () => { x.word = word.value; saveDraft(); schedulePreview(); });
    const clue = el("input"); clue.type = "text"; clue.value = x.clue || ""; clue.placeholder = "Clue, for example: The brain of the computer";
    clue.addEventListener("input", () => { x.clue = clue.value; saveDraft(); schedulePreview(); });
    const rm = el("button","btn-ghost bmini2","Remove");
    rm.type = "button";
    rm.addEventListener("click", () => { b.words.splice(i, 1); saveDraft(); redraw(); schedulePreview(); });
    row.appendChild(word); row.appendChild(clue); row.appendChild(rm);
    w.appendChild(row);
  });
  const more = el("button","btn-ghost bmini2","+ Add a word");
  more.type = "button";
  more.addEventListener("click", () => { b.words.push({ word:"", clue:"" }); saveDraft(); redraw(); });
  w.appendChild(more);
  add(w);
};

/* Word search: the words, one a line. Spaces and hyphens are taken out in
   the grid, so "hard drive" is hidden as HARDDRIVE and listed as typed. */
EDITORS.wordsearch = function(b, k){
  const { F, toggleRow } = k;
  if (b.wordsText === undefined) b.wordsText = (b.words || []).join("\n");
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("Key words, one a line", "wordsText", { area:true, rows:6, help:"Up to 20. The grid grows to fit the longest word. Spaces and hyphens are left out of the grid." });
  toggleRow([["backwards", "Words can run backwards", false]], "How hard");
};

/* Crossword: words with clues. The page lays it out, so the order here
   does not matter, and a word that crosses nothing sits on its own row. */
EDITORS.crossword = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  if (!Array.isArray(b.entries)) b.entries = [];
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","Words and clues (" + b.entries.length + ")"));
  head.appendChild(helpDot("The page lays the words out so they cross where they share a letter. Words with letters in common make a tighter crossword."));
  w.appendChild(head);
  b.entries.forEach((x, i) => {
    const row = el("div","swipe-edit");
    const word = el("input"); word.type = "text"; word.value = x.word || ""; word.placeholder = "Word " + (i + 1); word.maxLength = 30;
    word.addEventListener("input", () => { x.word = word.value; saveDraft(); schedulePreview(); });
    const clue = el("input"); clue.type = "text"; clue.value = x.clue || ""; clue.placeholder = "Clue";
    clue.addEventListener("input", () => { x.clue = clue.value; saveDraft(); schedulePreview(); });
    const rm = el("button","btn-ghost bmini2","Remove");
    rm.type = "button";
    rm.addEventListener("click", () => { b.entries.splice(i, 1); saveDraft(); redraw(); schedulePreview(); });
    row.appendChild(word); row.appendChild(clue); row.appendChild(rm);
    w.appendChild(row);
  });
  const more = el("button","btn-ghost bmini2","+ Add a word");
  more.type = "button";
  more.addEventListener("click", () => { b.entries.push({ word:"", clue:"" }); saveDraft(); redraw(); });
  w.appendChild(more);
  add(w);
};

/* Trace table: the program, the columns, and the answers as text. */
EDITORS.trace = function(b, k){
  const { F } = k;
  traceToText(b);
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("The program", "code", { area:true, rows:7, mono:true });
  F("Columns", "columnsText", { placeholder:"Line, i, total, Output", help:"Split by commas. A Line column helps them say which line they are on." });
  F("The answers, one row a line", "rowsText", { area:true, rows:8, mono:true,
    help:"Cells split by |, in the same order as the columns. Leave a cell empty when nothing changes on that line. Put a cell in [brackets] to show it already filled in, for example [1] | 0 | |" });
};

/* Logic gates: how many inputs, what the circuit should do, and which gates
   they may use. The truth table it makes is shown, so a typo is seen here
   rather than by a class. */
EDITORS.logic = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  const iw = el("div","bfield");
  iw.appendChild(el("label","","Inputs"));
  const ir = el("div","brow");
  [[2,"A and B"],[3,"A, B and C"]].forEach(pair => {
    const btn = el("button","btn-ghost bmini2" + ((b.inputs === 3 ? 3 : 2) === pair[0] ? " right" : ""), pair[1]);
    btn.type = "button";
    btn.addEventListener("click", () => { b.inputs = pair[0]; saveDraft(); redraw(); schedulePreview(); });
    ir.appendChild(btn);
  });
  iw.appendChild(ir);
  add(iw);
  const table = el("div","bhelp lg-preview");
  const showTable = () => {
    table.innerHTML = "";
    const n = b.inputs === 3 ? 3 : 2;
    if (!String(b.target || "").trim()){ table.textContent = "No target: they build whatever they like and see its truth table."; return; }
    let f = null;
    try{ f = window.parseLogic ? window.parseLogic(b.target) : null; }catch(e){ table.textContent = "Not understood yet: " + e.message; return; }
    if (!f){ table.textContent = ""; return; }
    const rows = Array.from({ length: 1 << n }, (_, r) => Array.from({ length: n }, (_, j) => (r >> (n - 1 - j)) & 1));
    if (/\bC\b/i.test(b.target) && n === 2){ table.textContent = "It uses C, so choose three inputs."; return; }
    table.textContent = "Truth table: " + rows.map(v => v.join("") + " gives " + f(v)).join(", ");
  };
  F("What the circuit should do (optional)", "target", { placeholder:"A AND NOT B", then: showTable,
    help:"Written with AND, OR, NOT, XOR, NAND, NOR and brackets, for example (A OR B) AND NOT C. Leave it empty for a circuit to explore freely." });
  add(table);
  showTable();
  const gw = el("div","bfield");
  gw.appendChild(el("label","","Gates they can use"));
  const gr = el("div","brow");
  if (!Array.isArray(b.gates) || !b.gates.length) b.gates = ["AND","OR","NOT"];
  ["AND","OR","NOT","XOR","NAND","NOR"].forEach(g => {
    const on = b.gates.indexOf(g) >= 0;
    const btn = el("button","btn-ghost bmini2" + (on ? " right" : ""), g);
    btn.type = "button";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.addEventListener("click", () => {
      b.gates = on ? b.gates.filter(x => x !== g) : b.gates.concat([g]);
      if (!b.gates.length) b.gates = [g];
      saveDraft(); redraw(); schedulePreview();
    });
    gr.appendChild(btn);
  });
  gw.appendChild(gr);
  add(gw);
  F("Most gates allowed", "maxGates", { num:true, help:"1 to 12." });
};

/* Noughts and crosses: who they play, then the questions, which are a
   quiz's, so the quiz's own editor writes them. */
EDITORS.noughts = function(b, k){
  const { F, add, redraw } = k;
  F("Instruction (optional)", "task", { area:true, rows:2 });
  const mw = el("div","bfield");
  const mh = el("div","brow");
  mh.appendChild(el("label","","Who they play"));
  mh.appendChild(helpDot("Against the computer, they are X and must answer to take a square; the computer just plays. Against a partner, two share a screen and both answer. Their choice lets them pick each time."));
  mw.appendChild(mh);
  const mr = el("div","brow");
  [["choose","Their choice"],["computer","The computer"],["partner","A partner"]].forEach(pair => {
    const btn = el("button","btn-ghost bmini2" + ((b.mode || "choose") === pair[0] ? " right" : ""), pair[1]);
    btn.type = "button";
    btn.addEventListener("click", () => { b.mode = pair[0]; saveDraft(); redraw(); schedulePreview(); });
    mr.appendChild(btn);
  });
  mw.appendChild(mr);
  add(mw);
  EDITORS.quiz(b, k);           // its own Heading box comes first in here
};

EDITORS.storyboard = function(b, k){
  const { F, toggleRow, settings } = k;
  if (b.namesText === undefined) b.namesText = (b.names || []).join("\n");
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  F("How many panels", "panels", { num:true, help:"Between 2 and 12, or up to 24 for a flip book." });
  F("Panel headings (optional)", "namesText", { area:true, rows:4,
    help:"One line for each panel, in order. A panel with no line is only numbered." });
  settings(() => {
    toggleRow([["timing","Students say how long each panel lasts", true],
               ["flip","Flip book: pictures only, played on a loop", false]]);
    F("Shortest it should be, in seconds", "minSecs", { num:true,
      help:"Only ever a suggestion under the panels. Leave at 0 for none." });
    F("Longest it should be, in seconds", "maxSecs", { num:true,
      help:"Only ever a suggestion under the panels. Leave at 0 for none." });
  });
};

/* Click the right spot: one place on a picture, and a ring round it that
   counts as right. Positions are shares of the picture's width and height,
   so the spot stays put however wide the picture is drawn. */
EDITORS.hotspot = function(b, k){
  const { F, add, settings } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  /* The picture is drawn into a box of its own and drawn again as the
     address is typed. It used to be built once with the card, so a
     picture pasted in did not show until the task was shut and opened. */
  let picWait = 0;
  F("Picture address", "image", { help:"Paste a link to the picture, or the address of one in the site's images folder.",
    then: () => { clearTimeout(picWait); picWait = setTimeout(paintPic, 300); } });
  F("What the picture shows (optional)", "alt", { help:"Read out by a screen reader. Do not give the answer away." });
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","The right spot"));
  w.dataset.key = "hotspotpic";   // placed on the page in the new layout
  head.appendChild(helpDot("Drag across the picture to draw the right spot, or click to move it there. Drag the shape to move it. Drag a corner dot to make it bigger or smaller, a side bar to stretch it, and the dot above it to turn it. Anywhere inside counts as right."));
  w.appendChild(head);

  const shapes = el("div","brow");
  const shapeBtns = [["circle","Circle"],["rect","Rectangle"]].map(pair => {
    const btn = el("button","btn-ghost bmini2", pair[1]);
    btn.type = "button";
    btn.addEventListener("click", () => {
      if (hotspotShape(b) === pair[0]) return;
      /* The first rectangle is the square the circle sat in, so changing
         shape leaves the spot where it was rather than somewhere new. */
      if (pair[0] === "rect" && !(Number(b.w) > 0 && Number(b.h) > 0)){
        const r = Number(b.r) || 8;
        b.w = Math.round(2 * r * 10) / 10;
        b.h = Math.round(2 * r / hotspotRatio(b) * 10) / 10;
      }
      b.shape = pair[0];
      paintArea(); saveDraft(); schedulePreview();
    });
    shapes.appendChild(btn);
    return { btn, shape: pair[0] };
  });
  w.appendChild(shapes);
  const picBox = el("div");
  w.appendChild(picBox);
  add(w);

  /* filled in by paintPic once there is a picture to paint on */
  let paintArea = () => shapeBtns.forEach(s => s.btn.classList.toggle("right", s.shape === hotspotShape(b)));
  function paintPic(){
    picBox.innerHTML = "";
    paintArea = () => shapeBtns.forEach(s => s.btn.classList.toggle("right", s.shape === hotspotShape(b)));
    if (!String(b.image || "").trim()){
      picBox.appendChild(el("p","hint","Paste a picture address above to start."));
      paintArea();
      return;
    }
    const holder = el("div","hotspot-pic hotspot-edit");
    const img = el("img"); img.src = b.image; img.draggable = false;
    holder.appendChild(img);
    const area = el("div","hotspot-ring");
    const dot = el("div","hotspot-pin");
    holder.appendChild(area); holder.appendChild(dot);
    const missing = el("p","hint","There is no picture at that address yet.");
    missing.hidden = true;
    picBox.appendChild(holder);
    picBox.appendChild(missing);

    /* The spot is kept in per cent of the picture, but turned and stretched
       in pixels: a per cent across is not a per cent down on a picture that
       is not square, and a turned shape would come out squashed. These two
       go between them. A circle's r and ry are both shares of the width. */
    const tenth = (n) => Math.round(n * 10) / 10;
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
    function spotPx(){
      const W = img.clientWidth, H = img.clientHeight;
      if (!W || !H) return null;
      const x = (Number(b.x) || 0) / 100 * W + img.offsetLeft, y = (Number(b.y) || 0) / 100 * H + img.offsetTop;
      const rot = Number(b.rot) || 0;
      if (hotspotShape(b) === "rect")
        return { x, y, rot, w: (Number(b.w) || 16) / 100 * W, h: (Number(b.h) || 16) / 100 * H };
      const r = Number(b.r) || 8, ry = Number(b.ry) > 0 ? Number(b.ry) : r;
      return { x, y, rot, w: 2 * r / 100 * W, h: 2 * ry / 100 * W };
    }
    function spotFromPx(bx){
      const W = img.clientWidth, H = img.clientHeight;
      b.x = tenth(clamp((bx.x - img.offsetLeft) / W * 100, 0, 100));
      b.y = tenth(clamp((bx.y - img.offsetTop) / H * 100, 0, 100));
      if (bx.rot) b.rot = tenth(bx.rot); else delete b.rot;
      if (hotspotShape(b) === "rect"){
        b.w = tenth(clamp(bx.w / W * 100, 1, 100)); b.h = tenth(clamp(bx.h / H * 100, 1, 100));
      } else {
        b.r = tenth(clamp(bx.w / 2 / W * 100, 1, 50));
        const ry = tenth(clamp(bx.h / 2 / W * 100, 1, 100));
        /* still round, so it stays a plain circle in the saved lesson */
        if (Math.abs(ry - b.r) < 0.15) delete b.ry; else b.ry = ry;
      }
    }

    paintArea = () => {
      const rect = hotspotShape(b) === "rect";
      shapeBtns.forEach(s => s.btn.classList.toggle("right", s.shape === hotspotShape(b)));
      const x = Number(b.x) || 0, y = Number(b.y) || 0;
      area.dataset.shape = rect ? "rect" : Number(b.ry) > 0 ? "oval" : "circle";
      area.style.left = dot.style.left = x + "%";
      area.style.top = dot.style.top = y + "%";
      if (rect){
        area.style.width = (Number(b.w) || 16) + "%"; area.style.height = (Number(b.h) || 16) + "%";
      } else {
        const r = Number(b.r) || 8;
        area.style.width = 2 * r + "%";
        area.style.height = Number(b.ry) > 0 ? 2 * Number(b.ry) / hotspotRatio(b) + "%" : "";
      }
      area.style.transform = "translate(-50%,-50%) rotate(" + (Number(b.rot) || 0) + "deg)";
      if (handles) handles.place();
    };
    /* corners, sides and a turning dot, the same as everywhere else */
    const handles = window.boxKit ? window.boxKit.overlay(holder, {
      get: spotPx,
      set: (bx) => { spotFromPx(bx); paintArea(); },
      done: () => { saveDraft(); schedulePreview(); },
      min: 8
    }) : null;

    /* The circle is a share of the picture's width, so how tall it is on
       the picture depends on the picture's shape, measured here. */
    img.addEventListener("load", () => {
      missing.hidden = true; holder.hidden = false;
      if (img.naturalWidth){
        const ratio = Math.round(img.naturalHeight / img.naturalWidth * 10000) / 10000;
        if (ratio !== b.ratio){ b.ratio = ratio; saveDraft(); }
      }
      paintArea();
    });
    img.addEventListener("error", () => { missing.hidden = false; holder.hidden = true; });
    /* the handles are in pixels, so they follow the picture when the card is resized */
    if (window.ResizeObserver){ try{ new ResizeObserver(() => paintArea()).observe(img); }catch(e){} }

    /* A press on a handle is the handles' own. Otherwise it does one of two
       things, decided by what it lands on: the shape itself moves, and the
       bare picture draws a new spot from where the press started (or, if
       the pointer barely moved, puts the spot there at the size it was). */
    const at = (e) => {
      const r = img.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100,
               ratio: r.width ? r.height / r.width : 1 };
    };
    let press = null;
    holder.addEventListener("pointerdown", (e) => {
      if (!img.getBoundingClientRect().width) return;
      e.preventDefault();
      holder.setPointerCapture(e.pointerId);
      const p = at(e);
      press = { kind: e.target === area ? "move" : "draw", from: p, moved: false,
                off: { x: p.x - (Number(b.x) || 0), y: p.y - (Number(b.y) || 0) } };
    });
    holder.addEventListener("pointermove", (e) => {
      if (!press) return;
      const p = at(e);
      const rect = hotspotShape(b) === "rect";
      /* how far the press is from a point, in the circle's own units:
         per cent of the width, with the height scaled to match */
      const reach = (c) => Math.hypot(p.x - c.x, (p.y - c.y) * p.ratio);
      if (!press.moved && reach(press.from) < 1.5) return;   // a click, so far
      press.moved = true;
      if (press.kind === "move"){
        b.x = tenth(clamp(p.x - press.off.x, 0, 100));
        b.y = tenth(clamp(p.y - press.off.y, 0, 100));
      } else if (rect){
        /* a new spot is drawn upright; the dot above turns it afterwards */
        delete b.rot;
        const left = clamp(Math.min(press.from.x, p.x), 0, 100), right = clamp(Math.max(press.from.x, p.x), 0, 100);
        const top = clamp(Math.min(press.from.y, p.y), 0, 100), bottom = clamp(Math.max(press.from.y, p.y), 0, 100);
        b.w = tenth(Math.max(2, right - left)); b.h = tenth(Math.max(2, bottom - top));
        b.x = tenth((left + right) / 2); b.y = tenth((top + bottom) / 2);
      } else {
        delete b.rot; delete b.ry;
        b.x = tenth(clamp(press.from.x, 0, 100)); b.y = tenth(clamp(press.from.y, 0, 100));
        b.r = tenth(clamp(reach(press.from), 1, 50));
      }
      paintArea();
    });
    const letGo = (e) => {
      if (!press) return;
      if (!press.moved){
        const p = at(e);
        b.x = tenth(clamp(p.x, 0, 100)); b.y = tenth(clamp(p.y, 0, 100));
        paintArea();
      }
      press = null;
      saveDraft(); schedulePreview();
    };
    holder.addEventListener("pointerup", letGo);
    holder.addEventListener("pointercancel", () => { press = null; saveDraft(); });
    paintArea();
  }
  paintPic();
  settings(() => {
    if (topicTags()) F("Topic tag", "topic");
  });
};

EDITORS.label = function(b, k){
  const { F, add, redraw } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  if (!Array.isArray(b.spots)) b.spots = [];

  /* Boxes on a picture, or a box beside each line of words. The words to
     drag are the answers either way, so changing over keeps them; only
     what each box sits beside has to be filled in. */
  const how = el("div","bfield");
  const howHead = el("div","brow");
  howHead.appendChild(el("label","","Where the boxes go"));
  howHead.appendChild(helpDot("On a picture: draw the boxes on a picture of your own. Beside words: type a line for each box, such as a job or a definition, and the word that goes with it. No picture is needed."));
  how.appendChild(howHead);
  const howRow = el("div","brow");
  const listed = b.layout === "list";
  [["", "On a picture"], ["list", "Beside words"]].forEach(pair => {
    const btn = el("button","btn-ghost bmini2" + ((listed ? "list" : "") === pair[0] ? " right" : ""), pair[1]);
    btn.type = "button";
    btn.addEventListener("click", () => {
      if ((b.layout === "list" ? "list" : "") === pair[0]) return;
      b.layout = pair[0];
      saveDraft(); redraw(); schedulePreview();
    });
    howRow.appendChild(btn);
  });
  how.appendChild(howRow);
  add(how);

  if (listed){ labelLines(b, add); if (topicTags()) F("Topic tag", "topic"); return; }
  /* Lines typed beside words have no place on a picture yet, so each is
     given one down the right-hand side, ready to be dragged where it goes. */
  b.spots.forEach((sp, i) => {
    if (!(Number(sp.w) > 0 && Number(sp.h) > 0)){
      sp.w = 30; sp.h = 10; sp.x = 66; sp.y = Math.min(88, 4 + i * 13);
    }
  });

  /* drawn again as the address is typed, the same as Click the right spot */
  let labelWait = 0;
  F("Picture address", "image", { help:"Paste a link to the picture they will label.",
    then: () => { clearTimeout(labelWait); labelWait = setTimeout(paintLabelPic, 300); } });
  if (!Array.isArray(b.spots)) b.spots = [];

  const w = el("div","bfield");
  const labHead = el("div","brow");
  labHead.appendChild(el("label","","The picture, and where the labels go"));
  w.dataset.key = "labelpic";   // placed on the page in the new layout
  labHead.appendChild(helpDot("Drag on the picture to draw a box, then type the word for it below. Click a box to move it, or drag its corner dots and side bars to change its size."));
  w.appendChild(labHead);

  /* With no picture there is nothing to draw boxes on, so only the hint
     shows. This used to return from card() instead, which handed
     appendChild an undefined card: adding a Label a picture task blanked
     the whole page in the builder, because a fresh one has no image yet. */
  const labelBox = el("div");
  w.appendChild(labelBox);
  function paintLabelPic(){
    labelBox.innerHTML = "";
    if (!String(b.image || "").trim()){
      labelBox.appendChild(el("p","hint","Paste a picture address above to start."));
      return;
    }
    const holder = el("div","label-pic label-edit");
    const img = el("img");
    img.src = b.image;
    img.draggable = false;
    holder.appendChild(img);
    const ghost = el("div","label-ghost");
    ghost.hidden = true;
    holder.appendChild(ghost);
    labelBox.appendChild(holder);

    const list = el("div","label-list");
    labelBox.appendChild(list);

    /* The box that has been clicked, which has the handles. A label box
       has no turning dot: the word dropped into it would be on its side. */
    let chosen = -1;
    const marks = [];
    const tenth = (n) => Math.round(n * 10) / 10;
    const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
    function placeMark(i){
      const sp = b.spots[i], mark = marks[i];
      if (!sp || !mark) return;
      mark.style.left = sp.x + "%"; mark.style.top = sp.y + "%";
      mark.style.width = sp.w + "%"; mark.style.height = sp.h + "%";
      mark.classList.toggle("chosen", i === chosen);
    }
    const handles = window.boxKit ? window.boxKit.overlay(holder, {
      rotate: false, min: 12,
      /* the boxes are kept in per cent of the picture, from their top left */
      get: () => {
        const sp = b.spots[chosen], W = holder.clientWidth, H = holder.clientHeight;
        if (!sp || !W || !H) return null;
        return { x: (sp.x + sp.w / 2) / 100 * W, y: (sp.y + sp.h / 2) / 100 * H,
                 w: sp.w / 100 * W, h: sp.h / 100 * H, rot: 0 };
      },
      set: (bx) => {
        const sp = b.spots[chosen], W = holder.clientWidth, H = holder.clientHeight;
        if (!sp) return;
        sp.w = tenth(clamp(bx.w / W * 100, 2, 100)); sp.h = tenth(clamp(bx.h / H * 100, 2, 100));
        sp.x = tenth(clamp((bx.x - bx.w / 2) / W * 100, 0, 100 - sp.w));
        sp.y = tenth(clamp((bx.y - bx.h / 2) / H * 100, 0, 100 - sp.h));
        placeMark(chosen);
      },
      done: () => { saveDraft(); schedulePreview(); }
    }) : null;
    function choose(i){
      chosen = i;
      marks.forEach((m, k) => m.classList.toggle("chosen", k === i));
      if (handles) handles.place();
    }
    if (window.ResizeObserver){ try{ new ResizeObserver(() => { if (handles) handles.place(); }).observe(holder); }catch(e){} }

    function paintSpots(){
      holder.querySelectorAll(".label-spot").forEach(n => n.remove());
      marks.length = 0;
      list.innerHTML = "";
      if (chosen >= b.spots.length) chosen = -1;
      b.spots.forEach((sp, i) => {
        const mark = el("div","label-spot");
        mark.textContent = sp.answer || String(i + 1);
        holder.appendChild(mark);
        marks[i] = mark;
        placeMark(i);
        /* pressed to pick it, and dragged to move it */
        let grab = null;
        mark.addEventListener("pointerdown", (e) => {
          e.preventDefault(); e.stopPropagation();
          choose(i);
          try{ mark.setPointerCapture(e.pointerId); }catch(err){}
          const r = holder.getBoundingClientRect();
          grab = { r, x: e.clientX, y: e.clientY, sx: sp.x, sy: sp.y };
        });
        mark.addEventListener("pointermove", (e) => {
          if (!grab) return;
          sp.x = tenth(clamp(grab.sx + (e.clientX - grab.x) / grab.r.width * 100, 0, 100 - sp.w));
          sp.y = tenth(clamp(grab.sy + (e.clientY - grab.y) / grab.r.height * 100, 0, 100 - sp.h));
          placeMark(i);
          if (handles) handles.place();
        });
        const drop = () => { if (!grab) return; grab = null; saveDraft(); schedulePreview(); };
        mark.addEventListener("pointerup", drop);
        mark.addEventListener("pointercancel", drop);

        /* the word for this box, typed underneath rather than in a list
           of commas somewhere else */
        const row = el("div","label-row");
        row.appendChild(el("span","label-num", String(i + 1)));
        const word = el("input","checkname");
        word.value = sp.answer || "";
        word.placeholder = "The word that goes in box " + (i + 1);
        word.addEventListener("input", () => {
          sp.answer = word.value;
          mark.textContent = word.value || String(i + 1);
          saveDraft(); schedulePreview();
        });
        const rm = el("button","btn-ghost bmini","\u2715");
        rm.title = "Remove this box";
        rm.addEventListener("click", () => { b.spots.splice(i, 1); chosen = -1; saveDraft(); paintSpots(); schedulePreview(); });
        row.appendChild(word); row.appendChild(rm);
        list.appendChild(row);
      });
      if (!b.spots.length) list.appendChild(el("p","hint","No boxes yet. Drag on the picture to draw one."));
      if (handles) handles.place();
    }

    let from = null;
    const pct = (e) => {
      const r = holder.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * 100,
               y: ((e.clientY - r.top) / r.height) * 100 };
    };
    holder.addEventListener("pointerdown", (e) => {
      if (e.target.classList.contains("label-spot")) return;
      e.preventDefault();
      choose(-1);           // the bare picture puts the handles away and starts a new box
      holder.setPointerCapture(e.pointerId);
      from = pct(e);
      ghost.hidden = false;
      ghost.style.left = from.x + "%"; ghost.style.top = from.y + "%";
      ghost.style.width = "0%"; ghost.style.height = "0%";
    });
    holder.addEventListener("pointermove", (e) => {
      if (!from) return;
      const now = pct(e);
      ghost.style.left = Math.min(from.x, now.x) + "%";
      ghost.style.top = Math.min(from.y, now.y) + "%";
      ghost.style.width = Math.abs(now.x - from.x) + "%";
      ghost.style.height = Math.abs(now.y - from.y) + "%";
    });
    holder.addEventListener("pointerup", (e) => {
      if (!from) return;
      const now = pct(e);
      const spot = { x: Math.min(from.x, now.x), y: Math.min(from.y, now.y),
                     w: Math.abs(now.x - from.x), h: Math.abs(now.y - from.y), answer:"" };
      from = null;
      ghost.hidden = true;
      if (spot.w < 3 || spot.h < 3) return;      // a stray click, not a box
      b.spots.push(spot);
      chosen = b.spots.length - 1;               // ready to be nudged into place
      saveDraft(); paintSpots(); schedulePreview();
    });

    paintSpots();
  }
  paintLabelPic();
  add(w);
  /* Each label is a mark in an assessment, so it needs a topic for the
     Strength and Target the same as any other question. */
  if (topicTags()) F("Topic tag", "topic");
};

/* The lines of a label with no picture: the words a student reads, and the
   word they drag beside them. Typed into in place, and kept on the spots
   themselves so the marking, which only ever reads spot.answer, is the same
   for both kinds. */
function labelLines(b, add){
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","Lines, and the word that goes beside each"));
  head.appendChild(helpDot("Each line is one mark. Students see the lines in this order and drag the words, which are shuffled, into the boxes. The same word can go beside more than one line."));
  w.appendChild(head);
  const list = el("div","label-lines-ed");
  w.appendChild(list);
  function paint(){
    list.innerHTML = "";
    b.spots.forEach((sp, i) => {
      const row = el("div","label-row label-row-words");
      row.appendChild(el("span","label-num", String(i + 1)));
      const said = el("input","checkname");
      said.value = sp.text || "";
      said.placeholder = "What they read, e.g. Deselect";
      said.setAttribute("aria-label", "Line " + (i + 1));
      said.addEventListener("input", () => { sp.text = said.value; saveDraft(); schedulePreview(); });
      const word = el("input","checkname");
      word.value = sp.answer || "";
      word.placeholder = "The word to drag, e.g. Ctrl + D";
      word.setAttribute("aria-label", "The word for line " + (i + 1));
      word.addEventListener("input", () => { sp.answer = word.value; saveDraft(); schedulePreview(); });
      const rm = el("button","btn-ghost bmini","✕");
      rm.type = "button";
      rm.title = "Remove this line";
      rm.addEventListener("click", () => { b.spots.splice(i, 1); saveDraft(); paint(); schedulePreview(); });
      row.appendChild(said); row.appendChild(word); row.appendChild(rm);
      list.appendChild(row);
    });
    if (!b.spots.length) list.appendChild(el("p","hint","No lines yet."));
  }
  const more = el("button","btn-ghost bmini2","+ Add a line");
  more.type = "button";
  more.addEventListener("click", () => {
    b.spots.push({ text:"", answer:"" });
    saveDraft(); paint(); schedulePreview();
    const boxes = list.querySelectorAll(".label-row-words input");
    if (boxes.length >= 2) boxes[boxes.length - 2].focus();
  });
  paint();
  w.appendChild(more);
  add(w);
}

/* Pick one: the question, then the cards, each with the dot that says it
   is the right one, its picture and its words. A card can be a picture
   alone, words alone, or both. Redrawn whole on every change of picture or
   of the right answer; typing only saves, so the caret stays put. */
EDITORS.pick = function(b, k){
  const { R, add, settings } = k;
  if (!Array.isArray(b.options)) b.options = [];
  b.options = b.options.map(o => (o && typeof o === "object") ? o : { text: String(o || "") });
  R("Question", "prompt", { rows:2 });
  const w = el("div","bfield");
  const head = el("div","brow");
  head.appendChild(el("label","","Cards (pick the right one)"));
  head.appendChild(helpDot("Students see the cards in this order and choose one, by its circle or anywhere on the card. "
    + "Give a card a picture, some words, or both. Worth one mark."));
  w.appendChild(head);
  const list = el("div","pick-ed");
  w.appendChild(list);
  const file = el("input","sb-picker");
  file.type = "file"; file.accept = "image/*";
  w.appendChild(file);
  const changed = () => { saveDraft(); schedulePreview(); };
  /* one name for the editor, so its dots are one group */
  const group = "pick-right-" + Math.random().toString(36).slice(2);
  function paint(){
    list.innerHTML = "";
    b.options.forEach((o, i) => {
      const row = el("div","pick-ed-row" + (Number(b.answer) === i ? " right" : ""));
      const right = el("input");
      right.type = "radio"; right.name = group;
      right.checked = Number(b.answer) === i;
      right.title = "This is the right one";
      right.setAttribute("aria-label", "Card " + (i + 1) + " is the right one");
      right.addEventListener("change", () => { b.answer = i; changed(); paint(); });
      row.appendChild(right);
      const pic = el("div","pick-ed-pic");
      const src = (o.imgId || o.url) ? pictureSrc(o) : "";
      if (src){ const img = el("img"); img.src = src; img.alt = ""; pic.appendChild(img); }
      else pic.appendChild(el("span","bhelp","No picture"));
      row.appendChild(pic);
      const side = el("div","pick-ed-side");
      const words = el("input","checkname");
      words.value = o.text || "";
      words.placeholder = src ? "Words under the picture (optional)" : "Words on the card";
      words.setAttribute("aria-label", "Words on card " + (i + 1));
      words.addEventListener("input", () => { o.text = words.value; changed(); });
      side.appendChild(words);
      if (src){
        const alt = el("input","checkname");
        alt.value = o.alt || "";
        alt.placeholder = "What the picture shows, for a screen reader. Do not give the answer away.";
        alt.setAttribute("aria-label", "What the picture on card " + (i + 1) + " shows");
        alt.addEventListener("input", () => { o.alt = alt.value; changed(); });
        side.appendChild(alt);
      }
      const btns = el("div","brow");
      const said = el("span","bhelp","");
      const up = el("button","btn-ghost bmini2", src ? "Change the picture" : "Add a picture");
      up.type = "button";
      up.addEventListener("click", () => {
        file.onchange = () => {
          const f = file.files && file.files[0];
          file.value = "";
          if (!f) return;
          said.textContent = "Shrinking and uploading…";
          uploadPicture(f, o.alt || "", (made, why) => {
            if (!made){ said.textContent = why; said.classList.add("warn"); return; }
            o.imgId = made.id; o.url = "";
            changed(); paint();
          });
        };
        file.click();
      });
      btns.appendChild(up);
      if (!OFFLINE && window.pictureLibrary){
        const lib = el("button","btn-ghost bmini2","Use an uploaded one");
        lib.type = "button";
        lib.addEventListener("click", () => window.pictureLibrary.open({ pick: (id) => {
          o.imgId = id; o.url = ""; changed(); paint();
        } }));
        btns.appendChild(lib);
      }
      if (src){
        const drop = el("button","btn-ghost bmini2","Remove the picture");
        drop.type = "button";
        drop.addEventListener("click", () => { delete o.imgId; delete o.url; changed(); paint(); });
        btns.appendChild(drop);
      }
      btns.appendChild(said);
      side.appendChild(btns);
      /* Offline nothing can be uploaded, so a picture is an address, the
         way a table cell takes one; a picture in the site's own images
         folder is given the same way. */
      if (!o.imgId){
        const addr = el("input","checkname");
        addr.value = o.url || "";
        addr.placeholder = "Or the address of a picture, e.g. images/photoshop/star-a.svg";
        addr.setAttribute("aria-label", "Picture address for card " + (i + 1));
        addr.addEventListener("change", () => { o.url = addr.value.trim(); changed(); paint(); });
        side.appendChild(addr);
      }
      row.appendChild(side);
      const rm = el("button","btn-ghost bmini","✕");
      rm.type = "button";
      rm.title = "Remove this card";
      rm.disabled = b.options.length <= 2;
      rm.addEventListener("click", () => {
        b.options.splice(i, 1);
        const at = Number(b.answer) || 0;
        if (at === i) b.answer = 0; else if (at > i) b.answer = at - 1;
        changed(); paint();
      });
      row.appendChild(rm);
      list.appendChild(row);
    });
  }
  const more = el("button","btn-ghost bmini2","+ Add a card");
  more.type = "button";
  more.addEventListener("click", () => { b.options.push({ text:"" }); changed(); paint(); });
  paint();
  w.appendChild(more);
  add(w);
  settings(() => {
    if (topicTags()) k.F("Topic tag", "topic", { help:"Used for Strength and Target feedback." });
  });
};

EDITORS.binary = EDITORS.binadd = function(b, k){
  const { F, toggleRow, add, redraw, settings } = k;
  F("Heading (optional)", "title");
  F("Instruction (optional)", "task", { area:true, rows:2 });
  const w = el("div","bfield");
  w.appendChild(el("label","","How many bits"));
  const st = el("div","stepper");
  const less = el("button","btn-ghost iconbtn","\u2212");
  const num = el("input"); num.type = "number"; num.className = "stepnum"; num.value = String(b.bits || 8);
  const more = el("button","btn-ghost iconbtn","+");
  const setB = (v) => { b.bits = Math.max(4, Math.min(16, v)); num.value = String(b.bits); saveDraft(); schedulePreview(); };
  less.addEventListener("click", () => setB((parseInt(num.value, 10) || 8) - 1));
  more.addEventListener("click", () => setB((parseInt(num.value, 10) || 8) + 1));
  num.addEventListener("input", () => { b.bits = Math.max(4, Math.min(16, parseInt(num.value, 10) || 8)); saveDraft(); });
  st.appendChild(less); st.appendChild(num); st.appendChild(more);
  w.appendChild(st);
  add(w);
  F("How many questions", "count", { num:true });
  if (b.type === "binary"){
    const mw = el("div","bfield");
    mw.appendChild(el("label","","Which way round"));
    const row = el("div","brow");
    [["toDenary","Binary to denary"],["toBinary","Denary to binary"],["either","A mixture"]].forEach(pair => {
      const btn = el("button","btn-ghost bmini2" + (b.mode === pair[0] ? " right" : ""), pair[1]);
      btn.addEventListener("click", () => { b.mode = pair[0]; redraw(); schedulePreview(); });
      row.appendChild(btn);
    });
    mw.appendChild(row); add(mw);
    F("Set numbers (optional)", "numbers", { help:"Separate with commas, e.g. 13, 200. Left empty, numbers are made up each time." });
    settings(() => toggleRow([["showPlace","Place values", true]]));
  } else {
    F("Set sums (optional)", "pairs", { help:"One per line, e.g. 10 + 5. Left empty, sums are made up each time." });
    settings(() => toggleRow([["showPlace","Place values", true], ["showCarry","Row for carrying", true]]));
  }
};

EDITORS.password = function(b, k){
  const { F } = k;
  F("Heading (optional)", "title");
  F("What they have to do", "task", { area:true, rows:2 });
};

EDITORS.caesar = function(b, k){
  const { F, add } = k;
  F("Heading (optional)", "title");
  F("What they have to do", "task", { area:true, rows:2 });
  F("The hidden message", "message", { area:true, rows:2, then: () => showCoded() });
  const sw = el("div","bfield");
  sw.appendChild(el("label","","Shift"));
  const srow = el("div","stepper");
  const down = el("button","btn-ghost iconbtn","−");
  const num = el("input"); num.type = "number"; num.className = "stepnum";
  num.min = "1"; num.max = "25";
  num.value = String(b.shift || 7);
  const up = el("button","btn-ghost iconbtn","+");
  /* One step either way is no puzzle at all, and 26 is back where it
     started, so the slider a student drags only ever offers 1 to 25. */
  const setShift = (v) => {
    b.shift = Math.max(1, Math.min(25, v));
    num.value = String(b.shift);
    saveDraft(); schedulePreview(); showCoded();
  };
  down.addEventListener("click", () => setShift((parseInt(num.value, 10) || 7) - 1));
  up.addEventListener("click", () => setShift((parseInt(num.value, 10) || 7) + 1));
  num.addEventListener("input", () => setShift(parseInt(num.value, 10) || 7));
  srow.appendChild(down); srow.appendChild(num); srow.appendChild(up);
  sw.appendChild(srow);
  /* What the class will actually see, so a teacher can check it before
     the lesson rather than by playing it through. */
  const coded = el("p","bhelp");
  function showCoded(){
    const shift = Math.max(1, Math.min(25, Number(b.shift) || 7));
    coded.textContent = b.message
      ? "They will see: " + caesarEncode(b.message, shift)
      : "Type the message above and the coded version appears here.";
  }
  showCoded();
  sw.appendChild(coded);
  add(sw);
  F("Label above the answer box", "prompt");
};

EDITORS.short = function(b, k){
  const { F, R, listField, settings } = k;
  R("Question", "prompt", { rows:2 });
  /* Under the question, where a reminder such as "Answer with just 1
     word." is seen before anything is typed. */
  R("Subheading (optional)", "note", { rows:2 });
  if (!Array.isArray(b.answers)) b.answers = [""];
  listField("Accepted answers", "answers",
    "The student has to type one of these. Capitals, extra spaces and stray " +
    "punctuation are ignored, so add a line only for answers that are really " +
    "different, such as CPU and central processing unit. The first one sets " +
    "the word limit: a student who types more words than it has is told to " +
    "keep their answer that long. Where it is a number, they are told to " +
    "type just a number.",
    /* The note about the old keyword marking has been read and acted on the
       moment the list is touched, so it goes rather than sitting there for
       the rest of the afternoon. */
    () => { delete b.wasKeywords; });
  shortAnswerNotes(k.here(), b);
  settings(() => {
    if (topicTags()) F("Topic tag", "topic");
  });
};

/* The table, edited as the table it will be. Every cell is typed into
   where it sits, and everything that is about one cell (is it words or a
   box, a picture, its column's width, its row's height, taking its row or
   column away) lives in one bar above the grid that acts on the cell last
   clicked. It used to be a button, a drop-down and a cross beside every
   cell, row and column, which on a ten row table was sixty controls and
   a teacher could not see the table for them.

   Which cell is picked survives a redraw, which every change here does,
   so it is kept beside the block rather than in it: nothing about it is
   saved. */
const ttPicked = new WeakMap();
EDITORS.table = function(b, k){
  const { F, R, add, redraw } = k;
  F("Heading (optional)", "title");
  R("What are they to do?", "task", { rows:2,
    placeholder:"Complete the table for the algorithm above." });
  if (!Array.isArray(b.head)) b.head = [];
  if (!Array.isArray(b.rows)) b.rows = [];
  if (!b.rows.length) b.rows.push([{ t:"", fill:true }]);
  const cols = () => Math.max(b.head.length, ...b.rows.map(r => (r || []).length), 1);
  /* Every row the same width, whatever editing has left behind, and every
     cell an object, so the bar has something to change. */
  const square = () => {
    const n = cols();
    while (b.head.length < n) b.head.push("");
    b.rows.forEach((r, i) => {
      if (!Array.isArray(r)) b.rows[i] = r = [];
      for (let c = 0; c < n; c++){
        if (!r[c] || typeof r[c] !== "object") r[c] = r[c] == null ? { t:"", fill:true } : { t: String(r[c]) };
      }
    });
    /* Widths and heights are kept one per column and one per row, so every
       add and remove has to keep them lined up with the grid. */
    if (!Array.isArray(b.widths)) b.widths = [];
    if (!Array.isArray(b.lines)) b.lines = [];
    while (b.widths.length < n) b.widths.push("");
    b.widths.length = n;
    while (b.lines.length < b.rows.length) b.lines.push(1);
    b.lines.length = b.rows.length;
  };
  square();
  const changed = () => { saveDraft(); schedulePreview(); };
  /* r is -1 for the heading row. */
  let pick = ttPicked.get(b) || null;
  if (pick && (pick.r >= b.rows.length || pick.c >= cols())) pick = null;
  const choose = (r, c, focus) => { ttPicked.set(b, { r, c, focus: !!focus }); redraw(); };

  const addRow = (at) => {
    const fresh = [];
    for (let c = 0; c < cols(); c++) fresh.push({ t:"", fill:true });
    b.rows.splice(at, 0, fresh);
    /* A new row is as tall as the one above it: a table of explanations
       is usually explanations all the way down. */
    b.lines.splice(at, 0, b.lines[at - 1] || 1);
  };
  const addCol = (at) => {
    b.head.splice(at, 0, "");
    b.widths.splice(at, 0, "");
    b.rows.forEach(r => r.splice(at, 0, { t:"", fill:true }));
  };
  const dropRow = (at) => { if (b.rows.length > 1){ b.rows.splice(at, 1); b.lines.splice(at, 1); } };
  const dropCol = (at) => {
    if (cols() <= 1) return;
    b.head.splice(at, 1); b.widths.splice(at, 1);
    b.rows.forEach(r => r.splice(at, 1));
  };

  const w = el("div","bfield tt-ed");
  w.dataset.key = "grid";   // the new layout edits the table on the page
  w.appendChild(el("label","","The table"));

  /* ---- its size, and whether the first column names the rows ---- */
  const size = el("div","tt-ed-size");
  const stepper = (label, n, less, more) => {
    const box = el("div","tt-ed-step");
    box.appendChild(el("span","", label));
    const down = el("button","btn-ghost iconbtn","−");
    down.type = "button"; down.title = "One fewer"; down.disabled = n <= 1;
    down.addEventListener("click", () => { less(); square(); redraw(); schedulePreview(); });
    const up = el("button","btn-ghost iconbtn","+");
    up.type = "button"; up.title = "One more";
    up.addEventListener("click", () => { more(); square(); redraw(); schedulePreview(); });
    box.appendChild(down); box.appendChild(el("b","", String(n))); box.appendChild(up);
    return box;
  };
  size.appendChild(stepper("Rows", b.rows.length, () => dropRow(b.rows.length - 1), () => addRow(b.rows.length)));
  size.appendChild(stepper("Columns", cols(), () => dropCol(cols() - 1), () => addCol(cols())));
  /* For a trace table or a comparison, where the left column names each
     row rather than being part of the answer. */
  const side = el("button","btn-ghost bmini2 toggle", "First column is headings");
  side.type = "button";
  side.setAttribute("aria-pressed", b.sideHead ? "true" : "false");
  side.addEventListener("click", () => { b.sideHead = !b.sideHead; redraw(); schedulePreview(); });
  size.appendChild(side);
  w.appendChild(size);

  /* ---- the bar for the picked cell ---- */
  const bar = el("div","tt-ed-bar");
  const file = el("input","sb-picker");
  file.type = "file"; file.accept = "image/*";
  const said = el("span","bhelp","");
  const putPicture = (cell, source) => {
    said.textContent = cell.full === true ? "Uploading at full quality…" : "Shrinking and uploading…";
    said.classList.remove("warn");
    uploadPicture(source, "", (made, why) => {
      if (!made){ said.textContent = why; said.classList.add("warn"); return; }
      cell.imgId = made.id; cell.url = "";
      redraw(); schedulePreview();
    }, cell.full === true);
  };
  if (!pick){
    bar.appendChild(el("span","tt-ed-hint","Click a cell to make it a box, add a picture, or change its row or column."));
  } else if (pick.r < 0){
    bar.appendChild(el("b","tt-ed-where","Heading, column " + (pick.c + 1)));
    bar.appendChild(el("span","tt-ed-hint","Leave every heading empty for a table with no heading row."));
    const colGroup = el("div","tt-ed-group");
    colGroup.appendChild(widthPicker(pick.c));
    colGroup.appendChild(gridMenu([
      ["Insert a column to the right", () => { addCol(pick.c + 1); choose(-1, pick.c + 1, true); }],
      cols() > 1 && ["Delete this column", () => { dropCol(pick.c); ttPicked.delete(b); redraw(); }]
    ]));
    bar.appendChild(colGroup);
  } else {
    const cell = b.rows[pick.r][pick.c];
    bar.appendChild(el("b","tt-ed-where","Row " + (pick.r + 1) + ", column " + (pick.c + 1)));
    /* The one choice every cell has to make, said in words on both
       buttons, because the difference decides what a student can do. */
    const kind = el("div","tt-ed-group");
    [[false, "Words they read"], [true, "A box they fill in"]].forEach(([fill, text]) => {
      const btn = el("button","btn-ghost bmini2" + (!!cell.fill === fill ? " right" : ""), text);
      btn.type = "button";
      btn.setAttribute("aria-pressed", !!cell.fill === fill ? "true" : "false");
      btn.addEventListener("click", () => { cell.fill = fill; choose(pick.r, pick.c, true); schedulePreview(); });
      kind.appendChild(btn);
    });
    const whole = el("button","btn-ghost bmini2","Whole column");
    whole.type = "button";
    whole.title = "Make every cell in this column " + (cell.fill ? "a box" : "words they read");
    whole.addEventListener("click", () => {
      b.rows.forEach(r => { r[pick.c].fill = !!cell.fill; });
      redraw(); schedulePreview();
    });
    kind.appendChild(whole);
    bar.appendChild(kind);

    const picGroup = el("div","tt-ed-group");
    const has = !!(cell.imgId || cell.url);
    picGroup.appendChild(actionBtn(has ? "Change the picture" : "Add a picture", () => {
      file.onchange = () => {
        const f = file.files && file.files[0];
        file.value = "";
        if (f) putPicture(cell, f);
      };
      file.click();
    }));
    if (!OFFLINE && window.pictureLibrary)
      picGroup.appendChild(actionBtn("Use an uploaded one", () => window.pictureLibrary.open({ pick: (id) => {
        cell.imgId = id; cell.url = ""; redraw(); schedulePreview();
      } })));
    if (has) picGroup.appendChild(actionBtn("Remove the picture", () => {
      delete cell.imgId; delete cell.url; redraw(); schedulePreview();
    }));
    /* The same choice a picture task has, per cell: a table of pictures for
       students to copy wants the originals, a table of icons does not. It
       decides the next upload, so it sits beside the button that does it. */
    const fullBtn = el("button","btn-ghost bmini2" + (cell.full === true ? " right" : ""),
                       "Full quality: " + (cell.full === true ? "on" : "off"));
    fullBtn.type = "button";
    fullBtn.title = "On: the next picture is kept exactly as chosen, up to 3MB, so copying it gives the original.";
    fullBtn.addEventListener("click", () => {
      if (cell.full === true) delete cell.full; else cell.full = true;
      redraw(); schedulePreview();
    });
    picGroup.appendChild(fullBtn);
    picGroup.appendChild(said);
    bar.appendChild(picGroup);
    /* Offline nothing can be uploaded, so a picture is an address, which
       is how a picture task works offline too. */
    if (OFFLINE && !cell.imgId){
      const addr = el("input","tt-ed-addr");
      addr.placeholder = "Or the address of a picture";
      addr.value = cell.url || "";
      addr.addEventListener("change", () => { cell.url = addr.value.trim(); redraw(); schedulePreview(); });
      bar.appendChild(addr);
    }

    /* A box marks against its own text; these are the other answers it
       takes, for a word with two spellings or a name with a short form. */
    if (cell.fill){
      const also = el("label","tt-ed-also");
      also.appendChild(el("span","","Also accept"));
      const inp = el("input");
      inp.placeholder = cell.t ? "Other answers, split with /" : "Type the answer in the cell first";
      inp.disabled = !String(cell.t || "").trim();
      inp.value = (cell.also || []).join(" / ");
      inp.addEventListener("input", () => {
        const list = inp.value.split("/").map(x => x.trim()).filter(Boolean);
        if (list.length) cell.also = list; else delete cell.also;
        changed();
      });
      also.appendChild(inp);
      bar.appendChild(also);
    }

    const rowGroup = el("div","tt-ed-group");
    rowGroup.appendChild(widthPicker(pick.c));
    const LINE_CHOICES = [1,2,3,4,5,6].map(n => [String(n), n === 1 ? "Row: 1 line" : "Row: " + n + " lines"]);
    rowGroup.appendChild(picker(LINE_CHOICES, b.lines[pick.r] || 1, "How tall this row's boxes are",
      v => { b.lines[pick.r] = parseInt(v, 10) || 1; }));
    rowGroup.appendChild(gridMenu([
      ["Insert a row below", () => { addRow(pick.r + 1); choose(pick.r + 1, pick.c, true); }],
      ["Insert a column to the right", () => { addCol(pick.c + 1); choose(pick.r, pick.c + 1, true); }],
      b.rows.length > 1 && ["Delete this row", () => { dropRow(pick.r); ttPicked.delete(b); redraw(); }],
      cols() > 1 && ["Delete this column", () => { dropCol(pick.c); ttPicked.delete(b); redraw(); }]
    ]));
    bar.appendChild(rowGroup);
  }
  bar.appendChild(file);

  /* Adding and taking away rows and columns, as one drop-down that acts
     the moment something is picked from it and then goes back to its
     label, so four rarely wanted buttons take the room of one. */
  function gridMenu(items){
    const sel = document.createElement("select");
    sel.className = "tt-size tt-ed-menu";
    sel.title = "Add or take away rows and columns";
    const label = document.createElement("option");
    label.value = ""; label.textContent = "Rows and columns…";
    sel.appendChild(label);
    const acts = items.filter(Boolean);
    acts.forEach(([text], i) => {
      const o = document.createElement("option");
      o.value = String(i); o.textContent = text;
      sel.appendChild(o);
    });
    sel.addEventListener("change", () => {
      const act = acts[parseInt(sel.value, 10)];
      sel.value = "";
      if (act){ act[1](); square(); schedulePreview(); }
    });
    return sel;
  }
  function actionBtn(text, go, off){
    const btn = el("button","btn-ghost bmini2", text);
    btn.type = "button";
    btn.disabled = !!off;
    btn.addEventListener("click", () => { go(); schedulePreview(); });
    return btn;
  }
  function picker(choices, value, title, set){
    const sel = document.createElement("select");
    sel.className = "tt-size";
    sel.title = title;
    choices.forEach(([v, text]) => {
      const o = document.createElement("option");
      o.value = v; o.textContent = text;
      sel.appendChild(o);
    });
    sel.value = String(value);
    sel.addEventListener("change", () => { set(sel.value); changed(); });
    return sel;
  }
  function widthPicker(c){
    const WIDTH_CHOICES = [["","Column: auto width"],["narrow","Column: narrow"],["medium","Column: medium"],
                           ["wide","Column: wide"],["wider","Column: extra wide"]];
    return picker(WIDTH_CHOICES, b.widths[c] || "", "How wide this column is", v => { b.widths[c] = v; });
  }

  /* ---- the grid ---- */
  const scroll = el("div","tt-edit-scroll");
  const grid = el("table","tt-edit");
  const inputs = [];          // [r + 1][c], the heading row first, for moving about

  /* A table copied out of Word or Excel arrives as lines of tab-separated
     cells. It is spread out from the cell it was pasted into, growing the
     table to fit. What it brings is words to read, and the cells it left
     empty become boxes, which is what a worksheet's blank cells were for. */
  const spread = (r, c, text) => {
    const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n").map(l => l.split("\t"));
    lines.forEach((parts, i) => {
      const rr = r + i;
      parts.forEach((value, j) => {
        const cc = c + j;
        while (cols() <= cc) addCol(cols());
        if (rr < 0){ b.head[cc] = value.trim(); return; }
        while (b.rows.length <= rr) addRow(b.rows.length);
        const cell = b.rows[rr][cc];
        cell.t = value.trim();
        cell.fill = !cell.t;
      });
    });
    square();
    ttPicked.set(b, { r: r, c: c, focus: true });
    redraw(); schedulePreview();
  };

  const cellInput = (r, c, value, place) => {
    const inp = el("input");
    inp.value = value;
    inp.placeholder = place;
    const picked = () => {
      const was = ttPicked.get(b);
      if (was && was.r === r && was.c === c) return;
      /* The bar is drawn for one cell, so a new cell redraws it. The cell
         is focused again afterwards, at the same place in its words. */
      ttPicked.set(b, { r, c, focus: true, caret: inp.selectionStart });
      redraw();
    };
    /* Focus covers Tab; a click as well, because a browser whose window is
       not the one in front moves the caret without saying so. */
    inp.addEventListener("focus", picked);
    inp.addEventListener("click", picked);
    inp.addEventListener("paste", (e) => {
      const data = e.clipboardData;
      if (!data) return;
      const img = Array.from(data.files || []).find(f => /^image\//.test(f.type));
      if (img && r >= 0){ e.preventDefault(); putPicture(b.rows[r][c], img); return; }
      const text = data.getData("text/plain") || "";
      if (/[\t\n]/.test(text.replace(/\r?\n$/, ""))){ e.preventDefault(); spread(r, c, text); }
    });
    /* Enter goes down a row, the way it does in a spreadsheet, and off the
       bottom of the table it makes a new one. */
    inp.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (r + 1 >= b.rows.length){ addRow(b.rows.length); schedulePreview(); }
      choose(r + 1, c, true);
    });
    (inputs[r + 1] = inputs[r + 1] || [])[c] = inp;
    return inp;
  };

  const headRow = el("tr");
  b.head.forEach((h, c) => {
    const th = el("th");
    if (pick && pick.r === -1 && pick.c === c) th.classList.add("tt-ed-on");
    const inp = cellInput(-1, c, h || "", "Heading (optional)");
    inp.addEventListener("input", () => { b.head[c] = inp.value; changed(); });
    th.appendChild(inp);
    headRow.appendChild(th);
  });
  grid.appendChild(headRow);

  b.rows.forEach((row, r) => {
    const tr = el("tr");
    row.forEach((cell, c) => {
      const td = el(b.sideHead && c === 0 && !cell.fill ? "th" : "td");
      if (cell.fill) td.classList.add("tt-ed-box");
      if (pick && pick.r === r && pick.c === c) td.classList.add("tt-ed-on");
      const src = (cell.imgId || cell.url) ? pictureSrc(cell) : "";
      if (src){
        const img = el("img","tt-ed-pic"); img.src = src; img.alt = "";
        td.appendChild(img);
        td.classList.add("tt-ed-withpic");
      }
      const inp = cellInput(r, c, cell.t || "",
        cell.fill ? "Answer (optional)" : (src ? "Caption (optional)" : "Words they read"));
      inp.addEventListener("input", () => {
        cell.t = inp.value; changed();
      });
      td.appendChild(inp);
      tr.appendChild(td);
    });
    grid.appendChild(tr);
  });
  scroll.appendChild(grid);
  w.appendChild(scroll);
  /* Under the grid rather than over it: over it, picking the first cell
     grew the bar and slid the whole table down from under the pointer. */
  w.appendChild(bar);

  /* Said once, under the grid, rather than left to be discovered when a
     class has already done it. */
  const foot = el("div","tt-ed-foot");
  const marked = b.rows.reduce((n, r) => n + r.filter(c => c && c.fill && String(c.t || "").trim()).length, 0);
  const blanks = b.rows.reduce((n, r) => n + r.filter(c => c && c.fill).length, 0);
  foot.appendChild(el("span","", blanks
    ? blanks + (blanks === 1 ? " box, " : " boxes, ") + (marked || "none") + " with an answer to mark against."
    : "No boxes yet, so there is nothing for them to fill in."));
  foot.appendChild(el("span","", "Shaded cells are boxes they fill in; what you type in one is the answer it is marked against. "
    + "A table copied from Word or Excel can be pasted into any cell."));
  w.appendChild(foot);
  add(w);

  /* Put the caret back in the cell that was being typed in, once the
     redrawn card is on the page. */
  if (pick && pick.focus){
    const at = pick.caret;
    ttPicked.set(b, { r: pick.r, c: pick.c });
    setTimeout(() => {
      const inp = inputs[pick.r + 1] && inputs[pick.r + 1][pick.c];
      if (!inp || !inp.isConnected) return;
      inp.focus({ preventScroll: true });
      const end = at == null ? inp.value.length : at;
      try{ inp.setSelectionRange(end, end); }catch(e){}
    }, 0);
  }
  /* Each box with an answer is a mark in an assessment. */
  if (topicTags()) F("Topic tag", "topic");
  if (specLevel()) specPicker(k.here(), b);
};

EDITORS.exam = function(b, k){
  const { F, R, pickRow, listField, add, redraw, settings } = k;
  R("The question", "prompt", { rows:3,
    placeholder:"Describe how the CPU fetches an instruction from memory." });
  const cmds = ["State", "Identify", "Describe", "Explain", "Compare", "Discuss", "Evaluate", "Complete", "Calculate"];
  const cw = el("div","bfield");
  cw.appendChild(el("label","","Command word"));
  const crow = el("div","brow");
  const csel = document.createElement("select");
  [""].concat(cmds).forEach(w => {
    const o = document.createElement("option");
    o.value = w; o.textContent = w || "None";
    if ((b.command || "") === w) o.selected = true;
    csel.appendChild(o);
  });
  csel.addEventListener("change", () => { b.command = csel.value; saveDraft(); schedulePreview(); });
  crow.appendChild(csel);
  const mlab = el("label","brow-inline","Worth");
  const mnum = el("input"); mnum.type = "number"; mnum.min = "0"; mnum.max = "30";
  mnum.className = "smallnum";
  mnum.value = String(Math.max(0, parseInt(b.marks, 10) || 0));
  mnum.addEventListener("input", () => {
    b.marks = Math.max(0, Math.min(30, Math.round(Number(mnum.value) || 0)));
    saveDraft(); schedulePreview();
  });
  crow.appendChild(mlab); crow.appendChild(mnum);
  crow.appendChild(helpDot("The number of marks on the paper. It sets how much room the answer box gets."));
  cw.appendChild(crow);
  add(cw);

  pickRow("How do they answer?", "answer",
    [["lines","In their own words"],["short","One line"]],
    "One line is the only one marked on its own, because the whole line is the answer. " +
    "Anything longer shows the mark scheme once they have had a go and they tick off what they wrote.");

  if (b.answer === "short"){
    if (!Array.isArray(b.answers) || !b.answers.length) b.answers = [""];
    listField("Accepted answers", "answers",
      "Capitals, spacing and stray punctuation are ignored, so add a line only for " +
      "answers that are really different, such as CPU and central processing unit.");
    shortAnswerNotes(k.here(), b);
  } else {
    /* The mark scheme, a point at a time. A student sees these only after
       they have written something, and ticks off the ones they made. */
    b.scheme = schemeList(b.scheme);
    if (!b.scheme.length) b.scheme = [{ text:"", marks:1 }];
    const sw = el("div","bfield");
    sw.appendChild(el("label","","Mark scheme"));
    b.scheme.forEach((point, k) => {
      const row = el("div","brow");
      const inp = el("input");
      inp.placeholder = "One point worth a mark";
      inp.value = point.text || "";
      inp.addEventListener("input", () => { point.text = inp.value; saveDraft(); schedulePreview(); });
      row.appendChild(inp);
      const worth = el("input"); worth.type = "number"; worth.min = "1"; worth.max = "10";
      worth.className = "smallnum";
      worth.title = "How many marks this point is worth";
      worth.value = String(Math.max(1, parseInt(point.marks, 10) || 1));
      worth.addEventListener("input", () => {
        point.marks = Math.max(1, Math.min(10, Math.round(Number(worth.value) || 1)));
        saveDraft(); schedulePreview();
      });
      row.appendChild(worth);
      const del = el("button","btn-ghost bmini","✕"); del.title = "Remove";
      del.addEventListener("click", () => { b.scheme.splice(k, 1); redraw(); schedulePreview(); });
      row.appendChild(del);
      sw.appendChild(row);
    });
    const addRow = el("div","brow");
    const addPoint = el("button","btn-ghost bmini2","+ Add a point");
    addPoint.addEventListener("click", () => { b.scheme.push({ text:"", marks:1 }); redraw(); });
    addRow.appendChild(addPoint);
    /* The two numbers drifting apart is the mistake worth catching: a four
       marker whose scheme adds up to three cannot be got full marks on. */
    const worthAll = b.scheme.reduce((n, p) => n + Math.max(1, parseInt(p.marks, 10) || 1), 0);
    const want = Math.max(0, parseInt(b.marks, 10) || 0);
    if (want && b.scheme.some(p => String(p.text || "").trim()) && worthAll !== want)
      addRow.appendChild(el("span","bhelp warn",
        "The scheme adds up to " + worthAll + " but the question is worth " + want + "."));
    sw.appendChild(addRow);
    add(sw);
    F("A full answer (optional)", "model", { area:true, rows:2,
      help:"Shown under the mark scheme, so they can see what a complete answer reads like." });
    settings(() => F("Lines for the answer (optional)", "lines", { num:true,
      help:"Left empty, the box is two lines a mark." }));
  }
  specPicker(k.here(), b);
};
