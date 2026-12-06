/* Shared display settings (background + font). Include on any page:
     <script src="settings.js"></script>  then  initSettings(buttonElement)
   Choices persist per device in localStorage under hub_prefs. */

/* This iPad's own key. Made once, kept for good, and sent with every sign-in
   so the server can recognise the student's own device: Forgot password on it
   needs no teacher. Nothing clears it, signing out included, because a key
   only counts once its owner has proved who they are on it. Safari deletes
   what a site stores after seven days of using Safari without visiting the
   site; each visit starts that count again, and a site added to the Home
   Screen is not subject to it. persist() asks for the strongest keeping the
   browser offers, which is all a page can do. */
window.hubDeviceKey = function(){
  let k = "";
  try{ k = localStorage.getItem("hub_device_key") || ""; }catch(e){ return ""; }
  if (!/^[0-9a-f]{64}$/.test(k)){
    try{
      const b = new Uint8Array(32); crypto.getRandomValues(b);
      k = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("hub_device_key", k);
    }catch(e){ return ""; }
  }
  try{ if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
  return k;
};

/* Safari and other browsers offer to save a password when a real form holding
   a username and a password is submitted. Ours sign in by fetch, so once a
   password has been accepted the form is submitted for real, into a hidden
   frame at about:blank: nothing leaves the device, and the browser sees a
   submitted form. POST so the password never sits in an address. */
window.hubOfferSave = function(form){
  try{
    let sink = document.getElementById("pwSink");
    if (!sink){
      sink = document.createElement("iframe");
      sink.name = sink.id = "pwSink"; sink.hidden = true; sink.tabIndex = -1;
      sink.setAttribute("aria-hidden", "true"); sink.title = "";
      document.body.appendChild(sink);
    }
    form.method = "post"; form.action = "about:blank"; form.target = "pwSink";
    HTMLFormElement.prototype.submit.call(form);
  }catch(e){}
};

(function(){
  const THEMES = [
    ["","Light","#EDEDED"], ["night","Dark","#2C2C33"]
  ];
  /* A colour laid over the whole page. Some readers find this makes text
     settle down — it is the same idea as a coloured reading ruler. */
  const TINTS = [
    ["","None",""], ["green","Green","#7BD389"], ["blue","Blue","#7FB2E5"],
    ["pink","Pink","#EA9AC0"], ["yellow","Yellow","#F2D479"],
    ["purple","Purple","#8B6FB5"], ["forest","Dark green","#4E8C63"]
  ];
  function prefs(){ try{ return JSON.parse(localStorage.getItem("hub_prefs") || "{}"); }catch(e){ return {}; } }

  /* Everything a browser can be left holding that is neither a display choice
     nor the child's own work.

     A teacher sign-in saved on a machine goes stale as soon as the key is
     changed or a second factor is switched on, and after that the server
     refuses any request carrying it instead of answering it as a student's.
     The home page still filled, because the lesson list is asked for with no
     sign-in at all, so a child saw their finished lesson and was told it could
     not be found the moment they opened it. On that one machine, and signing
     out, signing back in and refreshing all left it exactly where it was.

     Kept here, on the one script every page loads, because signing out and the
     help pop-up on the sign-in page both want the same list, and a list that
     lives in two places grows apart. Saved work is deliberately not on it. */
  window.hubClearStrays = function(){
    const strays = [];
    try{
      for (let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if (!k) continue;
        /* hub_tdevice is deliberately not on this list. It is not a sign-in
           and is never sent with a request: it is only the note that this
           browser has answered a code, good for sixty days. Clearing it here
           fixed nothing, and every child signing out on a teacher's machine
           took those sixty days with them, so the code was wanted again the
           next time the console was opened. */
        /* hub_keep is the console's few-hour copy of a teacher session,
           written by teacher.js. Its cookie can stay: the tag on its own is
           a random number that opens nothing. */
        if (k === "hub_tkey" || k === "hub_keep" || k === "hub_inspect" ||
            k === "hub_inspect_next" || k === "hub_sandbox_inspect" ||
            k === "hub_preview" || k.indexOf("hub_rel_") === 0) strays.push(k);
      }
      strays.forEach(k => localStorage.removeItem(k));
    }catch(e){}
    try{ sessionStorage.removeItem("hub_ttoken"); }catch(e){}
    return strays.length;
  };
  function overlay(){
    /* Loaded from <head> on most pages, so the first call happens before
       <body> exists. Nothing to attach to yet; apply() runs again on
       DOMContentLoaded and the overlay lands then. */
    if (!document.body) return null;
    let o = document.getElementById("hubTint");
    if (!o){
      o = document.createElement("div");
      o.id = "hubTint";
      o.setAttribute("aria-hidden","true");
      document.body.appendChild(o);
    }
    return o;
  }
  function applyTint(p){
    const o = overlay();
    if (!o) return;
    const colour = p.tintColour || "";
    if (!colour){ o.style.display = "none"; return; }
    o.style.display = "block";
    o.style.background = colour;
    o.style.opacity = String((p.tintAmt === undefined ? 25 : p.tintAmt) / 100);
  }
  function apply(p){
    /* The New look is the site's design now, with no switch to turn it off:
       look.css, every rule of it behind this one attribute. Anyone who had
       chosen the old design is given the new one, and the old "classic" in
       their hub_prefs is never read again. */
    document.documentElement.dataset.look = "new";
    if (p.bg) document.documentElement.dataset.bg = p.bg; else delete document.documentElement.dataset.bg;
    /* One reading font now, Lexend, behind one switch. Anyone who had picked
       Atkinson Hyperlegible when there were three to choose from wanted the
       easier font, so they keep having one. */
    if (p.font === "atkinson"){
      p.font = "lexend";
      try{ localStorage.setItem("hub_prefs", JSON.stringify(p)); }catch(e){}
    }
    if (p.font) document.documentElement.dataset.font = p.font; else delete document.documentElement.dataset.font;
    /* There was a Reduce animation switch here. It went in 18.9.5, so one
       left on in hub_prefs is let go rather than stuck with no way back. */
    delete document.documentElement.dataset.motion;
    applyTint(p);
    /* editors on the page follow along */
    try{ window.dispatchEvent(new Event("hubprefs")); }catch(e){}
  }
  function build(){
    const onConsole = /admin\.html|author\.html|work\.html/.test(location.pathname);
    const noServer = !!(window.HUB && window.HUB.OFFLINE);
    /* A teacher looking at a lesson, previewing one or reading a hand-in is
       on the same page a student uses, so the page alone does not say whose
       settings these are. The address does: all four of these only ever
       belong to a teacher. */
    const spectating = /[?&](view|pdf|preview|builder)=/.test(location.search);
    const mine = noServer && !onConsole && !spectating;
    const back = document.createElement("div");
    back.className = "modal-back no-print"; back.id = "setModal"; back.hidden = true;
    back.innerHTML =
      /* The middle has to be its own scrolling box. .modal is a flex column
         with overflow:hidden, so without one the groups below are simply cut
         off on a short screen with no way to reach them. Every other pop-up
         gets this from scrollBody(); this one is built by hand. */
      '<div class="modal" role="dialog" aria-modal="true">' +
      '<h2 style="margin-top:0">Settings</h2>' +
      '<div class="modal-scroll">' +
      /* Without a server the name typed at the start of a lesson is the only
         thing that says whose work this is, so there has to be somewhere to
         put it right when it is spelled wrong. */
      (mine
        ? '<div class="set-group"><span class="set-label">Your name</span>' +
          '<div class="field"><input type="text" id="setName" autocomplete="off" spellcheck="false"></div></div>'
        : "") +
      '<div class="set-group"><span class="set-label">Theme</span><div class="swatches" id="setSw">' +
      THEMES.map(b => '<button class="swatch swatch-wide" data-bg="' + b[0] + '" style="background:' + b[2] + '">' + b[1] + '</button>').join("") +
      '</div></div>' +
      '<div class="set-group"><span class="set-label">Colour overlay</span>' +
      '<div class="swatches" id="setTint">' +
      TINTS.map(t => '<button class="swatch" data-tint="' + t[0] + '"' +
        (t[2] ? ' style="background:' + t[2] + '"' : ' data-none="1"') + ' title="' + t[1] + '">' +
        (t[2] ? '' : '\u2715') + '</button>').join("") +
      '</div>' +
      '<div class="tintrow" id="tintStrength" hidden>' +
      '<label for="tintAmt">Strength</label>' +
      '<input type="range" id="tintAmt" min="5" max="60" step="5">' +
      '<span id="tintAmtOut"></span></div></div>' +
      '<div class="set-group"><span class="set-label">Font</span>' +
      '<button class="btn-ghost set-look" type="button" id="setDys" role="switch" style="font-family:\'Lexend\',sans-serif; display:block; margin:0"></button></div>' +
      /* The one layout choice left from trying the new console out: the
         side menu, or the console the way it was. Only on the teacher's
         pages, and only once ui.js is there. */
      (onConsole && window.hubUI
        ? '<div class="set-group"><span class="set-label">Console layout</span>' +
          '<button class="btn-ghost" type="button" id="setOldView" style="width:100%"></button>' +
          /* A trial, per device and off unless turned on, so one teacher can
             try Manage as a page without it changing for anyone else. */
          '<button class="btn-ghost set-look" type="button" id="setManagePage" role="switch" style="display:block; width:100%; margin:8px 0 0"></button></div>'
        : "") +
      '<div class="set-group" id="pwGroup" hidden><span class="set-label">Your password</span>' +
      '<button class="btn-ghost" type="button" id="pwOpen">Change my password</button></div>' +
      '</div>' +
      '<button class="btn-primary modal-cta" id="setDone">Done</button></div>';
    document.body.appendChild(back);
    /* Changing a password is its own pop-up, opened from Settings, so the
       boxes are not sitting open among the colours. */
    const pwBack = document.createElement("div");
    pwBack.className = "modal-back no-print"; pwBack.id = "setPwModal"; pwBack.hidden = true;
    pwBack.innerHTML =
      '<form class="modal" role="dialog" aria-modal="true" id="pwForm" autocomplete="on" novalidate>' +
      '<h2 style="margin-top:0">Change my password</h2>' +
      '<div class="modal-scroll">' +
      '<div class="field"><label for="pwUser">Username</label><input type="text" id="pwUser" name="username" autocomplete="username" readonly></div>' +
      '<div class="field"><label for="pwNew">New password (12\u201325 characters)</label><input type="password" id="pwNew" name="new-password" autocomplete="new-password"></div>' +
      '<div class="field"><label for="pwNew2">Type it again</label><input type="password" id="pwNew2" autocomplete="new-password"></div>' +
      '<p class="subnote">You may be offered to update your saved password: press Update or Save Password.</p>' +
      '<p class="hint" id="pwMsg"></p></div>' +
      '<button class="btn-primary modal-cta" id="pwGo" type="submit">Change password</button>' +
      '<button class="btn-ghost modal-stay" id="pwCancel" type="button">Cancel</button></form>';
    document.body.appendChild(pwBack);
    function paint(){
      const p = prefs();
      back.querySelectorAll(".swatch[data-bg]").forEach(b => b.classList.toggle("on", (p.bg || "") === b.dataset.bg));
      back.querySelectorAll(".swatch[data-tint]").forEach(b => b.classList.toggle("on", (p.tint || "") === b.dataset.tint));
      const on = !!p.tintColour;
      const row = back.querySelector("#tintStrength");
      if (row) row.hidden = !on;
      const amt2 = back.querySelector("#tintAmt"), out = back.querySelector("#tintAmtOut");
      if (amt2){ amt2.value = String(p.tintAmt === undefined ? 25 : p.tintAmt); }
      if (out) out.textContent = (p.tintAmt === undefined ? 25 : p.tintAmt) + "%";
      const dy = back.querySelector("#setDys");
      if (dy){
        const dysNow = p.font === "lexend";
        dy.textContent = "Dyslexia friendly font: " + (dysNow ? "on" : "off");
        dy.setAttribute("aria-checked", dysNow ? "true" : "false");
        dy.classList.toggle("on", dysNow);
      }
      const ov = back.querySelector("#setOldView");
      if (ov) ov.textContent = window.hubUI.oldView() ? "Switch to new view" : "Switch to old view";
      const mp = back.querySelector("#setManagePage");
      if (mp){
        const mpOn = !!(p.ui && p.ui.managePage);
        mp.textContent = "Manage lesson as a page (trial): " + (mpOn ? "on" : "off");
        mp.setAttribute("aria-checked", mpOn ? "true" : "false");
        mp.classList.toggle("on", mpOn);
      }
      /* the lesson page may have changed it since this was last opened */
      const nb = back.querySelector("#setName");
      if (nb && document.activeElement !== nb) nb.value = localStorage.getItem("hub_name") || "";
    }
    back.querySelectorAll(".swatch[data-bg]").forEach(b => b.addEventListener("click", () => {
      const p = prefs(); p.bg = b.dataset.bg; save(p); paint();
    }));
    back.querySelectorAll(".swatch[data-tint]").forEach(b => b.addEventListener("click", () => {
      const p = prefs();
      const tint = b.dataset.tint;
      p.tint = tint;
      p.tintColour = tint ? (TINTS.find(t => t[0] === tint) || ["","",""])[2] : "";
      if (p.tintAmt === undefined) p.tintAmt = 25;
      save(p); paint();
    }));
    const ovBtn = back.querySelector("#setOldView");
    if (ovBtn) ovBtn.addEventListener("click", () => {
      window.hubUI.setOldView(!window.hubUI.oldView());
      paint();
    });
    const mpBtn = back.querySelector("#setManagePage");
    if (mpBtn) mpBtn.addEventListener("click", () => {
      const p = prefs(); p.ui = p.ui || {};
      p.ui.managePage = !p.ui.managePage;
      save(p); paint();
    });
    const amt = back.querySelector("#tintAmt");
    if (amt) amt.addEventListener("input", () => {
      const p = prefs(); p.tintAmt = parseInt(amt.value, 10) || 25; save(p); paint();
    });
    function save(p){ localStorage.setItem("hub_prefs", JSON.stringify(p)); apply(p); }
    const dysBtn = back.querySelector("#setDys");
    if (dysBtn) dysBtn.addEventListener("click", () => {
      const p = prefs(); p.font = p.font === "lexend" ? "" : "lexend"; save(p); paint();
    });
    /* Saved as they type. Only the name changes: the work already on this
       machine is theirs, so correcting a spelling must not throw it away.
       A different child is caught when the lesson opens, not here. */
    const nameBox = back.querySelector("#setName");
    if (nameBox){
      nameBox.value = localStorage.getItem("hub_name") || "";
      nameBox.addEventListener("input", () => {
        const v = nameBox.value.trim();
        if (v) localStorage.setItem("hub_name", v);
      });
    }
    const API = (window.HUB && window.HUB.API) || "";
    const grp = back.querySelector("#pwGroup");
    // only students have a password to change here
    const isStudent = !!localStorage.getItem("hub_token");
    /* A teacher is whoever has a teacher sign-in, session or key. Looking only
       for the key stopped recognising them the moment two-factor sign-in was
       switched on and the key stopped being kept. */
    const isTeacher = !!(window.teacherAuth ? window.teacherAuth.have()
                          : localStorage.getItem("hub_tkey"));
    if (isStudent && API && !onConsole && !isTeacher && !noServer) grp.hidden = false;
    if (window.settingsExtra){
      const extra = document.createElement("button");
      extra.className = "btn-ghost";
      extra.style.width = "100%";
      extra.style.marginTop = "10px";
      extra.style.marginBottom = "10px";
      extra.textContent = window.settingsExtra.label;
      extra.addEventListener("click", () => { back.hidden = true; window.settingsExtra.run(); });
      const done = back.querySelector("#setDone");
      if (done && done.parentNode) done.parentNode.insertBefore(extra, done);
    }
    /* A page can add a group of settings of its own, drawn by the page, at
       the end of the list: Mark work keeps how a Strength and Target are
       written here. */
    if (typeof window.settingsSection === "function"){
      try{ window.settingsSection(back.querySelector(".modal-scroll")); }catch(e){}
    }
    const closePw = () => { pwBack.hidden = true; back.hidden = false; };
    back.querySelector("#pwOpen").addEventListener("click", () => {
      pwBack.querySelector("#pwNew").value = pwBack.querySelector("#pwNew2").value = "";
      pwBack.querySelector("#pwMsg").textContent = "";
      pwBack.querySelector("#pwUser").value = localStorage.getItem("hub_user") || "";
      back.hidden = true; pwBack.hidden = false;
      pwBack.querySelector("#pwNew").focus();
    });
    pwBack.querySelector("#pwCancel").addEventListener("click", closePw);
    pwBack.addEventListener("mousedown", (e) => { if (e.target === pwBack) closePw(); });
    /* Enter and the button both arrive here as a submit. The real submission
       happens only through hubOfferSave, once the server has said yes. */
    pwBack.querySelector("#pwForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = pwBack.querySelector("#pwMsg");
      const next = pwBack.querySelector("#pwNew").value, again = pwBack.querySelector("#pwNew2").value;
      if (next.length < 12 || next.length > 25){ msg.textContent = "Your password must be 12 to 25 characters."; return; }
      if (next !== again){ msg.textContent = "The two new passwords don't match."; return; }
      const busy = window.hubMotion ? window.hubMotion.busy(pwBack.querySelector("#pwGo"), "Saving") : null;
      msg.textContent = "";
      try{
        const r = await fetch(API + "/api/login", { method:"POST",
          headers:{ "Content-Type":"application/json", Authorization: "Bearer " + localStorage.getItem("hub_token") },
          body: JSON.stringify({ action:"set-password", newPassword: next, deviceKey: window.hubDeviceKey() }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Could not change it.");
        window.hubOfferSave(pwBack.querySelector("#pwForm"));
        /* Changing it signs out every other browser, and hands this one the
           sign-in that still works. A lesson open here holds its own copy,
           so it is told. */
        if (d.token){
          localStorage.setItem("hub_token", d.token);
          try{ window.dispatchEvent(new CustomEvent("hub-signin", { detail: d.token })); }catch(e){}
        }
        if (busy) await busy.done("Changed");
        msg.textContent = "Password changed \u2713";
        pwBack.querySelector("#pwNew").value = pwBack.querySelector("#pwNew2").value = "";
        setTimeout(closePw, 1200);
      }catch(e){ if (busy) busy.fail(); msg.textContent = e.message; }
    });
    back.querySelector("#setDone").addEventListener("click", () => { back.hidden = true; });
    back.addEventListener("mousedown", (e) => { if (e.target === back) back.hidden = true; });
    return { back, paint };
  }
  let ui = null;
  /* A page can add its own item to the settings pop-up — the console uses
     this for changing which teacher is signed in. */
  window.settingsExtra = null;
  window.initSettings = function(btn){
    if (!btn) return;
    btn.addEventListener("click", () => {
      if (!ui) ui = build();
      ui.paint(); ui.back.hidden = false;
    });
  };
  apply(prefs());
  /* The <head> run above sets the theme and font on <html> straight away, but
     the tint overlay needs <body>. Run once more when the document is ready so
     a saved tint shows on load without every page having to defer the script. */
  if (document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", () => apply(prefs()), { once:true });
  }
})();
