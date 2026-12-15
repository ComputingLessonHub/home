/* Revision notes, drawn into any box: every unit a year at a time, one
   unit's sections, or one section's notes. The home page draws them inside
   its Revision tab, so a student moves between notes and their own
   revision without the page reloading; revise.html draws them on a page of
   their own for any link that still points there.

   Everything is in units.js and notes.js, so this works with the offline
   switch on and needs nobody signed in: notes are the same for every
   student. Which years a student is offered is decided by whoever calls it.

   reviseNotes.draw(root, where, how)
     where  { u: unit code, s: section id, y: year shown in the list }
     how    { offers(unit): whether to offer a unit (left out, every unit),
              href(where): the address a link should show,
              go(where): move there (draw again, change the address),
              top: [{ words, href, click }] crumbs before "Notes" } */
(function(){
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const text = (tag, cls, words) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = words; return e; };
const num = (y) => Number((/(\d+)/.exec(y || "") || [0, 0])[1]);
const notes = (n) => n + (n === 1 ? " note" : " notes");

/* A link that still works as a link (a new tab, copying it) but moves in
   place when simply pressed. */
function link(how, where, cls){
  const a = el("a", cls);
  a.href = how.href(where);
  a.addEventListener("click", (e) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    how.go(where);
  });
  return a;
}

function crumbs(how, list){
  const nav = el("nav","rvn-crumbs");
  nav.setAttribute("aria-label","You are here");
  (how.top || []).concat(list).forEach((c, i) => {
    if (i) nav.appendChild(text("span","rvn-sep","/"));
    let a;
    if (c.where){ a = link(how, c.where); a.textContent = c.words; }
    else if (c.href || c.click){
      a = text("a","", c.words);
      a.href = c.href || "#";
      if (c.click) a.addEventListener("click", (e) => { e.preventDefault(); c.click(); });
    }
    else a = text("span","rvn-now", c.words);
    nav.appendChild(a);
  });
  return nav;
}

/* The band across the top, in the unit's colour, with its drawing. */
function hero(unit, kicker, title, stat, sub){
  const band = el("header","rvn-hero");
  band.style.setProperty("--tint", unit.tint);
  const words = el("div","rvn-hero-words");
  words.appendChild(text("p","rvn-kicker", kicker));
  words.appendChild(text("h1","rvn-title", title));
  band.appendChild(words);
  const side = el("div","rvn-hero-side");
  side.appendChild(el("div","rvn-art", (window.REVISE_ART || {})[unit.art] || ""));
  const card = el("div","rvn-stat");
  card.appendChild(text("span","rvn-stat-label", stat[0]));
  card.appendChild(text("b","", stat[1]));
  if (sub) card.appendChild(text("span","rvn-stat-sub", sub));
  side.appendChild(card);
  band.appendChild(side);
  return band;
}

function organiserButton(unit){
  const a = el("a","btn-ghost rvn-ko", '<span data-icon="open" data-size="16"></span><span>Knowledge organiser</span>');
  a.href = unit.ko; a.target = "_blank"; a.rel = "noopener";
  a.title = "The whole unit on one page (PDF)";
  return a;
}

const offered = (how) => (window.REVISE_UNITS || []).filter(u => !how.offers || how.offers(u));
function years(how){
  return [...new Set(offered(how).map(u => u.year))].sort((a, b) => num(a) - num(b));
}

/* The unit list: a year at a time, switched the way Active and Past are
   on the lessons tab, opening on the student's own year. */
function drawUnits(root, where, how){
  const all = years(how);
  const wanted = where.y || sessionStorage.getItem("hub_revise_year");
  const year = all.includes(wanted) ? wanted : all[all.length - 1];
  /* remembered for the visit, so coming back from a unit opens the same year */
  if (year) sessionStorage.setItem("hub_revise_year", year);
  root.appendChild(crumbs(how, [{ words: "Notes" }]));
  const head = el("header","rvn-hero");
  head.style.setProperty("--tint", "#6c4ce0");
  head.appendChild(text("h1","", "Revision notes"));
  head.appendChild(text("p","", "Pick a unit to read its notes, a section at a time. Each has a knowledge organiser: the whole unit on one page."));
  root.appendChild(head);
  if (all.length > 1){
    const tabs = el("div","subtabs rvn-yeartabs");
    tabs.setAttribute("role","tablist");
    all.forEach(y => {
      const b = text("button", y === year ? "on" : "", y);
      b.type = "button";
      b.setAttribute("role","tab");
      b.setAttribute("aria-selected", y === year);
      b.addEventListener("click", () => how.go({ y }, true));
      tabs.appendChild(b);
    });
    root.appendChild(tabs);
  }
  if (!all.length) root.appendChild(text("p","hint", "There are no revision notes for your class yet."));
  const grid = el("div","rvn-units");
  offered(how).filter(u => u.year === year).forEach(u => {
    const a = link(how, { u: u.code }, "rvn-unit");
    a.style.setProperty("--tint", u.tint);
    a.appendChild(el("div","rvn-unit-art", (window.REVISE_ART || {})[u.art] || ""));
    const words = el("div","rvn-unit-words");
    const name = el("b");
    name.appendChild(text("span","rvn-unit-code", u.code));
    name.appendChild(document.createTextNode(u.title));
    words.appendChild(name);
    words.appendChild(text("span","", u.sections.length + " sections"));
    a.appendChild(words);
    grid.appendChild(a);
  });
  root.appendChild(grid);
  return "Revision notes";
}

