/* =====================================================================
   revision.js: the Revision task.

     { type:"revise", title, task, kinds:["cards","mindmap","poster","quiz","photo"],
       target, branches, words:["bit", ...] }
     Saved as { kind, cards:[{f,b,i,c,p}], quiz:[{q,a,i,c,p}], map:{nodes}, poster:{img},
                pwords, photos:[data url], binned, look:{c,p} }
     `c` and `p` are a card's own colour and pattern. `look` is what the whole
     set had before each card had its own (18.9.3): still read, for the cards
     that say nothing of their own, and no longer offered.

   Home learning near the end of a unit: make something to revise from,
   here or on paper. Each kind keeps its own part of the value, so changing
   their mind from flashcards to a quiz and back loses nothing, and only
   `kind` says which one is handed in.

   There are two halves, and a student never sees both at once:
     window.rRevise     making it, in the lesson
     reviseKit.page()   testing themselves with it, on a page of its own
                        that the summary opens once it is finished
   Testing used to be a pop-up beside the cards as they were written, which
   is testing what was typed half a minute ago.

   Everything made here is words, a few KB. A picture on a card is the NAME
   of one of the drawings in tasks-extra.js (drawKit.STAMPS), and one nobody
   picked is worked out from the words each time and not saved at all. The
   exception is a photo of paper work, which is why there are at most two
   and why each is squeezed harder than a screenshot (see squeezePhoto). They
   stay in the work: a teacher could once clear them away to a recycle bin
   (`binned` is when), and 19.5 took that out.

   Loaded by work.html as well, for At a glance, which uses the counting,
   the fanned cards as a small preview, and page() in a pop-up for a
   teacher to try one out. The pictures need tasks-extra.js and
   iconpack.js, which At a glance fetches when it opens.
   ===================================================================== */
