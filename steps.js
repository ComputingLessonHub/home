/* ---------------------------------------------------------------------
   steps.js: instructions beside the code, one step at a time.

   A coding task (Python or Scratch) can carry `steps`. They are shown in a
   panel beside the editor rather than above it or in a tab over it, so a
   student following a tutorial never has to scroll away from what they are
   typing into, or remember a step while it is out of sight. Only one step
   shows at a time, in big words, with Back and Next: a long page of
   numbered instructions is where an eleven year old loses their place.

     { type:"ide", ..., steps:[ { text, code, tip }, ... ] }

     text  what to do, in a sentence or two (a little HTML: <b>, <code>, <br>)
     code  optional: the code for this step, shown in the code font with a
           Copy button (for Scratch, the blocks written out, with no Copy)
     tip   optional: one small line, usually "If it goes wrong..."

   Which step a student is on is kept in this browser, per lesson and task,
   so coming back to the page opens where they left off. It is not saved
   with their work: it is a bookmark, not something to mark.

   Nothing here stops anyone. Next is always there, and the last step only
   says well done and suggests what to try next.
   --------------------------------------------------------------------- */
(function(){
  "use strict";

  function make(tag, cls, html){
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  /* Steps are written by teachers, but they still go on a student's page:
     only the few tags a step needs survive. */
  function tidy(html){
    const box = document.createElement("div");
    box.innerHTML = String(html || "");
    box.querySelectorAll("*").forEach(n => {
      if (!/^(B|STRONG|I|EM|CODE|BR|U)$/.test(n.tagName)){
        n.replaceWith(document.createTextNode(n.textContent));
        return;
      }
      Array.from(n.attributes).forEach(a => n.removeAttribute(a.name));
    });
    return box.innerHTML;
  }
  function usable(steps){
    return (Array.isArray(steps) ? steps : []).filter(s =>
      s && (String(s.text || "").replace(/<[^>]*>/g, "").trim() || String(s.code || "").trim()));
  }

  /* Copying is offered because the point of these is to get to a snowflake,
     not to practise typing. The clipboard API needs a secure page; where it
     is not there the code is selected so Ctrl + C does it. */
  function copyText(text, pre, btn){
    const done = () => {
      btn.textContent = "Copied!";
      btn.classList.add("on");
      setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("on"); }, 1600);
    };
    const select = () => {
      const r = document.createRange();
      r.selectNodeContents(pre);
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(r);
      btn.textContent = "Press Ctrl + C";
      setTimeout(() => { btn.textContent = "Copy"; }, 3000);
    };
    if (navigator.clipboard && window.isSecureContext)
      navigator.clipboard.writeText(text).then(done, select);
    else select();
  }

  /* Wraps the task's section: the panel on the left, the task on the right.
     Returns the new outer element, which takes the section's place. */
  /* A QR code for steps.html, so the steps can sit on an iPad beside the
     computer and the whole screen is left for the code. The pop-up is its
     own small thing rather than the lesson's modal, because steps.js is also
     loaded on steps.html, which has none. */
  function showQr(url){
    const back = make("div", "steps-qr-back");
    const box = make("div", "steps-qr-pop");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "The steps on your iPad");
    const x = make("button", "btn-ghost iconbtn steps-qr-x", "\u2715");
    x.type = "button"; x.setAttribute("aria-label", "Close");
    box.appendChild(x);
    box.appendChild(make("h3", "", "The steps on your iPad"));
    const qr = make("div", "hp-qr");
    qr.textContent = "Making the code\u2026";
    box.appendChild(qr);
    const how = make("p");
    how.appendChild(make("b", "", "Open the camera on your iPad and point it at this code."));
    how.appendChild(document.createTextNode(" Tap the link that pops up. You do not need to sign in."));
    box.appendChild(how);
    const shown = make("p", "hp-url");
    shown.textContent = url;
    box.appendChild(shown);
    back.appendChild(box);
    document.body.appendChild(back);
    const close = () => { back.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc);
    x.addEventListener("click", close);
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    x.focus();
    const draw = () => { qr.innerHTML = window.hubQR.svg(url); };
    if (window.hubQR) draw();
    else {
      const tag = document.createElement("script");
      tag.src = "qr.js";
      tag.addEventListener("load", draw);
      tag.addEventListener("error", () => { qr.textContent = "The code could not be made. Type the address below into the iPad instead."; });
      document.head.appendChild(tag);
    }
  }

  function beside(section, rawSteps, opts){
    if (!usable(rawSteps).length) return section;
    const split = make("div", "steps-split" + (opts && opts.kind ? " steps-" + opts.kind : ""));
    split.appendChild(panel(rawSteps, opts));
    split.appendChild(section);
    return split;
  }

  /* The panel on its own: beside a task on the lesson page, or the whole
     page on steps.html. opts.qr is the address of steps.html for the button
     in its corner; left out, as on the iPad itself, there is no button. */
  function panel(rawSteps, opts){
    const steps = usable(rawSteps);
    opts = opts || {};
    const key = opts.key ? "hub_steps_" + opts.key : "";
    let at = 0;
    if (key){
      try{ at = Math.min(steps.length - 1, Math.max(0, parseInt(localStorage.getItem(key), 10) || 0)); }catch(e){}
    }

    const panel = make("aside", "steps-panel");
    panel.setAttribute("aria-label", "Step by step");
    const head = make("div", "steps-head");
    const count = make("b", "steps-count");
    const top = make("div", "steps-top");
    top.appendChild(count);
    if (opts.qr){
      const qrBtn = make("button", "steps-qr-btn",
        '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">' +
        '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>' +
        '<path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg><span>iPad</span>');
      qrBtn.type = "button";
      qrBtn.title = "Show these steps on your iPad";
      qrBtn.addEventListener("click", () => showQr(opts.qr));
      top.appendChild(qrBtn);
    }
    head.appendChild(top);
    const dots = make("div", "steps-dots");
    head.appendChild(dots);
    panel.appendChild(head);

    const body = make("div", "steps-body");
    body.setAttribute("aria-live", "polite");
    panel.appendChild(body);

    const nav = make("div", "steps-nav");
    const back = make("button", "btn-ghost steps-back", "← Back");
    const next = make("button", "btn-primary steps-next", "Next step →");
    back.type = next.type = "button";
    nav.appendChild(back); nav.appendChild(next);
    panel.appendChild(nav);

    const dotBtns = steps.map((_, i) => {
      const d = make("button", "steps-dot");
      d.type = "button";
      d.title = "Step " + (i + 1);
      d.setAttribute("aria-label", "Go to step " + (i + 1));
      d.addEventListener("click", () => show(i));
      dots.appendChild(d);
      return d;
    });

    function show(i){
      at = Math.max(0, Math.min(steps.length - 1, i));
      if (key){ try{ localStorage.setItem(key, String(at)); }catch(e){} }
      const s = steps[at];
      count.textContent = "Step " + (at + 1) + " of " + steps.length;
      dotBtns.forEach((d, k) => {
        d.classList.toggle("on", k === at);
        d.classList.toggle("done", k < at);
      });
      body.innerHTML = "";
      body.appendChild(make("span", "steps-num", String(at + 1)));
      if (String(s.text || "").trim()) body.appendChild(make("p", "steps-text", tidy(s.text)));
      if (String(s.code || "").trim()){
        const box = make("div", "steps-codebox");
        const pre = make("pre", "steps-code");
        pre.textContent = s.code;
        /* Scratch blocks are dragged, not pasted, so a Scratch step shows
           its blocks written out with nothing to copy. */
        if (opts.kind !== "scratch"){
          const copy = make("button", "ide-small steps-copy", "Copy");
          copy.type = "button";
          copy.addEventListener("click", () => copyText(s.code, pre, copy));
          box.appendChild(copy);
        } else box.classList.add("steps-blocks");
        box.appendChild(pre);
        body.appendChild(box);
      }
      if (String(s.tip || "").trim()) body.appendChild(make("p", "steps-tip", tidy(s.tip)));
      back.disabled = at === 0;
      /* The last step has nowhere to go next, so the button gives way to a
         well done rather than sitting there greyed out. */
      const last = at === steps.length - 1;
      next.hidden = last;
      if (last) body.appendChild(make("p", "steps-done", "That is every step. Well done!"));
    }
    back.addEventListener("click", () => show(at - 1));
    next.addEventListener("click", () => {
      show(at + 1);
      /* On a phone the panel is above the editor: bring the new step back
         into view rather than leaving them reading the old one's tail. */
      if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    show(at);
    return panel;
  }

  window.hubSteps = { beside, panel, usable };
})();