function drawUnit(root, unit, sections, how){
  const total = sections.reduce((n, s) => n + s.notes.length, 0);
  const label = unit.code + " " + unit.title;
  root.appendChild(crumbs(how, [{ words: "Notes", where: {} }, { words: label }]));
  root.appendChild(hero(unit, unit.year, label, ["In this unit", notes(total)], "in " + sections.length + " sections"));
  const bar = el("div","rvn-bar");
  bar.appendChild(text("p","hint", "Read a section at a time. The knowledge organiser is the whole unit on one page."));
  bar.appendChild(organiserButton(unit));
  root.appendChild(bar);
  const list = el("ol","rvn-sections");
  sections.forEach((s, i) => {
    const li = el("li");
    const a = link(how, { u: unit.code, s: s.id }, "rvn-section");
    a.style.setProperty("--tint", unit.tint);
    a.appendChild(text("span","rvn-section-num", "Section " + (i + 1)));
    a.appendChild(text("b","rvn-section-title", s.title));
    const peek = el("ul","rvn-peek");
    s.notes.slice(0, 3).forEach(n => peek.appendChild(text("li","", n.t)));
    if (s.notes.length > 3) peek.appendChild(text("li","rvn-more", "and " + (s.notes.length - 3) + " more"));
    a.appendChild(peek);
    const foot = el("span","rvn-section-foot");
    foot.appendChild(text("span","", notes(s.notes.length)));
    foot.appendChild(text("span","rvn-go", "Start reading →"));
    a.appendChild(foot);
    li.appendChild(a);
    list.appendChild(li);
  });
  root.appendChild(list);
  return label + " · Revision notes";
}

function drawSection(root, unit, sections, i, how){
  const s = sections[i];
  const label = unit.code + " " + unit.title;
  const home = { u: unit.code };
  root.appendChild(crumbs(how, [{ words: "Notes", where: {} }, { words: label, where: home }, { words: s.title }]));
  root.appendChild(hero(unit, label, s.title, ["In this section", notes(s.notes.length)], "Section " + (i + 1) + " of " + sections.length));
  const arts = s.notes.map((n, k) => {
    const art = el("article","rvn-note");
    art.appendChild(text("h2","", (k + 1) + ". " + n.t));
    art.appendChild(el("div","rvn-body", n.h));
    return art;
  });
  if (s.notes.length > 1){
    const box = el("nav","rvn-contents");
    box.setAttribute("aria-label","Contents");
    box.appendChild(text("h2","", "Contents"));
    const ol = el("ol");
    /* scrolled to rather than linked with #, which would change the address
       the home page keeps its place in */
    s.notes.forEach((n, k) => {
      const b = text("button","rvn-jump", n.t);
      b.type = "button";
      b.addEventListener("click", () => arts[k].scrollIntoView({ behavior: "smooth", block: "start" }));
      const li = el("li"); li.appendChild(b); ol.appendChild(li);
    });
    box.appendChild(ol);
    root.appendChild(box);
  }
  arts.forEach(a => root.appendChild(a));
  /* Onwards through the unit, or back to its list at either end. */
  const nav = el("nav","rvn-next");
  const prev = sections[i - 1], next = sections[i + 1];
  const step = (where, small, big, cls) => { const a = link(how, where, "rvn-step " + cls); a.appendChild(text("span","", small)); a.appendChild(text("b","", big)); return a; };
  nav.appendChild(prev ? step({ u: unit.code, s: prev.id }, "← Previous section", prev.title, "prev") : step(home, "← Back to", label, "prev"));
  nav.appendChild(next ? step({ u: unit.code, s: next.id }, "Next section →", next.title, "next") : step(home, "Finished, back to", label, "next"));
  root.appendChild(nav);
  root.appendChild(organiserButton(unit));
  return s.title + " · " + label;
}

/* Draws where asked and gives back a title for the tab. A unit that is not
   there, or one above the years offered, is the unit list instead. */
function draw(root, where, how){
  root.innerHTML = "";
  where = where || {};
  const NOTES = window.REVISE_NOTES || {};
  const unit = offered(how).find(u => u.code === where.u);
  if (!unit) return drawUnits(root, where, how);
  const sections = unit.sections.map(id => Object.assign({ id }, NOTES[id])).filter(s => s.title);
  const here = sections.findIndex(s => s.id === where.s);
  return here >= 0 ? drawSection(root, unit, sections, here, how) : drawUnit(root, unit, sections, how);
}

window.reviseNotes = { draw };
})();
