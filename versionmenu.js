/* ===================================================================
   versionmenu.js: the small drop-down for choosing a lesson's version.

   Used on a class's lesson cards, on the hub's cards and in the builder,
   so the three look and behave the same. It opens where it was clicked
   rather than in the middle of the screen, because a pop-up for a choice of
   two or three names took a teacher's eye away from the card they were on.

   Making a new version happens inside the same drop-down: pressing
   "+ Create new version" swaps the bottom of it for the two boxes a new
   version needs. One thing open at a time, never a pop-up on a pop-up.

   versionMenu.open(event or element, {
     title:    small heading, optional
     family:   [{ id, name, sub }]  the original first
     current:  the id that is ticked
     onPick:   (id) => ...         a different one was chosen
     onCreate: (name, note) => Promise   optional; leave out for no create
     taken:    names already used, lower case, to turn a repeat away
   })
   =================================================================== */
(function(){
  "use strict";
  let openNow = null;

  function el(tag, cls, text){
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function close(){
    if (!openNow) return;
    const o = openNow; openNow = null;
    document.removeEventListener("pointerdown", o.away, true);
    document.removeEventListener("keydown", o.key, true);
    window.removeEventListener("resize", o.shut);
    o.box.remove();
  }

  /* Kept on screen: where the click was, nudged in from any edge it would
     go off. Measured after it is filled, since the form makes it taller. */
  function place(box, x, y){
    const pad = 8;
    const r = box.getBoundingClientRect();
    let left = Math.min(x, window.innerWidth - r.width - pad);
    let top = y + 6;
    if (top + r.height > window.innerHeight - pad) top = Math.max(pad, y - r.height - 6);
    box.style.left = Math.max(pad, left) + "px";
    box.style.top = Math.max(pad, top) + "px";
  }

  function open(where, opts){
    close();
    opts = opts || {};
    let x = 0, y = 0;
    if (where && where.clientX !== undefined && (where.clientX || where.clientY)){
      x = where.clientX; y = where.clientY;
    } else {
      /* From the keyboard there is no pointer: under the button instead. */
      const target = (where && where.currentTarget) || where;
      const r = target && target.getBoundingClientRect ? target.getBoundingClientRect() : { left: 20, bottom: 20 };
      x = r.left; y = r.bottom;
    }
    if (where && where.stopPropagation) where.stopPropagation();

    const box = el("div","vermenu");
    box.setAttribute("role", "menu");
    if (opts.title) box.appendChild(el("p","vermenu-title", opts.title));
    const list = el("div","vermenu-list");
    (opts.family || []).forEach(v => {
      const on = v.id === opts.current;
      const b = el("button","vermenu-row" + (on ? " on" : ""));
      b.type = "button";
      b.setAttribute("role", "menuitemradio");
      b.setAttribute("aria-checked", on ? "true" : "false");
      const words = el("span","vermenu-words");
      words.appendChild(el("b","", v.name));
      if (v.sub) words.appendChild(el("span","", v.sub));
      b.appendChild(words);
      b.appendChild(el("span","vermenu-tick", on ? "✓" : ""));
      b.addEventListener("click", () => { close(); if (!on && opts.onPick) opts.onPick(v.id); });
      list.appendChild(b);
    });
    box.appendChild(list);

    if (opts.onCreate){
      const foot = el("div","vermenu-foot");
      const add = el("button","vermenu-add","+ Create new version");
      add.type = "button";
      add.addEventListener("click", () => {
        foot.innerHTML = "";
        const form = el("div","vermenu-form");
        form.appendChild(el("label","","What is it called?"));
        const name = el("input");
        name.placeholder = "For example, Higher ability";
        name.maxLength = 60;
        form.appendChild(name);
        form.appendChild(el("label","","What has changed?"));
        const note = el("textarea");
        note.rows = 2;
        note.maxLength = 300;
        note.placeholder = "Shorter reading, and the extension is left out.";
        form.appendChild(note);
        const msg = el("p","vermenu-msg","");
        const row = el("div","vermenu-btns");
        const go = el("button","btn-primary","Create");
        go.type = "button";
        const no = el("button","btn-ghost","Cancel");
        no.type = "button";
        no.addEventListener("click", close);
        const send = async () => {
          const n = name.value.trim();
          if (!n){ msg.textContent = "Give it a name, so it can be told from the others."; name.focus(); return; }
          if ((opts.taken || []).indexOf(n.toLowerCase()) >= 0 || n.toLowerCase() === "original"){
            msg.textContent = "There is already one called that. Choose a different name.";
            name.focus(); return;
          }
          go.disabled = true; go.textContent = "Creating…"; msg.textContent = "";
          try{ await opts.onCreate(n, note.value.trim()); close(); }
          catch(e){ go.disabled = false; go.textContent = "Create"; msg.textContent = (e && e.message) || "That did not work."; }
        };
        go.addEventListener("click", send);
        name.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
        row.appendChild(go); row.appendChild(no);
        form.appendChild(row);
        form.appendChild(msg);
        foot.appendChild(form);
        place(box, x, y);
        name.focus();
      });
      foot.appendChild(add);
      box.appendChild(foot);
    }

    box.style.left = "0px"; box.style.top = "0px";
    document.body.appendChild(box);
    place(box, x, y);
    const away = (e) => { if (!box.contains(e.target)) close(); };
    const key = (e) => { if (e.key === "Escape"){ e.stopPropagation(); close(); } };
    const shut = () => close();
    openNow = { box, away, key, shut };
    /* After this click has finished, or the click that opened it closes it. */
    setTimeout(() => {
      if (!openNow || openNow.box !== box) return;
      document.addEventListener("pointerdown", away, true);
      document.addEventListener("keydown", key, true);
      window.addEventListener("resize", shut);
    }, 0);
    const first = box.querySelector(".vermenu-row.on") || box.querySelector("button");
    if (first) try{ first.focus({ preventScroll: true }); }catch(e){}
    return box;
  }

  window.versionMenu = { open, close };
})();
