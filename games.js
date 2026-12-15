/* Game tasks built for a class that needs something easy to start:
   Board game, a dice and a path of squares with a quick question on most
   of them, and Swipe, a pile of cards sorted left or right.

   Neither can be lost and neither ever stops anyone: a wrong answer shows
   the right one and the game carries on. What is saved is a few numbers
   (where the counter is, the coins, how many cards were right), never a
   picture. */
(function(){
  "use strict";

  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const shuffled = (n) => {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  /* A drawn icon the size of the text around it. The games used emoji
     here once; the site uses none, so these come from icons.js. */
  const ico = (name, cls) => {
    const n = make("span", "g-ico" + (cls ? " " + cls : ""));
    n.setAttribute("aria-hidden", "true");
    if (window.hubIcons) n.innerHTML = window.hubIcons.icon(name).replace(/width="\d+" height="\d+"/, 'width="1em" height="1em"');
    return n;
  };
  const withIcon = (tag, cls, name, text) => { const n = make(tag, cls); n.appendChild(ico(name)); n.appendChild(document.createTextNode(" " + text)); return n; };
  /* dice faces as pips, drawn: the dice characters look different on every machine */
  const PIPS = [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const diceFace = (n) => {
    const at = [[7,7],[12,7],[17,7],[7,12],[12,12],[17,12],[7,17],[12,17],[17,17]];
    return '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      PIPS[n - 1].map(i => '<circle cx="' + at[i][0] + '" cy="' + at[i][1] + '" r="1.9" fill="currentColor"/>').join("") + "</svg>";
  };
  const clampInt = (n, lo, hi, d) => {
    const v = parseInt(n, 10);
    return isNaN(v) ? d : Math.max(lo, Math.min(hi, v));
  };

  /* ===================================================================
     BOARD GAME
     { type:"boardgame", title, task, squares, goal, questions:[{ q, options,
       answers:[i], why }] }
     goal is coins to bank across as many games as it takes, so one quick
     game is not the whole task. Answering that many questions also counts,
     so a student getting a lot wrong is never left behind.
     The questions are a quiz's own. The board is made from squares alone,
     so a teacher only writes questions: the same number always gives the
     same board, with shortcuts, sharks, power banks and chests in the same
     places, and every other square asks a question.
     =================================================================== */
  const SPECIAL = {
    shortcut: { icon: "boat", name: "Shortcut", say: "A speedboat! Zoom forward 4 squares." },
    shark:    { icon: "shark", name: "Phishing shark", say: "A phishing shark! Swim back 3 squares." },
    power:    { icon: "battery", name: "Power bank", say: "You found a power bank. Roll again!" },
    chest:    { icon: "chest", name: "Treasure", say: "Treasure! 3 extra coins." }
  };
  /* What each square is. Kept away from the first and last few squares, so
     the start is a gentle question or two and the boat is never just past
     a shark. */
  function boardSquares(n){
    const out = [];
    for (let i = 0; i < n; i++){
      let kind = "question";
      if (i === 0) kind = "start";
      else if (i === n - 1) kind = "end";
      else if (i >= 3 && i < n - 3){
        if (i % 9 === 4 && i + 4 < n - 1) kind = "shortcut";
        else if (i % 11 === 7) kind = "shark";
        else if (i % 13 === 5) kind = "power";
        else if (i % 8 === 2) kind = "chest";
      }
      out.push(kind);
    }
    return out;
  }
  window.boardGameSquares = boardSquares;
  /* Whether a board game has had enough play, the same rule coverwork.js
     keeps: with a coin bank, filling it or answering as many questions as
     it holds coins; without one, reaching the boat once or ten questions. */
  window.boardGameDone = function(b, v){
    const goal = clampInt(b && b.goal, 0, 500, 0);
    const n = (k) => Math.max(0, parseInt(v && v[k], 10) || 0);
    if (goal) return n("bank") >= goal || n("asked") >= goal;
    return n("games") > 0 || n("asked") >= 10;
  };

  window.rBoardGame = function(b, ctx){
    ctx = ctx || {};
    const N = clampInt(b.squares, 20, 48, 36);
    const COLS = 9;
    const kinds = boardSquares(N);
    const pool = (b.questions || []).filter(q => q && q.q && Array.isArray(q.options) && q.options.length > 1);

    let pos = 0, coins = 0, best = 0, games = 0, asked = 0, right = 0, bank = 0;
    const goal = clampInt(b.goal, 0, 500, 0);
    let busy = false, waitingAnswer = false, finished = false;
    let deck = [], touched = false;

    const s = make("section", "bgame");
    const wrap = make("div", "bg-wrap");
    s.appendChild(wrap);

    /* ---------- the board: a path that snakes from the top down ---------- */
    const board = make("div", "bg-board");
    board.style.setProperty("--bg-cols", String(COLS));
    const cells = [];
    for (let i = 0; i < N; i++){
      const row = Math.floor(i / COLS), along = i % COLS;
      const col = row % 2 === 0 ? along : COLS - 1 - along;
      const c = make("div", "bg-cell bg-" + kinds[i]);
      c.style.gridRow = String(row + 1);
      c.style.gridColumn = String(col + 1);
      const sp = SPECIAL[kinds[i]];
      c.appendChild(make("span", "bg-no", String(i + 1)));
      if (kinds[i] === "start") c.appendChild(ico("island", "bg-icon"));
      else if (kinds[i] === "end") c.appendChild(ico("boat", "bg-icon"));
      else if (sp) c.appendChild(ico(sp.icon, "bg-icon"));
      c.title = kinds[i] === "start" ? "Start" : kinds[i] === "end" ? "The boat home"
              : sp ? sp.name : "A question";
      cells.push(c);
      board.appendChild(c);
    }
    const token = ico("counter", "bg-token");
    token.setAttribute("aria-hidden", "true");
    wrap.appendChild(board);

    /* ---------- beside it: the dice, the coins and the question ---------- */
    const side = make("div", "bg-side");
    const top = make("div", "bg-top");
    const dice = make("div", "bg-dice");
    dice.innerHTML = diceFace(6);
    dice.setAttribute("aria-hidden", "true");
    const rollBtn = make("button", "btn-primary bg-roll", "Roll the dice");
    rollBtn.type = "button";
    top.appendChild(dice);
    top.appendChild(rollBtn);
    side.appendChild(top);
    const score = make("div", "bg-score");
    side.appendChild(score);
    const bankBox = make("div", "bg-bank");
    const bankBar = make("div", "bg-bank-bar");
    const bankFill = make("div", "bg-bank-fill");
    const bankSay = make("span", "bg-bank-say");
    bankBar.appendChild(bankFill);
    bankBox.appendChild(bankSay); bankBox.appendChild(bankBar);
    if (goal) side.appendChild(bankBox);
    const said = make("p", "bg-said");
    said.setAttribute("aria-live", "polite");
    side.appendChild(said);
    const card = make("div", "bg-card");
    card.hidden = true;
    side.appendChild(card);
    wrap.appendChild(side);

    function paintScore(){
      score.innerHTML = "";
      score.appendChild(withIcon("span", "bg-coins", "coin", coins + (coins === 1 ? " coin" : " coins")));
      score.appendChild(make("span", "bg-where", "Square " + (pos + 1) + " of " + N));
      if (games) score.appendChild(make("span", "bg-best", "Best: " + best + " coins"));
      if (goal){
        const full = bank >= goal;
        bankFill.style.width = Math.min(100, bank / goal * 100) + "%";
        bankBox.classList.toggle("full", full);
        bankSay.textContent = full ? "\u2B50 Coin bank full: " + bank + " coins banked. Keep playing for a high score!"
                                   : "Coin bank: " + bank + " of " + goal + " coins. Keep playing to fill it.";
      }
    }
    /* every coin goes in the bank as well as this game's score */
    function earn(n){ coins += n; bank += n; }
    function place(){
      cells[pos].appendChild(token);
      cells.forEach((c, i) => c.classList.toggle("here", i === pos));
      paintScore();
    }
    function say(t){ said.textContent = t; }
    function nextQuestion(){
      if (!pool.length) return null;
      if (!deck.length) deck = shuffled(pool.length);
      return pool[deck.pop()];
    }
    function canRoll(on){
      rollBtn.disabled = !on;
      rollBtn.classList.toggle("bg-ready", on);
    }

    async function hop(to){
      const step = to > pos ? 1 : -1;
      while (pos !== to){
        pos += step;
        place();
        await wait(170);
      }
    }
    async function land(fromSpecial){
      const kind = kinds[pos];
      if (kind === "end"){ finish(); return; }
      const sp = SPECIAL[kind];
      /* a square reached by a shortcut or a shark asks its question but
         does nothing else, or a shark and a shortcut could pass someone
         back and forth for ever */
      if (sp && !fromSpecial){
        say(sp.say);
        if (kind === "shortcut"){ await wait(500); await hop(Math.min(N - 1, pos + 4)); return land(true); }
        if (kind === "shark"){ await wait(500); await hop(Math.max(0, pos - 3)); return land(true); }
        if (kind === "chest"){ earn(3); paintScore(); }
        busy = false; canRoll(true);
        return;
      }
      ask();
    }
    function ask(){
      const q = nextQuestion();
      if (!q){ busy = false; canRoll(true); return; }
      waitingAnswer = true;
      card.hidden = false;
      card.innerHTML = "";
      card.appendChild(make("p", "bg-q", q.q));
      const opts = make("div", "bg-opts");
      const want = Array.isArray(q.answers) && q.answers.length ? Number(q.answers[0]) : 0;
      q.options.forEach((o, i) => {
        const btn = make("button", "bg-opt", o);
        btn.type = "button";
        btn.addEventListener("click", () => {
          if (!waitingAnswer) return;
          waitingAnswer = false;
          asked++;
          const ok = i === want;
          opts.querySelectorAll("button").forEach((x, k) => {
            x.disabled = true;
            if (k === want) x.classList.add("right");
            else if (k === i) x.classList.add("wrong");
          });
          if (ok){ right++; earn(2); }
          const fb = make("div", "bg-fb " + (ok ? "ok" : "no"));
          fb.appendChild(make("b", "", ok ? "Right! 2 coins." : "Not this time. The answer is: " + q.options[want]));
          if (q.why) fb.appendChild(make("p", "", q.why));
          card.appendChild(fb);
          say(ok ? "Nice one. Roll again." : "Never mind. Roll again.");
          paintScore();
          busy = false; canRoll(true);
          touched = true;
          ctx.changed && ctx.changed();
          rollBtn.focus({ preventScroll: true });
        });
        opts.appendChild(btn);
      });
      card.appendChild(opts);
      say("Answer the question to keep going.");
    }
    function finish(){
      finished = true;
      games++;
      best = Math.max(best, coins);
      card.hidden = false;
      card.innerHTML = "";
      card.appendChild(withIcon("p", "bg-finish", "boat", "You made it to the boat!"));
      const more = goal && bank < goal
        ? " Your coin bank needs " + (goal - bank) + " more. Play again to fill it!"
        : " Play again for different questions, and try to beat your score.";
      card.appendChild(make("p", "bg-endsay", "You finished with " + coins + (coins === 1 ? " coin" : " coins") +
        (games > 1 ? ". Your best is " + best + "." : ".") + more));
      const again = make("button", "btn-primary", "Play again");
      again.type = "button";
      again.addEventListener("click", () => {
        pos = 0; coins = 0; finished = false;
        card.hidden = true; say("Roll the dice to start.");
        place(); busy = false; canRoll(true);
      });
      card.appendChild(again);
      say("");
      paintScore();
      busy = false; canRoll(false);
      touched = true;
      ctx.changed && ctx.changed();
    }

    rollBtn.addEventListener("click", async () => {
      if (busy || waitingAnswer || finished) return;
      busy = true; canRoll(false);
      card.hidden = true;
      say("");
      let n = 1;
      for (let i = 0; i < 8; i++){
        n = 1 + Math.floor(Math.random() * 6);
        dice.innerHTML = diceFace(n);
        dice.classList.toggle("spin", i % 2 === 0);
        await wait(70);
      }
      dice.classList.remove("spin");
      say("You rolled a " + n + ".");
      await hop(Math.min(N - 1, pos + n));
      await wait(200);
      await land(false);
    });

    say(pool.length ? "Roll the dice to start." : "This game has no questions yet.");
    place(); canRoll(true);

    return {
      section: s,
      get: () => touched ? { pos, coins, best, games, asked, right, bank } : null,
      set: (v) => {
        if (!v || typeof v !== "object") return;
        pos = clampInt(v.pos, 0, N - 1, 0);
        coins = Math.max(0, parseInt(v.coins, 10) || 0);
        best = Math.max(0, parseInt(v.best, 10) || 0);
        games = Math.max(0, parseInt(v.games, 10) || 0);
        asked = Math.max(0, parseInt(v.asked, 10) || 0);
        right = Math.max(0, parseInt(v.right, 10) || 0);
        bank = Math.max(0, parseInt(v.bank, 10) || 0);
        touched = true;
        /* back on the last square means they were looking at the end of a game */
        if (pos === N - 1){ pos = 0; coins = 0; }
        place();
      },
      done: () => window.boardGameDone(b, { games, asked, bank })
    };
  };

  /* ===================================================================
     SWIPE
     { type:"swipe", title, task, left, right, cards:[{ text, side:"left"|
       "right", why }] }
     One card at a time, dragged or flicked to a side, or sent there with
     the two buttons or the arrow keys. Every card is answered once a go,
     in a new order each time, with a streak to keep up.
     =================================================================== */
  window.rSwipe = function(b, ctx){
    ctx = ctx || {};
    const L = String(b.left || "No").trim() || "No";
    const R = String(b.right || "Yes").trim() || "Yes";
    const cards = (b.cards || []).filter(c => c && String(c.text || "").trim());
    let order = shuffled(cards.length), at = 0, got = 0, streak = 0, bestStreak = 0, rounds = 0, bestScore = 0;
    let touched = false, locked = false;

    const s = make("section", "swipe");
    const bar = make("div", "sw-bar");
    const count = make("span", "sw-count");
    const streakEl = make("span", "sw-streak");
    const scoreEl = make("span", "sw-score");
    bar.appendChild(count); bar.appendChild(streakEl); bar.appendChild(scoreEl);
    s.appendChild(bar);

    const table = make("div", "sw-table");
    const leftSign = make("div", "sw-sign sw-left", "← " + L);
    const rightSign = make("div", "sw-sign sw-right", R + " →");
    const deckEl = make("div", "sw-deck");
    table.appendChild(leftSign); table.appendChild(deckEl); table.appendChild(rightSign);
    s.appendChild(table);

    const btns = make("div", "sw-btns");
    const leftBtn = make("button", "btn-ghost sw-btn sw-btn-left", "← " + L);
    const rightBtn = make("button", "btn-ghost sw-btn sw-btn-right", R + " →");
    leftBtn.type = rightBtn.type = "button";
    btns.appendChild(leftBtn); btns.appendChild(rightBtn);
    s.appendChild(btns);
    const fb = make("div", "sw-fb");
    fb.setAttribute("aria-live", "polite");
    fb.hidden = true;
    s.appendChild(fb);

    let cardEl = null;
    function paintBar(){
      count.textContent = cards.length ? "Card " + Math.min(at + 1, cards.length) + " of " + cards.length : "";
      streakEl.innerHTML = "";
      streakEl.appendChild(ico("flame"));
      streakEl.appendChild(document.createTextNode(" Streak: " + streak));
      scoreEl.textContent = got + " right" + (bestScore ? ", best " + bestScore : "");
    }
    function deal(restoring){
      deckEl.innerHTML = "";
      cardEl = null;
      paintBar();
      if (!cards.length){ deckEl.appendChild(make("p", "sw-empty", "There are no cards yet.")); return; }
      if (at >= cards.length){ end(restoring); return; }
      cardEl = make("div", "sw-card");
      cardEl.tabIndex = 0;
      cardEl.setAttribute("role", "group");
      cardEl.setAttribute("aria-label", "Card " + (at + 1) + ". Press the left or right arrow key to choose.");
      cardEl.appendChild(make("p", "sw-text", cards[order[at]].text));
      /* the next card peeking out underneath, so it reads as a pile */
      if (at + 1 < cards.length) deckEl.appendChild(make("div", "sw-under"));
      deckEl.appendChild(cardEl);
      dragOn(cardEl);
      leftBtn.disabled = rightBtn.disabled = false;
    }
    function choose(side){
      if (locked || !cardEl) return;
      locked = true;
      const c = cards[order[at]];
      const ok = (c.side === "left" ? "left" : "right") === side;
      if (ok){ got++; streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
      cardEl.classList.add(side === "left" ? "gone-left" : "gone-right", ok ? "was-right" : "was-wrong");
      fb.hidden = false;
      fb.className = "sw-fb " + (ok ? "ok" : "no");
      fb.innerHTML = "";
      fb.appendChild(make("b", "", ok ? "Right!" : "It was " + (c.side === "left" ? L : R) + "."));
      if (c.why) fb.appendChild(make("span", "", " " + c.why));
      leftBtn.disabled = rightBtn.disabled = true;
      at++;
      touched = true;
      ctx.changed && ctx.changed();
      setTimeout(() => { locked = false; deal(); }, ok ? 650 : 1500);
    }
    function end(restoring){
      /* a finished pile put back from saved work was already counted */
      if (!restoring) rounds++;
      bestScore = Math.max(bestScore, got);
      paintBar();
      leftBtn.disabled = rightBtn.disabled = true;
      const box = make("div", "sw-end");
      box.appendChild(make("p", "sw-end-title", "You sorted every card!"));
      box.appendChild(make("p", "", got + " of " + cards.length + " right. Your longest streak was " + bestStreak + "."));
      const again = make("button", "btn-primary", "Shuffle and go again");
      again.type = "button";
      again.addEventListener("click", () => {
        order = shuffled(cards.length); at = 0; got = 0; streak = 0;
        fb.hidden = true; deal();
      });
      box.appendChild(again);
      deckEl.appendChild(box);
    }
    /* a card follows the pointer and leans the way it is going; let go far
       enough to one side and it is chosen, otherwise it springs back */
    function dragOn(el){
      let from = null;
      el.addEventListener("pointerdown", (e) => {
        if (locked) return;
        from = { x: e.clientX, w: deckEl.getBoundingClientRect().width || 300 };
        try{ el.setPointerCapture(e.pointerId); }catch(err){}
        el.classList.add("held");
      });
      el.addEventListener("pointermove", (e) => {
        if (!from) return;
        const dx = e.clientX - from.x;
        el.style.transform = "translateX(" + dx + "px) rotate(" + (dx / from.w * 18) + "deg)";
        leftSign.classList.toggle("lit", dx < -30);
        rightSign.classList.toggle("lit", dx > 30);
      });
      const letGo = (e) => {
        if (!from) return;
        const dx = e.clientX - from.x, far = from.w * 0.28;
        from = null;
        el.classList.remove("held");
        leftSign.classList.remove("lit"); rightSign.classList.remove("lit");
        el.style.transform = "";
        if (dx < -far) choose("left");
        else if (dx > far) choose("right");
      };
      el.addEventListener("pointerup", letGo);
      el.addEventListener("pointercancel", letGo);
      el.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft"){ e.preventDefault(); choose("left"); }
        if (e.key === "ArrowRight"){ e.preventDefault(); choose("right"); }
      });
    }
    leftBtn.addEventListener("click", () => choose("left"));
    rightBtn.addEventListener("click", () => choose("right"));
    deal();

    return {
      section: s,
      get: () => touched ? { at, order, got, streak, bestStreak, rounds, bestScore } : null,
      set: (v) => {
        if (!v || typeof v !== "object") return;
        /* the saved order only means anything if the pile is the same size */
        if (Array.isArray(v.order) && v.order.length === cards.length &&
            v.order.every(n => Number.isInteger(n) && n >= 0 && n < cards.length)) order = v.order.slice();
        at = clampInt(v.at, 0, cards.length, 0);
        got = Math.max(0, parseInt(v.got, 10) || 0);
        streak = Math.max(0, parseInt(v.streak, 10) || 0);
        bestStreak = Math.max(0, parseInt(v.bestStreak, 10) || 0);
        rounds = Math.max(0, parseInt(v.rounds, 10) || 0);
        bestScore = Math.max(0, parseInt(v.bestScore, 10) || 0);
        touched = true;
        fb.hidden = true;
        deal(true);
      },
      done: () => rounds > 0 || at >= Math.min(10, cards.length)
    };
  };
  /* ===================================================================
     HANGMAN
     { type:"hangman", title, task, words:[{ word, clue }] }
     A key word at a time, guessed a letter at a time, with the clue on
     show. Losing a word shows it and offers another go, so nobody is ever
     stuck on one. The words have to be in the lesson for the page to know
     which letters are right; it is a game, not a test, and that is fine.
     Saved: which letters were tried on each word and how it ended. */
  const LIVES = 6;
  const hangLetters = (w) => String(w || "").toUpperCase();
  window.rHangman = function(b, ctx){
    ctx = ctx || {};
    const words = (b.words || []).map(x => ({ word: hangLetters(x && x.word).trim(), clue: String((x && x.clue) || "") }))
                                 .filter(x => /[A-Z]/.test(x.word));
    const state = words.map(() => ({ g: "", s: "play" }));
    let at = 0;

    const s = make("section", "hang");
    s.tabIndex = -1;
    if (!words.length){
      s.appendChild(make("p", "hint", "There are no words in this game yet."));
      return { section: s, get: () => null, set: () => {}, done: () => true };
    }
    const top = make("div", "hang-top");
    const count = make("span", "hang-count");
    const livesBox = make("span", "hang-lives");
    top.appendChild(count); top.appendChild(livesBox);
    s.appendChild(top);

    const stage = make("div", "hang-stage");
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 120 130");
    svg.setAttribute("class", "hang-pic");
    svg.setAttribute("aria-hidden", "true");
    const line = (x1, y1, x2, y2, cls) => {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2);
      l.setAttribute("class", cls); svg.appendChild(l); return l;
    };
    line(10, 122, 70, 122, "hang-frame"); line(30, 122, 30, 10, "hang-frame");
    line(30, 10, 80, 10, "hang-frame"); line(80, 10, 80, 24, "hang-frame");
    const head = document.createElementNS(NS, "circle");
    head.setAttribute("cx", 80); head.setAttribute("cy", 34); head.setAttribute("r", 10);
    head.setAttribute("class", "hang-part"); svg.appendChild(head);
    /* in the order they appear: one for each wrong letter */
    const parts = [head, line(80, 44, 80, 80, "hang-part"), line(80, 54, 66, 68, "hang-part"),
                   line(80, 54, 94, 68, "hang-part"), line(80, 80, 68, 100, "hang-part"), line(80, 80, 92, 100, "hang-part")];
    stage.appendChild(svg);

    const right = make("div", "hang-right");
    const clue = make("p", "hang-clue");
    const slots = make("div", "hang-word");
    slots.setAttribute("aria-live", "polite");
    const msg = make("p", "hang-msg");
    msg.setAttribute("role", "status");
    right.appendChild(clue); right.appendChild(slots); right.appendChild(msg);
    stage.appendChild(right);
    s.appendChild(stage);

    const keys = make("div", "hang-keys");
    const keyBtn = {};
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(ch => {
      const k = make("button", "hang-key", ch);
      k.type = "button";
      k.addEventListener("click", () => guess(ch));
      keyBtn[ch] = k;
      keys.appendChild(k);
    });
    s.appendChild(keys);

    const row = make("div", "row hang-row");
    const again = make("button", "btn-ghost", "Try this word again");
    const next = make("button", "btn-primary", "Next word");
    again.type = next.type = "button";
    row.appendChild(again); row.appendChild(next);
    s.appendChild(row);

    const wrong = (i) => state[i].g.split("").filter(c => words[i].word.indexOf(c) < 0).length;
    const solvedWord = (i) => words[i].word.split("").every(c => !/[A-Z]/.test(c) || state[i].g.indexOf(c) >= 0);

    function paint(){
      const w = words[at], st = state[at], miss = wrong(at);
      count.textContent = "Word " + (at + 1) + " of " + words.length;
      livesBox.textContent = (LIVES - miss) + (LIVES - miss === 1 ? " life left" : " lives left");
      clue.textContent = w.clue ? "Clue: " + w.clue : "";
      clue.hidden = !w.clue;
      slots.innerHTML = "";
      w.word.split(" ").forEach((part, pi) => {
        const group = make("span", "hang-group");
        part.split("").forEach(c => {
          const letter = /[A-Z]/.test(c);
          const show = !letter || st.g.indexOf(c) >= 0 || st.s === "lost";
          const cell = make("span", "hang-slot" + (letter ? "" : " hang-fixed") +
                                    (st.s === "lost" && letter && st.g.indexOf(c) < 0 ? " hang-missed" : ""), show ? c : "");
          group.appendChild(cell);
        });
        slots.appendChild(group);
      });
      slots.setAttribute("aria-label", w.word.split("").map(c => (/[A-Z]/.test(c) && st.g.indexOf(c) < 0 && st.s !== "lost") ? "blank" : c).join(" "));
      parts.forEach((p, i) => p.classList.toggle("on", i < miss));
      Object.keys(keyBtn).forEach(ch => {
        const k = keyBtn[ch], tried = st.g.indexOf(ch) >= 0;
        k.disabled = tried || st.s !== "play";
        k.classList.toggle("hit", tried && w.word.indexOf(ch) >= 0);
        k.classList.toggle("miss", tried && w.word.indexOf(ch) < 0);
      });
      s.dataset.state = st.s;
      msg.textContent = st.s === "won" ? "You got it." : st.s === "lost" ? "Out of lives. The word was " + w.word + "." : "";
      again.hidden = st.s !== "lost";
      const others = state.some((x, i) => i !== at && x.s === "play");
      next.hidden = st.s === "play" || words.length < 2;
      next.textContent = others ? "Next word" : "Back to the first word";
    }
    function guess(ch){
      const st = state[at];
      if (st.s !== "play" || st.g.indexOf(ch) >= 0) return;
      st.g += ch;
      if (solvedWord(at)) st.s = "won";
      else if (wrong(at) >= LIVES) st.s = "lost";
      paint();
      if (ctx.changed) ctx.changed();
    }
    again.addEventListener("click", () => { state[at] = { g: "", s: "play" }; paint(); if (ctx.changed) ctx.changed(); });
    next.addEventListener("click", () => {
      let n = at;
      for (let i = 1; i <= words.length; i++){ const j = (at + i) % words.length; if (state[j].s === "play"){ n = j; break; } }
      at = n === at ? (at + 1) % words.length : n;
      paint();
      if (ctx.changed) ctx.changed();
    });
    /* A keyboard works as well as the buttons, but only while the game has
       the focus, so typing anywhere else on the page never guesses a letter. */
    s.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const ch = String(e.key || "").toUpperCase();
      if (/^[A-Z]$/.test(ch)){ e.preventDefault(); guess(ch); }
    });
    paint();

    return {
      section: s,
      get: () => ({ at, words: state.map(x => ({ g: x.g, s: x.s })),
                    won: state.filter(x => x.s === "won").length, of: words.length }),
      set: (v) => {
        if (!v || !Array.isArray(v.words)) return;
        v.words.forEach((x, i) => {
          if (!state[i] || !x) return;
          const g = String(x.g || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 26);
          state[i] = { g, s: "play" };
          if (solvedWord(i)) state[i].s = "won"; else if (wrong(i) >= LIVES) state[i].s = "lost";
        });
        at = Math.max(0, Math.min(words.length - 1, parseInt(v.at, 10) || 0));
        paint();
      },
      done: () => state.every(x => x.s !== "play")
    };
  };

  /* ===================================================================
     NOUGHTS AND CROSSES
     { type:"noughts", title, task, mode:"choose"|"computer"|"partner",
       questions:[{ q, options, answers:[i], why }] }
     A square is only taken by answering a question right; a wrong answer
     shows the right one and loses the turn. Against the computer the
     student is X and the computer simply plays, so the questions are what
     win it. Against a partner on the same screen both answer. The teacher
     picks one, or leaves the choice to the student ("choose").
     Saved: games, wins, draws, losses and questions, never the board. */
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner = (cells) => {
    for (const l of LINES){ if (cells[l[0]] && cells[l[0]] === cells[l[1]] && cells[l[1]] === cells[l[2]]) return { mark: cells[l[0]], line: l }; }
    return cells.every(Boolean) ? { mark: "", line: null } : null;
  };
  window.rNoughts = function(b, ctx){
    ctx = ctx || {};
    const pool = (b.questions || []).filter(q => q && q.q && Array.isArray(q.options) && q.options.length > 1);
    const fixed = b.mode === "computer" || b.mode === "partner" ? b.mode : "";
    let mode = fixed, cells = Array(9).fill(""), turn = "X", over = null, asking = -1, busy = false;
    let games = 0, wins = 0, draws = 0, losses = 0, asked = 0, right = 0, touched = false;
    let deck = [], qAt = 0;
    const nextQ = () => {
      if (qAt >= deck.length){ deck = shuffled(pool.length); qAt = 0; }
      return pool[deck[qAt++]];
    };

    const s = make("section", "ttt");
    if (!pool.length){
      s.appendChild(make("p", "hint", "There are no questions in this game yet."));
      return { section: s, get: () => null, set: () => {}, done: () => true };
    }
    const pickBox = make("div", "ttt-pick");
    pickBox.appendChild(make("p", "", "Who are you playing?"));
    const pr = make("div", "row");
    const vsPc = make("button", "btn-primary", "The computer");
    const vsMate = make("button", "btn-ghost", "A partner next to me");
    vsPc.type = vsMate.type = "button";
    pr.appendChild(vsPc); pr.appendChild(vsMate);
    pickBox.appendChild(pr);
    s.appendChild(pickBox);

    const game = make("div", "ttt-game");
    const status = make("p", "ttt-status");
    status.setAttribute("role", "status");
    const grid = make("div", "ttt-grid");
    const sq = [];
    for (let i = 0; i < 9; i++){
      const c = make("button", "ttt-cell");
      c.type = "button";
      c.addEventListener("click", () => choose(i));
      sq.push(c); grid.appendChild(c);
    }
    const side = make("div", "ttt-side");
    const qBox = make("div", "ttt-q");
    const score = make("p", "ttt-score");
    const after = make("div", "row ttt-after");
    const again = make("button", "btn-primary", "Play again");
    const change = make("button", "btn-ghost", "Change who you play");
    again.type = change.type = "button";
    after.appendChild(again); after.appendChild(change);
    side.appendChild(status); side.appendChild(qBox); side.appendChild(after); side.appendChild(score);
    game.appendChild(grid); game.appendChild(side);
    s.appendChild(game);

    const markSvg = (m) => m === "X" ? hubSvg('<path d="M6 6l12 12M18 6L6 18"/>') : hubSvg('<circle cx="12" cy="12" r="6.5"/>');
    function hubSvg(d){
      const span = make("span", "ttt-mark");
      span.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">' + d + "</svg>";
      return span;
    }
    const who = (m) => mode === "computer" ? (m === "X" ? "You" : "The computer") : m;

    function paint(){
      pickBox.hidden = !!mode;
      game.hidden = !mode;
      sq.forEach((c, i) => {
        c.innerHTML = "";
        if (cells[i]) c.appendChild(markSvg(cells[i]));
        c.dataset.mark = cells[i];
        c.classList.toggle("asking", asking === i);
        c.classList.toggle("won", !!(over && over.line && over.line.indexOf(i) >= 0));
        c.disabled = !!cells[i] || !!over || asking >= 0 || busy || (mode === "computer" && turn === "O");
        c.setAttribute("aria-label", "Square " + (i + 1) + (cells[i] ? ", " + cells[i] : ", empty"));
      });
      if (over){
        status.textContent = !over.mark ? "A draw." :
          mode === "computer" ? (over.mark === "X" ? "You win." : "The computer wins this time.") : over.mark + " wins.";
      } else if (asking < 0){
        status.textContent = busy ? "The computer is thinking." :
          (mode === "computer" ? "Your turn. Pick a square, then answer to take it." : turn + " to play. Pick a square, then answer to take it.");
      }
      status.dataset.mark = over ? over.mark : turn;
      after.hidden = !over;
      change.hidden = !!fixed;
      score.textContent = games ? (mode === "computer" || !mode
        ? "Won " + wins + ", drew " + draws + ", lost " + losses + ". " : "Games played: " + games + ". ") +
        right + " of " + asked + " questions right." : (asked ? right + " of " + asked + " questions right." : "");
    }
    function finish(){
      over = winner(cells);
      if (!over) return false;
      games++;
      if (!over.mark) draws++;
      else if (mode === "computer"){ if (over.mark === "X") wins++; else losses++; }
      else wins++;
      if (ctx.changed) ctx.changed();
      return true;
    }
    function choose(i){
      if (cells[i] || over || asking >= 0 || busy) return;
      asking = i;
      const q = nextQ();
      qBox.innerHTML = "";
      qBox.appendChild(make("p", "ttt-ask", (mode === "partner" ? turn + ": " : "") + q.q));
      const opts = make("div", "ttt-opts");
      const order = shuffled(q.options.length);
      order.forEach(oi => {
        const o = make("button", "btn-ghost ttt-opt", q.options[oi]);
        o.type = "button";
        o.addEventListener("click", () => answer(q, oi, o, opts));
        opts.appendChild(o);
      });
      qBox.appendChild(opts);
      status.textContent = "Answer to take square " + (i + 1) + ".";
      paint();
      const first = opts.querySelector("button");
      if (first) first.focus();
    }
    async function answer(q, oi, btn, opts){
      if (asking < 0) return;
      const ok = (q.answers || [0]).indexOf(oi) >= 0;
      asked++; touched = true;
      if (ok) right++;
      opts.querySelectorAll("button").forEach((o, n) => { o.disabled = true; });
      btn.classList.add(ok ? "right" : "wrong");
      const fb = make("p", "ttt-fb " + (ok ? "ok" : "no"),
        ok ? "Right. The square is yours." : "Not quite. The answer is " + (q.answers || [0]).map(n => q.options[n]).join(" or ") + ". You lose this turn.");
      if (q.why) fb.appendChild(make("span", "ttt-why", " " + q.why));
      qBox.appendChild(fb);
      const cont = make("button", "btn-primary ttt-cont", "Carry on");
      cont.type = "button";
      qBox.appendChild(cont);
      cont.focus();
      if (ctx.changed) ctx.changed();
      await new Promise(r => cont.addEventListener("click", r, { once: true }));
      if (ok) cells[asking] = turn;
      asking = -1;
      qBox.innerHTML = "";
      if (finish()){ paint(); return; }
      turn = turn === "X" ? "O" : "X";
      paint();
      if (mode === "computer" && turn === "O") computer();
    }
    /* Good enough to beat a careless player and easy enough to beat with
       right answers: it always takes a win, usually blocks one, and
       otherwise likes the middle and the corners. */
    async function computer(){
      busy = true; paint();
      await wait(650);
      const free = cells.map((c, i) => c ? -1 : i).filter(i => i >= 0);
      const lineFor = (m) => free.find(i => { const t = cells.slice(); t[i] = m; const w = winner(t); return w && w.mark === m; });
      let pick = lineFor("O");
      if (pick === undefined && Math.random() < 0.7) pick = lineFor("X");
      if (pick === undefined && !cells[4] && Math.random() < 0.6) pick = 4;
      if (pick === undefined){
        const corners = free.filter(i => [0,2,6,8].indexOf(i) >= 0);
        const from = corners.length && Math.random() < 0.6 ? corners : free;
        pick = from[Math.floor(Math.random() * from.length)];
      }
      cells[pick] = "O";
      busy = false;
      if (!finish()) turn = "X";
      paint();
    }
    function reset(){ cells = Array(9).fill(""); turn = "X"; over = null; asking = -1; qBox.innerHTML = ""; paint(); }
    vsPc.addEventListener("click", () => { mode = "computer"; reset(); if (ctx.changed) ctx.changed(); });
    vsMate.addEventListener("click", () => { mode = "partner"; reset(); if (ctx.changed) ctx.changed(); });
    again.addEventListener("click", reset);
    change.addEventListener("click", () => { mode = ""; reset(); });
    paint();

    return {
      section: s,
      get: () => touched || games ? { mode, games, wins, draws, losses, asked, right } : null,
      set: (v) => {
        if (!v || typeof v !== "object") return;
        const n = (k) => Math.max(0, parseInt(v[k], 10) || 0);
        games = n("games"); wins = n("wins"); draws = n("draws"); losses = n("losses"); asked = n("asked"); right = n("right");
        touched = asked > 0;
        if (!fixed && (v.mode === "computer" || v.mode === "partner")) mode = v.mode;
        paint();
      },
      done: () => games > 0
    };
  };
})();
