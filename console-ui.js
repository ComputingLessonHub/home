/* =====================================================================
   console-ui.js, the teacher console's newer layout.

   Loaded after the console's own script and built on top of it: the
   functions here wrap the console's own (show, wait, say, lessonCards and
   so on) rather than replacing the file they live in.

     Every screen   one header: the title on the left, its buttons on the
                    right, and Refresh always last in that row
     Icons          line icons in place of emoji (ui.js does the swapping)
     Side menu      Home, Lessons, Classes and the rest down the left
     Loading        grey shapes where the screen is about to be
     Messages       short notes in the corner, with Undo after a removal
     Lessons        fuller lesson cards, search results grouped by year and
                    unit, and lessons dragged into order within a unit
     A class        a dashboard of what is live and what needs marking
     Manage         pacing a lesson: opening and locking its tasks
     Students       search, sort, filters, and ticking several at once
     Progress       a grid of every student against every lesson

   Classic script: the console's `let` and `const` values (cls, cat,
   assigns, groups...) are read by name at the time they are used.
   ===================================================================== */
(function(){
  "use strict";
  const UI = window.hubUI;
  if (!UI) return;
  const ic = (name, size) => UI.icon(name, size);

  /* ================= every screen: one header ================= */
  function headers(){
    VIEWS.forEach(id => {
      if (id === "keyView" || id === "whoView") return;
      const v = $(id);
      if (!v || v.dataset.headDone) return;
      v.dataset.headDone = "1";
      const kids = Array.from(v.children);
      const title = kids.find(k => k.tagName === "H2" || (k.classList && k.classList.contains("classhead")));
      if (!title) return;
      const head = el("div","viewhead");
      v.insertBefore(head, title);
      const left = el("div","vh-title");
      left.appendChild(title);
      head.appendChild(left);
      const right = el("div","vh-actions");
      head.appendChild(right);
      /* the buttons of the row straight under the title join it on the right;
         a search box or a picker stays where it was, under the header */
      const tool = kids.find(k => k.classList && k.classList.contains("toolrow"));
      if (tool) Array.from(tool.children).forEach(c => {
        if (c.tagName === "BUTTON" && !c.classList.contains("refresh")) right.appendChild(c);
      });
      const ref = v.querySelector(":scope > .refresh") || (tool && tool.querySelector(".refresh"));
      if (ref){ ref.classList.add("vh-refresh"); ref.setAttribute("aria-label", ref.title || "Refresh"); right.appendChild(ref); }
      if (tool && !tool.children.length) tool.remove();
    });
  }

  /* ================= side menu ================= */
  const RAIL = [
    ["home",     "home",     "Home",              () => toHome()],
    ["hub",      "lessons",  "Lessons",           () => { const t = $("openHub"); if (t && !OFFLINE) t.click(); else toHub(); }],
    ["classes",  "classes",  "Classes",           () => toClasses()],
    ["practice", "practice", "Practice",          () => toPractice()],
    ["results",  "progress", "Results",           () => toResults()],
    ["gap"],
    ["pw",       "key",      "Passwords",         () => $("pwBtn") && $("pwBtn").click()],
    ["keep",     "backup",   "Backups",           () => $("keepBtn") && $("keepBtn").click()],
    ["line"],
    ["log",      "log",      "Changelog",         () => $("logBtn") && $("logBtn").click()],
    ["settings", "settings", "Settings",          () => $("setBtn") && $("setBtn").click()]
  ];
  const SECTION = {
    homeView:"home", hubView:"hub", hubUnitsView:"hub", hubCompView:"hub", hubPointView:"hub",
    hubPointLessonsView:"hub", hubLessonsView:"hub", classesView:"classes", classView:"classes",
    studentsView:"classes", coverView:"classes", partsView:"classes",
    lessonsView:"classes", progressView:"classes", timetableView:"classes", studentView:"classes", practiceView:"practice", resultsView:"results",
    pwView:"pw", keepView:"keep", keyView:"home", whoView:"home"
  };
  let rail = null;
  function buildRail(){
    rail = el("nav","rail no-print");
    rail.id = "rail";
    rail.setAttribute("aria-label", "Console");
    rail.hidden = true;
    /* The site's name and logo head the menu, level with the top bar beside
       it, rather than sitting in that bar where the search box crowds it. */
    const brand = el("div","rail-brand");
    const logo = el("img","brandlogo");
    logo.src = "images/logo.svg"; logo.alt = ""; logo.width = 30; logo.height = 30;
    brand.appendChild(logo);
    brand.appendChild(el("span","rail-brand-words","Computing Lesson Hub"));
    brand.addEventListener("click", () => toHome());
    rail.appendChild(brand);
    RAIL.forEach(r => {
      /* the space that pushes the rest to the bottom, and the thin rule
         between the admin screens and What's changed and Settings */
      if (r[0] === "gap"){ rail.appendChild(el("div","rail-sep")); return; }
      if (r[0] === "line"){ const l = el("div","rail-line"); l.setAttribute("role", "separator"); rail.appendChild(l); return; }
      if (OFFLINE && ["home","classes","practice","results","pw","keep"].indexOf(r[0]) >= 0) return;
      const b = el("button","rail-item");
      b.type = "button";
      b.dataset.go = r[0];
      b.innerHTML = ic(r[1], 20);
      b.appendChild(el("span","rail-words", r[2]));
      if (r[0] === "pw"){ const badge = el("span","rail-badge"); badge.hidden = true; b.appendChild(badge); }
      b.addEventListener("click", r[3]);
      rail.appendChild(b);
    });
    const bar = $("topbar");
    if (bar && bar.parentNode) bar.parentNode.insertBefore(rail, bar.nextSibling);
    /* At 900px and under there is no room for the menu down the side, so it
       comes in from the left over the page, behind a button at the start of
       the top bar, and the bar's own Passwords, Backups, Changelog and
       Settings buttons go: they are all in the menu. It used to simply
       vanish, which left Lessons, Classes and Practice with no way in. */
    if (bar){
      const toggle = el("button","btn-ghost iconbtn railtoggle");
      toggle.type = "button";
      toggle.id = "railToggle";
      toggle.innerHTML = ic("menu", 20);
      toggle.setAttribute("aria-label", "Menu");
      toggle.setAttribute("aria-controls", "rail");
      toggle.setAttribute("aria-expanded", "false");
      bar.insertBefore(toggle, bar.firstChild);
      const scrim = el("div","rail-scrim no-print");
      document.body.appendChild(scrim);
      /* A drawer on a narrow screen, and at any width over marking and the
         builder in the one page trial (onepage-teacher.js). */
      const small = () => matchMedia("(max-width:900px)").matches ||
                          document.body.classList.contains("tp-full");
      const setOpen = (open) => {
        document.body.classList.toggle("rail-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        if (open){
          const first = rail.querySelector(".rail-item.on") || rail.querySelector(".rail-item");
          if (first) setTimeout(() => first.focus(), 30);
        }
      };
      toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("rail-open")));
      scrim.addEventListener("click", () => setOpen(false));
      /* Going somewhere from the menu closes it, so the screen chosen is the
         one on show; on a wide screen the menu is not a drawer at all. */
      rail.addEventListener("click", (e) => {
        if (small() && e.target.closest(".rail-item, .rail-brand")) setOpen(false);
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && document.body.classList.contains("rail-open")){
          setOpen(false);
          /* back to the page inside the console, when the menu was opened over one */
          if (!(window.teacherPage && window.teacherPage.focusFrame())) toggle.focus();
        }
      });
      window.consoleMenu = { open: () => setOpen(true), close: () => setOpen(false) };
      matchMedia("(max-width:900px)").addEventListener("change", () => setOpen(false));
    }
    /* the count of waiting password requests follows the one in the top bar */
    const count = $("pwCount");
    if (count){
      const copy = () => {
        const badge = rail.querySelector(".rail-badge");
        if (!badge) return;
        badge.textContent = count.textContent;
        badge.hidden = count.hidden || !String(count.textContent || "").trim();
      };
      new MutationObserver(copy).observe(count, { childList:true, characterData:true, subtree:true, attributes:true });
      copy();
    }
  }
  function paintRail(view){
    if (!rail) return;
    const bar = $("topbar");
    /* Behind the sign-in and the teacher picker as well, since those are
       pop-ups over Home now: the console looks the same all the way in. */
    const want = bar && !bar.hidden;
    rail.hidden = !want;
    if (view === "keyView" || view === "whoView") rail.setAttribute("inert", ""); else rail.removeAttribute("inert");
    document.body.classList.toggle("has-rail", !!want);
    const here = SECTION[view] || "";
    /* The highlight slides from the screen that was current to the new one,
       so it is plain which item the change came from. */
    const was = rail.querySelector(".rail-item.on");
    const now = rail.querySelector('.rail-item[data-go="' + here + '"]');
    if (was && now && was !== now && window.hubMotion && !rail.hidden) window.hubMotion.glide(was, now, rail);
    rail.querySelectorAll(".rail-item").forEach(b => {
      const hit = b.dataset.go === here;
      b.classList.toggle("on", hit);
      if (hit) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const prac = rail.querySelector('[data-go="practice"]');
    const tile = $("openPractice");
    if (prac) prac.hidden = !tile || tile.hidden;
  }

  /* ================= show(): what every screen change goes through ================= */
  let current = "";
  const baseShow = show;
  window.show = function(view, quiet){
    const out = baseShow.apply(this, arguments);
    current = view;
    paintRail(view);
    return out;
  };

  /* ================= loading shapes ================= */
  window.waiting = function(what, middle){
    const d = el("div","skelwrap");
    d.appendChild(UI.skeleton("lines", 4));
    d.appendChild(el("span","sr-only", what || "Loading"));
    return d;
  };
  window.wait = function(box, what, middle){
    const b = typeof box === "string" ? $(box) : box;
    if (!b) return null;
    b.innerHTML = "";
    const grid = b.classList.contains("classgrid") || b.classList.contains("bigcards") ||
                 /Grid|Years|Units|Strands|Points/.test(b.id || "");
    b.appendChild(UI.skeleton(grid ? "tiles" : "rows", grid ? 6 : 5));
    return b;
  };
  /* The spinners already written into the page, for students, coverage and
     progress: each gets the shapes beside its dots, and the stylesheet shows
     whichever the setting asks for. */
  function staticSkeletons(){
    document.querySelectorAll(".loading.mid").forEach(l => {
      if (l.querySelector(".skel")) return;
      l.appendChild(UI.skeleton("rows", 5));
    });
  }

  /* ================= messages in the corner ================= */
  const baseSay = say;
  window.say = function(title, message){
    /* Something that went wrong is a note in the corner rather than a box to
       dismiss; anything with more to say than that is still a pop-up. */
    if (/^(could not|couldn't|not saved|failed)/i.test(String(title || "")) && String(message || "").length < 160){
      UI.toast(title + (message ? ": " + message : ""), { kind:"error" });
      return;
    }
    return baseSay.apply(this, arguments);
  };

  /* Removing a lesson from a class: the same question as before, then a note
     with Undo, which gives it back exactly as it was, published or not. */
  window.removeFromClass = function(l){
    const id = l.lesson_id;
    const mine = assigns.find(a => a.lesson_id === id && a.group_name.toLowerCase() === cls.toLowerCase());
    const was = mine ? { published: !!mine.published, release: mine.release_at || "", close: mine.close_on || "",
                         shownIn: mine.shown_in || "" } : null;
    const others = assigns.filter(a => a.lesson_id === id && a.group_name.toLowerCase() !== cls.toLowerCase());
    const group = cls;
    openModal(box => {
      modalTitle(box, "Remove “" + titleOf(id) + "” from " + cls + "?");
      box.appendChild(el("p","modal-text","It stays in the lesson hub" +
        (others.length ? " and with " + others.length + " other class" + (others.length === 1 ? "" : "es") : "") +
        ". Work that " + cls + " has already done is kept, and comes back if you add the lesson again."));
      const msg = el("p","hint","");
      const yes = el("button","btn-primary modal-cta","Remove from " + cls);
      yes.addEventListener("click", async () => {
        const b = hubMotion.busy(yes, "Removing");
        msg.textContent = "";
        try{
          await catPost({ op:"unassign", id: id, group: group });
          await loadCatalogue();
          await b.done("Removed");
          closeModal(); paintLessonGrid();
          UI.toast("Removed from " + group, { action:"Undo", onAction: async () => {
            try{
              /* back under the unit it was under, not the one it is filed in */
              await catPost(was && was.shownIn ? { op:"assign", id: id, groups: [group], shownIn: was.shownIn }
                                               : { op:"assign", id: id, groups: [group] });
              if (was && was.published)
                await catPost({ op:"class-publish", id: id, group: group, published: true,
                                releaseAt: was.release, closeOn: was.close, openEnded: !was.close });
              await loadCatalogue();
              if (cls === group) paintLessonGrid();
              UI.toast("Back with " + group);
            }catch(e){ UI.toast("Could not put it back: " + e.message, { kind:"error" }); }
          } });
        }catch(e){ b.fail(); msg.textContent = e.message; }
      });
      const no = el("button","btn-ghost modal-stay","Keep it");
      no.addEventListener("click", closeModal);
      box.appendChild(yes); box.appendChild(no); box.appendChild(msg);
    });
  };
  /* Unpublishing takes a lesson away from a class mid-lesson, so it gets an
     Undo too. */
  const baseSetPublish = setPublish;
  window.setPublish = async function(id, onNow, releaseAt, closeOn){
    const mine = assigns.find(a => a.lesson_id === id && a.group_name.toLowerCase() === cls.toLowerCase());
    const was = mine ? { release: mine.release_at || "", close: mine.close_on || "" } : { release:"", close:"" };
    const group = cls;
    await baseSetPublish.apply(this, arguments);
    if (onNow === false){
      UI.toast("Unpublished for " + group, { action:"Undo", onAction: () => {
        if (cls === group) baseSetPublish(id, true, was.release, was.close);
      } });
    }
  };

  /* ================= lesson hub: cards ================= */
  /* What is inside a lesson, for its card: pages, tasks and when it was last
     saved. Each lesson is read once, and only when its card comes into view,
     a few at a time; the answer is kept for the rest of this tab's life. */
  const stats = new Map();
  const queue = [];
  let running = 0;
  function countTasks(blocks){
    let n = 0;
    (blocks || []).forEach(b => {
      if (!b) return;
      if (b.type === "page" || b.type === "group" || b.type === "extension"){ n += countTasks(b.blocks); return; }
      if (b.type === "choice"){ (b.options || []).forEach(o => { n += countTasks(o.blocks); }); return; }
      n++;
    });
    return n;
  }
  function statOf(id){
    if (stats.has(id)) return Promise.resolve(stats.get(id));
    try{
      const kept = JSON.parse(sessionStorage.getItem("hub_lstat:" + id) || "null");
      if (kept){ stats.set(id, kept); return Promise.resolve(kept); }
    }catch(e){}
    return new Promise(resolve => { queue.push({ id, resolve }); pump(); });
  }
  function pump(){
    while (running < 3 && queue.length){
      const job = queue.shift();
      running++;
      fetchLesson(job.id).then(l => {
        const blocks = (l && l.blocks) || [];
        const st = { pages: blocks.filter(b => b && b.type === "page").length || (blocks.length ? 1 : 0),
                     tasks: countTasks(blocks), savedAt: (l && l.savedAt) || "",
                     assessment: !!(l && l.assessment) };
        stats.set(job.id, st);
        try{ sessionStorage.setItem("hub_lstat:" + job.id, JSON.stringify(st)); }catch(e){}
        job.resolve(st);
      }).catch(() => job.resolve(null)).finally(() => { running--; pump(); });
    }
  }
  function ago(iso){
    const t = new Date(iso).getTime();
    if (!t) return "";
    const days = Math.floor((Date.now() - t) / 86400000);
    if (days < 1) return "today";
    if (days === 1) return "yesterday";
    if (days < 14) return days + " days ago";
    if (days < 60) return Math.round(days / 7) + " weeks ago";
    return new Date(t).toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" });
  }
  let seen = null;
  function whenSeen(node, fn){
    if (!("IntersectionObserver" in window)){ fn(); return; }
    if (!seen) seen = new IntersectionObserver(list => list.forEach(x => {
      if (!x.isIntersecting) return;
      seen.unobserve(x.target);
      const go = x.target.__onSeen; x.target.__onSeen = null;
      if (go) go();
    }), { rootMargin: "200px" });
    node.__onSeen = fn;
    seen.observe(node);
  }

  /* Lessons are always in the order of their numbers (lessonorder.js).
     They could once be dragged into a teacher's own order, kept in that
     browser alone, which put them out of number order for that teacher and
     nobody else. */
  window.lessonCards = function(list, box, opts){
    opts = opts || {};
    box.innerHTML = "";
    if (!list.length){ box.appendChild(el("p","hint","No lessons here yet, press “+ Build new”.")); return; }
    inOrder(list, (l) => titleOf(l.lesson_id));
    suggestedFirst(list, opts.suggest);
    const grid = el("div","lessongrid richgrid");
    list.forEach(l => {
      const id = l.lesson_id;
      const card = el("div","lessonpill richcard");
      card.dataset.lesson = id;
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", "Open " + titleOf(id) + " in the lesson builder");
      const head = el("div","lp-head");
      head.appendChild(el("b","", titleOf(id)));
      const alts = versionsOf(id);
      if (alts.length) head.appendChild(el("span","statechip open", alts.length + " version" + (alts.length === 1 ? "" : "s")));
      if (l.assessment) head.appendChild(el("span","statechip shut","Assessment"));
      if (l.cover) head.appendChild(el("span","statechip open","Cover"));
      if (opts.suggest && opts.suggest(l)) head.appendChild(suggestedPill());
      card.appendChild(head);
      /* The cover hub's line, the same as the plain cards (admin.html). */
      if (opts.where) card.appendChild(unitsLine("p", "lp-from", l, opts.where, opts.here));

      /* pages, tasks and when, filled in once the lesson has been read */
      const meta = el("p","rc-meta");
      meta.appendChild(el("span","rc-dim","…"));
      card.appendChild(meta);
      whenSeen(card, () => statOf(id).then(st => {
        meta.innerHTML = "";
        if (!st){ meta.appendChild(el("span","rc-dim","Could not read it")); return; }
        const bits = [st.pages + " page" + (st.pages === 1 ? "" : "s"), st.tasks + " task" + (st.tasks === 1 ? "" : "s")];
        const when = st.savedAt || l.updated_at || l.saved_at || "";
        if (when) bits.push("changed " + ago(when));
        meta.textContent = bits.join("  ·  ");
      }));

      /* How many classes have it, versions included. A count rather than
         the names: a row of class chips grew the card for every class given
         it and pushed the buttons down unevenly across the grid. */
      if (OFFLINE){
        card.appendChild(el("p","lp-note", l.code ? "Code " + l.code : "No code yet"));
      } else {
        const doing = new Set();
        familyOf(id).forEach(v => classChoices(v.lesson_id).forEach(c => {
          if (c.given) doing.add(String(c.name).toLowerCase());
        }));
        card.appendChild(el("p","lp-note", doing.size
          ? doing.size + " class" + (doing.size === 1 ? "" : "es")
          : "Not given to any class yet"));
      }

      const acts = el("div","lp-acts");
      /* With versions, giving out and deleting ask which one first; Edit asks
         in admin.html's own editLesson, along with making a new version. */
      const give = el("button","btn-primary", OFFLINE ? "Get link" : "Give to classes");
      give.addEventListener("click", (e) => {
        e.stopPropagation();
        whichVersion(id, "Which one do you want to give out?", (v) => OFFLINE ? shareLink(v) : distribute(v));
      });
      const edit = el("button","btn-ghost","Edit");
      edit.addEventListener("click", (e) => { e.stopPropagation(); editLesson(id); });
      /* The lesson as a pretend student sees it, on their home page and in the
         lesson, and in Mark work, without anything reaching a class. */
      const pv = el("button","btn-ghost","Preview");
      pv.title = "See it as a student does, and try marking it";
      pv.addEventListener("click", (e) => {
        e.stopPropagation();
        consoleNav.go("lessonpreview.html?id=" + encodeURIComponent(id));
      });
      acts.appendChild(give);
      acts.appendChild(edit);
      acts.appendChild(pv);
      const more = overflowMenu([["Download lesson JSON", () => downloadLessonJson(id)],
                                 ["Delete lesson", () => whichVersion(id, "Which one do you want to delete?",
                                                                      (v) => deleteLesson(v))]]);
      more.classList.add("rc-more");
      more.addEventListener("click", (e) => e.stopPropagation());
      acts.appendChild(more);
      card.appendChild(acts);

      /* the card itself opens the builder */
      card.addEventListener("click", (e) => {
        if (e.target.closest("button, a, .menu")) return;
        editLesson(id);
      });
      card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === card){ e.preventDefault(); editLesson(id); }
      });
      grid.appendChild(card);
    });
    box.appendChild(grid);
  };

  /* ================= lesson hub: search ================= */
  /* Results grouped under the year and unit they belong to, in the hub's
     own order, so two lessons with the same name in different years can be
     told apart at a glance. */
  window.runSearch = function(termBox, into){
    const term = (termBox.value || "").trim().toLowerCase();
    if (!term){ into.innerHTML = ""; return false; }
    const words = term.split(/\s+/).filter(Boolean);
    const found = (cat.lessons || []).filter(l => {
      if (l.version_of) return false;
      const hay = ((titleOf(l.lesson_id) || "") + " " + (l.unit || "") + " " + (l.year || "")).toLowerCase();
      return words.every(w => hay.includes(w));
    });
    into.innerHTML = "";
    into.appendChild(el("p","unit-head", found.length + " lesson" + (found.length === 1 ? "" : "s") +
      " matching “" + termBox.value.trim() + "”"));
    if (!found.length) return true;
    const yearOrder = (cat.years || []).map(y => y.name);
    const unitOrder = (cat.units || []).map(u => u.name);
    const groups = new Map();
    found.forEach(l => {
      const k = (l.year || "") + "\u0000" + (l.unit || "");
      if (!groups.has(k)) groups.set(k, { year: l.year || "", unit: l.unit || "", list: [] });
      groups.get(k).list.push(l);
    });
    const pos = (arr, v) => { const i = arr.indexOf(v); return i < 0 ? 999 : i; };
    Array.from(groups.values())
      .sort((a, b) => (pos(yearOrder, a.year) - pos(yearOrder, b.year)) || (pos(unitOrder, a.unit) - pos(unitOrder, b.unit)))
      .forEach(g => {
        const h = el("h3","search-group");
        h.appendChild(el("span","sg-year", g.year || "No year group"));
        h.insertAdjacentHTML("beforeend", ic("chevron", 14));
        h.appendChild(el("span","", g.unit || "No unit"));
        h.appendChild(el("span","sg-count", String(g.list.length)));
        into.appendChild(h);
        const holder = el("div");
        window.lessonCards(g.list, holder);
        into.appendChild(holder);
      });
    return true;
  };

  /* ================= Manage: in three parts ================= */
  /* What a task is called in the Manage list: its own title, or what kind of
     task it is, from the same list of names the rest of the console uses. */
  const baseStepTitle = stepTitle;
  const KIND = { page:"Page", text:"Reading", picture:"Picture", pastelink:"Paste a link", ide:"Python code",
    web:"Web page", question:"Written answer", quiz:"Quiz", extension:"Extension tasks", group:"Group",
    choice:"Choice", image:"Screenshot", embed:"Video", video:"Video file", frame:"Embedded page", pdfview:"PDF", link:"Link to a site",
    mc:"Multiple choice", blanks:"Fill the gaps", order:"Put in order", keywords:"Keyword definitions",
    notes:"Notes", mindmap:"Mind map", board:"Whiteboard", storyboard:"Storyboard", label:"Label a picture", binary:"Binary conversion",
    binadd:"Binary addition", password:"Password checker", caesar:"Caesar cipher", short:"Short answer",
    table:"Table", exam:"Exam question", python:"Python code" };
  window.stepTitle = function(b, i){
    const named = stripTags((b && (b.title || b.prompt || b.task)) || "");
    if (named) return named;
    if (b && b.type === "text") return baseStepTitle.apply(this, arguments);
    if (b && b.type === "page") return "Page " + (i + 1);
    return KIND[b && b.type] || (b && b.type) || "Task";
  };
  /* Manage is for pacing a lesson: opening tasks as the class reaches them.
     Publishing, scheduling and work each have their own place on the lesson's
     card, so nothing else is here. */
  const basePaintTasks = paintTasks;
  window.openManage = function(){
    /* On a class's lessons screen: the same pacing, drawn into a page of its own
       with the class's whereabouts and a preview beside it (admin.html). */
    if (window.managePanelHere && window.managePanelHere()){
      const main = $("mgMain");
      main.innerHTML = "";
      main.classList.add("pacebox");
      $("mgTitle").textContent = titleOf(lessonId);
      fillPace(main);
      if ($("manageView").hidden) openManagePanel();
      mgArrive($("mgBody"));
      markManagedCard();
      rememberManaging(lessonId);
      paintManageSide();
      return;
    }
    openModal(box => {
      box.classList.add("wide", "pacebox");
      const x = el("button","btn-ghost iconbtn modal-x","✕"); x.title = "Close";
      x.addEventListener("click", closeModal);
      box.appendChild(x);
      modalTitle(box, titleOf(lessonId));
      fillPace(box);
    });
    /* after openModal, so the pop-up it replaced closing does not undo it */
    rememberManaging(lessonId);
  };
  function fillPace(box){
    {
      const top = el("div","pace-top"); box.appendChild(top);
      const sub = el("p","pace-sub"); sub.id = "paceSub"; top.appendChild(sub);
      /* Presenting is part of teaching the lesson, the same as pacing it, so
         it lives here. It was on the old Manage in admin.html and was lost
         when this pop-up replaced it. Its own tab, because it goes full screen
         and the console should still be there afterwards. */
      if (lessonJson && lessonJson.slides && Array.isArray(lessonJson.slides.list) && lessonJson.slides.list.length){
        const pres = el("button","btn-ghost pace-present","▶ Present slides");
        pres.type = "button";
        pres.addEventListener("click", () => window.open("slides.html?id=" + encodeURIComponent(lessonId) +
                                                         "&group=" + encodeURIComponent(cls), "_blank"));
        top.appendChild(pres);
      }
      const head = el("div","pace-head"); head.id = "paceHead"; box.appendChild(head);
      const msg = el("p","hint pace-msg",""); msg.id = "relMsg"; box.appendChild(msg);
      const list = el("div","pace-list"); list.id = "paceList"; box.appendChild(list);
      /* The summary page is what lets a class finish, so it is pinned under
         the list where it can always be reached, however long the lesson. */
      const foot = el("div","modal-foot pace-foot"); foot.id = "paceFoot"; box.appendChild(foot);
      window.paintTasks();
    }
  }
  /* One line of words where the pacing figures would be. */
  function stat0(head, words){
    const stat = el("div","pace-stat");
    stat.appendChild(el("span","", words));
    head.appendChild(stat);
  }
  /* A saved assessment keeps its questions loose after the pages in front
     of them (see compile in author.html), so they are listed as the one
     questions page they are in the builder, not one line per question. */
  function assessmentRows(blocks){
    const out = [];
    let qs = null;
    const said = lessonJson.questionsPage || {};
    blocks.forEach((b, i) => {
      if (b && b.type === "page" && !qs){
        out.push({ at: i, title: stepTitle(b, i),
                   kind: (b.blocks || []).length + " task" + ((b.blocks || []).length === 1 ? "" : "s") + " on this page" });
        return;
      }
      if (!qs){ qs = { at: i, title: said.title || "Questions", n: 0 }; out.push(qs); }
      qs.n++;
    });
    if (qs) qs.kind = qs.n + " question" + (qs.n === 1 ? "" : "s");
    return out;
  }
  /* Everything that changes the locks ends by calling paintTasks, so the
     pacing view is drawn from here whenever it is the one on screen. */
  window.paintTasks = function(){
    const list = $("paceList");
    if (!list || !lessonJson) return basePaintTasks.apply(this, arguments);
    const blocks = lessonJson.blocks || [];
    const onPage = !!list.closest("#manageView");
    const head = $("paceHead"), sub = $("paceSub"), msg = $("relMsg"), foot = $("paceFoot");
    list.innerHTML = ""; head.innerHTML = ""; if (foot) foot.innerHTML = "";
    const mine = assigns.find(a => a.lesson_id === lessonId && a.group_name.toLowerCase() === cls.toLowerCase());
    const live = mine ? !!mine.published : !!catOf(lessonId).published;
    /* On the Manage panel the class is already in the trail above and the
       lesson is picked out beside it, so the line says something only when
       the lesson is not published, which changes what pacing it does. */
    sub.textContent = onPage
      ? (live ? "" : "Not published yet, so " + cls + " cannot see it")
      : "Pacing for " + cls + (live ? "" : "  ·  not published yet, so " + cls + " cannot see it");
    sub.hidden = !sub.textContent;

    /* Home learning has no pages to pace. A marked assessment has pages
       that never lock, but they are still listed, the same as every other
       kind of lesson, so a teacher can look at each one as a student will.
       progressMath decides which kinds lock, so the console and a lesson's
       own mark agree. Lock for marking is on Mark work now, for a practical. */
    if (!canLockPages()){
      if (msg) msg.textContent = "";
      if (!lessonJson.assessment){
        list.appendChild(el("p","modal-text","Home learning is never locked, so every page is open."));
        return;
      }
      stat0(head, "Every page is open to " + cls + " while it is published.");
      assessmentRows(blocks).forEach((row, n) => {
        const r = el("div","pace-row on");
        r.appendChild(el("span","pace-n", String(n + 1)));
        const w = el("div","pace-words");
        w.appendChild(el("b","", row.title));
        if (row.kind) w.appendChild(el("span","", row.kind));
        r.appendChild(w);
        if (onPage){
          r.classList.add("mg-pickable");
          if (row.at === mgShown()) r.classList.add("mg-picked");
          r.tabIndex = 0;
          const pick = () => {
            mgPick = row.at;
            list.querySelectorAll(".mg-picked").forEach(x => x.classList.remove("mg-picked"));
            r.classList.add("mg-picked");
            paintManageSide();
          };
          r.addEventListener("click", pick);
          r.addEventListener("keydown", e => { if (e.key === "Enter" && e.target === r) pick(); });
        } else {
          const eye = el("button","btn-ghost iconbtn pace-eye","");
          eye.type = "button";
          eye.innerHTML = ic("eye", 17);
          eye.title = "View as a student";
          eye.setAttribute("aria-label", "View " + row.title + " as a student");
          eye.addEventListener("click", () => consoleNav.go("lesson.html?id=" + encodeURIComponent(lessonId) + "&preview=" + row.at));
          r.appendChild(eye);
        }
        list.appendChild(r);
      });
      return;
    }
    /* A lesson's summary page is one past the last task and can be locked
       with the rest; an assessment's Finish hands it in and has none. */
    const hasSummary = !lessonJson.assessment;
    const total = blocks.length + (hasSummary ? 1 : 0);
    const openAt = (i) => !locks.has(i);
    const opened = Array.from({ length: total }, (_, i) => i).filter(openAt).length;
    const setLocks = (next) => postLocks(next);
    const all = () => new Set(Array.from({ length: total }, (_, i) => i));
    const firstShut = Array.from({ length: total }, (_, i) => i).find(i => !openAt(i));

    /* where the class has got to, and the one-press way on */
    const stat = el("div","pace-stat");
    stat.appendChild(el("b","", opened + " of " + total));
    stat.appendChild(el("span","", opened === total ? "Everything is open"
      : hasSummary ? "open, including the summary" : "pages open"));
    head.appendChild(stat);
    const track = el("div","pace-track");
    track.setAttribute("aria-hidden", "true");
    for (let i = 0; i < total; i++){
      const seg = el("span","pace-seg" + (openAt(i) ? " on" : "") + (i === blocks.length ? " end" : ""));
      seg.title = (i === blocks.length ? "Summary page" : (i + 1) + ". " + stepTitle(blocks[i], i)) + (openAt(i) ? ": open" : ": locked");
      track.appendChild(seg);
    }
    head.appendChild(track);
    const acts = el("div","pace-acts");
    const next = el("button","btn-primary","");
    next.innerHTML = ic("unlock", 16);
    next.appendChild(document.createTextNode(firstShut === undefined ? " Everything is open"
      : firstShut === blocks.length ? " Let them finish" : " Open task " + (firstShut + 1)));
    next.disabled = firstShut === undefined || locksUnknown;
    next.addEventListener("click", () => { const n = new Set(locks); n.delete(firstShut); setLocks(n); });
    const oa = el("button","btn-ghost","Open all");
    oa.disabled = opened === total;
    oa.addEventListener("click", () => setLocks(new Set()));
    const la = el("button","btn-ghost","Lock all");
    la.disabled = opened === 0;
    la.addEventListener("click", () => setLocks(all()));
    acts.appendChild(next); acts.appendChild(oa); acts.appendChild(la);
    head.appendChild(acts);

    if (msg){
      msg.textContent = locksUnknown ? "Could not check which tasks are locked for " + cls + ". Try again in a moment."
        : usingDefaults ? "This is the starting pattern. Open tasks as you teach." : "";
    }

    /* one line per task, down to the summary */
    const line = (i, number, title, kind, into) => {
      const isOpen = openAt(i);
      const r = el("div","pace-row" + (isOpen ? " on" : "") + (i === firstShut ? " next" : ""));
      const n = el("span","pace-n", number);
      r.appendChild(n);
      const w = el("div","pace-words");
      w.appendChild(el("b","", title));
      /* On the Manage panel the row picks what the
         preview shows. The buttons in the row keep their own clicks. */
      if (kind) w.appendChild(el("span","", kind));
      r.appendChild(w);
      if (onPage && i < blocks.length){
        r.classList.add("mg-pickable");
        if (i === mgShown()) r.classList.add("mg-picked");
        r.tabIndex = 0;
        /* Only the highlight moves, rather than the list being drawn again:
           a redrawn list threw away the row between the two clicks of a
           double click, which opens the preview full screen. */
        const pick = () => {
          mgPick = i;
          list.querySelectorAll(".mg-picked").forEach(x => x.classList.remove("mg-picked"));
          r.classList.add("mg-picked");
          paintManageSide();
        };
        r.addEventListener("click", e => { if (!e.target.closest("button")) pick(); });
        r.addEventListener("dblclick", e => { if (!e.target.closest("button")){ pick(); mgFullOpen(); } });
        r.addEventListener("keydown", e => { if (e.key === "Enter" && e.target === r) pick(); });
      }
      /* on a locked task below the first locked one, a way to open the run
         of them in one go */
      if (!isOpen && firstShut !== undefined && i > firstShut){
        const upto = el("button","btn-ghost bmini2 pace-upto","Open up to here");
        upto.addEventListener("click", () => {
          const n2 = new Set(locks); for (let j = 0; j <= i; j++) n2.delete(j); setLocks(n2);
        });
        /* On the Manage panel the row is narrower, and the button beside the
           title squeezed the title into a sliver: there it goes under it. */
        (onPage ? w : r).appendChild(upto);
      }
      /* what a student sees on this page, in a tab of its own; on the Manage
         panel the preview beside the list does that job instead */
      if (i < blocks.length && !onPage){
        const eye = el("button","btn-ghost iconbtn pace-eye","");
        eye.type = "button";
        eye.innerHTML = ic("eye", 17);
        eye.title = "View as a student";
        eye.setAttribute("aria-label", "View " + title + " as a student");
        eye.addEventListener("click", () => consoleNav.go("lesson.html?id=" + encodeURIComponent(lessonId) + "&preview=" + i));
        r.appendChild(eye);
      }
      const sw = el("button","pace-switch" + (isOpen ? " on" : ""));
      sw.type = "button";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", isOpen ? "true" : "false");
      sw.setAttribute("aria-label", (isOpen ? "Lock " : "Open ") + title);
      sw.disabled = locksUnknown;
      sw.appendChild(el("span","pace-switch-words", isOpen ? "Open" : "Locked"));
      sw.appendChild(el("span","pace-knob"));
      sw.addEventListener("click", () => {
        const n2 = new Set(locks);
        if (isOpen) n2.add(i); else n2.delete(i);
        setLocks(n2);
      });
      r.appendChild(sw);
      (into || list).appendChild(r);
    };
    blocks.forEach((b, i) => {
      const title = stepTitle(b, i);
      const kind = b && b.type === "page"
        ? (b.blocks || []).length + " task" + ((b.blocks || []).length === 1 ? "" : "s") + " on this page"
        : (KIND[b && b.type] && KIND[b.type] !== title ? KIND[b.type] : "");
      line(i, String(i + 1), title, kind);
    });
    if (hasSummary)
      line(blocks.length, "✓", "Summary page", openAt(blocks.length) ? "Students can finish the lesson" : "Students cannot finish yet",
           foot || list);
  };

  /* ================= students ================= */
  /* Search, sort and the two things worth filtering on, and ticking several
     at once to give them a new password or move them to another class. */
  let stuFind = "", stuFilter = "all", stuSort = "name";
  const picked = new Set();
  function stuTools(){
    let bar = $("stuTools");
    if (bar) return bar;
    bar = el("div","stutools");
    bar.id = "stuTools";
    const search = el("span","searchbox");
    search.insertAdjacentHTML("beforeend", '<span class="searchicon hi-wrap">' + ic("search", 16) + "</span>");
    const inp = el("input"); inp.placeholder = "Search the class"; inp.id = "stuFind";
    inp.addEventListener("input", () => { stuFind = inp.value.trim().toLowerCase(); window.paintStudents(); });
    search.appendChild(inp);
    bar.appendChild(search);
    const chips = el("div","stuchips");
    [["all","Everyone"],["nopw","No password yet"],["reset","Reset asked"]].forEach(f => {
      const c = el("button","chip-filter", f[1]);
      c.type = "button"; c.dataset.f = f[0];
      c.addEventListener("click", () => { stuFilter = f[0]; window.paintStudents(); });
      chips.appendChild(c);
    });
    bar.appendChild(chips);
    const sort = document.createElement("select");
    sort.className = "sel stusort";
    sort.setAttribute("aria-label", "Sort by");
    [["name","Sort by name"],["user","Sort by username"]].forEach(o => {
      const opt = document.createElement("option"); opt.value = o[0]; opt.textContent = o[1]; sort.appendChild(opt);
    });
    sort.addEventListener("change", () => { stuSort = sort.value; window.paintStudents(); });
    bar.appendChild(sort);
    const bulk = el("div","stubulk"); bulk.id = "stuBulk"; bulk.hidden = true;
    bar.appendChild(bulk);
    const t = $("stuTable");
    t.parentNode.insertBefore(bar, t);
    return bar;
  }
  function paintBulk(){
    const bulk = $("stuBulk");
    if (!bulk) return;
    bulk.innerHTML = "";
    bulk.hidden = !picked.size;
    if (!picked.size) return;
    bulk.appendChild(el("b","", picked.size + " selected"));
    const pw = el("button","btn-ghost bmini2","Set a new password");
    pw.addEventListener("click", bulkPassword);
    bulk.appendChild(pw);
    if (!meCode){
      const mv = el("button","btn-ghost bmini2","Move to another class");
      mv.addEventListener("click", bulkMove);
      bulk.appendChild(mv);
    }
    const clear = el("button","btn-ghost bmini2","Clear");
    clear.addEventListener("click", () => { picked.clear(); window.paintStudents(); });
    bulk.appendChild(clear);
  }
  function chosen(){ return students.filter(st => picked.has(st.username)); }
  function bulkPassword(){
    const list = chosen();
    openModal(box => {
      modalTitle(box, "New password for " + list.length + " student" + (list.length === 1 ? "" : "s"));
      box.appendChild(el("p","modal-text","Everyone ticked gets this password. Ask them to change it once they are in."));
      const p = pwField(box, "New password (12 to 25 characters)");
      const msg = el("p","hint","");
      const go = el("button","btn-primary modal-cta","Set it");
      go.addEventListener("click", async () => {
        const v = p.value;
        if (v.length < 12 || v.length > 25){ msg.textContent = "It must be 12 to 25 characters."; return; }
        let done = 0, failed = 0;
        for (const st of list){
          msg.textContent = "Setting " + (done + failed + 1) + " of " + list.length + "…";
          try{
            const r = await fetch(API + "/api/teacher/update-student", { method:"POST", headers: HJ(),
              body: JSON.stringify({ username: st.username, newPassword: v }) });
            if (!r.ok) throw new Error();
            done++;
          }catch(e){ failed++; }
        }
        closeModal();
        picked.clear();
        loadStudents();
        UI.toast(done + " password" + (done === 1 ? "" : "s") + " set" + (failed ? ", " + failed + " could not be" : ""),
                 failed ? { kind:"error" } : undefined);
      });
      box.appendChild(go); box.appendChild(msg);
    });
  }
  function bulkMove(){
    const list = chosen();
    const others = allClasses().map(g => g.name).filter(n => n.toLowerCase() !== cls.toLowerCase())
                               .sort((a, b) => a.localeCompare(b));
    openModal(box => {
      modalTitle(box, "Move " + list.length + " student" + (list.length === 1 ? "" : "s"));
      if (!others.length){ box.appendChild(el("p","modal-text","There is nowhere to move them to yet.")); return; }
      box.appendChild(el("p","modal-text","Their work, marks and passwords all move with them. Lessons belong to the class, so check the new class has what they need."));
      const w = el("div","field"); w.appendChild(el("label","","Move to"));
      const sel = document.createElement("select");
      others.forEach(n => { const o = document.createElement("option"); o.value = n; o.textContent = n; sel.appendChild(o); });
      w.appendChild(sel); box.appendChild(w);
      const msg = el("p","hint","");
      const go = el("button","btn-primary modal-cta","Move them");
      go.addEventListener("click", async () => {
        let done = 0;
        for (const st of list){
          msg.textContent = "Moving " + (done + 1) + " of " + list.length + "…";
          try{
            const r = await fetch(API + "/api/teacher/update-student", { method:"POST", headers: HJ(),
              body: JSON.stringify({ username: st.username, group: sel.value }) });
            if (r.ok) done++;
          }catch(e){}
        }
        closeModal(); picked.clear(); loadStudents(); refreshGroups();
        UI.toast(done + " moved to " + sel.value);
      });
      box.appendChild(go); box.appendChild(msg);
    });
  }
  const basePaintStudents = paintStudents;
  window.paintStudents = function(){
    if (OFFLINE) return basePaintStudents.apply(this, arguments);
    stuTools();
    document.querySelectorAll("#stuTools .chip-filter").forEach(c => c.classList.toggle("on", c.dataset.f === stuFilter));
    /* the table is drawn by the console as before, from a list narrowed and
       sorted here, and then given its ticks */
    const all = students;
    let list = all.filter(st => {
      if (stuFilter === "nopw" && st.pw_set) return false;
      if (stuFilter === "reset" && !st.reset_req) return false;
      if (!stuFind) return true;
      return (String(st.display_name || "") + " " + String(st.username || "")).toLowerCase().includes(stuFind);
    });
    list = list.slice().sort((a, b) => stuSort === "user"
      ? String(a.username || "").localeCompare(String(b.username || ""))
      : String(a.display_name || "").localeCompare(String(b.display_name || "")));
    Array.from(picked).forEach(u => { if (!all.some(st => st.username === u)) picked.delete(u); });
    students = list;
    try{ basePaintStudents.apply(this, arguments); } finally { students = all; }
    const t = $("stuTable");
    const head = el("tr","stuhead");
    const allBox = document.createElement("input");
    allBox.type = "checkbox";
    allBox.setAttribute("aria-label", "Tick everyone shown");
    allBox.checked = list.length > 0 && list.every(st => picked.has(st.username));
    allBox.addEventListener("change", () => {
      list.forEach(st => { if (allBox.checked) picked.add(st.username); else picked.delete(st.username); });
      window.paintStudents();
    });
    const th0 = el("th"); th0.appendChild(allBox); head.appendChild(th0);
    head.appendChild(el("th","", "Name")); head.appendChild(el("th","", "Username")); head.appendChild(el("th","",""));
    t.insertBefore(head, t.firstChild);
    Array.from(t.querySelectorAll("tr:not(.stuhead)")).forEach((tr, i) => {
      const st = list[i];
      if (!st) return;
      const td = el("td","stutick");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = picked.has(st.username);
      box.setAttribute("aria-label", "Tick " + st.display_name);
      box.addEventListener("change", () => {
        if (box.checked) picked.add(st.username); else picked.delete(st.username);
        tr.classList.toggle("picked", box.checked);
        paintBulk();
        const hb = t.querySelector(".stuhead input");
        if (hb) hb.checked = list.every(x => picked.has(x.username));
      });
      td.appendChild(box);
      tr.classList.toggle("picked", box.checked);
      tr.insertBefore(td, tr.firstChild);
    });
    if (!list.length && all.length){
      const tr = el("tr"); const td = el("td","", "Nobody matches that."); td.colSpan = 4; td.className = "hint";
      tr.appendChild(td); t.appendChild(tr);
    }
    paintBulk();
  };

  /* ================= progress: every student against every lesson ================= */
  const basePaintUnitProgress = paintUnitProgress;
  window.paintUnitProgress = function(result){
    basePaintUnitProgress.apply(this, arguments);
    const scored = (result.lessons || []).filter(l => l.mr && l.mr.maxSum > 0);
    if (!scored.length) return;
    const box = $("progressBody");
    const wrap = el("div","heatwrap");
    wrap.appendChild(el("p","unit-head","Every student, every lesson"));
    const scroll = el("div","heatscroll");
    const t = el("table","heat");
    const band = (p) => p === null ? "none" : p >= 80 ? "b4" : p >= 60 ? "b3" : p >= 40 ? "b2" : p >= 20 ? "b1" : "b0";
    const hr = el("tr");
    hr.appendChild(el("th","heat-name",""));
    scored.forEach((l, i) => {
      const th = el("th","heat-col");
      th.appendChild(el("span","", String(i + 1)));
      th.title = l.title;
      hr.appendChild(th);
    });
    hr.appendChild(el("th","heat-col","All"));
    t.appendChild(hr);
    /* the class average first, then each student */
    const avg = el("tr","heat-avg");
    avg.appendChild(el("th","heat-name","Class average"));
    let gotAll = 0, maxAll = 0;
    scored.forEach(l => {
      const p = l.mr.pct;
      gotAll += l.mr.gotSum; maxAll += l.mr.maxSum;
      const td = el("td","heat-cell " + band(p), p === null ? "–" : p + "%");
      td.title = l.title + ": " + (p === null ? "nothing yet" : p + "%");
      avg.appendChild(td);
    });
    const pAll = maxAll ? Math.round(100 * gotAll / maxAll) : null;
    avg.appendChild(el("td","heat-cell " + band(pAll), pAll === null ? "–" : pAll + "%"));
    t.appendChild(avg);
    (result.roster || []).slice().sort((a, b) => String(a.display_name).localeCompare(String(b.display_name))).forEach(st => {
      const tr = el("tr");
      tr.appendChild(el("th","heat-name", st.display_name || st.username));
      let g = 0, m = 0;
      scored.forEach(l => {
        const x = l.mr.byUsername[st.username];
        const p = x && x.max ? Math.round(100 * x.got / x.max) : null;
        if (x){ g += x.got; m += x.max; }
        const td = el("td","heat-cell " + band(p), p === null ? "" : String(p));
        td.title = (st.display_name || st.username) + ", " + l.title + ": " + (p === null ? "nothing yet" : p + "%");
        tr.appendChild(td);
      });
      const pp = m ? Math.round(100 * g / m) : null;
      tr.appendChild(el("td","heat-cell total " + band(pp), pp === null ? "" : String(pp)));
      t.appendChild(tr);
    });
    scroll.appendChild(t);
    wrap.appendChild(scroll);
    const key = el("div","heat-key");
    key.appendChild(el("span","", "Lessons: "));
    scored.forEach((l, i) => key.appendChild(el("span","heat-keyitem", (i + 1) + " " + l.title)));
    wrap.appendChild(key);
    /* straight under the line chart, above the rest */
    const spark = box.querySelector(".progress-spark");
    if (spark && spark.nextSibling) box.insertBefore(wrap, spark.nextSibling);
    else box.insertBefore(wrap, box.firstChild);
  };

  /* Something was saved in a builder or marking page shown inside the
     console, which no longer reloads on the way back, so what a lesson's
     card says about it is asked for again. */
  window.addEventListener("hubsaved", () => {
    stats.clear();
    try{ Object.keys(sessionStorage).filter(k => k.indexOf("hub_lstat:") === 0).forEach(k => sessionStorage.removeItem(k)); }catch(e){}
  });
  /* the catalogue drawn from this tab's copy has been replaced by the real one */
  window.addEventListener("hubcatalogue", () => {
    /* not while a pop-up is open over the screen: it may hold a choice */
    if (document.querySelector(".modal-back:not([hidden]), .modal.open")) return;
    repaint();
  });
  /* Draw the screen that is up again, the way Back does. */
  function repaint(){
    try{
      const v = current;
      if (v === "classesView") paintClasses();
      else if (v === "hubView") paintYears();
      else if (v === "hubUnitsView") paintHubUnits();
      else if (v === "hubLessonsView") paintHub();
      else if (v === "hubCompView") paintComponents();
      else if (v === "hubPointView"){ if (hubStrand) paintPoints(); else paintStrands(); }
      else if (v === "hubPointLessonsView") paintPointLessons();
      else if (v === "partsView") paintParts();
      else if (v === "lessonsView") paintLessonGrid();
      else if (v === "studentsView") paintStudents();
      else if (v === "classView") openClass(cls);
      else if (v === "progressView") openProgressView();
      else if (v === "resultsView" && typeof toResults === "function") toResults();
      else if (v === "homeView" && window.timetable) window.timetable.paintHome();
    }catch(e){}
  }

  /* ================= start ================= */
  headers();
  buildRail();
  staticSkeletons();
  /* whatever is on screen already */
  const up = VIEWS.find(x => $(x) && !$(x).hidden);
  if (up){ current = up; paintRail(up); }

  window.consoleUI = { paintRail, repaint, headers };
})();
