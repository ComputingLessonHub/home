/* Update from files: lesson files edited outside the site, taken back in
   over the lessons they came from, several at once.

   The builder's Import a lesson does one file, into whatever is open, and
   leaves it unsaved. A unit's worth of edited files (twelve, with a version
   of each) was twelve rounds of open, import, Save. Here every file is
   matched to the lesson or version it came from, the teacher sees what each
   one changes, and one press saves them all, each through the same
   save-lesson the builder uses, with what it replaced kept for 30 days so
   the whole batch can be put back.

   Matching, in the order it is trusted:
     1. the id inside the file (the JSON button and the downloads write it)
     2. the file's name, which is the lesson id when the unit's zip made it
     3. a version: versionOf and versionName, as the builder writes them
     4. an original: the same title in the same year group
   Anything else is a new lesson, or a new version of the lesson it names.

   Runs inside admin.html and uses its cat, fileLessons, titleOf, versionsOf,
   fetchLesson, H/HJ, API, openModal, closeModal, el, say, loadCatalogue and
   paintHub by name; it keeps no catalogue of its own. */
(function(){
  "use strict";

  /* The task types the lesson page can draw: the keys of R in rBlock() in
     lesson.html. A type outside this list is a task a class would see as a
     gap, so a file holding one is turned away rather than saved. Add a new
     task type here as well as there. */
  const KNOWN = ["text","question","python","embed","link","quiz","password","caesar","image",
    "picture","video","pastelink","frame","web","pdfview","scratch","binary","binadd",
    "board","storyboard","label","notes","mindmap","keywords","helper",
    "mc","pick","order","blanks","short","ide","page","exam","table","hotspot",
    "extension","group","choice","poster","boss","pixels","boardgame","swipe","quest","revise","hangman","noughts","wordsearch","crossword","trace","logic"];
  const LAST = "hub_lastUpdate";
  const COPY_DAYS = 30;

  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const slug = (s, n) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, n);
  /* cat is a top-level let in admin.html, so it is not on window: read by name. */
  const lessons = () => (typeof cat !== "undefined" && cat.lessons) || [];
  const byId = (id) => lessons().find(l => l.lesson_id === id);
  const yearOf = (unitName) => { const u = ((typeof cat !== "undefined" && cat.units) || []).find(x => x.name === unitName); return (u && u.year) || ""; };
  const plural = (n, one, many) => n + " " + (n === 1 ? one : (many || one + "s"));
  /* What a lesson is called on screen: its title, and which version. */
  function nameOf(l){
    const t = titleOf(l.lesson_id);
    return l.version_of ? t + " (" + (l.version_name || "Version") + ")" : t;
  }

  /* Every block that can hold work, by id, nested ones included. A choice
     keeps a set of blocks under each option, the way the builder walks it. */
  function tasksOf(data){
    const out = new Map();
    const walk = (list) => (list || []).forEach(b => {
      if (!b || typeof b !== "object") return;
      if (b.id) out.set(String(b.id), b);
      walk(b.blocks);
      if (b.type === "choice" && Array.isArray(b.options))
        b.options.forEach(o => { if (o && typeof o === "object") walk(o.blocks); });
    });
    walk(data && data.blocks);
    return out;
  }
  /* A block on its own, without the blocks inside it, so a page counts as
     changed only when the page itself is, not every time a task on it is. */
  function ownJson(b){
    const c = Object.assign({}, b);
    delete c.blocks;
    return JSON.stringify(c);
  }
  function taskName(b){
    const t = String(b.title || b.prompt || b.heading || b.q || b.task || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const kind = (window.progressMath && progressMath.TASK_LABEL[b.type]) || b.type;
    return t ? (t.length > 70 ? t.slice(0, 68) + "…" : t) : (b.type === "page" ? "A page" : kind);
  }
  function unknownTypes(data){
    const bad = [];
    const walk = (list) => (list || []).forEach(b => {
      if (!b || typeof b !== "object") return;
      if (KNOWN.indexOf(b.type) < 0) bad.push(b.type ? String(b.type) : "a task with no type");
      walk(b.blocks);
      if (b.type === "choice" && Array.isArray(b.options))
        b.options.forEach(o => { if (o && typeof o === "object") walk(o.blocks); });
    });
    walk(data.blocks);
    return bad.filter((t, i) => bad.indexOf(t) === i);
  }
  /* The marks an assessment is out of, added up the way every markbook does. */
  function marksOf(data){
    if (!data || !window.progressMath) return 0;
    try{
      return progressMath.quantifiableTasks(data)
        .reduce((t, x) => t + (progressMath.scoreTask(x.block, null).max || 0), 0);
    }catch(e){ return 0; }
  }
  /* Compared without what saving adds: when, and the id the file carries. */
  function sameLesson(a, b){
    const strip = (d) => { const c = Object.assign({}, d); delete c.savedAt; delete c.id; return JSON.stringify(c); };
    return strip(a) === strip(b);
  }

  /* ---------------- reading what was picked ---------------- */
  async function readPicked(fileList){
    const files = [];
    for (const f of Array.from(fileList || [])){
      if (/\.zip$/i.test(f.name)){
        const inside = await window.readZipText(f);
        Object.keys(inside).filter(n => /\.json$/i.test(n)).forEach(n => files.push({ name: n.replace(/^.*\//, ""), text: inside[n] }));
      } else if (/\.json$/i.test(f.name) || f.type === "application/json"){
        files.push({ name: f.name, text: await f.text() });
      }
    }
    return files;
  }

  function matchOne(name, data){
    const base = name.replace(/\.json$/i, "").replace(/\s*\(\d+\)$/, "").replace(/_+$/, "");
    const fits = (l) => (l.version_of || "") === String(data.versionOf || "");
    if (data.id && byId(data.id)) return { lesson: byId(data.id) };
    if (byId(base) && fits(byId(base))) return { lesson: byId(base) };
    if (data.versionOf){
      const v = lessons().filter(l => l.version_of === data.versionOf && norm(l.version_name) === norm(data.versionName));
      return v.length === 1 ? { lesson: v[0] } : null;
    }
    /* weak: a version written without versionOf has its original's title,
       and would land on top of the original. The check screen leaves these
       unticked, and any other file for the same lesson beats it. */
    const same = lessons().filter(l => !l.version_of && norm(titleOf(l.lesson_id)) === norm(data.title)
                                      && (!data.year || yearOf(l.unit) === data.year));
    return same.length === 1 ? { lesson: same[0], weak: true } : null;
  }
  /* An id for something with no lesson yet, made the way the builder makes
     one, so the console and the builder never disagree about what a new
     lesson or version is called. */
  function newIdFor(data, taken){
    const has = (id) => !!byId(id) || taken.has(id);
    if (data.versionOf){
      const base = slug(data.versionOf + "-" + (data.versionName || "version"), 50);
      if (!has(base)) return base;
      for (let n = 2; n < 60; n++) if (!has(base + "-" + n)) return base + "-" + n;
      return null;
    }
    const id = slug(data.title || "lesson", 50);
    return has(id) ? null : id;
  }

  /* Works out what each file is and what it would do. Nothing is saved. */
  async function study(files, say2){
    const items = [];
    const takenNew = new Set();
    files.forEach(f => {
      const it = { name: f.name, problems: [], warnings: [], on: true };
      items.push(it);
      let data = null;
      try{ data = JSON.parse(f.text); }
      catch(e){ it.bad = "This could not be read as a lesson file. It may have been cut off, or be missing a bracket."; return; }
      if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.blocks)){
        it.bad = "There are no tasks in this file, so it is not a lesson."; return;
      }
      if (!String(data.title || "").trim()){ it.bad = "This lesson has no title."; return; }
      it.data = data;
      const odd = unknownTypes(data);
      if (odd.length){
        it.bad = "It has " + (odd.length === 1 ? "a task" : "tasks") + " the lesson page cannot show (" + odd.join(", ")
               + "). Import it in the builder instead, which leaves those out.";
        return;
      }
      if (f.text.indexOf("data:image") >= 0){
        it.bad = "It has pictures inside it that have not been uploaded yet. Import it in the builder instead, which uploads them.";
        return;
      }
      if (data.versionOf && !byId(data.versionOf)){
        it.bad = "It is a version of a lesson that is not on the site (" + data.versionOf + ")."; return;
      }
      it.hit = matchOne(f.name, data);
    });

    /* Two files for one lesson: the one matched by more than its title wins.
       Two equally sure of it are both turned away, since picking one would
       be a guess about which the teacher meant. */
    const claims = new Map();
    items.forEach(it => { if (!it.bad && it.hit){ const k = it.hit.lesson.lesson_id; if (!claims.has(k)) claims.set(k, []); claims.get(k).push(it); } });
    claims.forEach(group => {
      const sure = group.filter(it => !it.hit.weak);
      const names = (list) => list.map(it => it.name).join(" and ");
      if (sure.length > 1) sure.forEach(it => { it.bad = "Two files are both for " + nameOf(it.hit.lesson) + ": " + names(sure) + ". Take one out and try again."; });
      group.filter(it => it.hit.weak).forEach(it => {
        if (sure.length) it.bad = "It only has the title of " + nameOf(it.hit.lesson) + ", and " + names(sure) + " is already updating that. If it is a version, it needs versionOf and versionName in the file.";
        else if (group.length > 1) it.bad = "Several files have the title of " + nameOf(it.hit.lesson) + " and nothing else to tell them apart. If some are versions, they need versionOf and versionName in the file.";
      });
    });
    items.forEach(it => {
      if (it.bad || !it.data) return;
      if (it.hit){
        it.lesson = it.hit.lesson;
        it.id = it.lesson.lesson_id;
        if (it.hit.weak){
          it.on = false;
          it.problems.push("Matched only by its title, so it is not ticked. Check it is this lesson and not one of its versions before ticking it.");
        }
        return;
      }
      const id = newIdFor(it.data, takenNew);
      if (!id){ it.bad = "A different lesson already uses the name “" + it.data.title + "”. Rename this one, or put its id in the file."; return; }
      takenNew.add(id);
      it.id = id;
      it.isNew = true;
    });

    /* What is on the site now, for every lesson a file matched and every
       version beside it, so changes and marks can be compared. */
    const usable = items.filter(it => it.data && !it.bad);
    const roots = new Set(usable.map(it => it.lesson ? (it.lesson.version_of || it.lesson.lesson_id) : (it.data.versionOf || it.id)));
    const wanted = new Set(usable.filter(it => it.lesson).map(it => it.id));
    roots.forEach(r => { if (byId(r)) wanted.add(r); versionsOf(r).forEach(v => wanted.add(v.lesson_id)); });
    const now = {}, usage = {};
    const queue = Array.from(wanted);
    let done = 0;
    const worker = async () => {
      while (queue.length){
        const id = queue.shift();
        try{ now[id] = await fetchLesson(id); }catch(e){ now[id] = null; }
        if (usable.some(it => it.id === id && it.lesson)){
          try{
            const r = await fetch(API + "/api/teacher/lesson-usage?id=" + encodeURIComponent(id), { headers: H(), cache: "no-store" });
            usage[id] = r.ok ? await r.json() : null;
          }catch(e){ usage[id] = null; }
        }
        done++;
        say2("Looking at the lessons on the site, " + done + " of " + wanted.size + "…");
      }
    };
    await Promise.all([1, 2, 3, 4].map(worker));

    usable.forEach(it => {
      const was = it.lesson ? now[it.id] : null;
      it.marksAfter = marksOf(it.data);
      if (it.lesson && !was){ it.problems.push("The lesson on the site could not be read just now, so what changes cannot be shown."); }
      if (was){
        it.marksBefore = marksOf(was);
        if (sameLesson(was, it.data)){ it.same = true; it.on = false; return; }
        const before = tasksOf(was), after = tasksOf(it.data);
        it.changed = []; it.added = []; it.gone = [];
        after.forEach((b, id) => {
          if (!before.has(id)) it.added.push(b);
          else if (ownJson(before.get(id)) !== ownJson(b)) it.changed.push(b);
        });
        before.forEach((b, id) => { if (!after.has(id)) it.gone.push(b); });
        /* The rest of the lesson, named in the words the builder uses for
           it, so a help sheet changing is not hidden behind "1 task". */
        const PARTS = { title: "title", intro: "opening words", docs: "documents", slides: "slides",
                        rubric: "levels", unit: "unit", year: "year group" };
        const keys = new Set(Object.keys(was).concat(Object.keys(it.data)));
        ["blocks", "savedAt", "id"].forEach(k => keys.delete(k));
        const parts = [];
        keys.forEach(k => {
          if (JSON.stringify(was[k]) === JSON.stringify(it.data[k])) return;
          const word = PARTS[k] || "settings";
          if (parts.indexOf(word) < 0) parts.push(word);
        });
        it.parts = parts;
        if (String(was.unit || "") !== String(it.data.unit || ""))
          it.warnings.push("Moves it from “" + (was.unit || "no unit") + "” to “" + (it.data.unit || "no unit") + "”.");
        if ((it.lesson.version_of || "") !== String(it.data.versionOf || ""))
          it.warnings.push(it.data.versionOf ? "Makes it a version of " + titleOf(it.data.versionOf) + "." : "Makes it a lesson of its own, not a version.");
        const use = usage[it.id];
        if (use){
          const answered = use.tasks ? it.gone.filter(b => use.tasks[b.id] > 0) : [];
          if (answered.length){
            const most = Math.max.apply(null, answered.map(b => use.tasks[b.id]));
            it.warnings.push("Takes away " + plural(answered.length, "task") + " that up to " + plural(most, "student has", "students have")
              + " answered. Their answers stay saved but will not show any more.");
          }
          if (it.data.assessment && use.results)
            it.warnings.push(plural(use.results, "student has", "students have") + " already done this. Their marks stay as they are, but looking back shows the new questions.");
          else if (use.students)
            it.warnings.push(plural(use.students, "student has", "students have") + " work saved in this already. They will see the changes next time they open it.");
        }
      }
    });

    /* An assessment and its versions should add up to the same total, or a
       class that missed a lesson is marked out of something different. */
    roots.forEach(root => {
      const members = [root].concat(versionsOf(root).map(v => v.lesson_id)).filter(id => byId(id));
      usable.filter(it => it.isNew && (it.data.versionOf || it.id) === root && it.id !== root).forEach(it => members.push(it.id));
      const after = members.map(id => {
        const it = usable.find(x => x.id === id && !x.same);
        const data = it ? it.data : now[id];
        const l = byId(id);
        return { id, name: l ? (l.version_of ? (l.version_name || "Version") : "Standard") : (it ? it.data.versionName || "Standard" : id),
                 marks: marksOf(data), assessment: !!(data && data.assessment && !data.practical), known: !!data };
      }).filter(x => x.known && x.assessment);
      if (after.length < 2) return;
      if (after.every(x => x.marks === after[0].marks)) return;
      const said = "Its versions would not add up to the same marks: " + after.map(x => x.name + " " + x.marks).join(", ") + ".";
      usable.filter(it => members.indexOf(it.id) >= 0 && !it.same).forEach(it => it.warnings.push(said));
    });
    return items;
  }

  /* ---------------- the screens ---------------- */
  function pickScreen(){
    openModal(box => {
      box.classList.add("roomy");
      box.appendChild(el("h2", "", "Update from files"));
      box.appendChild(el("p", "modal-text",
        "Pick the lesson files you have changed, or the zip this unit’s download button made. "
        + "Each file is matched to the lesson or version it came from, and you see what changes before anything is saved."));
      const drop = el("div", "dropfile");
      drop.appendChild(el("b", "", "Drop lesson files or a zip here"));
      drop.appendChild(el("span", "", "or"));
      const browse = el("button", "btn-ghost", "Browse for files");
      const picker = document.createElement("input");
      picker.type = "file"; picker.multiple = true; picker.accept = ".json,.zip,application/json,application/zip";
      picker.style.display = "none";
      browse.addEventListener("click", () => picker.click());
      picker.addEventListener("change", () => took(picker.files));
      drop.appendChild(browse); drop.appendChild(picker);
      ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
      ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
      drop.addEventListener("drop", (e) => took(e.dataTransfer && e.dataTransfer.files));
      box.appendChild(drop);
      const msg = el("p", "hint upd-msg", "");
      box.appendChild(msg);
      const last = lastUpdate();
      if (last){
        const row = el("p", "hint upd-last", "Your last update changed " + plural(last.n, "lesson") + ", " + whenSaid(last.at) + ". ");
        const back = el("button", "btn-ghost upd-backbtn", "Put them back");
        back.addEventListener("click", () => putBack(last));
        row.appendChild(back);
        box.appendChild(row);
      }
      async function took(list){
        msg.textContent = "Reading the files…";
        try{
          const files = await readPicked(list);
          if (!files.length){ msg.textContent = "There were no .json files in that. Pick lesson files, or the zip the download button made."; return; }
          const items = await study(files, (t) => { msg.textContent = t; });
          checkScreen(items);
        }catch(e){ msg.textContent = e.message || "Those files could not be read."; }
      }
    });
  }

  function checkScreen(items){
    openModal(box => {
      box.classList.add("roomy");
      box.appendChild(el("h2", "", "Check before updating"));
      const usable = items.filter(it => it.data && !it.bad);
      const same = usable.filter(it => it.same).length;
      box.appendChild(el("p", "modal-text",
        "Tick the ones to save. Nothing on the site changes until you press Update. "
        + "What each one replaces is kept for " + COPY_DAYS + " days, so you can put it back."
        + (same ? " " + plural(same, "file is", "files are") + " the same as the lesson on the site already, and left unticked." : "")));
      const list = el("div", "upd-list");
      /* Originals first, each followed by its versions, then anything new,
         then the files that cannot be used. */
      const rank = (it) => it.bad ? 3 : it.isNew ? 2 : 1;
      const rootName = (it) => it.lesson ? titleOf(it.lesson.version_of || it.lesson.lesson_id) : String(it.data ? it.data.title : it.name);
      items.slice().sort((a, b) => rank(a) - rank(b) || rootName(a).localeCompare(rootName(b))
        || (a.lesson && a.lesson.version_of ? 1 : 0) - (b.lesson && b.lesson.version_of ? 1 : 0) || a.name.localeCompare(b.name))
        .forEach(it => list.appendChild(row(it)));
      box.appendChild(list);
      const go = el("button", "btn-primary modal-cta", "");
      const count = () => usable.filter(it => it.on).length;
      const paintGo = () => { const n = count(); go.textContent = n ? "Update " + plural(n, "lesson") : "Nothing ticked"; go.disabled = !n; };
      list.addEventListener("change", paintGo);
      paintGo();
      go.addEventListener("click", () => runUpdate(usable.filter(it => it.on), go));
      box.appendChild(go);
      const no = el("button", "btn-ghost modal-stay", "Cancel");
      no.addEventListener("click", closeModal);
      box.appendChild(no);
    });
  }

  function row(it){
    const r = el("label", "upd-row" + (it.bad ? " upd-off" : ""));
    const tick = document.createElement("input");
    tick.type = "checkbox";
    tick.checked = !!it.on && !it.bad;
    tick.disabled = !!it.bad;
    tick.addEventListener("change", () => { it.on = tick.checked; });
    r.appendChild(tick);
    const body = el("div", "upd-body");
    let what;
    if (it.bad) what = "Cannot be used";
    else if (it.isNew) what = it.data.versionOf ? "New version “" + (it.data.versionName || "Version") + "” of " + titleOf(it.data.versionOf) : "New lesson: " + it.data.title;
    else what = (it.same ? "No changes: " : "Updates ") + nameOf(it.lesson);
    body.appendChild(el("b", "upd-what", what));
    body.appendChild(el("span", "upd-file", it.name));
    if (it.bad){ body.appendChild(el("p", "upd-bad", it.bad)); r.appendChild(body); return r; }
    const facts = [];
    if (it.changed || it.added || it.gone){
      if (it.changed.length) facts.push(plural(it.changed.length, "task") + " changed");
      if (it.added.length) facts.push(plural(it.added.length, "task") + " added");
      if (it.gone.length) facts.push(plural(it.gone.length, "task") + " taken out");
      if (it.parts.length){
        const said = it.parts.length > 1 ? it.parts.slice(0, -1).join(", ") + " and " + it.parts[it.parts.length - 1] : it.parts[0];
        facts.push(facts.length ? "Its " + said + " changed too" : "Only its " + said + " changed");
      }
    }
    if (it.isNew){
      /* Pages for a lesson, questions for an assessment, which has no pages:
         every block with an id counted a paragraph of text as a task. */
      const pages = it.data.blocks.filter(b => b && b.type === "page").length;
      facts.push(pages ? plural(pages, "page") : plural(it.data.blocks.length, "question"));
    }
    if (it.data.assessment && !it.data.practical && (it.marksBefore || it.marksAfter)){
      facts.push(it.marksBefore !== undefined && it.marksBefore !== it.marksAfter
        ? "Marks " + it.marksBefore + " → " + it.marksAfter : "Out of " + it.marksAfter);
    }
    if (facts.length) body.appendChild(el("p", "upd-facts", facts.join(" · ")));
    it.problems.concat(it.warnings).forEach(w => body.appendChild(el("p", "upd-warn", w)));
    const listed = [].concat((it.changed || []).map(b => ["Changed", b]), (it.added || []).map(b => ["Added", b]), (it.gone || []).map(b => ["Taken out", b]));
    if (listed.length){
      const more = document.createElement("details");
      more.className = "upd-more";
      more.appendChild(el("summary", "", "Show which tasks"));
      const ul = el("ul", "", "");
      listed.forEach(([how, b]) => ul.appendChild(el("li", "", how + ": " + taskName(b))));
      more.appendChild(ul);
      body.appendChild(more);
    }
    r.appendChild(body);
    return r;
  }

  async function runUpdate(list, go){
    const batch = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const failed = [], saved = [];
    go.disabled = true;
    /* Originals before versions, so a new version's original is there first. */
    list = list.slice().sort((a, b) => (a.data.versionOf ? 1 : 0) - (b.data.versionOf ? 1 : 0));
    for (let i = 0; i < list.length; i++){
      const it = list[i];
      go.textContent = "Updating " + (i + 1) + " of " + list.length + "…";
      const data = Object.assign({}, it.data, { savedAt: new Date().toISOString() });
      delete data.id;
      try{
        const r = await fetch(API + "/api/teacher/save-lesson", { method: "POST", headers: HJ(),
          body: JSON.stringify({ id: it.id, title: data.title, unit: data.unit || "",
                                 year: data.year || yearOf(data.unit) || "", data, keepCopy: batch }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "You are signed out. Sign in again and try once more." : (d.error || "It could not be saved."));
        saved.push(it);
      }catch(e){ failed.push({ it, why: e.message }); if (/signed out/.test(e.message)) break; }
    }
    const replaced = saved.filter(it => !it.isNew).length;
    if (replaced){
      try{ localStorage.setItem(LAST, JSON.stringify({ batch, at: Date.now(), n: replaced })); }catch(e){}
    }
    try{ await loadCatalogue(true); if (typeof paintHub === "function" && !$("hubLessonsView").hidden) paintHub(); }catch(e){}
    openModal(box => {
      box.appendChild(el("h2", "", saved.length ? plural(saved.length, "lesson") + " updated" : "Nothing was updated"));
      if (saved.length){
        const ul = el("ul", "upd-done", "");
        saved.forEach(it => ul.appendChild(el("li", "", it.isNew ? (it.data.title + (it.data.versionOf ? " (" + (it.data.versionName || "Version") + ", new)" : " (new)")) : nameOf(it.lesson))));
        box.appendChild(ul);
      }
      if (failed.length){
        box.appendChild(el("p", "upd-warn", plural(failed.length, "file was", "files were") + " not saved:"));
        const ul = el("ul", "upd-done", "");
        failed.forEach(f => ul.appendChild(el("li", "", f.it.name + ": " + f.why)));
        box.appendChild(ul);
      }
      if (replaced) box.appendChild(el("p", "modal-text", "What they replaced is kept for " + COPY_DAYS + " days. Update from files can put it all back until then."));
      const ok = el("button", "btn-primary modal-cta", "Done");
      ok.addEventListener("click", closeModal);
      box.appendChild(ok);
      if (replaced){
        const back = el("button", "btn-ghost modal-stay", "Put them all back");
        back.addEventListener("click", () => putBack({ batch, at: Date.now(), n: replaced }));
        box.appendChild(back);
      }
    });
  }

  /* ---------------- putting a batch back ---------------- */
  function lastUpdate(){
    try{
      const l = JSON.parse(localStorage.getItem(LAST) || "null");
      if (l && l.batch && Date.now() - l.at < COPY_DAYS * 864e5) return l;
    }catch(e){}
    return null;
  }
  function whenSaid(at){
    const d = new Date(at);
    const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const day = new Date().toDateString() === d.toDateString() ? "today"
      : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    return day + " at " + time;
  }
  function putBack(last){
    openModal(box => {
      box.appendChild(el("h2", "", "Put back " + plural(last.n, "lesson") + "?"));
      box.appendChild(el("p", "modal-text",
        "Each lesson that update changed goes back to how it was before, and anything changed in them since goes too. "
        + "Lessons it made new stay; delete them in Lessons if you do not want them."));
      const msg = el("p", "hint", "");
      box.appendChild(msg);
      const yes = el("button", "btn-primary modal-cta", "Put them back");
      yes.addEventListener("click", async () => {
        yes.disabled = true; yes.textContent = "Putting them back…";
        try{
          const r = await fetch(API + "/api/teacher/lesson-copies", { method: "POST", headers: HJ(), body: JSON.stringify({ batch: last.batch }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || "They could not be put back.");
          try{ localStorage.removeItem(LAST); }catch(e){}
          try{ await loadCatalogue(true); if (!$("hubLessonsView").hidden) paintHub(); }catch(e){}
          say("Put back", plural((d.restored || []).length, "lesson is", "lessons are") + " back to how they were before the update.");
        }catch(e){ yes.disabled = false; yes.textContent = "Put them back"; msg.textContent = e.message; }
      });
      box.appendChild(yes);
      const no = el("button", "btn-ghost modal-stay", "Cancel");
      no.addEventListener("click", closeModal);
      box.appendChild(no);
    });
  }

  window.lessonUpdate = { open: pickScreen, study, matchOne, marksOf };
})();