(function(){
  "use strict";
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  const button = (cls, text, fn) => {
    const b = make("button", cls, text);
    b.type = "button";
    if (fn) b.addEventListener("click", fn);
    return b;
  };
  /* Web Animations, not CSS, for the reason at the top of motion.js: the
     school's computers all ask for reduced motion and style.css obeys.
     Settings > Reduce animation is the switch that turns these off. */
  const still = () => !!(window.hubMotion && window.hubMotion.off());
  const OUT = "cubic-bezier(.16, 1, .3, 1)";
  function anim(el, frames, ms, more){
    if (!el || !el.animate || still()) return null;
    try{ return el.animate(frames, Object.assign({ duration: ms, easing: OUT }, more || {})); }catch(e){ return null; }
  }
  const wait = (ms) => new Promise(go => setTimeout(go, still() ? 0 : ms));
  /* Paper thrown out from the middle of something, and gone. */
  function burst(from, many){
    if (!from || still() || !from.animate) return;
    const r = from.getBoundingClientRect();
    if (!r.width) return;
    for (let i = 0; i < (many || 18); i++){
      const bit = make("i", "rv-bit");
      bit.style.left = (r.left + r.width / 2) + "px";
      bit.style.top = (r.top + r.height / 2) + "px";
      bit.style.background = HUES[i % HUES.length];
      document.body.appendChild(bit);
      const a = Math.random() * Math.PI * 2, far = 50 + Math.random() * 110;
      const dx = Math.cos(a) * far, dy = Math.sin(a) * far - 30;
      const ms = 600 + Math.random() * 400;
      anim(bit, [{ transform: "translate(0,0) rotate(0deg)", opacity: 1 },
                 { transform: "translate(" + dx + "px," + dy + "px) rotate(200deg)", opacity: 1, offset: .6 },
                 { transform: "translate(" + dx + "px," + (dy + 70) + "px) rotate(340deg)", opacity: 0 }], ms, { easing: "ease-out" });
      setTimeout(() => bit.remove(), ms);
    }
  }

  const KINDS = {
    cards:   { name: "Flashcards",     say: "A question or word on the front, the answer on the back",  one: "card",     many: "cards" },
    mindmap: { name: "Mind map",       say: "The big idea in the middle, with branches",                one: "branch",   many: "branches" },
    poster:  { name: "Poster",         say: "One page with the key facts on it",                        one: "", many: "" },
    quiz:    { name: "Quiz",           say: "Questions to answer later without looking",                one: "question", many: "questions" },
    photo:   { name: "I did it on paper", say: "Take a photo of it and hand that in",                   one: "photo", many: "photos" }
  };
  const ORDER = ["cards", "mindmap", "poster", "quiz", "photo"];
  const MOST = 60;               // cards or questions
  const WORDS = 300;             // characters on one side of a card
  const LONG = 140;              // a back longer than this is hard to learn
  const PHOTO_MOST = 2;

  /* --- pictures --- */
  const HUES = ["#2F6BAE","#2E7D5B","#DC8A3E","#8C5BC4","#D35D8A","#1F8A8A","#C0392B","#B8930A"];
  const PATTERNS = [["plain","Plain"],["dots","Dots"],["lines","Stripes"],["grid","Squares"]];
  /* the little paint palette on each card's colour button */
  const PALETTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.6-2.1-.5-1.3.4-2.4 1.7-2.4H18a3 3 0 0 0 3-3c0-5-4-10.5-9-10.5z" fill="currentColor"/>' +
    '<circle cx="7.5" cy="11" r="1.6" fill="#fff"/><circle cx="10.5" cy="7" r="1.6" fill="#fff"/><circle cx="15.5" cy="7.5" r="1.6" fill="#fff"/></svg>';
  const KIND_HUE = { cards: HUES[0], mindmap: HUES[1], poster: HUES[2], quiz: HUES[3], photo: HUES[5] };
  const stamps = () => (window.drawKit && window.drawKit.STAMPS) || [];
  const stampOf = (name) => stamps().find(s => s.name === name) || null;
  const pack = () => window.iconPack || null;
  const known = (name) => !!stampOf(name) || !!(pack() && pack().has(name));
  function iconSvg(name, size, hue){
    if (/^ip:/.test(name || "")) return pack() ? pack().svg(name, size, hue) : "";
    const def = stampOf(name);
    if (!def) return "";
    const INK = "#1D1D1B";
    return '<svg class="rv-icon" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      def.parts.map(p => p[0] === "eye"
        ? '<path d="' + p[1] + '" fill="' + INK + '"/>'
        : '<path d="' + p[1] + '" fill="' + (p[0] || "none") + '" stroke="' + (p[3] || INK) + '" stroke-width="' +
          ((p[2] || 2.5) * 1.3) + '" stroke-linejoin="round" stroke-linecap="round"/>').join("") + '</svg>';
  }
  /* The picture that goes with some words, or "". Looked for in this order,
     so the particular comes before the general: "public key" is a key before
     anything else in the sentence is a person. */
  /* Computing first: these cards are written in computing lessons, so a word
     that means one thing there and another everywhere else (a key, a bus, a
     cell, a mouse) is read the computing way. A key is a key on a keyboard
     unless the card is about encryption or passwords. */
  const GUESSES = [
    [/\bprimary key|\bforeign key/, "database"],
    [/\bkey ?press|\bpress(es|ed|ing)? (a |the |any |one |two |each )?keys?\b|\b(shift|enter|return|space ?bar|space|ctrl|control|alt|tab|delete|backspace|escape|esc|caps lock|function|arrow|letter|number) keys?\b|\bkeys? (on|of) (a |the )?keyboard|\bhot ?keys?\b|\bshortcut|\bspace ?bar\b|\bkeycap|\bkeyboard keys?\b|\bkeystroke|\bkeylogg/, "keycap"],
    [/\bencrypt|\bdecrypt|\bcipher|\bcaesar|\b(public|private|secret|encryption|decryption) keys?\b/, "keys"],
    [/\bphish|\bscam|\bsmish|\bblagg/, "hook"],
    [/\bvirus|\bmalware|\bworm|\btrojan|\bransom|\bspyware|\bbugs?\b|\bdebug|\bhack/, "bug"],
    [/\bpassword|\bpadlock|\bauthenti|\bbiometric|\bprivate\b/, "padlock"],
    [/\bkeys?\b/, "keycap"],
    [/\bfirewall|\bsecur|\bprotect|\bantivirus|\banti-malware|\bsafe/, "shield"],
    [/\blaw|\bact\b|\bcopyright|\blegal|\bethic|\bgdpr|\blicen[cs]e/, "law"],
    [/\bbinary|\bbits?\b|\bbytes?\b|\bnibble|\bbase 2\b|\b[01]{4,8}\b/, "binary"],
    [/\bmemory stick|\bpen ?drive|\bflash drive|\busb (stick|drive)/, "ip:usb-memory-stick"],
    [/\bkilobyte|\bmegabyte|\bgigabyte|\bterabyte|\bstorage|\bdatabase|\bhard (disk|drive)|\bssd\b|\brom\b|\bsecondary/, "database"],
    [/\bcpu\b|\bprocessor|\bram\b|\bmemory|\bregister|\balu\b|\bcache|\bfetch|\bhardware|\bcore\b|\bclock/, "cpu"],
    [/\bpixel|\bresolution|\bbitmap|\bcolou?r depth|\bsprite/, "pixelart"],
    [/\bimage|\bphoto|\bpicture|\bgraphic|\bvector/, "photo"],
    [/\bsound|\baudio|\bsample|\bmusic|\bfrequency/, "sound"],
    [/\bascii|\bunicode|\bcharacter|\bstrings?\b|\btext\b|\bfont/, "letters"],
    [/\binteger|\bfloat|\bnumber|\breal\b|\bboolean|\badd(ition)?\b|\bsum\b|\bcalculat|\bhexadecimal|\bhex\b|\bdenary/, "sums"],
    [/\bloop|\biterat|\brepeat|\bwhile\b|\bfor loop/, "loop"],
    [/\balgorithm|\bflow ?chart|\bsequence|\bselection|\bdecompos|\babstraction|\bif statement|\belse\b|\belif\b|\bsort/, "flow"],
    [/\bcode|\bpython|\bprogram|\bvariable|\bfunction|\bhtml|\bcss|\bscratch|\bsyntax|\bsoftware|\blogic error/, "codewin"],
    [/\bwi-?fi|\bwireless|\bbluetooth|\brouter/, "wifi"],
    [/\bserver|\bhost|\bcloud|\bclient/, "server"],
    [/\bnetwork|\blan\b|\bwan\b|\btopolog|\bpacket|\bswitch|\bhub\b|\bprotocol|\btcp\b/, "network"],
    [/\binternet|\bworld wide web|\bwww\b|\bwebsite|\bweb\b|\bbrowser|\bdns\b|\burl\b|\bhttps?\b|\bonline/, "globe"],
    [/\bsearch|\bfind\b|\blook up/, "lens"],
    [/\be-?mail|\bmessage|\bspam/, "mail"],
    [/\bfolder|\bfiles?\b|\bdirectory/, "folder"],
    [/\bkeyboard|\binput\b|\btyp(e|ing)\b/, "keyboard"],
    [/\bmouse|\bclick|\btrackpad|\btouchpad/, "mouse"],
    [/\blaptop|\bcomputer|\bmonitor|\bdesktop|\boutput\b|\bscreen/, "laptop"],
    [/\bphone|\bmobile|\btablet|\bapps?\b/, "phone"],
    [/\brobot|\bai\b|\bartificial|\bmachine learning/, "robot"],
    [/\bsetting|\boperating system|\butility|\bsystem|\bwindows\b|\blinux|\bmac ?os\b|\bandroid|\bios\b|\bboot(s|ing|ed)?\b/, "gear"],
    [/\bpeople|\busers?\b|\bsocial|\bfriend|\bcyberbull|\bstranger|\bperson/, "people"],
    [/\bimportant|\bremember|\bfast|\bspeed|\bpower|\belectric/, "spark"],
    [/\bidea\b|\bthink/, "bulb"]
  ];
  function guess(words){
    const t = String(words || "").toLowerCase();
    if (t.trim().length < 2) return "";
    const hit = GUESSES.find(g => g[0].test(t));
    if (hit) return hit[1];
    return pack() ? pack().guess(t) : "";
  }
  /* How long after the last key a picture is chosen. Chosen as they typed, it
     changed its mind at every word, and a card flickered through four. */
  const CHOOSE_MS = 2000;
  /* The icon a card shows: what they picked, nothing if they took it off,
     or one to go with the front, and failing that the back. */
  function cardIcon(x, a, z){
    if (x.i === "none") return "";
    if (x.i && known(x.i)) return x.i;
    /* one they picked, from a pack that has not arrived: wait for it rather
       than show them something else in its place */
    if (x.i) return "";
    return guess(x[a]) || guess(x[z]) || "";
  }
  /* The tabs along the bottom of the picker, like the ones under a phone's
     emoji keyboard. Each is a drawing from the pack, drawn as a plain
     outline. "mine" is what goes with the words on the card, and is only
     there when something does; "other" is always last. */
  const SHELVES = [
    ["mine",      "Goes with your card",     "ip:magic-wand"],
    ["computing", "Computing",               "ip:computer"],
    ["symbols",   "Buttons and symbols",     "ip:circles-and-triangles"],
    ["people",    "People and faces",        "ip:smiling-face"],
    ["nature",    "Animals and nature",      "ip:leaf"],
    ["food",      "Food and drink",          "ip:apple-one"],
    ["play",      "Sport, games and music",  "ip:soccer"],
    ["places",    "Places and travel",       "ip:airplane"],
    ["things",    "Things",                  "ip:gift"],
    ["other",     "Other",                   "ip:more-three"]
  ];
  /* The pack's own headings, folded into those. Communicate is messages and
     chat, which in a computing lesson is computing. */
  const SHELF_OF_CAT = {
    Hardware: "computing", Connect: "computing", Datas: "computing", Safe: "computing", Charts: "computing", Communicate: "computing",
    Edit: "symbols", Base: "symbols", Operate: "symbols", Arrows: "symbols", Graphics: "symbols", Character: "symbols", Abstract: "symbols",
    Emoji: "people", Peoples: "people", Hands: "people", Baby: "people",
    Animals: "nature", Weather: "nature", Energy: "nature",
    Foods: "food", Sports: "play", Game: "play", Music: "play",
    Travel: "places", Build: "places", Industry: "places",
    Office: "things", Clothes: "things", Life: "things", Health: "things", Money: "things", Time: "things", Measurement: "things"
  };
  /* Where the pack's heading is wrong for a classroom: its car is filed under
     Hardware, and its Others heading is a drawer of everything. What is
     left in Others after this is what goes in Other. */
  function shelfOf(name){
    const st = stampOf(name);
    if (st){
      if (st.group === "Computing" || name === "robot") return "computing";
      if (/^(boy|girl|adult|people|speech)$/.test(name)) return "people";
      if (/^(cat|dog|tree|sun|cloud)$/.test(name)) return "nature";
      if (/^(house|car)$/.test(name)) return "places";
      if (name === "ball") return "play";
      if (name === "star") return "symbols";
      return "things";
    }
    const bare = name.replace(/^ip:/, ""), cat = pack() ? pack().catOf(name) : "";
    if (/^(car|bus|train|truck|bike|bicycle|motorcycle|ship|boat|plane|taxi|tractor|scooter)(-|$)/.test(bare)) return "places";
    if (cat === "Others"){
      if (/wifi|bluetooth|signal|terminal|browser|code|cast|screen|share|voice|radar|broadcast|socket|dashboard/.test(bare)) return "computing";
      if (/crown|diamond|medal|vip|certificate|gavel|pencil|glasses|lamp|seat|toolkit|express|folder|card|read-book/.test(bare)) return "things";
      if (/snowman|sleaves/.test(bare)) return "nature";
      if (/fireworks/.test(bare)) return "play";
      return "other";
    }
    return SHELF_OF_CAT[cat] || "other";
  }
  /* Every picture on its shelf, worked out once the pack is here. Stickers
     first, then the pack's in the order of its own headings so that things
     alike sit together; Other is in name order, which puts signal beside
     signal-one. */
  let shelved = null;
  function shelves(){
    if (shelved && shelved.ready === !!(pack() && pack().ready())) return shelved;
    const out = { ready: !!(pack() && pack().ready()) };
    SHELVES.forEach(([id]) => { out[id] = []; });
    stamps().forEach(st => out[shelfOf(st.name)].push(st.name));
    if (out.ready){
      const P = pack(), order = new Map();
      P.all().forEach(n => { const c = P.catOf(n); if (!order.has(c)) order.set(c, order.size); });
      const byCat = (m, n) => (order.get(P.catOf(m)) - order.get(P.catOf(n))) || (m < n ? -1 : 1);
      const fromPack = {};
      P.all().forEach(n => { const s = shelfOf(n); (fromPack[s] = fromPack[s] || []).push(n); });
      Object.keys(fromPack).forEach(s => out[s].push(...fromPack[s].sort(s === "other" ? undefined : byCat)));
    }
    return (shelved = out);
  }
  /* The tab drawings as outlines in the text colour, the way a phone's
     keyboard draws them, rather than in the pictures' own colours. */
  const outline = (svg) => svg.replace(/stroke="#(000|1D1D1B|fff|FFFFFF)"/gi, 'stroke="currentColor"')
    /* white was a detail drawn on the coloured part, so with that part
       hollow it is drawn in the line colour instead: the dots in "more" */
    .replace(/fill="#[0-9A-Fa-f]{3,6}"/g, m => /#(000|1D1D1B|fff|FFFFFF)"/i.test(m) ? 'fill="currentColor"' : 'fill="none"');
  /* A picture with a line through it. */
  const NO_PICTURE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M6.5 16l3.5-3.5 2.5 2.5 2-2 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="M4 3.5l16 17" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* All the pictures there are, under whatever was pressed. One at a time.
     `o.words` is what is on the card, for what to offer first; `o.hue` the
     colour they come in; `o.always` leaves out No picture, for a poster,
     where nothing is an option already.
     There is no Choose for me: a card with nothing picked chooses for itself,
     so picking any picture is how a student takes over. No picture, once on,
     is pressed again to hand the choosing back. */
  let openPicker = null;
  const FIRST = 90;             // as many as are drawn before scrolling asks for more
  function pickIcon(anchor, now, chosen, o){
    o = o || {};
    if (openPicker){ const same = openPicker.anchor === anchor; openPicker.close(); if (same) return; }
    const box = make("div", "rv-picker no-print");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Pick a picture");
    const find = make("input", "rv-picker-find");
    find.type = "search"; find.placeholder = "Search for a picture"; find.autocomplete = "off"; find.spellcheck = false;
    find.setAttribute("aria-label", "Search for a picture");
    find.setAttribute("enterkeyhint", "search");
    const row = make("div", "rv-picker-row");
    if (!o.always){
      const off = now === "none";
      const none = button("rv-picker-none" + (off ? " on" : ""), "", () => done(off ? "" : "none"));
      none.innerHTML = NO_PICTURE;
      none.title = off ? "Show a picture again" : "No picture";
      none.setAttribute("aria-label", none.title);
      none.setAttribute("aria-pressed", String(off));
      row.appendChild(none);
    }
    row.appendChild(find);
    box.appendChild(row);
    const said = make("p", "rv-picker-said");
    said.setAttribute("role", "status");
    box.appendChild(said);
    const grid = make("div", "rv-picker-grid");
    box.appendChild(grid);
    const bar = make("div", "rv-picker-shelves");
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Kinds of picture");
    box.appendChild(bar);
    document.body.appendChild(box);
    /* the suggestions for this card, and which tab is showing */
    let mine = [], shelf = "";
    function suggest(){
      const P = pack();
      mine = P && o.words ? P.search(o.words, 18) : [];
      if (!shelf || (shelf === "mine" && !mine.length)) shelf = mine.length ? "mine" : "computing";
    }
    function paintBar(){
      bar.innerHTML = "";
      const q = find.value.trim();
      SHELVES.forEach(([id, name, icon]) => {
        if (id === "mine" && !mine.length) return;
        const on = !q && id === shelf;
        const b = button("rv-shelf" + (on ? " on" : ""), "", () => {
          find.value = ""; shelf = id; fill();
        });
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(on));
        b.title = name; b.setAttribute("aria-label", name);
        b.innerHTML = pack() && pack().ready() ? outline(pack().svg(icon, 22)) : "";
        bar.appendChild(b);
      });
    }
    const labelOf = (name) => { const st = stampOf(name); return st ? st.label : pack() ? pack().label(name) : name; };
    let list = [], drawn = 0;
    function more(){
      list.slice(drawn, drawn + FIRST).forEach(name => {
        const b = button("rv-picker-one" + (now === name ? " on" : ""), "", () => done(name));
        b.innerHTML = iconSvg(name, 34, o.hue);
        b.title = labelOf(name); b.setAttribute("aria-label", b.title);
        grid.appendChild(b);
      });
      drawn = Math.min(list.length, drawn + FIRST);
    }
    /* Searching looks through everything, whichever tab was open; pressing
       a tab clears the search. */
    function fill(){
      const q = find.value.trim();
      const P = pack();
      if (q){
        list = P ? P.search(q, 300) : stamps().filter(st => st.label.toLowerCase().indexOf(q.toLowerCase()) >= 0).map(st => st.name);
        said.textContent = list.length ? list.length + (list.length === 1 ? " picture" : " pictures") + " for " + q
          : P && !P.ready() ? "Getting the pictures…" : "Nothing found for " + q + ". Try another word.";
      } else {
        list = shelf === "mine" ? mine : shelves()[shelf] || [];
        const named = SHELVES.find(s => s[0] === shelf);
        said.textContent = named ? named[1] : "";
      }
      grid.innerHTML = ""; drawn = 0; grid.scrollTop = 0;
      more();
      paintBar();
    }
    let findTimer = 0;
    find.addEventListener("input", () => { clearTimeout(findTimer); findTimer = setTimeout(fill, 140); });
    find.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      clearTimeout(findTimer); fill();
      if (find.value.trim() && list.length) done(list[0]);
    });
    /* An iPad's keyboard covers the bottom of the screen, and the list with it. */
    find.addEventListener("focus", () => { if (window.matchMedia("(pointer:coarse)").matches) box.style.top = "8px"; });
    grid.addEventListener("scroll", () => { if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 120 && drawn < list.length) more(); });
    suggest();
    fill();
    if (pack() && !pack().ready()) pack().when(() => { if (box.isConnected){ suggest(); fill(); } });
    /* Again a moment later: opening it takes the keyboard away on an iPad,
       and the page slides back down from where that had pushed it. */
    const opened = Date.now();
    function place(){
      const r = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 10)) + "px";
      const under = r.bottom + 8, over = r.top - h - 8;
      box.style.top = Math.max(8, Math.min(innerHeight - h - 8, under + h < innerHeight - 8 ? under : over > 8 ? over : under)) + "px";
    }
    place();
    setTimeout(() => { if (box.isConnected && document.activeElement !== find) place(); }, 500);
    anim(box, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 160);
    function close(){
      box.remove();
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", scrolled, true);
      openPicker = null;
    }
    function done(name){ close(); chosen(name); try{ anchor.focus({ preventScroll: true }); }catch(e){} }
    function away(e){ if (!box.contains(e.target) && !anchor.contains(e.target)) close(); }
    function key(e){ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); close(); } }
    /* it is fixed to the screen, so it cannot follow the page scrolling away */
    function scrolled(e){
      /* the keyboard coming up for the search box moves the page behind */
      if (document.activeElement === find) return;
      if (e.target !== grid && !box.contains(e.target) && Date.now() - opened > 900) close();
    }
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("scroll", scrolled, true);
    openPicker = { anchor, close };
    /* With a mouse the search box is ready to type in. On a touch screen that
       would bring the keyboard up over the pictures before they were seen. */
    if (!window.matchMedia("(pointer:coarse)").matches) find.focus({ preventScroll: true });
    else { const first = box.querySelector(".on") || box.querySelector("button"); if (first) first.focus({ preventScroll: true }); }
  }

  /* A small box of choices beside a button, over the page rather than in it,
     so nothing else moves. One open at a time, the picture picker included:
     both are `openPicker`. `fill(box, close)` puts what is in it. */
  function popUp(anchor, label, fill){
    if (openPicker){ const same = openPicker.anchor === anchor; openPicker.close(); if (same) return; }
    const box = make("div", "rv-pop no-print");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", label);
    document.body.appendChild(box);
    const opened = Date.now();
    function place(){
      const r = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w + 10)) + "px";
      const under = r.bottom + 8, over = r.top - h - 8;
      box.style.top = Math.max(8, under + h < innerHeight - 8 ? under : over > 8 ? over : innerHeight - h - 8) + "px";
    }
    function close(){
      box.remove();
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", scrolled, true);
      openPicker = null;
    }
    function away(e){ if (!box.contains(e.target) && !anchor.contains(e.target)) close(); }
    function key(e){ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); close(); try{ anchor.focus({ preventScroll: true }); }catch(x){} } }
    function scrolled(e){ if (!box.contains(e.target) && Date.now() - opened > 400) close(); }
    fill(box, close);
    place();
    anim(box, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 160);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("scroll", scrolled, true);
    openPicker = { anchor, close };
    const first = box.querySelector(".on") || box.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }

  /* The drawing on each choice: the thing itself, small. */
  const KIND_ART = {
    cards: '<rect x="30" y="16" width="54" height="40" rx="6" class="a2" transform="rotate(9 57 36)"/><rect x="18" y="20" width="54" height="40" rx="6" class="a1"/><path d="M28 36h34M28 46h22" class="ln"/>',
    mindmap: '<path d="M50 40C34 40 34 20 22 20M50 40C66 40 66 20 78 20M50 40C34 40 34 62 22 62M50 40C66 40 66 62 78 62" class="ln"/><rect x="34" y="28" width="32" height="24" rx="9" class="a1"/><rect x="8" y="11" width="24" height="17" rx="6" class="a2"/><rect x="68" y="11" width="24" height="17" rx="6" class="a2"/><rect x="8" y="53" width="24" height="17" rx="6" class="a2"/><rect x="68" y="53" width="24" height="17" rx="6" class="a2"/>',
    poster: '<rect x="27" y="8" width="46" height="64" rx="4" class="a2"/><rect x="34" y="15" width="32" height="9" rx="2" class="a1"/><circle cx="50" cy="40" r="10" class="a1"/><path d="M36 57h28M36 64h20" class="ln"/>',
    quiz: '<path d="M16 14h52a7 7 0 0 1 7 7v28a7 7 0 0 1-7 7h-28l-14 13v-13h-10a7 7 0 0 1-7-7v-28a7 7 0 0 1 7-7z" class="a2"/><path d="M34 30a8 8 0 1 1 11 8c-3 1-4 3-4 6" class="ln thick"/><circle cx="41" cy="50" r="2.6" class="dot"/><circle cx="78" cy="56" r="15" class="a1"/><path d="M71 56l5 6l9-11" class="ln thick"/>',
    photo: '<path d="M14 24h16l6-9h28l6 9h16a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6h-72a6 6 0 0 1-6-6v-34a6 6 0 0 1 6-6z" class="a2"/><circle cx="50" cy="46" r="16" class="a1"/><circle cx="50" cy="46" r="7" class="a2"/>'
  };
  const kindArt = (k) => '<svg class="rv-art" viewBox="0 0 100 80" aria-hidden="true">' + KIND_ART[k] + '</svg>';

  /* --- photos --- */
  /* A photo of a page of handwriting. Longest side 1400px keeps pencil
     legible when the teacher zooms in. Colour is kept but turned down:
     a page of paper is mostly white with a few pens on it, and the
     strength of the colour is a big part of what a JPEG has to store.
     Measured on a made-up 12MP photo of a page of coloured-pen notes
     (noise and lighting added, 3.9MB from the "camera"): 141KB this way
     against 300KB as a full-colour 0.8 JPEG at the same size. Not yet
     measured on a real phone photo. */
  const PHOTO_SIDE = 1400;
  const PHOTO_BYTES = 260000;    // characters of data URL, about 190KB
  function squeezePhoto(file, cb){
    if (!file || !/^image\//.test(file.type || "")){ cb(null, "That file is not a picture. Try a different one."); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h){ cb(null, "That picture could not be opened."); return; }
      const r = Math.min(1, PHOTO_SIDE / Math.max(w, h));
      w = Math.round(w * r); h = Math.round(h * r);
      const c = make("canvas");
      c.width = w; c.height = h;
      const pen = c.getContext("2d");
      pen.fillStyle = "#FFFFFF";
      pen.fillRect(0, 0, w, h);
      pen.filter = "saturate(0.5)";
      pen.imageSmoothingQuality = "high";
      pen.drawImage(img, 0, 0, w, h);
      let out = c.toDataURL("image/jpeg", 0.6);
      for (const q of [0.5, 0.4, 0.3]) if (out.length > PHOTO_BYTES) out = c.toDataURL("image/jpeg", q);
      cb(out, null);
    };
    img.onerror = () => { URL.revokeObjectURL(url); cb(null, "That picture could not be opened. Try taking it again."); };
    img.src = url;
  }
  /* A quarter turn of a photo already squeezed. The canvas has no filter
     this time: the colour was turned down once and doing it again would
     wash it out. */
  function turnPhoto(src, cb){
    const img = new Image();
    img.onload = () => {
      const c = make("canvas");
      c.width = img.naturalHeight; c.height = img.naturalWidth;
      const pen = c.getContext("2d");
      pen.translate(c.width, 0);
      pen.rotate(Math.PI / 2);
      pen.drawImage(img, 0, 0);
      cb(c.toDataURL("image/jpeg", 0.6));
    };
    img.onerror = () => cb(src);
    img.src = src;
  }

  /* --- what a value holds --- */
  const cleanPairs = (list, a, b) => (Array.isArray(list) ? list : []).slice(0, MOST)
    .filter(x => x && typeof x === "object")
    .map(x => {
      const out = { [a]: String(x[a] || "").slice(0, WORDS), [b]: String(x[b] || "").slice(0, WORDS) };
      if (typeof x.i === "string" && x.i) out.i = x.i.slice(0, 20);
      if (Number.isInteger(x.c) && x.c >= 0 && x.c < HUES.length) out.c = x.c;
      if (PATTERNS.some(p => p[0] === x.p)) out.p = x.p;
      return out;
    });
  /* The ones with something on both sides, which are the only ones a
     student can be tested on. */
  const fullPairs = (list, a, b) => cleanPairs(list, a, b).filter(x => x[a].trim() && x[b].trim());
  function cleanLook(look){
    const c = Number(look && look.c), p = look && look.p;
    return { c: Number.isInteger(c) && c >= 0 && c < HUES.length ? c : -1,
             p: PATTERNS.some(x => x[0] === p) ? p : "plain" };
  }
  const hueOf = (look, i) => HUES[look.c >= 0 ? look.c : i % HUES.length];
  /* A card's own colour, then the set's, then the next in the rainbow. */
  const cardHue = (x, look, i) => x && x.c >= 0 && x.c < HUES.length ? HUES[x.c] : hueOf(look, i);
  const cardPat = (x, look) => x && PATTERNS.some(p => p[0] === x.p) ? x.p : look.p;
  function branchesOf(map){
    return (map && Array.isArray(map.nodes) ? map.nodes : []).filter(n => n && n.parent !== null && n.parent !== undefined && String(n.text || "").trim());
  }

  /* Words as they are compared: no capitals, no punctuation, one space. */
  const plain = (t) => " " + String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  /* A key word counts in the plural too, and with its hyphen or without. */
  function says(text, word){
    const w = plain(word).trim();
    if (!w) return false;
    const t = plain(text);
    return t.includes(" " + w + " ") || t.includes(" " + w + "s ") || t.includes(" " + w + "es ") ||
           t.replace(/ /g, "").includes(w.replace(/ /g, "")) && w.includes(" ");
  }
  const wordsOf = (b) => (Array.isArray(b && b.words) ? b.words : []).map(w => String(w || "").trim()).filter(Boolean).slice(0, 30);

  window.reviseKit = {
    KINDS,
    squeezePhoto,
    /* What Test me runs on, and what the PDF prints. */
    items(v){
      if (!v || typeof v !== "object") return [];
      if (v.kind === "cards") return fullPairs(v.cards, "f", "b");
      if (v.kind === "quiz") return fullPairs(v.quiz, "q", "a");
      return [];
    },
    /* How many of whatever they made there are: 0 for a poster or a photo,
       which are not made of anything countable. */
    count(v){
      if (!v) return 0;
      return v.kind === "mindmap" ? branchesOf(v.map).length : this.items(v).length;
    },
    /* What the teacher asked for, or 0 for no number. */
    target(b, kind){
      const n = Math.round(Number(kind === "mindmap" ? b.branches : (kind === "cards" || kind === "quiz") ? b.target : 0) || 0);
      return Math.max(0, Math.min(MOST - 1, n));
    },
    /* Which of the teacher's key words are in it. Null where there is no
       telling, which is a photo, and a poster made before words were kept. */
    wordsUsed(b, v){
      const words = wordsOf(b);
      if (!words.length || !v || !v.kind || v.kind === "photo") return null;
      if (v.kind === "poster"){
        if (!Array.isArray(v.pwords)) return null;
        return words.filter(w => v.pwords.indexOf(w) >= 0);
      }
      const text = v.kind === "mindmap" ? (v.map && Array.isArray(v.map.nodes) ? v.map.nodes : []).map(n => n && n.text)
        : (v.kind === "quiz" ? v.quiz : v.cards || []) || [];
      const all = v.kind === "mindmap" ? text : text.reduce((out, x) => out.concat(x ? [x.f, x.b, x.q, x.a] : []), []);
      return words.filter(w => all.some(t => t && says(t, w)));
    },
    /* Can be revised from on screen. A photo cannot, which is why its
       revising is never counted. */
    canRevise(v){
      if (!v || typeof v !== "object") return false;
      if (v.kind === "cards" || v.kind === "quiz") return this.items(v).length > 0;
      if (v.kind === "mindmap") return branchesOf(v.map).length > 0;
      if (v.kind === "poster") return !!(v.poster && v.poster.img);
      return false;
    },
    /* Small enough for a class to fit on a screen or two: the thing itself,
       shrunk, rather than a description of it. Drawn for a teacher's View
       work (work.html) and a student's Revision tab (index.html), the same
       on both. Mind maps need tasks-extra.js and are sized by fitPreviews()
       once they are on the page. o.binned(when) says what a cleared photo
       shows. */
    preview(v, o){
      o = o || {};
      const kind = v && v.kind;
      if (kind === "photo" && Array.isArray(v.photos) && v.photos.length){
        const box = make("div", "glance-pics");
        v.photos.forEach(src => { const im = make("img"); im.src = src; im.alt = "Photo of revision work"; box.appendChild(im); });
        return box;
      }
      if (kind === "photo" && v.binned)
        return make("p", "glance-words", o.binned ? o.binned(v.binned) : "These photos were cleared away.");
      if (kind === "poster" && v.poster && v.poster.img){
        const box = make("div", "glance-pics");
        const im = make("img"); im.src = v.poster.img; im.alt = "Poster"; box.appendChild(im);
        return box;
      }
      if ((kind === "cards" || kind === "quiz") && this.items(v).length){
        const fan = this.fan(v);
        fan.classList.add("glance-fan");
        /* the fan is made to fly in on the student's finished screen; here it
           is one of many and should simply be there */
        fan.querySelectorAll("*").forEach(n => n.getAnimations && n.getAnimations().forEach(a => a.finish()));
        return fan;
      }
      if (kind === "mindmap" && v.map && Array.isArray(v.map.nodes) && v.map.nodes.length > 1 && window.rMindmap){
        /* The student's own map, drawn as they see it and shrunk to the card.
           It is drawn 900px wide because under 620px the map lays itself out
           as the tree a phone gets, then scaled down by fitPreviews() once it
           is on the page and can be measured. No pictures: at this size they
           are specks that crowd the words. */
        const frame = make("div", "glance-mapmini");
        const inner = make("div", "glance-mapmini-in");
        inner.inert = true;
        const made = window.rMindmap({ type: "mindmap", centre: "", readOnly: true, icons: false },
                                     { changed(){}, icon: () => "", iconSvg: () => "", pickIcon(){} });
        made.set(v.map);
        inner.appendChild(made.section);
        frame.appendChild(inner);
        /* At this size the shape reads and the words do not, so how big it
           is is said underneath rather than left to be counted. */
        const nodes = v.map.nodes, root = nodes.find(n => n.parent === null);
        const branches = nodes.filter(n => root && n.parent === root.id).length;
        const box = make("div", "glance-mapwrap");
        box.appendChild(frame);
        box.appendChild(make("p", "glance-mapsize", branches + (branches === 1 ? " branch, " : " branches, ") +
                             (nodes.length - 1) + (nodes.length === 2 ? " box in all" : " boxes in all")));
        return box;
      }
      if (kind === "mindmap" && v.map && Array.isArray(v.map.nodes) && v.map.nodes.length > 1){
        /* until tasks-extra.js has arrived: the middle and its branches */
        const nodes = v.map.nodes;
        const root = nodes.find(n => n.parent === null);
        const box = make("div", "glance-map");
        box.appendChild(make("span", "glance-map-mid", (root && root.text) || "Mind map"));
        const twigs = make("div", "glance-map-twigs");
        nodes.filter(n => root && n.parent === root.id && String(n.text || "").trim()).slice(0, 8)
          .forEach(n => twigs.appendChild(make("span", "glance-map-twig", n.text)));
        box.appendChild(twigs);
        return box;
      }
      return make("p", "glance-words", kind ? "Started, nothing in it yet" : "Nothing handed in yet");
    },
    /* Shrinks each miniature mind map under root to its card and centres
       it. Measured with offset sizes, which ignore the scale already
       applied, so it can run again whenever the card or the words change. */
    fitPreviews(root){
      (root || document).querySelectorAll(".glance-mapmini").forEach(frame => {
        const inner = frame.firstChild, sizer = frame.querySelector(".map-sizer");
        const fw = frame.clientWidth, fh = frame.clientHeight;
        if (!inner || !sizer || !fw || !fh || !sizer.offsetWidth) return;
        const sw = sizer.offsetWidth, sh = sizer.offsetHeight;
        const k = Math.min(1, (fw - 8) / sw, (fh - 8) / sh);
        const x = fw / 2 - (sizer.offsetLeft + sw / 2) * k;
        const y = fh / 2 - (sizer.offsetTop + sh / 2) * k;
        inner.style.transform = "translate(" + x + "px," + y + "px) scale(" + k + ")";
      });
    },
    /* The first few cards fanned out, for the finished screen. */
    fan(v){
      const box = make("div", "rv-fan");
      box.setAttribute("aria-hidden", "true");
      const look = cleanLook(v.look);
      if (v.kind === "cards" || v.kind === "quiz"){
        const a = v.kind === "quiz" ? "q" : "f", z = v.kind === "quiz" ? "a" : "b";
        const all = this.items(v), shown = all.slice(0, 3);
        shown.forEach((x, i) => {
          const c = make("div", "rv-fan-card rv-pat-" + cardPat(x, look));
          c.style.setProperty("--rv", cardHue(x, look, i));
          c.style.transform = "rotate(" + (shown.length === 1 ? 0 : (i - (shown.length - 1) / 2) * 11) + "deg)";
          const pic = make("span", "rv-fan-icon");
          const drawPic = () => { const icon = cardIcon(x, a, z); if (icon) pic.innerHTML = iconSvg(icon, 34, cardHue(x, look, i)); };
          drawPic();
          if (pack() && !pack().ready()) pack().when(drawPic);
          c.appendChild(pic);
          c.appendChild(make("span", "", x[a].slice(0, 40)));
          box.appendChild(c);
          anim(c, [{ transform: "translateY(40px) rotate(0deg)", opacity: 0 }, { transform: c.style.transform, opacity: 1 }], 420, { delay: 120 * i, fill: "backwards" });
        });
      } else if (v.kind === "poster"){
        const im = make("img", "rv-fan-poster");
        im.src = v.poster.img; im.alt = "";
        box.appendChild(im);
      } else {
        const c = make("div", "rv-fan-art");
        c.style.setProperty("--rv", KIND_HUE[v.kind]);
        c.innerHTML = kindArt(v.kind);
        box.appendChild(c);
      }
      return box;
    },
    page: testPage
  };

  /* ===================================================================
     MAKING IT
     =================================================================== */
  const STARTERS = [
    ["What does ... mean?", "What does … mean?"],
    ["Why do we use ...?", "Why do we use …?"],
    ["Give an example of ...", "Give an example of …"],
    ["How are ... and ... different?", "How are … and … different?"]
  ];

  window.rRevise = function(b, ctx){
    const s = make("section", "revise");
    const allowed = ORDER.filter(k => !Array.isArray(b.kinds) || !b.kinds.length || b.kinds.indexOf(k) >= 0);
    const words = wordsOf(b);
    if (pack()) pack().load();
    let v = { kind: "", cards: [], quiz: [], map: null, poster: null, pwords: undefined, photos: [], look: cleanLook() };
    let sub = null;               // the mind map or poster drawn inside this task
    let meter = null;             // repaints the target and the key words
    let chips = [];               // the key words above it, for the nudge to point at
    let reached = false;          // the target, so it is cheered once and not at every key
    let undoTimer = 0;
    const changed = () => { if (meter) meter(); if (ctx && ctx.changed) ctx.changed(); };
    const tellKind = () => { if (ctx && ctx.kind) ctx.kind(v.kind); };

    /* The poster keeps its picture a moment after the last change, so it is
       taken before its editor is thrown away. */
    function takeSub(){
      if (!sub) return;
      if (sub.kind === "poster"){
        const got = sub.made.get();
        if (got) v.poster = got;
        if (got && words.length) v.pwords = posterWords();
      }
      if (sub.kind === "mindmap") v.map = sub.made.get();
    }
    /* A poster opened again is one picture. The words counted on it last
       time still are on it, until it is started again from nothing. */
    function posterWords(){
      const on = sub.made.texts();
      if (!sub.made.fresh()) sub.loaded = true;
      const old = sub.hadImg && !(sub.loaded && sub.made.fresh()) ? sub.was : [];
      return words.filter(w => old.indexOf(w) >= 0 || on.some(t => says(t, w)));
    }
    const value = () => { const x = Object.assign({}, v); if (sub && sub.kind === "mindmap") x.map = sub.made.get();
                          if (sub && sub.kind === "poster" && words.length) x.pwords = posterWords(); return x; };

    function paint(){
      takeSub();
      sub = null; meter = null;
      clearTimeout(undoTimer);
      if (openPicker) openPicker.close();
      if (!v.kind && allowed.length === 1) v.kind = allowed[0];
      s.innerHTML = "";
      s.style.setProperty("--rv", KIND_HUE[v.kind] || HUES[0]);
      s.dataset.kind = v.kind || "";
      tellKind();
      if (!v.kind){ paintChoice(); return; }
      paintTop();
      if (v.kind === "cards") paintPairs("cards", "f", "b", "Front", "Back", "Add a card");
      else if (v.kind === "quiz") paintPairs("quiz", "q", "a", "Question", "Answer", "Add a question");
      else if (v.kind === "photo") paintPhotos();
      else paintDrawn(v.kind);
      reached = false;
      if (meter) meter(true);
    }

    /* --- choosing --- */
    function paintChoice(){
      s.appendChild(make("p", "rv-ask", "What would you like to make?"));
      const grid = make("div", "rv-kinds");
      /* A photo of paper work is the way out for someone who would rather use
         a pen, not one more thing to make here, so it is a line under the
         tiles and not a tile of its own. */
      const onPaper = allowed.indexOf("photo") >= 0 && allowed.length > 1;
      allowed.filter(k => !(onPaper && k === "photo")).forEach((k, i) => {
        const btn = button("rv-pick", "", () => { v.kind = k; changed(); paint(); });
        btn.style.setProperty("--rv", KIND_HUE[k]);
        btn.innerHTML = kindArt(k);
        btn.appendChild(make("b", "", KINDS[k].name));
        btn.appendChild(make("span", "", KINDS[k].say));
        /* Work in the ones they are not using now is still there. */
        const n = k === "photo" ? v.photos.length : k === "poster" ? 0 : window.reviseKit.count(Object.assign({}, v, { kind: k }));
        if (n || (k === "poster" && v.poster))
          btn.appendChild(make("em", "rv-kept", k === "poster" ? "You have one started" : "You have " + n + " " + (n === 1 ? KINDS[k].one : KINDS[k].many)));
        const art = btn.querySelector(".rv-art");
        btn.addEventListener("pointerenter", () => anim(art, [{ transform: "none" }, { transform: "translateY(-5px) rotate(-4deg) scale(1.06)" }, { transform: "none" }], 420));
        grid.appendChild(btn);
        anim(btn, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 300, { delay: i * 60, fill: "backwards" });
      });
      s.appendChild(grid);
      if (onPaper){
        const paper = button("rv-paper", "", () => { v.kind = "photo"; changed(); paint(); });
        paper.style.setProperty("--rv", KIND_HUE.photo);
        paper.innerHTML = '<svg class="rv-paper-art" viewBox="0 0 100 80" aria-hidden="true">' + KIND_ART.photo + '</svg>';
        const words = make("span", "");
        words.appendChild(make("b", "", "Made it on paper?"));
        words.appendChild(document.createTextNode(" Upload a photo of it instead"));
        paper.appendChild(words);
        if (v.photos.length) paper.appendChild(make("em", "rv-kept", "You have " + v.photos.length + " " + (v.photos.length === 1 ? "photo" : "photos")));
        s.appendChild(paper);
      }
    }

    /* --- the strip along the top of whichever it is --- */
    function paintTop(){
      const top = make("div", "rv-top");
      /* Small, and saying what this is as well: a whole button's worth of
         "Make something else" was the biggest thing above the cards. */
      if (allowed.length > 1){
        const back = button("rv-back", "", () => {
          v.kind = "";
          paint();             // first: what counts the old kind must be gone before anything is counted
          changed();
        });
        back.innerHTML = '<svg class="rv-back-art" viewBox="0 0 100 80" aria-hidden="true">' + KIND_ART[v.kind] + '</svg>';
        back.appendChild(make("b", "", KINDS[v.kind].name));
        back.appendChild(make("span", "rv-back-change", "Change"));
        back.title = "Make something else";
        back.setAttribute("aria-label", KINDS[v.kind].name + ". Make something else");
        top.appendChild(back);
      }
      const target = window.reviseKit.target(b, v.kind);
      const counts = v.kind === "cards" || v.kind === "quiz" || v.kind === "mindmap";
      let pips = null, said = null;
      if (counts){
        const how = make("div", "rv-how");
        if (target){
          pips = make("div", "rv-pips");
          for (let i = 0; i < Math.min(target, 20); i++){
            const p = make("i", "rv-pip");
            p.style.setProperty("--rv", HUES[i % HUES.length]);
            pips.appendChild(p);
          }
          how.appendChild(pips);
        }
        said = make("p", "rv-said");
        said.setAttribute("role", "status");
        how.appendChild(said);
        top.appendChild(how);
      }
      s.appendChild(top);

      chips = []; let refold = null;
      if (words.length){
        const row = make("div", "rv-words");
        row.appendChild(make("span", "rv-words-head", v.kind === "photo" ? "Words to have on your page" : "Key words to use"));
        words.forEach(w => {
          /* On a mind map or a poster a pressed word went straight on, and
             students pressed every one and explained none of them. There
             they are words to write about, not buttons. */
          const plain = v.kind === "photo" || v.kind === "mindmap" || v.kind === "poster";
          const chip = plain ? make("span", "rv-word", w) : button("rv-word", w, () => useWord(w));
          if (!plain) chip.title = "Press to use this word";
          row.appendChild(chip);
          chips.push(chip);
        });
        refold = foldWords(row, chips);
        s.appendChild(row);
      }
      if (!counts && v.kind !== "poster") return;

      let last = -1, usedBefore = null;
      meter = (first) => {
        const val = value();
        if (said){
          const n = window.reviseKit.count(val), K = KINDS[v.kind];
          said.textContent = !target ? (n ? n + " " + (n === 1 ? K.one : K.many) + " so far" : "")
            : n >= target ? (n === target ? "That's all " + target + "! Add more if you like." : n + " " + K.many + ". Brilliant!")
            : n + " of " + target + " " + K.many + (n === 0 ? "" : n === target - 1 ? ". Nearly there!" : n < target / 2 ? ". Good start!" : ". Keep going!");
          if (pips){
            const lit = Math.floor(Math.min(1, n / target) * pips.children.length);
            [...pips.children].forEach((p, i) => {
              const on = i < lit, was = p.classList.contains("on");
              p.classList.toggle("on", on);
              if (on && !was && !first) anim(p, [{ transform: "scale(.4)" }, { transform: "scale(1.5)", offset: .5 }, { transform: "none" }], 380);
            });
            if (n >= target && !reached && !first && last >= 0 && last < target) burst(pips, 22);
          }
          if (target && n >= target) reached = true;
          s.classList.toggle("rv-reached", !!target && n >= target);
          last = n;
        }
        if (chips.length && v.kind !== "photo"){
          const used = window.reviseKit.wordsUsed(b, val) || [];
          chips.forEach((c, i) => {
            const on = used.indexOf(words[i]) >= 0;
            if (on && usedBefore && usedBefore.indexOf(words[i]) < 0) anim(c, [{ transform: "scale(1)" }, { transform: "scale(1.14)", offset: .4 }, { transform: "none" }], 320);
            c.classList.toggle("on", on);
            c.setAttribute("aria-label", words[i] + (on ? ", used" : ""));
          });
          /* a tick makes a chip wider, which can push one onto another line */
          if (refold && (!usedBefore || usedBefore.length !== used.length)) refold();
          if (usedBefore && used.length === words.length && usedBefore.length < words.length && !first) burst(chips[chips.length - 1], 14);
          usedBefore = used;
        }
      };
    }

    /* Key words on two lines at most, with the rest behind "+3 more". Fifteen
       of them wrapped to five lines above the first card on an iPad held
       upright, and one line was only two words beside the heading.
       Measured rather than counted, because how many fit is up to the words
       and the width, and measured again when the width changes. */
    function foldWords(row, chips){
      const more = button("rv-words-more", "");
      more.setAttribute("aria-expanded", "false");
      row.appendChild(more);
      let open = false, width = -1;
      /* The top of the second line: a chip in a third is below it. Chips
         only, because the heading is shorter and sits lower than they do,
         and counted as a line of its own it folded everything after one. */
      const line = () => {
        const tops = [...new Set(chips.filter(c => !c.hidden).concat(more.hidden ? [] : [more]).map(c => c.offsetTop))].sort((m, n) => m - n);
        return (tops[1] === undefined ? tops[0] : tops[1]) + 4;
      };
      function fit(){
        chips.forEach(c => { c.hidden = false; });
        more.hidden = true;
        if (open){
          more.hidden = false; more.textContent = "Show fewer";
          return;
        }
        if (!chips.some(c => c.offsetTop > line())) return;
        more.hidden = false;
        let shut = 0;
        for (let i = chips.length - 1; i > 0; i--){
          chips[i].hidden = true; shut++;
          more.textContent = "+" + shut + " more";
          if (more.offsetTop <= line() && !chips.some(c => !c.hidden && c.offsetTop > line())) break;
        }
      }
      more.addEventListener("click", () => {
        open = !open;
        more.setAttribute("aria-expanded", String(open));
        fit();
      });
      if (window.ResizeObserver) new ResizeObserver(() => {
        if (row.clientWidth === width || !row.isConnected) return;
        width = row.clientWidth; fit();
      }).observe(row);
      else requestAnimationFrame(fit);
      return fit;
    }

    /* A key word pressed: somewhere to write about it. */
    let giveWord = null;
    function useWord(w){ if (giveWord) giveWord(w); }

    /* --- flashcards and quiz questions ---
       The same thing with different words on: two faces a row, the front
       in its colour and the back plain, as the card will be. */
    function paintPairs(key, a, z, aSaid, zSaid, addSaid){
      if (!v[key].length) v[key] = [{ [a]: "", [z]: "" }, { [a]: "", [z]: "" }];
      let lastFront = null;

      const hueAt = (item) => cardHue(item, v.look, Math.max(0, v[key].indexOf(item)));
      /* How one card looks, in a pop-up beside its button. It was a panel
         across the top for the whole set, which pushed every card down the
         page to open and gave them all the same look. */
      function pickStyle(anchor, item){
        popUp(anchor, "Colour and pattern", (box, close) => {
          const paintIn = () => {
            box.innerHTML = "";
            box.appendChild(make("p", "rv-pop-head", "Colour"));
            const colours = make("div", "rv-swatches");
            HUES.forEach((h, c) => {
              const on = HUES.indexOf(hueAt(item)) === c;
              const d = button("rv-swatch" + (on ? " on" : ""), "", () => { item.c = c; changed(); recolour(); paintIn(); });
              d.style.background = h; d.setAttribute("aria-label", "Colour " + (c + 1)); d.setAttribute("aria-pressed", String(on));
              colours.appendChild(d);
            });
            box.appendChild(colours);
            box.appendChild(make("p", "rv-pop-head", "Pattern"));
            const pats = make("div", "rv-swatches");
            PATTERNS.forEach(([id, name]) => {
              const on = cardPat(item, v.look) === id;
              const d = button("rv-patbtn rv-pat-" + id + (on ? " on" : ""), name, () => { item.p = id; changed(); recolour(); paintIn(); });
              d.style.setProperty("--rv", hueAt(item));
              d.setAttribute("aria-pressed", String(on));
              pats.appendChild(d);
            });
            box.appendChild(pats);
            if (v[key].length > 1){
              const all = button("btn-ghost rv-pop-all", "Make every " + KINDS[key].one + " like this", () => {
                const c = HUES.indexOf(hueAt(item)), p = cardPat(item, v.look);
                v[key].forEach(x => { x.c = c; x.p = p; });
                changed(); recolour(); close();
                rows.forEach((r, i) => anim(r.front, [{ transform: "scale(1)" }, { transform: "scale(1.03)", offset: .4 }, { transform: "none" }], 300, { delay: i * 40 }));
              });
              box.appendChild(all);
            }
          };
          paintIn();
        });
      }

      /* something to write when the box is empty and so is the head */
      const starters = make("div", "rv-starters");
      starters.hidden = true;
      const startBtn = button("btn-ghost rv-startbtn", "Stuck? Get a start", () => {
        starters.hidden = !starters.hidden;
        startBtn.setAttribute("aria-expanded", String(!starters.hidden));
        if (!starters.hidden) anim(starters, [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], 180);
      });
      startBtn.setAttribute("aria-expanded", "false");
      STARTERS.forEach(([label, text]) => starters.appendChild(button("rv-starter", label, () => {
        const box = frontToFill();
        box.value = text;
        box.dispatchEvent(new Event("input"));
        const at = text.indexOf("…");
        box.focus(); box.setSelectionRange(at, at + 1);
      })));
      const tools = make("div", "rv-tools");
      tools.appendChild(startBtn);
      s.appendChild(tools);
      s.appendChild(starters);

      const list = make("ol", "rv-pairs");
      s.appendChild(list);
      const rows = [];
      function grow(box){
        box.style.height = "auto";
        /* never below the height style.css gives it, which is less on a phone */
        if (box.scrollHeight) box.style.height = Math.max(parseFloat(getComputedStyle(box).minHeight) || 0, box.scrollHeight + 2) + "px";
      }
      function recolour(){
        rows.forEach((r, i) => {
          r.li.style.setProperty("--rv", cardHue(r.item, v.look, i));
          const pat = cardPat(r.item, v.look);
          PATTERNS.forEach(([id]) => { r.front.classList.toggle("rv-pat-" + id, pat === id); r.style.classList.toggle("rv-pat-" + id, pat === id); });
          r.style.setAttribute("aria-label", "Colour and pattern for " + KINDS[key].one + " " + (i + 1));
          r.num.textContent = String(i + 1);
          r.paintIcon();                        // in the card's own colour
          r.boxA.setAttribute("aria-label", aSaid + " " + (i + 1));
          r.boxZ.setAttribute("aria-label", zSaid + " " + (i + 1));
          r.del.setAttribute("aria-label", "Remove " + KINDS[key].one + " " + (i + 1));
        });
      }
      function rowFor(item){
        const li = make("li", "rv-pair");
        const front = make("div", "rv-face rv-front"), back = make("div", "rv-face rv-backside");
        const num = make("span", "rv-num");
        const myHue = () => hueAt(item);
        const iconBtn = button("rv-iconbtn", "", () => pickIcon(iconBtn, item.i || "", (name) => {
          if (name) item.i = name; else delete item.i;
          paintIcon(); changed();
        }, { words: item[a] + " " + item[z], hue: myHue() }));
        iconBtn.title = "Change the picture"; iconBtn.setAttribute("aria-label", "Change the picture");
        let shown, chooseTimer = 0, cycle = 0, pulse = null;
        /* Typing only starts the wait again. While it waits, pictures that
           might go with the words fade one into the next and the box beats
           gently, so it is plain something is being looked for. With
           animation turned down it is the dotted box and three dots. */
        function chooseSoon(){
          if (item.i) return;
          clearTimeout(chooseTimer);
          if (!iconBtn.classList.contains("is-waiting")){
            iconBtn.classList.add("is-waiting");
            if (!still()) startCycle();
          }
          chooseTimer = setTimeout(paintIcon, CHOOSE_MS);
        }
        function startCycle(){
          const P = pack(), words = item[a] + " " + item[z];
          const pool = shuffle([...new Set((P && P.ready() ? P.search(words, 8) : [])
            .concat(stamps().filter(st => st.group === "Computing").map(st => st.name)))]).slice(0, 14);
          if (!pool.length) return;
          iconBtn.classList.add("is-cycling");
          let n = 0;
          const swap = () => {
            if (!iconBtn.isConnected){ stopCycle(); return; }
            const old = iconBtn.querySelectorAll(".rv-guess");
            const now = make("span", "rv-guess");
            now.innerHTML = iconSvg(pool[n++ % pool.length], 40, myHue());
            [...iconBtn.children].forEach(x => { if (!x.classList.contains("rv-guess")) x.remove(); });
            iconBtn.appendChild(now);
            anim(now, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 300);
            old.forEach(x => {
              const gone = anim(x, [{ opacity: 1 }, { opacity: 0, transform: "scale(1.15)" }], 300, { fill: "forwards" });
              if (gone) gone.onfinish = () => x.remove(); else x.remove();
            });
            shown = "looking";
          };
          swap();
          cycle = setInterval(swap, 420);
          pulse = anim(iconBtn, [{ transform: "scale(1)" }, { transform: "scale(1.09)" }, { transform: "scale(1)" }], 840, { iterations: Infinity, easing: "ease-in-out" });
        }
        function stopCycle(){
          clearInterval(cycle); cycle = 0;
          if (pulse) pulse.cancel();
          pulse = null;
          iconBtn.classList.remove("is-waiting", "is-cycling");
        }
        function paintIcon(){
          clearTimeout(chooseTimer);
          stopCycle();
          const name = cardIcon(item, a, z), hue = myHue();
          if (shown === name + hue) return;
          const first = shown === undefined || shown !== "looking" && shown.indexOf(name) === 0;
          shown = name + hue;
          iconBtn.innerHTML = name ? iconSvg(name, 40, hue)
            : item.i === "none" ? '<span class="rv-noicon" aria-hidden="true"></span>'
            : '<span class="rv-addicon" aria-hidden="true">+</span>';
          iconBtn.title = item.i === "none" ? "No picture. Press to choose one" : "Change the picture";
          iconBtn.classList.toggle("is-empty", !name);
          if (!first && name) anim(iconBtn.firstChild, [{ transform: "scale(.2) rotate(-25deg)" }, { transform: "scale(1.2) rotate(6deg)", offset: .6 }, { transform: "none" }], 420);
        }
        const boxA = make("textarea", "rv-in"), boxZ = make("textarea", "rv-in");
        [boxA, boxZ].forEach(x => { x.rows = 2; x.maxLength = WORDS; x.spellcheck = true; });
        boxA.placeholder = key === "quiz" ? "Write your question" : "A word or a question";
        boxZ.placeholder = key === "quiz" ? "Write the answer" : "What it means, in your own words";
        boxA.value = item[a]; boxZ.value = item[z];
        const nudge = make("p", "rv-nudge", "That is a lot to learn. Can you say it in one short sentence?");
        nudge.hidden = true;
        const look = () => { nudge.hidden = boxZ.value.trim().length <= LONG; };
        boxA.addEventListener("input", () => { item[a] = boxA.value; grow(boxA); chooseSoon(); changed(); });
        boxZ.addEventListener("input", () => { item[z] = boxZ.value; grow(boxZ); chooseSoon(); look(); changed(); });
        boxA.addEventListener("focus", () => { lastFront = boxA; });
        /* Enter moves on, as it does in the mind map, so a deck can be typed
           without reaching for the mouse. Shift and Enter is a new line. */
        boxA.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); boxZ.focus(); } });
        boxZ.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
          e.preventDefault();
          const next = rows[rows.findIndex(r => r.item === item) + 1];
          if (next) next.boxA.focus(); else addRow();
        });
        const del = button("btn-ghost iconbtn rv-del", "✕", () => removeRow(item));
        del.title = "Remove this one";
        const style = button("rv-cardstyle", "", () => pickStyle(style, item));
        style.title = "Colour and pattern";
        style.innerHTML = PALETTE;
        /* The picture is on the right while it is written, beside the words
           it was chosen for. On the finished card it is still above them. */
        front.appendChild(num); front.appendChild(style); front.appendChild(make("span", "rv-label", aSaid)); front.appendChild(boxA); front.appendChild(iconBtn);
        back.appendChild(make("span", "rv-label", zSaid)); back.appendChild(boxZ); back.appendChild(nudge);
        li.appendChild(front); li.appendChild(back); li.appendChild(del);
        const r = { item, li, front, num, style, boxA, boxZ, del, paintIcon };
        paintIcon(); look();
        if (pack() && !pack().ready()) pack().when(() => { if (li.isConnected) paintIcon(); });
        requestAnimationFrame(() => { grow(boxA); grow(boxZ); });
        return r;
      }
      function frontToFill(){
        const bare = lastFront && rows.some(r => r.boxA === lastFront) && !lastFront.value.trim() ? lastFront : null;
        const row = rows.find(r => !r.boxA.value.trim());
        return bare || (row && row.boxA) || addRow().boxA;
      }
      function addRow(){
        if (v[key].length >= MOST) return rows[rows.length - 1];
        const item = { [a]: "", [z]: "" };
        v[key].push(item);
        const r = rowFor(item);
        rows.push(r);
        list.appendChild(r.li);
        recolour(); paintAdd(); changed();
        anim(r.li, [{ opacity: 0, transform: "translateY(-18px) rotate(-2deg)" }, { opacity: 1, transform: "none" }], 320);
        r.boxA.focus();
        return r;
      }
      function removeRow(item){
        const at = v[key].indexOf(item);
        if (at < 0) return;
        const r = rows[at];
        v[key].splice(at, 1); rows.splice(at, 1);
        const gone = () => r.li.remove();
        const flight = anim(r.li, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(40px) rotate(3deg)" }], 200, { easing: "ease-in" });
        if (flight) setTimeout(gone, 190); else gone();
        recolour(); paintAdd(); changed();
        /* Nothing to bring back from a card with nothing on it. */
        if (!item[a].trim() && !item[z].trim()) return;
        undo.hidden = false;
        undoSaid.textContent = (key === "quiz" ? "Question" : "Card") + " removed.";
        undoBtn.onclick = () => {
          undo.hidden = true;
          v[key].splice(Math.min(at, v[key].length), 0, item);
          const back = rowFor(item);
          const before = rows[at];
          rows.splice(Math.min(at, rows.length), 0, back);
          list.insertBefore(back.li, before ? before.li : null);
          recolour(); paintAdd(); changed();
          anim(back.li, [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], 260);
          back.boxA.focus();
        };
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => { undo.hidden = true; }, 10000);
      }
      const undo = make("div", "rv-undo");
      undo.setAttribute("role", "status");
      undo.hidden = true;
      const undoSaid = make("span", "");
      const undoBtn = button("btn-ghost", "Undo");
      undo.appendChild(undoSaid); undo.appendChild(undoBtn);
      const addBtn = button("rv-add", "", () => addRow());
      addBtn.innerHTML = '<span aria-hidden="true">+</span> ' + addSaid;
      function paintAdd(){ addBtn.hidden = v[key].length >= MOST; }
      v[key].forEach(item => { const r = rowFor(item); rows.push(r); list.appendChild(r.li); });
      recolour(); paintAdd();
      s.appendChild(undo);
      s.appendChild(addBtn);
      s.appendChild(make("p", "rv-small", "Press Enter to go to the next box."));

      giveWord = (w) => {
        const there = rows.find(r => says(r.boxA.value, w));
        if (there){ there.boxZ.focus(); return; }
        const box = frontToFill();
        box.value = key === "quiz" ? "What does " + w + " mean?" : w;
        box.dispatchEvent(new Event("input"));
        const row = rows.find(r => r.boxA === box);
        anim(row.front, [{ transform: "scale(1)" }, { transform: "scale(1.03)", offset: .4 }, { transform: "none" }], 260);
        row.boxZ.focus();
      };
    }

    /* The lesson's own mind map and poster, drawn inside this task with
       this task's part of the value. */
    function paintDrawn(kind){
      const inner = { type: kind, id: b.id + "_" + kind, title: "", task: "", icons: kind === "mindmap",
                      centre: kind === "mindmap" ? (b.title || "") : undefined,
                      heading: kind === "poster" ? (b.title || "") : undefined };
      const build = kind === "mindmap" ? window.rMindmap : window.rPoster;
      const had = kind === "mindmap" ? v.map : v.poster;
      const made = build(inner, { changed(){
        if (kind === "mindmap") v.map = made.get();
        else { const got = made.get(); if (got){ v.poster = got; if (words.length && sub) v.pwords = posterWords(); } }
        changed();
      }, icon: guess, iconSvg, pickIcon, chooseMs: CHOOSE_MS, assessment: ctx && ctx.assessment });
      if (kind === "mindmap" && pack() && !pack().ready()) pack().when(() => { if (made.section.isConnected) made.repaintIcons(); });
      sub = { kind, made, hadImg: !!had, was: Array.isArray(v.pwords) ? v.pwords : [], loaded: false };
      if (had) made.set(had);
      s.appendChild(made.section);
      giveWord = (w) => { if (kind === "mindmap") made.addBranch(w); else { made.addWords(w); if (meter) meter(); } };
    }

    function paintPhotos(){
      s.appendChild(make("p", "rv-ask", v.photos.length ? "Your photos" : "Take a photo of your revision resource"));
      if (v.binned && !v.photos.length)
        s.appendChild(make("p", "rv-note", "Your teacher has looked at your photos and cleared them away."));
      const grid = make("div", "rv-photos");
      v.photos.forEach((src, i) => {
        const fig = make("figure", "rv-photo");
        const im = make("img");
        im.src = src; im.alt = "Photo " + (i + 1) + " of your revision resource";
        fig.appendChild(im);
        const tools = make("div", "rv-photo-tools");
        const turn = button("btn-ghost", "↻ Turn", () => turnPhoto(src, (out) => { v.photos[i] = out; changed(); paint(); }));
        turn.title = "Turn it round a quarter";
        tools.appendChild(turn);
        tools.appendChild(button("btn-ghost", "✕ Remove", () => { v.photos.splice(i, 1); changed(); paint(); }));
        fig.appendChild(tools);
        grid.appendChild(fig);
      });
      s.appendChild(grid);
      const msg = make("p", "rv-note");
      msg.setAttribute("role", "status");
      msg.hidden = true;
      if (v.photos.length < PHOTO_MOST){
        /* accept="image/*" and no capture attribute: a phone then offers
           the camera and the photo library both, and a computer the
           Pictures folder. */
        const input = make("input");
        input.type = "file"; input.accept = "image/*"; input.multiple = true; input.hidden = true;
        const take = button("btn-primary rv-take", v.photos.length ? "+ Add another photo" : "Take or choose a photo", () => input.click());
        input.addEventListener("change", () => {
          const files = [...(input.files || [])].slice(0, PHOTO_MOST - v.photos.length);
          if (!files.length) return;
          take.disabled = true; take.textContent = "Getting it ready…";
          let left = files.length;
          files.forEach(f => squeezePhoto(f, (out, err) => {
            if (out && v.photos.length < PHOTO_MOST){ v.photos.push(out); v.binned = undefined; }
            if (err){ msg.textContent = err; msg.hidden = false; }
            if (--left === 0){ changed(); paint(); if (err){ const m = s.querySelector(".rv-photos + .rv-note"); if (m){ m.textContent = err; m.hidden = false; } } }
          }));
        });
        s.appendChild(msg);
        s.appendChild(take);
        s.appendChild(input);
        s.appendChild(make("p", "rv-small", "Up to " + PHOTO_MOST + " photos. Make sure all your writing is in the picture and easy to read."));
      } else {
        s.appendChild(msg);
        s.appendChild(make("p", "rv-small", "That's the most photos you can add. Remove one to take it again."));
      }
    }

    /* A mind map or poster with the key words on it and nothing else: every
       branch is just a key word, or the poster holds only its heading and key
       words. That is copying the list out, not revising it. */
    const bare = (t) => String(t || "").trim().toLowerCase().replace(/\s+/g, " ");
    function onlyKeyWords(){
      if (!words.length) return false;
      const keys = words.map(bare);
      if (v.kind === "mindmap"){
        const map = sub && sub.kind === "mindmap" ? sub.made.get() : v.map;
        const rest = map && Array.isArray(map.nodes) ? map.nodes.filter(n => n.parent !== null && bare(n.text)) : [];
        return rest.length > 0 && rest.every(n => keys.indexOf(bare(n.text)) >= 0);
      }
      if (v.kind === "poster" && sub && sub.kind === "poster" && sub.made.parts){
        const head = bare(sub.made.heading());
        const rest = sub.made.parts().filter(p => !(p.kind === "text" && (bare(p.text) === head || !bare(p.text))));
        return rest.length > 0 && rest.every(p => p.kind === "text" && keys.indexOf(bare(p.text)) >= 0);
      }
      return false;
    }
    /* Said once, beside a key word with an arrow to it, and gone again by
       itself: nothing to dismiss. */
    let nudgeGone = null;
    function nudgeWords(){
      if (nudgeGone) nudgeGone();
      const chip = chips.find(c => !c.hidden) || null;
      const tip = make("div", "rv-nudge");
      tip.setAttribute("role", "status");
      tip.appendChild(make("b", "", v.kind === "mindmap" ? "Now explain them" : "Add more than the key words"));
      tip.appendChild(make("span", "", v.kind === "mindmap"
        ? "Add a new branch to each key word saying what it means. Your knowledge organiser explains them all."
        : "Add pictures and your own words to explain the key words. Your knowledge organiser explains them all."));
      (chip ? chip.parentNode : s).insertBefore(tip, chip ? chip.parentNode.firstChild : s.firstChild);
      if (chip){
        /* placed against the chip, so the arrow points at a real word */
        const row = chip.parentNode;
        row.style.position = "relative";
        const at = chip.offsetLeft + chip.offsetWidth / 2;
        tip.style.left = Math.max(0, Math.min(at - 140, row.clientWidth - 290)) + "px";
        tip.style.setProperty("--arrow", (at - parseFloat(tip.style.left)) + "px");
        chip.classList.add("rv-word-pick");
      }
      (chip || tip).scrollIntoView({ block: "center", behavior: "smooth" });
      const t = setTimeout(() => nudgeGone && nudgeGone(), 9000);
      nudgeGone = () => { clearTimeout(t); tip.remove(); if (chip) chip.classList.remove("rv-word-pick"); nudgeGone = null; };
    }

    paint();
    return {
      section: s,
      kind: () => v.kind,
      onlyKeyWords,
      nudgeWords,
      get: () => {
        takeSub();
        const out = { kind: v.kind || "" };
        if (v.cards.length) out.cards = cleanPairs(v.cards, "f", "b");
        if (v.quiz.length) out.quiz = cleanPairs(v.quiz, "q", "a");
        if (v.map) out.map = v.map;
        if (v.poster) out.poster = v.poster;
        if (v.poster && Array.isArray(v.pwords)) out.pwords = v.pwords;
        if (v.photos.length) out.photos = v.photos.slice(0, PHOTO_MOST);
        if (v.binned) out.binned = v.binned;
        if (v.look.c >= 0 || v.look.p !== "plain") out.look = { c: v.look.c, p: v.look.p };
        return out;
      },
      set: (val) => {
        if (!val || typeof val !== "object") return;
        sub = null;               // what is on screen is about to be replaced, not kept
        v = {
          kind: KINDS[val.kind] ? val.kind : "",
          cards: cleanPairs(val.cards, "f", "b"),
          quiz: cleanPairs(val.quiz, "q", "a"),
          map: val.map && typeof val.map === "object" ? val.map : null,
          poster: val.poster && typeof val.poster === "object" ? val.poster : null,
          pwords: Array.isArray(val.pwords) ? val.pwords.map(String) : undefined,
          photos: (Array.isArray(val.photos) ? val.photos : []).filter(p => typeof p === "string" && /^data:image\//.test(p)).slice(0, PHOTO_MOST),
          binned: typeof val.binned === "string" ? val.binned : undefined,
          look: cleanLook(val.look)
        };
        paint();
      },
      /* Handed in once there is something of the kind they chose, however
         little: the target is encouragement and never a gate. A photo that a
         teacher has already cleared away still counts: they did it. */
      done: () => {
        takeSub();
        if (v.kind === "photo") return v.photos.length > 0 || !!v.binned;
        return window.reviseKit.canRevise(v);
      }
    };
  };

  /* ===================================================================
     TESTING THEMSELVES
     A page of its own. Nothing in here is saved: it is practice, and the
     only thing anyone learns from it is that it was started (onStart, which
     the lesson page counts).
     =================================================================== */
  function testPage(b, v, o){
    const page = make("section", "rv-test");
    const look = cleanLook(v.look);
    const K = KINDS[v.kind];
    page.style.setProperty("--rv", KIND_HUE[v.kind]);
    const head = make("div", "rv-test-head");
    head.appendChild(button("btn-ghost rv-test-back", "← " + o.backSaid, o.back));
    const name = make("div", "rv-test-name");
    name.innerHTML = kindArt(v.kind);
    const h = make("h2", "", (b && b.title) || "Your " + K.name.toLowerCase());
    name.appendChild(h);
    head.appendChild(name);
    page.appendChild(head);
    const tabs = make("div", "rv-modes");
    const stage = make("div", "rv-stage");
    const started = () => { if (o.onStart) try{ o.onStart(); }catch(e){} };
    let leave = null;              // stops whatever the last way of testing had running
    const go = (modes, i) => {
      if (leave){ leave(); leave = null; }
      [...tabs.children].forEach((t, n) => { t.classList.toggle("on", n === i); t.setAttribute("aria-pressed", String(n === i)); });
      stage.innerHTML = "";
      started();
      leave = modes[i][1]() || null;
    };
    const items = window.reviseKit.items(v);
    const a = v.kind === "quiz" ? "q" : "f", z = v.kind === "quiz" ? "a" : "b";
    const deck = items.map((x, i) => ({ front: x[a], back: x[z], get icon(){ return cardIcon(x, a, z); }, hue: cardHue(x, look, i), pat: cardPat(x, look) }));
    const modes = v.kind === "cards" ? [["Flip the cards", () => flipGame(stage, deck, started)]]
      : v.kind === "quiz" ? [["Type the answers", () => typeGame(stage, deck, started)]]
      : v.kind === "mindmap" ? [["Cover it up", () => mapTest(stage, b, v)]]
      : [["Cover it up", () => posterTest(stage, v)]];
    /* Two cards match themselves: with one left there is only one answer. */
    if (deck.length >= 3) modes.push(["Match them up", () => matchGame(stage, deck, started)]);
    if (modes.length > 1){
      modes.forEach((m, i) => tabs.appendChild(button("rv-mode", m[0], () => go(modes, i))));
      page.appendChild(tabs);
    }
    page.appendChild(stage);
    /* after it is on the page: a mind map has to be measured */
    page.start = () => {
      if (pack()) pack().load().then(() => { if (page.isConnected) go(modes, 0); }); else go(modes, 0);
    };
    page.stop = () => { if (leave) leave(); leave = null; };
    return page;
  }
  function shuffle(list){
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  const SMALL = (n) => n + (n === 1 ? " to go" : " still to learn");

  /* How many are still to learn, and how many in a row have been known.
     Shared by the two that go through a deck. There was a row of pips as
     well, which looked like buttons and did nothing when pressed. */
  function scoreBar(total){
    const box = make("div", "rv-score");
    const left = make("span", "rv-left"), run = make("span", "rv-run");
    run.hidden = true;
    left.setAttribute("role", "status");
    const row = make("div", "rv-score-row");
    row.appendChild(left); row.appendChild(run);
    box.appendChild(row);
    let streak = 0;
    return { el: box,
      show(known, right){
        left.textContent = SMALL(total - known);
        if (right === true) streak++; else if (right === false) streak = 0;
        run.hidden = streak < 2;
        if (streak >= 2){
          run.innerHTML = iconSvg("spark", 20);
          run.appendChild(document.createTextNode(" " + streak + " in a row!"));
          if (right) anim(run, [{ transform: "scale(.7)" }, { transform: "scale(1.2)", offset: .5 }, { transform: "none" }], 320);
        }
      } };
  }
  /* The end of a round: one to three stars, and another go. */
  function finishCard(stage, known, total, again, words){
    stage.innerHTML = "";
    const box = make("div", "rv-finish");
    const share = known / total, stars = share >= 1 ? 3 : share >= .6 ? 2 : 1;
    const row = make("div", "rv-stars");
    row.setAttribute("role", "img");
    row.setAttribute("aria-label", stars + (stars === 1 ? " star" : " stars") + " out of 3");
    for (let i = 0; i < 3; i++){
      const st = make("span", "rv-star" + (i < stars ? "" : " off"));
      st.innerHTML = iconSvg("star", 72);
      row.appendChild(st);
      if (i < stars) anim(st, [{ transform: "scale(0) rotate(-60deg)", opacity: 0 }, { transform: "scale(1.25) rotate(8deg)", opacity: 1, offset: .7 }, { transform: "none" }], 520, { delay: 160 + i * 200, fill: "backwards" });
    }
    box.appendChild(row);
    box.appendChild(make("h3", "", stars === 3 ? "You know them all!" : stars === 2 ? "Nearly there!" : "Good start!"));
    box.appendChild(make("p", "", words));
    const btn = button("btn-primary rv-again", "Go again", again);
    box.appendChild(btn);
    stage.appendChild(box);
    if (stars === 3) setTimeout(() => { if (row.isConnected) burst(row, 34); }, still() ? 0 : 700);
    btn.focus({ preventScroll: true });
  }

  function face(card, cls, words, label){
    const f = make("div", "rv-cardface " + cls);
    f.appendChild(make("span", "rv-label", label));
    if (card.icon){ const i = make("span", "rv-cardicon"); i.innerHTML = iconSvg(card.icon, 84, card.hue); f.appendChild(i); }
    const t = make("p", "rv-cardwords" + (words.length > 110 ? " is-long" : ""), words);
    f.appendChild(t);
    return f;
  }

  /* --- flip: front first. "I didn't know it" puts it back at the bottom, so
     a round finishes once every card has been known. Once it has been turned
     over it can be swiped instead: right for knowing it, left for not. */
  function flipGame(stage, deck, started){
    let queue, missed, known, busy, current, flipped, stopped = false;
    const score = { el: null, show(){} };
    const pile = make("div", "rv-pile");
    /* Turned edge on and back, with the words changed while it is edge on.
       Two faces back to back in 3D is the usual way, and it is the one part
       of CSS Safari on an iPad still gets wrong inside something that
       scrolls: the back shows through, or neither side does. */
    const card = button("rv-flip", "");
    const moves = make("div", "rv-moves");
    const turn = button("btn-primary rv-big", "Turn it over", () => flip());
    const no = button("rv-answer rv-no", "I didn't know it", () => answer(false));
    const yes = button("rv-answer rv-yes", "I knew it", () => answer(true));
    [no, turn, yes].forEach(x => moves.appendChild(x));
    const hint = make("p", "rv-swipe-hint", "Or swipe the card: right if you knew it, left if you didn't");
    hint.hidden = true;
    let dragged = false;
    card.addEventListener("click", () => { if (dragged){ dragged = false; return; } flip(); });
    /* Swiping. Pointer events with touch-action pan-y on the card, so a
       finger going up and down still scrolls the page and one going sideways
       is ours. The card follows the finger and leans, and the answer it is
       heading for shows on it, stronger the further it goes. Let go past
       FAR and that is the answer; short of it, it springs back. */
    const FAR = 90;
    const tags = { yes: make("span", "rv-swipe-tag is-yes", "I knew it"), no: make("span", "rv-swipe-tag is-no", "I didn't know it") };
    let drag = null;
    card.addEventListener("pointerdown", (e) => {
      if (busy || !e.isPrimary || e.button > 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
    });
    card.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on){
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
        /* not until it has been turned over: the answer has to be seen first */
        if (!turn.hidden){ drag = null; nudgeTurn(); return; }
        drag.on = true;
        try{ card.setPointerCapture(e.pointerId); }catch(x){}
        card.appendChild(tags.yes); card.appendChild(tags.no);
      }
      drag.dx = dx;
      card.style.transform = "translateX(" + dx + "px) rotate(" + (dx / 14) + "deg)";
      const pull = Math.min(1, Math.abs(dx) / FAR);
      tags.yes.style.opacity = dx > 0 ? pull : 0;
      tags.no.style.opacity = dx < 0 ? pull : 0;
      card.classList.toggle("is-yes", dx >= FAR);
      card.classList.toggle("is-no", dx <= -FAR);
    });
    const letGo = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const was = drag;
      drag = null;
      if (!was.on) return;
      dragged = true;
      setTimeout(() => { dragged = false; }, 400);
      card.classList.remove("is-yes", "is-no");
      if (Math.abs(was.dx) >= FAR && e.type === "pointerup"){ answer(was.dx > 0, was.dx); return; }
      const from = card.style.transform;
      card.style.transform = "";
      anim(card, [{ transform: from }, { transform: "none" }], 260);
      [tags.yes, tags.no].forEach(t => t.remove());
    };
    card.addEventListener("pointerup", letGo);
    card.addEventListener("pointercancel", letGo);
    function nudgeTurn(){ anim(card, [{ transform: "none" }, { transform: "translateX(-8px)" }, { transform: "translateX(6px)" }, { transform: "none" }], 280); }
    /* the arrow keys do the same, for a keyboard */
    stage.addEventListener("keydown", (e) => {
      if (yes.hidden || !card.isConnected || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      if (e.target.closest("input, textarea")) return;
      e.preventDefault();
      answer(e.key === "ArrowRight");
    });
    function start(){
      queue = shuffle(deck.map((_, i) => i)); missed = new Set(); known = 0; busy = false;
      stage.innerHTML = "";
      Object.assign(score, scoreBar(deck.length));
      stage.appendChild(score.el); stage.appendChild(pile); stage.appendChild(moves); stage.appendChild(hint);
      score.show(0);
      next();
    }
    function next(){
      if (!queue.length){
        const first = deck.length - missed.size;
        finishCard(stage, first, deck.length, () => { started(); start(); },
          "You knew " + first + " of " + deck.length + " first time.");
        return;
      }
      current = queue.shift();
      flipped = false;
      const c = deck[current];
      card.style.transform = "";
      card.classList.remove("is-yes", "is-no");
      card.style.setProperty("--rv", c.hue);
      show("front");
      pile.innerHTML = "";
      /* the ones still to come, peeping out from behind */
      for (let i = Math.min(2, queue.length); i > 0; i--){
        const under = make("div", "rv-under");
        under.style.transform = "translateY(" + (i * 9) + "px) scale(" + (1 - i * 0.035) + ")";
        under.style.setProperty("--rv", deck[queue[i - 1]].hue);
        pile.appendChild(under);
      }
      pile.appendChild(card);
      anim(card, [{ transform: "translateY(16px) scale(.96)", opacity: 0 }, { transform: "none", opacity: 1 }], 260);
      turn.hidden = false; yes.hidden = no.hidden = true;
      turn.focus({ preventScroll: true });
    }
    async function flip(){
      if (busy) return;
      busy = true;
      flipped = !flipped;
      const was = current;
      anim(card, [{ transform: "scaleX(1)" }, { transform: "scaleX(.02) translateY(-8px)" }], 150, { easing: "ease-in" });
      await wait(145);
      if (stopped || current !== was || !card.isConnected) return;
      show(flipped ? "back" : "front");
      anim(card, [{ transform: "scaleX(.02) translateY(-8px)" }, { transform: "scaleX(1.03)", offset: .7 }, { transform: "scaleX(1)" }], 230);
      busy = false;
      /* once it has been turned over, the two answers stay, whichever way up
         it is turned after that */
      turn.hidden = true; yes.hidden = no.hidden = false;
      hint.hidden = false;
      if (flipped) yes.focus({ preventScroll: true });
    }
    function show(side){
      const c = deck[current];
      card.innerHTML = "";
      card.appendChild(side === "front" ? face(c, "is-front rv-pat-" + c.pat, c.front, "Front")
                                        : face({ icon: "" }, "is-back", c.back, "Back"));
      card.setAttribute("aria-label", side === "front" ? "Front: " + c.front + ". Press to turn it over" : "Back: " + c.back);
    }
    /* `from` is how far it had been swiped, so it carries on from there */
    async function answer(right, from){
      if (busy) return;
      busy = true;
      if (right) known++; else { missed.add(current); queue.push(current); }
      score.show(known, right);
      if (right) burst(yes, 8);
      const at = from || 0, far = (right ? 1 : -1) * Math.max(160, Math.abs(at) + 120);
      card.style.transform = "";
      anim(card, [{ transform: "translateX(" + at + "px) rotate(" + (at / 14) + "deg)", opacity: 1 },
                  { transform: "translateX(" + far + "px) rotate(" + (far / 14) + "deg)", opacity: 0 }], 240, { easing: "ease-in", fill: "forwards" });
      await wait(230);
      if (stopped) return;
      card.getAnimations && card.getAnimations().forEach(x => x.cancel());
      [tags.yes, tags.no].forEach(t => t.remove());
      busy = false;
      next();
    }
    start();
    return () => { stopped = true; };
  }

  /* --- type: write it without looking, then see the two side by side. One
     that matches is right; anything else is theirs to judge, because a
     sentence in other words can be every bit as right. */
  function typeGame(stage, deck, started){
    let queue, missed, known, current, stopped = false;
    let score = null;
    function start(){
      queue = shuffle(deck.map((_, i) => i)); missed = new Set(); known = 0;
      stage.innerHTML = "";
      score = scoreBar(deck.length);
      stage.appendChild(score.el);
      score.show(0);
      stage.appendChild(box);
      next();
    }
    const box = make("div", "rv-ask-card");
    function next(){
      if (!queue.length){
        const first = deck.length - missed.size;
        finishCard(stage, first, deck.length, () => { started(); start(); },
          "You got " + first + " of " + deck.length + " first time.");
        return;
      }
      current = queue.shift();
      const c = deck[current];
      box.innerHTML = "";
      box.style.setProperty("--rv", c.hue);
      const q = make("div", "rv-q rv-pat-" + c.pat);
      if (c.icon){ const i = make("span", "rv-cardicon"); i.innerHTML = iconSvg(c.icon, 72, c.hue); q.appendChild(i); }
      q.appendChild(make("p", "rv-cardwords" + (c.front.length > 110 ? " is-long" : ""), c.front));
      box.appendChild(q);
      const input = make("textarea", "rv-in rv-typed");
      input.rows = 2; input.maxLength = WORDS; input.placeholder = "Type your answer"; input.setAttribute("aria-label", "Your answer");
      input.autocomplete = "off";
      const row = make("div", "rv-moves");
      const dunno = button("rv-answer rv-no", "I don't know", () => reveal(true));
      const check = button("btn-primary rv-big", "Check", () => { if (input.value.trim()) reveal(false); else { anim(input, [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "none" }], 260); input.focus(); } });
      row.appendChild(dunno); row.appendChild(check);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); check.click(); } });
      box.appendChild(input); box.appendChild(row);
      anim(box, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 260);
      input.focus({ preventScroll: true });
      function reveal(gaveUp){
        const given = input.value.trim();
        const same = !gaveUp && !!(window.shortAnswer && window.shortAnswer.mark({ answers: [c.back] }, given).ok);
        input.remove(); row.remove();
        const two = make("div", "rv-two-answers");
        if (given){
          const mine = make("div", "rv-said-box" + (same ? " is-right" : ""));
          mine.appendChild(make("span", "rv-label", "You wrote"));
          mine.appendChild(make("p", "", given));
          two.appendChild(mine);
        }
        const real = make("div", "rv-said-box is-real");
        real.appendChild(make("span", "rv-label", "Your answer"));
        real.appendChild(make("p", "", c.back));
        real.querySelector(".rv-label").textContent = "The answer on your card";
        two.appendChild(real);
        box.appendChild(two);
        anim(two, [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], 240);
        const end = make("div", "rv-moves");
        if (same){
          settle(true);
          box.insertBefore(make("p", "rv-spot", "Spot on!"), two);
          burst(two, 16);
          const on = button("btn-primary rv-big", queue.length ? "Next question" : "Finish", next);
          end.appendChild(on);
          box.appendChild(end);
          on.focus({ preventScroll: true });
          return;
        }
        const no = button("rv-answer rv-no", gaveUp ? "Try it again later" : "I didn't know it", () => { settle(false); next(); });
        end.appendChild(no);
        if (!gaveUp){
          box.appendChild(make("p", "rv-judge", "Does yours mean the same?"));
          end.appendChild(button("rv-answer rv-yes", "Yes, I got it", (e) => { settle(true); burst(e.currentTarget, 10); next(); }));
        }
        box.appendChild(end);
        (gaveUp ? no : end.lastChild).focus({ preventScroll: true });
      }
    }
    function settle(right){
      if (stopped) return;
      if (right) known++; else { missed.add(current); queue.push(current); }
      score.show(known, right);
    }
    start();
    return () => { stopped = true; };
  }

  /* --- match: every front and every back, mixed up, against a clock that
     counts up. Six pairs is as many as a phone shows without scrolling. */
  function matchGame(stage, deck, started){
    const PAIRS = 6;
    let clock = 0;
    function start(){
      clearInterval(clock);
      stage.innerHTML = "";
      const some = shuffle(deck).slice(0, PAIRS);
      const top = make("div", "rv-score-row rv-match-top");
      const left = make("span", "rv-left"), time = make("span", "rv-run");
      top.appendChild(left); top.appendChild(time);
      const grid = make("div", "rv-match");
      stage.appendChild(top); stage.appendChild(grid);
      const t0 = Date.now();
      let first = null, matched = 0, slips = 0;
      const tick = () => { const n = Math.floor((Date.now() - t0) / 1000); time.textContent = n + (n === 1 ? " second" : " seconds"); };
      tick(); clock = setInterval(tick, 500);
      const say = () => { left.textContent = matched + " of " + some.length + " matched"; };
      say();
      const tiles = shuffle(some.reduce((out, c) => out.concat([{ c, side: "front" }, { c, side: "back" }]), []));
      tiles.forEach((t, i) => {
        const btn = button("rv-tile is-" + t.side + (t.c[t.side].length > 60 ? " is-long" : ""), "", () => press(t, btn));
        if (t.side === "front" && t.c.icon) btn.innerHTML = iconSvg(t.c.icon, 34, t.c.hue);
        btn.appendChild(make("span", "", t.c[t.side]));
        t.btn = btn;
        grid.appendChild(btn);
        anim(btn, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 260, { delay: i * 35, fill: "backwards" });
      });
      function press(t, btn){
        if (btn.disabled) return;
        if (first === t){ first = null; btn.classList.remove("on"); btn.setAttribute("aria-pressed", "false"); return; }
        if (!first || first.side === t.side){
          if (first){ first.btn.classList.remove("on"); first.btn.setAttribute("aria-pressed", "false"); }
          first = t;
          btn.classList.add("on");
          btn.setAttribute("aria-pressed", "true");
          anim(btn, [{ transform: "scale(1)" }, { transform: "scale(1.05)", offset: .4 }, { transform: "none" }], 180);
          return;
        }
        const was = first;
        first = null;
        was.btn.classList.remove("on");
        /* By the words and not by the card: two cards with the same answer
           on are both right for either. */
        const fr = t.side === "front" ? t : was, bk = t.side === "front" ? was : t;
        const good = fr.c === bk.c || some.some(c => c.front === fr.c.front && c.back === bk.c.back);
        if (!good){
          slips++;
          [was.btn, btn].forEach(x => {
            x.classList.add("wrong");
            anim(x, [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "none" }], 280);
            setTimeout(() => x.classList.remove("wrong"), 600);
          });
          return;
        }
        matched++;
        [was.btn, btn].forEach(x => {
          x.disabled = true;
          x.classList.add("gone");
          burst(x, 7);
          anim(x, [{ transform: "none", opacity: 1 }, { transform: "scale(1.08)", opacity: 1, offset: .4 }, { transform: "scale(.5)", opacity: 0 }], 340, { fill: "forwards", easing: "ease-in" });
        });
        say();
        if (matched < some.length) return;
        clearInterval(clock);
        const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
        setTimeout(() => {
          if (!grid.isConnected) return;
          finishCard(stage, Math.max(0, some.length - slips), some.length, () => { started(); start(); },
            some.length + " pairs in " + secs + (secs === 1 ? " second" : " seconds") +
            (slips ? ", with " + slips + (slips === 1 ? " slip." : " slips.") : ", with no slips."));
        }, still() ? 0 : 420);
      }
    }
    start();
    return () => clearInterval(clock);
  }

  /* --- a mind map or poster with its details covered, to be said out loud
     before they are looked at --- */
  function coverButton(btn, done){
    const flight = anim(btn, [{ transform: "none", opacity: 1 }, { transform: "rotateX(90deg)", opacity: 0 }], 220, { easing: "ease-in", fill: "forwards" });
    if (flight) setTimeout(done, 210); else done();
  }
  function mapTest(stage, b, v){
    const bar = make("div", "rv-cover-bar");
    const said = make("p", "rv-left");
    said.setAttribute("role", "status");
    const toggle = button("btn-primary", "Cover it up", () => { if (covers.length) uncoverAll(); else cover(); });
    bar.appendChild(said); bar.appendChild(toggle);
    stage.appendChild(bar);
    const made = window.rMindmap({ type: "mindmap", centre: (b && b.title) || "", readOnly: true, icons: true },
                                 { changed(){}, icon: guess, iconSvg, pickIcon(){} });
    made.set(v.map);
    stage.appendChild(made.section);
    let covers = [], total = 0;
    function paint(){
      const n = total - covers.length;
      said.textContent = covers.length ? "Say what is under each one, then press it to check."
        : total ? "That's all " + total + " uncovered!" : "Look it over, then cover it up and see what you remember.";
      toggle.textContent = covers.length ? "Uncover them all" : "Cover it up";
      if (total && n === total) burst(toggle, 16);
    }
    function cover(){
      total = 0;
      let further = 0;
      made.each((wrap, depth, n) => { if (depth > 1 && String(n.text).trim()) further++; });
      made.each((wrap, depth, n) => {
        /* the first branches stay, to say what is being asked for, unless
           there is next to nothing beyond them to ask */
        if (!String(n.text).trim() || (further > 2 && depth === 1)) return;
        total++;
        const c = button("rv-cover", "?", () => coverButton(c, () => {
          c.remove(); covers = covers.filter(x => x !== c); paint();
        }));
        c.setAttribute("aria-label", "Covered. Press to see it");
        wrap.appendChild(c);
        covers.push(c);
        anim(c, [{ transform: "rotateX(90deg)" }, { transform: "none" }], 240, { delay: Math.min(400, total * 25), fill: "backwards" });
      });
      paint();
    }
    function uncoverAll(){ covers.forEach(c => c.remove()); covers = []; total = 0; paint(); }
    paint();
  }
  function posterTest(stage, v){
    const bar = make("div", "rv-cover-bar");
    const said = make("p", "rv-left", "Look it over, then cover it up and see what you remember.");
    said.setAttribute("role", "status");
    let hidden = false;
    const toggle = button("btn-primary", "Cover it up", () => {
      hidden = !hidden;
      holder.classList.toggle("is-hidden", hidden);
      toggle.textContent = hidden ? "Show me" : "Cover it up";
      said.textContent = hidden ? "Say as many facts from it as you can, then check." : "How many did you get?";
      anim(hidden ? shutter : im, [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], 240);
    });
    bar.appendChild(said); bar.appendChild(toggle);
    const holder = make("div", "rv-posterbox");
    const im = make("img");
    im.src = v.poster.img; im.alt = "Your poster";
    const shutter = make("div", "rv-shutter");
    shutter.innerHTML = iconSvg("bulb", 120);
    shutter.appendChild(make("p", "", "What was on it?"));
    holder.appendChild(im); holder.appendChild(shutter);
    stage.appendChild(bar); stage.appendChild(holder);
  }
})();
