/* Four puzzle tasks: Word search, Crossword, Trace table and Logic gates.

   Each is a renderer returning { section, get, set, done }, wrapped by
   wrapExtra in lesson.html like the other games. What is saved is small and
   structured: which words were found, the letters typed, the cells of a
   table, the gates and wires of a circuit. Never a picture.

   None of them stops anyone: Continue never waits on a puzzle. */
(function(){
  "use strict";

  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const btn = (cls, text) => { const b = make("button", cls, text); b.type = "button"; return b; };
  const letters = (s) => String(s || "").toUpperCase().replace(/[^A-Z]/g, "");
  /* A layout made from the words alone, so the same lesson always draws the
     same grid and saved progress still lines up with it after a reload. */
  function seeded(text){
    let h = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++){ h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const changed = (ctx) => { if (ctx && ctx.changed) ctx.changed(); };

  /* ===================================================================
     WORD SEARCH
     { type:"wordsearch", title, task, words:[ "CPU", "hard drive" ], backwards }
     A word is picked by dragging from its first letter to its last, or by
     clicking the two ends, which is what works on a tablet with a finger.
     Saved: the words found. */
  function layoutSearch(words, backwards, salt){
    const dirs = [[0,1],[1,0],[1,1],[-1,1]];
    if (backwards) dirs.push([0,-1],[-1,0],[-1,-1],[1,-1]);
    const longest = words.reduce((n, w) => Math.max(n, w.length), 0);
    let size = Math.min(16, Math.max(10, longest + 2, Math.ceil(Math.sqrt(words.join("").length * 2.2))));
    for (let attempt = 0; attempt < 6; attempt++, size = Math.min(18, size + 1)){
      const rnd = seeded(salt + ":" + size + ":" + attempt);
      const grid = Array.from({ length: size }, () => Array(size).fill(""));
      const where = {};
      const order = words.slice().sort((a, b) => b.length - a.length);
      let ok = true;
      for (const w of order){
        let placed = false;
        for (let tries = 0; tries < 400 && !placed; tries++){
          const d = dirs[Math.floor(rnd() * dirs.length)];
          const r = Math.floor(rnd() * size), c = Math.floor(rnd() * size);
          const er = r + d[0] * (w.length - 1), ec = c + d[1] * (w.length - 1);
          if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
          let fits = true;
          for (let i = 0; i < w.length; i++){
            const ch = grid[r + d[0] * i][c + d[1] * i];
            if (ch && ch !== w[i]){ fits = false; break; }
          }
          if (!fits) continue;
          const cells = [];
          for (let i = 0; i < w.length; i++){ grid[r + d[0] * i][c + d[1] * i] = w[i]; cells.push([r + d[0] * i, c + d[1] * i]); }
          where[w] = cells;
          placed = true;
        }
        if (!placed){ ok = false; break; }
      }
      if (!ok) continue;
      const AZ = "ABCDEFGHIJKLMNOPRSTUVWY";
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!grid[r][c]) grid[r][c] = AZ[Math.floor(rnd() * AZ.length)];
      return { size, grid, where };
    }
    return null;
  }

  window.rWordSearch = function(b, ctx){
    const shown = (b.words || []).map(w => String(w || "").trim()).filter(w => letters(w).length > 1);
    const words = shown.map(letters);
    const s = make("section", "wsearch");
    const lay = words.length ? layoutSearch(words, b.backwards === true, (b.id || "") + words.join(",")) : null;
    if (!lay){
      s.appendChild(make("p", "hint", words.length ? "These words do not fit in a grid. Try fewer or shorter words." : "There are no words in this word search yet."));
      return { section: s, get: () => null, set: () => {}, done: () => true };
    }
    const found = new Set();
    const wrap = make("div", "ws-wrap");
    const gridEl = make("div", "ws-grid");
    gridEl.style.setProperty("--ws-n", String(lay.size));
    gridEl.setAttribute("role", "grid");
    gridEl.setAttribute("aria-label", "Word search, " + lay.size + " by " + lay.size);
    const cellEl = [];
    for (let r = 0; r < lay.size; r++){
      cellEl.push([]);
      for (let c = 0; c < lay.size; c++){
        const d = make("span", "ws-cell", lay.grid[r][c]);
        d.dataset.r = r; d.dataset.c = c;
        cellEl[r].push(d);
        gridEl.appendChild(d);
      }
    }
    const side = make("div", "ws-side");
    const count = make("p", "ws-count");
    const list = make("ul", "ws-list");
    const items = shown.map((w, i) => { const li = make("li", "", w); li.dataset.w = words[i]; list.appendChild(li); return li; });
    const msg = make("p", "ws-msg");
    msg.setAttribute("role", "status");
    side.appendChild(count); side.appendChild(list); side.appendChild(msg);
    wrap.appendChild(gridEl); wrap.appendChild(side);
    s.appendChild(wrap);

    function paint(){
      count.textContent = "Found " + found.size + " of " + words.length;
      cellEl.forEach(row => row.forEach(c => { c.className = "ws-cell"; }));
      let n = 0;
      words.forEach((w, i) => {
        if (!found.has(w)) return;
        const hue = (n++ % 6) + 1;
        lay.where[w].forEach(([r, c]) => cellEl[r][c].classList.add("found", "h" + hue));
      });
      items.forEach(li => li.classList.toggle("found", found.has(li.dataset.w)));
      if (anchor) cellEl[anchor[0]][anchor[1]].classList.add("start");
      if (found.size === words.length) msg.textContent = "You found them all.";
    }
    function lineBetween(a, z){
      const dr = Math.sign(z[0] - a[0]), dc = Math.sign(z[1] - a[1]);
      const lr = Math.abs(z[0] - a[0]), lc = Math.abs(z[1] - a[1]);
      if (lr && lc && lr !== lc) return null;
      const n = Math.max(lr, lc);
      const out = [];
      for (let i = 0; i <= n; i++) out.push([a[0] + dr * i, a[1] + dc * i]);
      return out;
    }
    function trace(a, z){
      cellEl.forEach(row => row.forEach(c => c.classList.remove("trace")));
      const line = a && z ? lineBetween(a, z) : null;
      if (line) line.forEach(([r, c]) => cellEl[r][c].classList.add("trace"));
    }
    function tryWord(a, z){
      const line = lineBetween(a, z);
      if (!line || line.length < 2){ msg.textContent = "Words go in straight lines: across, down or diagonal."; return; }
      const got = line.map(([r, c]) => lay.grid[r][c]).join("");
      const back = got.split("").reverse().join("");
      const hit = words.find(w => !found.has(w) && (w === got || w === back) &&
                  lay.where[w].every(([r, c], i) => { const p = w === got ? line[i] : line[line.length - 1 - i]; return p[0] === r && p[1] === c; }));
      if (hit){ found.add(hit); msg.textContent = "Found " + shown[words.indexOf(hit)] + "."; changed(ctx); }
      else msg.textContent = words.some(w => found.has(w) && (w === got || w === back)) ? "You have already found that one." : "That is not one of the words.";
    }
    let anchor = null, dragging = false, over = null;
    const cellAt = (e) => {
      const t = document.elementFromPoint(e.clientX, e.clientY);
      return t && t.classList && t.classList.contains("ws-cell") && gridEl.contains(t) ? [+t.dataset.r, +t.dataset.c] : null;
    };
    gridEl.addEventListener("pointerdown", (e) => {
      const at = cellAt(e);
      if (!at) return;
      e.preventDefault();
      if (anchor && (anchor[0] !== at[0] || anchor[1] !== at[1])){
        tryWord(anchor, at); anchor = null; trace(); paint(); return;
      }
      anchor = at; dragging = true; over = at; msg.textContent = "";
      paint();
    });
    gridEl.addEventListener("pointermove", (e) => {
      if (!dragging || !anchor) return;
      const at = cellAt(e);
      if (at && (!over || at[0] !== over[0] || at[1] !== over[1])){ over = at; trace(anchor, at); }
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      const at = cellAt(e) || over;
      trace();
      if (at && anchor && (at[0] !== anchor[0] || at[1] !== anchor[1])){ tryWord(anchor, at); anchor = null; }
      /* the same cell let go: it stays as the start, for a second click */
      paint();
    };
    gridEl.addEventListener("pointerup", end);
    gridEl.addEventListener("pointercancel", () => { dragging = false; trace(); });
    paint();

    return {
      section: s,
      get: () => found.size ? { found: Array.from(found), of: words.length } : null,
      set: (v) => {
        if (!v || !Array.isArray(v.found)) return;
        v.found.forEach(w => { if (words.indexOf(w) >= 0) found.add(w); });
        paint();
      },
      done: () => found.size === words.length
    };
  };

  /* ===================================================================
     CROSSWORD
     { type:"crossword", title, task, entries:[{ word, clue }] }
     Laid out by the page from the words, crossing wherever they share a
     letter. A word that will not cross anything still goes in, on a row
     of its own. Saved: the letters typed, cell by cell. */
  function layoutCrossword(entries){
    const grid = new Map();
    const key = (r, c) => r + "," + c;
    const placed = [];
    const at = (r, c) => grid.get(key(r, c)) || "";
    function fits(w, r, c, down){
      const dr = down ? 1 : 0, dc = down ? 0 : 1;
      if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
      let cross = 0;
      for (let i = 0; i < w.length; i++){
        const rr = r + dr * i, cc = c + dc * i, ch = at(rr, cc);
        if (ch){ if (ch !== w[i]) return -1; cross++; continue; }
        /* an empty cell must not touch another word side on */
        if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
      }
      return cross === w.length ? -1 : cross;
    }
    function put(e, r, c, down){
      for (let i = 0; i < e.w.length; i++) grid.set(key(r + (down ? i : 0), c + (down ? 0 : i)), e.w[i]);
      placed.push(Object.assign({}, e, { r, c, down }));
    }
    const bounds = () => {
      let r0 = 0, r1 = 0, c0 = 0, c1 = 0, first = true;
      grid.forEach((v, k) => { const [r, c] = k.split(",").map(Number);
        if (first){ r0 = r1 = r; c0 = c1 = c; first = false; }
        r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); });
      return { r0, r1, c0, c1 };
    };
    const order = entries.slice().sort((a, b) => b.w.length - a.w.length);
    const left = [];
    order.forEach((e, n) => {
      if (n === 0){ put(e, 0, 0, false); return; }
      let best = null;
      placed.forEach(p => {
        for (let i = 0; i < p.w.length; i++) for (let j = 0; j < e.w.length; j++){
          if (p.w[i] !== e.w[j]) continue;
          const down = !p.down;
          const r = p.down ? p.r + i : p.r - j, c = p.down ? p.c - j : p.c + i;
          const cross = fits(e.w, r, c, down);
          if (cross < 1) continue;
          const bb = bounds();
          const spread = Math.max(bb.r1, r + (down ? e.w.length : 0)) - Math.min(bb.r0, r) +
                         Math.max(bb.c1, c + (down ? 0 : e.w.length)) - Math.min(bb.c0, c);
          const score = cross * 100 - spread;
          if (!best || score > best.score) best = { r, c, down, score };
        }
      });
      if (best) put(e, best.r, best.c, best.down); else left.push(e);
    });
    /* a second pass: a word may cross one placed after it */
    left.slice().forEach(e => {
      let best = null;
      placed.forEach(p => {
        for (let i = 0; i < p.w.length; i++) for (let j = 0; j < e.w.length; j++){
          if (p.w[i] !== e.w[j]) continue;
          const down = !p.down, r = p.down ? p.r + i : p.r - j, c = p.down ? p.c - j : p.c + i;
          const cross = fits(e.w, r, c, down);
          if (cross > 0 && (!best || cross > best.cross)) best = { r, c, down, cross };
        }
      });
      if (best){ put(e, best.r, best.c, best.down); left.splice(left.indexOf(e), 1); }
    });
    left.forEach(e => { const bb = bounds(); put(e, bb.r1 + 2, bb.c0, false); });
    const bb = bounds();
    placed.forEach(p => { p.r -= bb.r0; p.c -= bb.c0; });
    const rows = bb.r1 - bb.r0 + 1, cols = bb.c1 - bb.c0 + 1;
    /* numbered as a printed crossword is: along each row, top to bottom */
    const starts = Array.from(new Set(placed.map(p => p.r * 1000 + p.c))).sort((a, b) => a - b);
    placed.forEach(p => { p.num = starts.indexOf(p.r * 1000 + p.c) + 1; });
    return { rows, cols, placed };
  }

  window.rCrossword = function(b, ctx){
    const entries = (b.entries || []).map(x => ({ w: letters(x && x.word), shown: String((x && x.word) || "").trim(), clue: String((x && x.clue) || "").trim() }))
                                     .filter(x => x.w.length > 1);
    const s = make("section", "xword");
    if (entries.length < 2){
      s.appendChild(make("p", "hint", "A crossword needs at least two words."));
      return { section: s, get: () => null, set: () => {}, done: () => true };
    }
    const lay = layoutCrossword(entries);
    const cells = {};                    // "r,c" -> { input, words: [placed...] , answer }
    const wrap = make("div", "xw-wrap");
    const scroll = make("div", "xw-scroll");
    const gridEl = make("div", "xw-grid");
    gridEl.style.setProperty("--xw-cols", String(lay.cols));
    gridEl.style.setProperty("--xw-rows", String(lay.rows));
    lay.placed.forEach(p => {
      for (let i = 0; i < p.w.length; i++){
        const r = p.r + (p.down ? i : 0), c = p.c + (p.down ? 0 : i), k = r + "," + c;
        if (!cells[k]){
          const box = make("div", "xw-cell");
          box.style.gridRow = String(r + 1); box.style.gridColumn = String(c + 1);
          const inp = make("input", "xw-in");
          inp.maxLength = 1; inp.autocomplete = "off"; inp.spellcheck = false;
          inp.setAttribute("autocapitalize", "characters");
          box.appendChild(inp);
          gridEl.appendChild(box);
          cells[k] = { box, inp, words: [], answer: p.w[i], r, c };
        }
        cells[k].words.push(p);
        if (i === 0 && !cells[k].box.querySelector(".xw-num")) cells[k].box.prepend(make("span", "xw-num", String(p.num)));
      }
    });
    const keys = Object.keys(cells).sort((a, b) => { const [ar, ac] = a.split(",").map(Number), [br, bc] = b.split(",").map(Number); return ar - br || ac - bc; });
    keys.forEach(k => { const cl = cells[k]; cl.inp.setAttribute("aria-label", cl.words.map(p => p.num + (p.down ? " down" : " across")).join(", ") + ", letter"); });
    scroll.appendChild(gridEl);

    const clueNow = make("p", "xw-now");
    clueNow.setAttribute("aria-live", "polite");
    const side = make("div", "xw-clues");
    const clueEls = [];
    [["Across", false], ["Down", true]].forEach(([name, down]) => {
      const list = lay.placed.filter(p => p.down === down).sort((a, b) => a.num - b.num);
      if (!list.length) return;
      side.appendChild(make("h4", "", name));
      const ol = make("ol", "xw-list");
      list.forEach(p => {
        const li = make("li");
        const go = btn("xw-clue");
        go.appendChild(make("b", "", p.num + " "));
        const parts = p.shown.split(/[\s-]+/).map(x => letters(x).length).filter(Boolean);
        go.appendChild(document.createTextNode((p.clue || "No clue") + " (" + parts.join(",") + ")"));
        go.addEventListener("click", () => { cur = p; focusCell(p.r, p.c); });
        li.appendChild(go); ol.appendChild(li);
        clueEls.push({ p, el: go });
      });
      side.appendChild(ol);
    });
    const left = make("div", "xw-left");
    left.appendChild(clueNow); left.appendChild(scroll);
    wrap.appendChild(left); wrap.appendChild(side);
    s.appendChild(wrap);
    const row = make("div", "row xw-row");
    const check = btn("btn-primary", "Check");
    const msg = make("p", "xw-msg");
    msg.setAttribute("role", "status");
    row.appendChild(check); row.appendChild(msg);
    s.appendChild(row);

    let cur = lay.placed[0], solved = false, checked = false;
    const cellsOf = (p) => Array.from({ length: p.w.length }, (_, i) => cells[(p.r + (p.down ? i : 0)) + "," + (p.c + (p.down ? 0 : i))]);
    function light(){
      keys.forEach(k => cells[k].box.classList.remove("word", "here"));
      if (!cur) return;
      cellsOf(cur).forEach(cl => cl.box.classList.add("word"));
      const a = document.activeElement;
      keys.forEach(k => { if (cells[k].inp === a) cells[k].box.classList.add("here"); });
      clueNow.textContent = cur.num + (cur.down ? " down: " : " across: ") + (cur.clue || "");
      clueEls.forEach(x => x.el.classList.toggle("on", x.p === cur));
    }
    function focusCell(r, c){ const cl = cells[r + "," + c]; if (cl){ cl.inp.focus(); cl.inp.select(); } light(); }
    function step(cl, by){
      const list = cellsOf(cur), i = list.indexOf(cl);
      const next = list[i + by];
      if (next){ next.inp.focus(); next.inp.select(); }
      light();
    }
    keys.forEach(k => {
      const cl = cells[k];
      cl.inp.addEventListener("focus", () => { if (cl.words.indexOf(cur) < 0) cur = cl.words[0]; light(); });
      cl.inp.addEventListener("mousedown", () => {
        /* clicking a square already in use swaps between across and down */
        if (document.activeElement === cl.inp && cl.words.length > 1){ cur = cl.words.find(p => p !== cur) || cur; setTimeout(light); }
      });
      cl.inp.addEventListener("input", () => {
        const v = letters(cl.inp.value).slice(-1);
        cl.inp.value = v;
        cl.box.classList.remove("wrong", "right");
        solved = false;
        if (v) step(cl, 1);
        changed(ctx);
      });
      cl.inp.addEventListener("keydown", (e) => {
        const mv = { ArrowLeft: [0,-1], ArrowRight: [0,1], ArrowUp: [-1,0], ArrowDown: [1,0] }[e.key];
        if (mv){
          e.preventDefault();
          const want = mv[0] !== 0;
          const along = cl.words.find(p => p.down === want);
          if (along) cur = along;
          focusCell(cl.r + mv[0], cl.c + mv[1]);
          return;
        }
        if (e.key === "Backspace" && !cl.inp.value){ e.preventDefault(); step(cl, -1); }
      });
    });
    check.addEventListener("click", () => {
      let wrong = 0, empty = 0;
      keys.forEach(k => {
        const cl = cells[k], v = cl.inp.value;
        cl.box.classList.remove("wrong", "right");
        if (!v){ empty++; return; }
        if (v === cl.answer) cl.box.classList.add("right"); else { cl.box.classList.add("wrong"); wrong++; }
      });
      checked = true;
      solved = !wrong && !empty;
      msg.textContent = solved ? "All correct. Well done." :
        (wrong ? wrong + (wrong === 1 ? " letter is" : " letters are") + " not right yet." : "") +
        (empty ? (wrong ? " " : "") + empty + (empty === 1 ? " square is" : " squares are") + " still empty." : "");
      changed(ctx);
    });
    light();

    return {
      section: s,
      get: () => {
        const typed = keys.map(k => cells[k].inp.value || ".").join("");
        return /[A-Z]/.test(typed) ? { typed, solved, checked } : null;
      },
      set: (v) => {
        if (!v || typeof v.typed !== "string") return;
        keys.forEach((k, i) => { const ch = v.typed[i]; cells[k].inp.value = ch && ch !== "." ? ch : ""; });
        solved = !!v.solved; checked = !!v.checked;
      },
      done: () => solved || keys.every(k => cells[k].inp.value)
    };
  };
  /* for the PDF, which has no page to draw: how many of the letters are right */
  window.crosswordScore = function(b, v){
    const entries = (b.entries || []).map(x => ({ w: letters(x && x.word), shown: "", clue: "" })).filter(x => x.w.length > 1);
    if (entries.length < 2) return { right: 0, of: 0 };
    const lay = layoutCrossword(entries);
    const cells = {};
    lay.placed.forEach(p => { for (let i = 0; i < p.w.length; i++) cells[(p.r + (p.down ? i : 0)) + "," + (p.c + (p.down ? 0 : i))] = p.w[i]; });
    const keys = Object.keys(cells).sort((a, b) => { const [ar, ac] = a.split(",").map(Number), [br, bc] = b.split(",").map(Number); return ar - br || ac - bc; });
    const typed = (v && v.typed) || "";
    return { right: keys.filter((k, i) => typed[i] === cells[k]).length, of: keys.length };
  };

  /* ===================================================================
     TRACE TABLE
     { type:"trace", title, task, code, columns:[ "i", "total", "Output" ],
       rows:[ [ { a:"0" }, { a:"0", given:true }, { a:"" } ] ] }
     The program on the left, the table to fill in on the right. A cell's
     a is what it is marked against; an empty a means nothing changes on
     that line, so the box should be left empty. A given cell is shown
     filled in. Marked by Check, cell by cell, the way an exam would. */
  const normCell = (s) => String(s == null ? "" : s).trim().replace(/^["']|["']$/g, "").replace(/\s+/g, " ").toLowerCase();
  window.traceRight = (want, got) => normCell(want) === normCell(got);

  window.rTrace = function(b, ctx){
    const cols = (b.columns || []).map(String);
    const rows = (b.rows || []).filter(Array.isArray);
    const s = make("section", "trace");
    if (!cols.length || !rows.length){
      s.appendChild(make("p", "hint", "This trace table has no columns or rows yet."));
      return { section: s, get: () => null, set: () => {}, done: () => true };
    }
    const wrap = make("div", "tr-wrap");
    if (b.code){
      const codeBox = make("div", "tr-code");
      const pre = make("pre", "tr-pre");
      String(b.code).replace(/\r/g, "").split("\n").forEach((line, i) => {
        const ln = make("span", "tr-line");
        ln.appendChild(make("span", "tr-ln", String(i + 1)));
        ln.appendChild(document.createTextNode(line || " "));
        pre.appendChild(ln);
      });
      codeBox.appendChild(pre);
      wrap.appendChild(codeBox);
    }
    const tScroll = make("div", "tr-scroll");
    const table = make("table", "tr-table");
    const head = make("tr");
    cols.forEach(c => head.appendChild(make("th", "", c)));
    const thead = make("thead"); thead.appendChild(head); table.appendChild(thead);
    const tbody = make("tbody");
    const inputs = [];
    rows.forEach((r, ri) => {
      const tr = make("tr");
      inputs.push([]);
      cols.forEach((c, ci) => {
        const cell = r[ci] || { a: "" };
        const td = make("td");
        if (cell.given){ td.className = "tr-given"; td.textContent = cell.a; inputs[ri].push(null); }
        else {
          const inp = make("input", "tr-in");
          inp.type = "text"; inp.autocomplete = "off"; inp.spellcheck = false;
          inp.setAttribute("aria-label", c + ", row " + (ri + 1));
          inp.addEventListener("input", () => { td.classList.remove("right", "wrong"); changed(ctx); });
          td.appendChild(inp);
          inputs[ri].push(inp);
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tScroll.appendChild(table);
    wrap.appendChild(tScroll);
    s.appendChild(wrap);
    const row = make("div", "row tr-row");
    const check = btn("btn-primary", "Check my table");
    const show = btn("btn-ghost", "Show the answers");
    show.hidden = true;
    const msg = make("p", "tr-msg");
    msg.setAttribute("role", "status");
    row.appendChild(check); row.appendChild(show); row.appendChild(msg);
    s.appendChild(row);
    s.appendChild(make("p", "tr-help", "Leave a box empty when that value does not change on that line."));

    let tries = 0, best = 0, shown = false;
    /* Only boxes with a value in them count. A box that should stay empty
       is not "right" for being left alone, or an untouched table would score
       half marks; typing in one is still shown as a mistake. */
    const total = () => inputs.reduce((n, r, ri) => n + r.filter((inp, ci) => inp && normCell(rows[ri][ci].a)).length, 0);
    let extra = 0;
    function mark(){
      let right = 0; extra = 0;
      inputs.forEach((r, ri) => r.forEach((inp, ci) => {
        if (!inp) return;
        const want = rows[ri][ci].a, ok = window.traceRight(want, inp.value);
        const counts = !!normCell(want) || !!normCell(inp.value);
        inp.parentNode.classList.toggle("right", counts && ok);
        inp.parentNode.classList.toggle("wrong", counts && !ok);
        if (ok && normCell(want)) right++;
        if (!normCell(want) && normCell(inp.value)) extra++;
      }));
      return right;
    }
    check.addEventListener("click", () => {
      tries++;
      const right = mark(), of = total();
      best = Math.max(best, right);
      const all = right === of && !extra;
      msg.textContent = all ? "Every box is right." : right + " of " + of + " values are right." +
        (extra ? " " + extra + (extra === 1 ? " box has" : " boxes have") + " a value where nothing changes." : "") + " The red ones need another look.";
      /* after two goes the answers are there to learn from, not a wall */
      show.hidden = all || tries < 2;
      changed(ctx);
    });
    show.addEventListener("click", () => {
      shown = true;
      inputs.forEach((r, ri) => r.forEach((inp, ci) => { if (inp && !window.traceRight(rows[ri][ci].a, inp.value)){ inp.value = rows[ri][ci].a; inp.parentNode.classList.remove("wrong"); inp.parentNode.classList.add("shown"); } }));
      best = total();
      show.hidden = true;
      msg.textContent = "The answers are filled in blue. Follow the program line by line to see why.";
      changed(ctx);
    });

    return {
      section: s,
      get: () => {
        const cellsTyped = inputs.map(r => r.map(inp => inp ? inp.value : null));
        return tries || cellsTyped.some(r => r.some(x => x)) ? { cells: cellsTyped, tries, best, of: total(), shown } : null;
      },
      set: (v) => {
        if (!v || !Array.isArray(v.cells)) return;
        v.cells.forEach((r, ri) => Array.isArray(r) && r.forEach((x, ci) => { const inp = inputs[ri] && inputs[ri][ci]; if (inp && typeof x === "string") inp.value = x; }));
        tries = Math.max(0, parseInt(v.tries, 10) || 0); best = Math.max(0, parseInt(v.best, 10) || 0); shown = !!v.shown;
        if (tries){ mark(); show.hidden = tries < 2 || best === total(); }
      },
      done: () => tries > 0
    };
  };

  /* ===================================================================
     LOGIC GATES
     { type:"logic", title, task, inputs: 2|3, target:"A AND NOT B",
       gates:[ "AND","OR","NOT" ], maxGates }
     Gates are added from the buttons, dragged into place, and joined by
     clicking an output dot and then an input dot (or the reverse). The
     inputs switch on and off with a click, so a circuit can be tried as it
     is built. With a target, Check compares every row of the truth table;
     without one it is a place to explore. Saved: the gates and wires. */
  const GATE = {
    AND:  { n: 2, f: (a, b) => a & b },
    OR:   { n: 2, f: (a, b) => a | b },
    NOT:  { n: 1, f: (a) => a ? 0 : 1 },
    XOR:  { n: 2, f: (a, b) => a ^ b },
    NAND: { n: 2, f: (a, b) => (a & b) ? 0 : 1 },
    NOR:  { n: 2, f: (a, b) => (a | b) ? 0 : 1 }
  };
  /* A target written the way an exam writes it: A AND (B OR NOT C).
     NOT binds tightest, then AND and NAND, then XOR, then OR and NOR. */
  function parseLogic(text){
    const toks = String(text || "").toUpperCase().replace(/\(/g, " ( ").replace(/\)/g, " ) ").split(/\s+/).filter(Boolean);
    let i = 0;
    const peek = () => toks[i];
    function atom(){
      const t = toks[i++];
      if (t === "NOT"){ const x = atom(); return (v) => x(v) ? 0 : 1; }
      if (t === "("){ const x = or(); if (toks[i++] !== ")") throw new Error("A bracket is not closed."); return x; }
      if (/^[ABC]$/.test(t)){ const k = t.charCodeAt(0) - 65; return (v) => v[k]; }
      if (t === "0" || t === "1"){ const n = +t; return () => n; }
      throw new Error(t ? "Did not understand " + t + "." : "Something is missing at the end.");
    }
    function and(){ let x = atom(); while (peek() === "AND" || peek() === "NAND"){ const op = toks[i++], y = atom(), l = x; x = op === "AND" ? (v) => l(v) & y(v) : (v) => (l(v) & y(v)) ? 0 : 1; } return x; }
    function xor(){ let x = and(); while (peek() === "XOR"){ i++; const y = and(), l = x; x = (v) => l(v) ^ y(v); } return x; }
    function or(){ let x = xor(); while (peek() === "OR" || peek() === "NOR"){ const op = toks[i++], y = xor(), l = x; x = op === "OR" ? (v) => l(v) | y(v) : (v) => (l(v) | y(v)) ? 0 : 1; } return x; }
    if (!toks.length) return null;
    const f = or();
    if (i < toks.length) throw new Error("Did not understand " + toks[i] + ".");
    return f;
  }
  window.parseLogic = parseLogic;
  const combos = (n) => Array.from({ length: 1 << n }, (_, k) => Array.from({ length: n }, (_, j) => (k >> (n - 1 - j)) & 1));

  window.rLogic = function(b, ctx){
    const n = b.inputs === 3 ? 3 : 2;
    const names = ["A", "B", "C"].slice(0, n);
    const allowed = (Array.isArray(b.gates) && b.gates.length ? b.gates : ["AND", "OR", "NOT"]).filter(g => GATE[g]);
    const maxGates = Math.max(1, Math.min(12, parseInt(b.maxGates, 10) || 8));
    let target = null;
    try{ target = parseLogic(b.target); }catch(e){ target = null; }
    const s = make("section", "logic");
    const NS = "http://www.w3.org/2000/svg";
    const W = 640, H = n === 3 ? 300 : 240;
    const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); if (parent) parent.appendChild(e); return e; };

    const bar = make("div", "lg-bar");
    allowed.forEach(g => { const add = btn("btn-ghost lg-add", "+ " + g); add.addEventListener("click", () => addGate(g)); bar.appendChild(add); });
    const del = btn("btn-ghost lg-del", "Remove gate");
    del.hidden = true;
    bar.appendChild(del);
    const clear = btn("btn-ghost lg-clear", "Start again");
    bar.appendChild(clear);
    s.appendChild(bar);
    const say = make("p", "lg-say");
    say.setAttribute("role", "status");
    s.appendChild(say);

    const svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, class: "lg-board" });
    svg.setAttribute("aria-label", "Circuit board");
    const wiresG = svgEl("g", {}, svg), partsG = svgEl("g", {}, svg);
    s.appendChild(svg);

    const tableBox = make("div", "lg-table");
    s.appendChild(tableBox);
    const row = make("div", "row lg-row");
    const check = btn("btn-primary", "Check my circuit");
    check.hidden = !target;
    const msg = make("p", "lg-msg");
    msg.setAttribute("role", "status");
    row.appendChild(check); row.appendChild(msg);
    s.appendChild(row);

    const inY = (i) => H / (n + 1) * (i + 1);
    const values = names.map(() => 0);
    let gates = [];      // { id, t, x, y }
    let wires = [];      // { from: "in0" | "g3", to: "g3.0" | "out" }
    let nextId = 1, pick = null, chosen = null, solved = false;

    function srcPos(id){
      if (id[0] === "i") return { x: 70, y: inY(+id.slice(2)) };
      const g = gates.find(x => "g" + x.id === id);
      return g ? { x: g.x + 74, y: g.y + 24 } : null;
    }
    function sinkPos(id){
      if (id === "out") return { x: W - 70, y: H / 2 };
      const [gid, port] = id.split(".");
      const g = gates.find(x => "g" + x.id === gid);
      if (!g) return null;
      const k = GATE[g.t].n;
      return { x: g.x - 6, y: k === 1 ? g.y + 24 : g.y + 12 + 24 * +port };
    }
    function valueOf(id, ins, seen){
      if (id[0] === "i") return ins[+id.slice(2)];
      if (seen.has(id)) return 0;
      seen.add(id);
      const g = gates.find(x => "g" + x.id === id);
      if (!g) return 0;
      const args = Array.from({ length: GATE[g.t].n }, (_, p) => { const w = wires.find(x => x.to === id + "." + p); return w ? valueOf(w.from, ins, new Set(seen)) : 0; });
      return GATE[g.t].f(args[0], args[1]);
    }
    const outOf = (ins) => { const w = wires.find(x => x.to === "out"); return w ? valueOf(w.from, ins, new Set()) : null; };

    function draw(){
      wiresG.innerHTML = ""; partsG.innerHTML = "";
      wires.forEach(w => {
        const a = srcPos(w.from), z = sinkPos(w.to);
        if (!a || !z) return;
        const on = valueOf(w.from, values, new Set());
        const mid = (a.x + z.x) / 2;
        const p = svgEl("path", { d: "M" + a.x + " " + a.y + " C" + mid + " " + a.y + " " + mid + " " + z.y + " " + z.x + " " + z.y, class: "lg-wire" + (on ? " on" : "") }, wiresG);
        p.addEventListener("click", () => { wires = wires.filter(x => x !== w); solved = false; draw(); changed(ctx); });
        svgEl("title", {}, p).textContent = "Click to remove this wire";
      });
      names.forEach((nm, i) => {
        const g = svgEl("g", { class: "lg-in" + (values[i] ? " on" : ""), tabindex: "0", role: "button", "aria-label": "Input " + nm + ", " + values[i] }, partsG);
        svgEl("rect", { x: 14, y: inY(i) - 18, width: 44, height: 36, rx: 8 }, g);
        svgEl("text", { x: 36, y: inY(i) + 6, "text-anchor": "middle" }, g).textContent = nm + " " + values[i];
        const flip = () => { values[i] ^= 1; draw(); };
        g.addEventListener("click", flip);
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); flip(); } });
        port("in" + i, 70, inY(i), "src");
      });
      gates.forEach(gt => {
        const g = svgEl("g", { class: "lg-gate" + (chosen === gt ? " chosen" : ""), transform: "translate(" + gt.x + " " + gt.y + ")" }, partsG);
        svgEl("rect", { x: 0, y: 0, width: 68, height: 48, rx: 10 }, g);
        svgEl("text", { x: 34, y: 29, "text-anchor": "middle" }, g).textContent = gt.t;
        dragGate(g, gt);
        port("g" + gt.id, gt.x + 74, gt.y + 24, "src");
        for (let p = 0; p < GATE[gt.t].n; p++){ const sp = sinkPos("g" + gt.id + "." + p); port("g" + gt.id + "." + p, sp.x, sp.y, "sink"); }
      });
      const res = outOf(values);
      const lamp = svgEl("g", { class: "lg-out" + (res ? " on" : "") }, partsG);
      svgEl("circle", { cx: W - 36, cy: H / 2, r: 22 }, lamp);
      svgEl("text", { x: W - 36, y: H / 2 + 6, "text-anchor": "middle" }, lamp).textContent = res === null ? "?" : String(res);
      port("out", W - 70, H / 2, "sink");
      del.hidden = !chosen;
      paintTable();
    }
    function port(id, x, y, kind){
      const c = svgEl("circle", { cx: x, cy: y, r: 9, class: "lg-port " + kind + (pick && pick.id === id ? " picked" : "") }, partsG);
      c.setAttribute("tabindex", "0");
      c.setAttribute("role", "button");
      c.setAttribute("aria-label", kind === "src" ? "Output dot" : "Input dot");
      const go = (e) => { e.stopPropagation(); connect(id, kind); };
      c.addEventListener("click", go);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); go(e); } });
    }
    function connect(id, kind){
      if (!pick || pick.kind === kind){ pick = { id, kind }; say.textContent = kind === "src" ? "Now click an input dot on a gate or the output." : "Now click an output dot to wire it to."; draw(); return; }
      const from = kind === "src" ? id : pick.id, to = kind === "sink" ? id : pick.id;
      pick = null; say.textContent = "";
      if (to.split(".")[0] === from){ say.textContent = "A gate cannot feed into itself."; draw(); return; }
      /* an input dot takes one wire: a new one replaces the old */
      wires = wires.filter(w => w.to !== to).concat([{ from, to }]);
      solved = false;
      draw(); changed(ctx);
    }
    function toBoard(e){
      const m = svg.getScreenCTM();
      if (!m) return { x: 0, y: 0 };
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(m.inverse());
      return { x: q.x, y: q.y };
    }
    function dragGate(g, gt){
      g.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        chosen = gt;
        const start = toBoard(e), ox = gt.x, oy = gt.y;
        let moved = false;
        const move = (ev) => {
          const now = toBoard(ev);
          gt.x = Math.max(90, Math.min(W - 160, ox + now.x - start.x));
          gt.y = Math.max(4, Math.min(H - 52, oy + now.y - start.y));
          moved = true;
          g.setAttribute("transform", "translate(" + gt.x + " " + gt.y + ")");
        };
        const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); draw(); if (moved) changed(ctx); };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", up);
        draw();
      });
    }
    function addGate(t){
      if (gates.length >= maxGates){ say.textContent = "That is the most gates this circuit can have."; return; }
      /* each new gate goes one column further right, the way a circuit
         reads, into the first free spot in that column */
      const xs = [], ys = [];
      for (let x = 130; x <= W - 170; x += 130) xs.push(x);
      for (let y = 12; y <= H - 56; y += 64) ys.push(y);
      const taken = (p) => gates.some(g => Math.abs(g.x - p.x) < 70 && Math.abs(g.y - p.y) < 50);
      let free = null;
      for (let k = 0; k < xs.length && !free; k++){
        const x = xs[(gates.length + k) % xs.length];
        const y = ys.slice().sort((a, b) => Math.abs(a - (H / 2 - 24)) - Math.abs(b - (H / 2 - 24))).find(yy => !taken({ x, y: yy }));
        if (y !== undefined) free = { x, y };
      }
      if (!free) free = { x: xs[0], y: ys[0] };
      const gt = { id: nextId++, t, x: free.x, y: free.y };
      gates.push(gt);
      chosen = gt; solved = false;
      say.textContent = "Drag the " + t + " gate where you want it, then wire it up.";
      draw(); changed(ctx);
    }
    del.addEventListener("click", () => {
      if (!chosen) return;
      const id = "g" + chosen.id;
      gates = gates.filter(g => g !== chosen);
      wires = wires.filter(w => w.from !== id && w.to.split(".")[0] !== id);
      chosen = null; solved = false;
      draw(); changed(ctx);
    });
    clear.addEventListener("click", () => { gates = []; wires = []; chosen = null; pick = null; solved = false; msg.textContent = ""; draw(); changed(ctx); });
    svg.addEventListener("click", (e) => { if (e.target === svg){ chosen = null; pick = null; say.textContent = ""; draw(); } });

    function paintTable(){
      tableBox.innerHTML = "";
      const t = make("table", "lg-tt");
      const hr = make("tr");
      names.forEach(nm => hr.appendChild(make("th", "", nm)));
      if (target) hr.appendChild(make("th", "", "Should be"));
      hr.appendChild(make("th", "", "Yours"));
      const thead = make("thead"); thead.appendChild(hr); t.appendChild(thead);
      const tb = make("tbody");
      combos(n).forEach(v => {
        const tr = make("tr");
        v.forEach(x => tr.appendChild(make("td", "", String(x))));
        const yours = outOf(v);
        if (target){
          const want = target(v);
          tr.appendChild(make("td", "", String(want)));
          const td = make("td", "", yours === null ? "?" : String(yours));
          if (solved || msg.dataset.shown) td.className = yours === want ? "right" : "wrong";
          tr.appendChild(td);
        } else tr.appendChild(make("td", "", yours === null ? "?" : String(yours)));
        if (v.every((x, i) => x === values[i])) tr.classList.add("now");
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      tableBox.appendChild(t);
    }
    check.addEventListener("click", () => {
      const rowsAll = combos(n);
      const bad = rowsAll.filter(v => outOf(v) !== target(v)).length;
      solved = bad === 0;
      msg.dataset.shown = "1";
      msg.textContent = !wires.some(w => w.to === "out") ? "Nothing is wired to the output yet." :
        solved ? "Your circuit matches every row." : bad + (bad === 1 ? " row does" : " rows do") + " not match yet. The red ones show where.";
      draw(); changed(ctx);
    });
    draw();

    return {
      section: s,
      get: () => gates.length || wires.length ? { gates: gates.map(g => ({ id: g.id, t: g.t, x: Math.round(g.x), y: Math.round(g.y) })), wires: wires.slice(), solved } : null,
      set: (v) => {
        if (!v || !Array.isArray(v.gates)) return;
        gates = v.gates.filter(g => g && GATE[g.t]).slice(0, 12).map(g => ({ id: +g.id || 0, t: g.t, x: +g.x || 130, y: +g.y || 12 }));
        nextId = gates.reduce((m, g) => Math.max(m, g.id), 0) + 1;
        wires = (Array.isArray(v.wires) ? v.wires : []).filter(w => w && typeof w.from === "string" && typeof w.to === "string");
        solved = !!v.solved;
        draw();
      },
      done: () => target ? solved : gates.length > 0
    };
  };
})();
