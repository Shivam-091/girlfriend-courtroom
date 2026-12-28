(function () {
  "use strict";

  const TRANSITION_MS = 850;

  const screens = {
    welcome: document.getElementById("welcome"),
    apology: document.getElementById("apology"),
    loveLetter: document.getElementById("loveLetter"),
    gameIntro: document.getElementById("gameIntro"),
    gameCatch: document.getElementById("gameCatch"),
    gameQuiz: document.getElementById("gameQuiz"),
    gameMemory: document.getElementById("gameMemory"),
    gameDoor: document.getElementById("gameDoor"),
    gameGarden: document.getElementById("gameGarden"),
    mood: document.getElementById("mood"),
    compensation: document.getElementById("compensation"),
    verdict: document.getElementById("verdict"),
    verdictResult: document.getElementById("verdictResult"),
    trophy: document.getElementById("trophy"),
    finale: document.getElementById("finale"),
  };

  const GAME_SCREENS = [
    "gameIntro",
    "gameCatch",
    "gameQuiz",
    "gameMemory",
    "gameDoor",
    "gameGarden",
  ];

  const LETTER_TEXT =
    "My dearest Shivani ❤️\n\nI know I promised to return within an hour, but I ended up being 30 minutes late. I know you were waiting for me, and I'm genuinely sorry.\n\nI never want you to feel that your time doesn't matter to me. You deserve consistency, care, honesty and effort.\n\nI can't undo that moment, but I can make sure my actions show you how much I value you.\n\nYou are incredibly special to me, Shivani.\n\nForever your slightly silly, but very sorry boyfriend. ❤️";

  const MEMORY_DECK = [
    { id: "smile", reveal: "Your beautiful smile." },
    { id: "silly", reveal: "Our silly conversations." },
    { id: "happy", reveal: "The happiness you bring." },
  ];

  const GARDEN_PROMISES = {
    1: "I'll communicate clearly instead of leaving you waiting.",
    2: "I'll respect your time as much as I respect mine.",
    3: "I'll show you through my actions that you matter to me.",
  };

  const TROPHY_AWARD = {
    5: "The Strict Judge Award ⚖️",
    3: "The Soft Heart Award 💗",
    2: "The World's Sweetest Judge Award 👑",
  };

  const CATCH_GOAL = 5;
  const CATCH_SPOTS = [
    [24, 22],
    [70, 18],
    [46, 42],
    [20, 58],
    [76, 55],
    [38, 32],
    [62, 68],
    [50, 72],
  ];

  const CATCH_MESSAGES = [
    "First heart caught—you're already winning at love. 💕",
    "Two hearts! My pixel heart is doing backflips.",
    "Three down. I'd queue forever just to play with you.",
    "Four hearts! You're officially unbeatable.",
    "Five hearts of love—level complete, superstar! ❤️",
  ];

  const QUIZ = [
    {
      question: "Who misses the other person more?",
      options: [
        { label: "She does 💕", response: "Correct in spirit—he misses you right back, nonstop. 🥺" },
        { label: "He does 🥺", response: "Guilty as charged. His Honor agrees: it's probably a tie." },
        { label: "It's a tie! 🤝", response: "The romantics have spoken—and they're both right. ❤️" },
      ],
    },
    {
      question: "Who usually wants longer video calls?",
      options: [
        { label: "She hangs up last 📹", response: "Noted! Next call gets bonus minutes on the house." },
        { label: "He never wants to go 😅", response: "True. 'Bye' is the hardest word in his vocabulary." },
        { label: "We both stall forever ☎️", response: "Perfect answer—endless calls unlocked in theory. ✨" },
      ],
    },
    {
      question: "Who deserves the biggest hug?",
      options: [
        { label: "She does 🤗", response: "Verdict: she gets the biggest hug—and maybe forehead kisses too." },
        { label: "He does (please?) 🥹", response: "Aww—come here, guilty boyfriend needs one too." },
        { label: "We both do 🫶", response: "Maximum hug energy for both players. Level up! ❤️" },
      ],
    },
  ];

  /** In-memory game state only — never persisted. */
  const game = {
    muted: false,
    catchScore: 0,
    catchSpot: 0,
    catchBusy: false,
    catchSpawnTimer: 0,
    quizIndex: 0,
    quizAnswered: false,
    doorUnlocked: false,
    letterOpen: false,
    typewriterTimer: 0,
    typewriterIndex: 0,
    memoryFlipped: [],
    memoryLock: false,
    memoryPairs: 0,
    memoryFirst: null,
    gardenOpen: new Set(),
    interactionLock: false,
    timers: [],
    audioCtx: null,
  };

  const MOOD_ACK = {
    little:
      "Your Honour Shivani, I'll take that as a glimmer of hope. The defence rests… nervously. 🥺",
    quite:
      "Noted, Judge Shivani. The guilty boyfriend is sweating through his virtual tie. 😅",
    extreme:
      "Understood, Your Honour. Extra flowers for Shivani—and zero excuses. 😤",
  };

  const VERDICT_COPY = {
    5: {
      headline: "5 DAYS — No mercy.",
      tagline: "No mercy.",
      note:
        "I accept the court's decision. I still hope to earn your forgiveness, one smile at a time. ❤️",
      tone: "stern",
    },
    3: {
      headline: "3 DAYS — Partial mercy.",
      tagline: "Partial mercy.",
      note:
        "Partial mercy! Thank you, Your Honour. I promise to communicate better and treasure our time together. 🥹",
      tone: "partial",
    },
    2: {
      headline: "2 DAYS — Full mercy.",
      tagline: "Full mercy.",
      note:
        "FULL MERCY! Your Honour, you have officially made this guilty boyfriend the happiest person alive! ❤️",
      tone: "mercy",
    },
  };

  const CONFETTI_COLORS = ["#e8c4b0", "#f9d4dc", "#fffcf8", "#c9a088", "#fde8ec", "#a67c65"];

  /** In-memory only — cleared on refresh. */
  const session = {
    mood: null,
    compensation: new Set(),
    verdict: null,
  };

  let activeId = "welcome";
  let transitioning = false;
  let verdictSubmitting = false;
  const navStack = [];

  const moodAck = document.getElementById("moodAck");
  const moodContinue = document.getElementById("moodContinue");
  const resultDays = document.getElementById("resultDays");
  const resultTagline = document.getElementById("resultTagline");
  const resultNote = document.getElementById("resultNote");
  const verdictStamp = document.getElementById("verdictStamp");
  const celebrationLayer = document.getElementById("celebrationLayer");

  let celebrationRaf = 0;

  function gameSchedule(fn, ms) {
    const id = window.setTimeout(fn, ms);
    game.timers.push(id);
    return id;
  }

  function withGameLock(fn) {
    if (game.interactionLock || transitioning) return;
    game.interactionLock = true;
    fn();
    gameSchedule(() => {
      game.interactionLock = false;
    }, 380);
  }

  function syncMuteButtons() {
    document.querySelectorAll('[data-action="toggle-mute"]').forEach((btn) => {
      btn.setAttribute("aria-pressed", game.muted ? "true" : "false");
    });
  }

  function ensureAudio() {
    if (!game.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      game.audioCtx = new Ctx();
    }
    if (game.audioCtx.state === "suspended") {
      game.audioCtx.resume();
    }
    return game.audioCtx;
  }

  function playGameSound(kind) {
    if (game.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "catch") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "success") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.1, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (kind === "match") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.setValueAtTime(780, now + 0.08);
      osc.frequency.setValueAtTime(920, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === "unlock") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.25);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else {
      osc.type = "square";
      osc.frequency.value = 280;
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  function cleanupGameActivity() {
    game.timers.forEach((id) => window.clearTimeout(id));
    game.timers = [];
    if (game.catchSpawnTimer) {
      window.clearTimeout(game.catchSpawnTimer);
      game.catchSpawnTimer = 0;
    }
    game.catchBusy = false;
    const arena = document.getElementById("catchArena");
    if (arena) {
      arena.querySelectorAll(".game-catch-heart").forEach((el) => el.remove());
    }
  }

  function updateCatchHud() {
    const scoreEl = document.getElementById("catchScore");
    const fillEl = document.getElementById("catchProgressFill");
    const barEl = document.getElementById("catchProgress");
    const pct = (game.catchScore / CATCH_GOAL) * 100;

    if (scoreEl) scoreEl.textContent = String(game.catchScore);
    if (fillEl) fillEl.style.setProperty("--progress", pct + "%");
    if (barEl) barEl.setAttribute("aria-valuenow", String(game.catchScore));
  }

  function spawnCatchHeart() {
    const arena = document.getElementById("catchArena");
    const hint = document.getElementById("catchHint");
    if (!arena || game.catchScore >= CATCH_GOAL) return;
    if (arena.querySelector(".game-catch-heart")) return;

    if (hint) hint.style.opacity = game.catchScore === 0 ? "1" : "0";

    const spot = CATCH_SPOTS[game.catchSpot % CATCH_SPOTS.length];
    game.catchSpot += 1;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "game-catch-heart";
    btn.setAttribute("data-action", "game-catch-heart");
    btn.setAttribute("aria-label", "Catch this heart");
    btn.textContent = "♥";
    btn.style.left = spot[0] + "%";
    btn.style.top = spot[1] + "%";
    arena.appendChild(btn);
  }

  function resetCatchLevel() {
    cleanupGameActivity();
    game.catchScore = 0;
    game.catchSpot = 0;
    updateCatchHud();

    const toast = document.getElementById("catchToast");
    const cont = document.getElementById("catchContinue");
    const hint = document.getElementById("catchHint");
    if (toast) toast.textContent = "";
    if (cont) cont.hidden = true;
    if (hint) hint.style.opacity = "1";

    gameSchedule(spawnCatchHeart, 300);
  }

  function onCatchHeartCollected() {
    if (game.catchBusy) return;
    game.catchBusy = true;

    const heart = document.querySelector("#catchArena .game-catch-heart");
    if (heart) {
      heart.classList.add("game-catch-heart--collected");
      gameSchedule(() => heart.remove(), 320);
    }

    game.catchScore += 1;
    updateCatchHud();
    playGameSound("catch");

    const toast = document.getElementById("catchToast");
    const msg = CATCH_MESSAGES[game.catchScore - 1];
    if (toast && msg) toast.textContent = msg;

    if (game.catchScore >= CATCH_GOAL) {
      playGameSound("success");
      const cont = document.getElementById("catchContinue");
      if (cont) cont.hidden = false;
      const hint = document.getElementById("catchHint");
      if (hint) hint.style.opacity = "0";
      game.catchBusy = false;
      return;
    }

    game.catchSpawnTimer = gameSchedule(() => {
      game.catchBusy = false;
      spawnCatchHeart();
    }, 520);
  }

  function renderQuiz() {
    const q = QUIZ[game.quizIndex];
    const qEl = document.getElementById("quizQuestion");
    const meta = document.getElementById("quizMeta");
    const opts = document.getElementById("quizOptions");
    const toast = document.getElementById("quizToast");
    const cont = document.getElementById("quizContinue");

    if (meta) meta.textContent = "Question " + (game.quizIndex + 1) + " of " + QUIZ.length;
    if (qEl && q) qEl.textContent = q.question;
    if (toast) {
      toast.textContent = "";
      toast.hidden = true;
    }
    if (cont) cont.hidden = true;
    game.quizAnswered = false;

    if (!opts || !q) return;
    opts.innerHTML = "";

    q.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "game-quiz-opt";
      btn.setAttribute("data-action", "game-quiz-answer");
      btn.setAttribute("data-quiz-idx", String(idx));
      btn.textContent = opt.label;
      opts.appendChild(btn);
    });
  }

  function initQuiz() {
    if (game.quizIndex >= QUIZ.length) game.quizIndex = 0;
    renderQuiz();
  }

  function resetQuiz() {
    game.quizIndex = 0;
    renderQuiz();
  }

  function onQuizAnswer(idx) {
    const q = QUIZ[game.quizIndex];
    const toast = document.getElementById("quizToast");
    const cont = document.getElementById("quizContinue");
    if (!q || game.quizAnswered) return;

    game.quizAnswered = true;
    playGameSound("tap");

    document.querySelectorAll(".game-quiz-opt").forEach((btn, i) => {
      btn.disabled = true;
      if (i === idx) btn.classList.add("game-quiz-opt--picked");
    });

    const response = q.options[idx]?.response || "Love wins this round. ❤️";
    if (toast) {
      toast.textContent = response;
      toast.hidden = false;
    }
    if (cont) cont.hidden = false;
  }

  function quizNext() {
    if (!game.quizAnswered) return;
    game.quizIndex += 1;
    if (game.quizIndex >= QUIZ.length) {
      playGameSound("success");
      showScreen("gameMemory");
      return;
    }
    renderQuiz();
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildMemoryCards() {
    const cards = [];
    MEMORY_DECK.forEach((item, i) => {
      cards.push({ uid: "a" + i, pairId: item.id, reveal: item.reveal });
      cards.push({ uid: "b" + i, pairId: item.id, reveal: item.reveal });
    });
    return shuffleArray(cards);
  }

  function resetMemoryGame() {
    game.memoryFlipped = [];
    game.memoryLock = false;
    game.memoryPairs = 0;
    game.memoryFirst = null;
    const grid = document.getElementById("memoryGrid");
    const toast = document.getElementById("memoryToast");
    const cont = document.getElementById("memoryContinue");
    const pairsEl = document.getElementById("memoryPairs");
    if (toast) toast.textContent = "";
    if (cont) cont.hidden = true;
    if (pairsEl) pairsEl.textContent = "0";
    if (!grid) return;
    grid.innerHTML = "";
    const deck = buildMemoryCards();
    deck.forEach((card, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "memory-card";
      btn.setAttribute("data-action", "memory-flip");
      btn.setAttribute("data-index", String(index));
      btn.setAttribute("data-pair", card.pairId);
      btn.setAttribute("aria-label", "Memory card");
      btn.innerHTML =
        '<span class="memory-card__back" aria-hidden="true">♥</span>' +
        '<span class="memory-card__front" aria-hidden="true">' +
        card.reveal +
        "</span>";
      btn._reveal = card.reveal;
      grid.appendChild(btn);
    });
    game.memoryDeck = deck;
  }

  function onMemoryFlip(index) {
    if (game.memoryLock) return;
    const grid = document.getElementById("memoryGrid");
    if (!grid) return;
    const card = grid.querySelector('[data-index="' + index + '"]');
    if (!card || card.classList.contains("memory-card--flipped") || card.classList.contains("memory-card--matched")) {
      return;
    }

    card.classList.add("memory-card--flipped");
    playGameSound("tap");

    if (!game.memoryFirst) {
      game.memoryFirst = { index, pair: card.getAttribute("data-pair"), el: card };
      return;
    }

    const first = game.memoryFirst;
    game.memoryLock = true;

    if (first.pair === card.getAttribute("data-pair") && first.index !== index) {
      card.classList.add("memory-card--matched");
      first.el.classList.add("memory-card--matched");
      game.memoryPairs += 1;
      playGameSound("match");
      const toast = document.getElementById("memoryToast");
      if (toast) toast.textContent = card._reveal || first.el._reveal || "A lovely match! ❤️";
      const pairsEl = document.getElementById("memoryPairs");
      if (pairsEl) pairsEl.textContent = String(game.memoryPairs);
      game.memoryFirst = null;
      game.memoryLock = false;
      if (game.memoryPairs >= 3) {
        playGameSound("success");
        const cont = document.getElementById("memoryContinue");
        if (cont) cont.hidden = false;
      }
      return;
    }

    gameSchedule(() => {
      card.classList.remove("memory-card--flipped");
      first.el.classList.remove("memory-card--flipped");
      game.memoryFirst = null;
      game.memoryLock = false;
    }, 700);
  }

  function initGarden() {
    game.gardenOpen = new Set();
    const summary = document.getElementById("gardenSummary");
    const cont = document.getElementById("gardenContinue");
    if (summary) summary.hidden = true;
    if (cont) cont.hidden = true;
    document.querySelectorAll(".garden-flower").forEach((btn) => {
      btn.classList.remove("garden-flower--open");
      const prom = btn.querySelector(".garden-flower__promise");
      const bud = btn.querySelector(".garden-flower__bud");
      if (prom) {
        prom.textContent = "";
        prom.hidden = true;
      }
      if (bud) bud.hidden = false;
    });
  }

  function openGardenFlower(num) {
    const key = String(num);
    if (game.gardenOpen.has(key)) return;
    game.gardenOpen.add(key);
    const btn = document.querySelector('.garden-flower[data-flower="' + key + '"]');
    if (!btn) return;
    const text = GARDEN_PROMISES[key];
    const prom = btn.querySelector(".garden-flower__promise");
    const bud = btn.querySelector(".garden-flower__bud");
    btn.classList.add("garden-flower--open");
    if (bud) bud.hidden = true;
    if (prom) {
      prom.textContent = text;
      prom.hidden = false;
    }
    playGameSound("catch");
    if (game.gardenOpen.size >= 3) {
      const summary = document.getElementById("gardenSummary");
      const cont = document.getElementById("gardenContinue");
      gameSchedule(() => {
        if (summary) summary.hidden = false;
        if (cont) cont.hidden = false;
        playGameSound("success");
      }, 400);
    }
  }

  function cleanupLetterTypewriter() {
    if (game.typewriterTimer) {
      window.clearInterval(game.typewriterTimer);
      game.typewriterTimer = 0;
    }
  }

  function resetLoveLetter() {
    cleanupLetterTypewriter();
    game.letterOpen = false;
    game.typewriterIndex = 0;
    const envelope = document.getElementById("envelope");
    const letter = document.getElementById("secretLetter");
    const text = document.getElementById("typewriterText");
    const cont = document.getElementById("letterContinue");
    if (envelope) envelope.classList.remove("envelope--open");
    if (letter) letter.hidden = true;
    if (text) text.textContent = "";
    if (cont) cont.hidden = true;
  }

  function finishTypewriter() {
    cleanupLetterTypewriter();
    const text = document.getElementById("typewriterText");
    const cont = document.getElementById("letterContinue");
    if (text) text.textContent = LETTER_TEXT;
    if (cont) cont.hidden = false;
  }

  function startTypewriter() {
    cleanupLetterTypewriter();
    const textEl = document.getElementById("typewriterText");
    if (!textEl) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishTypewriter();
      return;
    }
    textEl.textContent = "";
    game.typewriterIndex = 0;
    game.typewriterTimer = window.setInterval(() => {
      game.typewriterIndex += 1;
      textEl.textContent = LETTER_TEXT.slice(0, game.typewriterIndex);
      if (game.typewriterIndex >= LETTER_TEXT.length) {
        finishTypewriter();
      }
    }, 22);
    game.timers.push(game.typewriterTimer);
  }

  function openLoveLetter() {
    if (game.letterOpen) return;
    game.letterOpen = true;
    playGameSound("unlock");
    const envelope = document.getElementById("envelope");
    const letter = document.getElementById("secretLetter");
    if (envelope) envelope.classList.add("envelope--open");
    if (letter) letter.hidden = false;
    gameSchedule(startTypewriter, 450);
  }

  function renderTrophy() {
    const award = document.getElementById("trophyAward");
    const panel = document.getElementById("trophyPanel");
    const trophyScreen = screens.trophy;
    const title = TROPHY_AWARD[session.verdict] || "Shivani's Love Award 💗";
    if (award) award.textContent = title;
    if (panel) {
      panel.classList.remove("trophy-panel--pop");
      void panel.offsetWidth;
      panel.classList.add("trophy-panel--pop");
    }
    if (trophyScreen) {
      trophyScreen.classList.add("trophy--entrance");
      window.setTimeout(() => trophyScreen.classList.remove("trophy--entrance"), 1100);
    }
  }

  function spawnStars() {
    const field = document.getElementById("starsField");
    if (!field || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    field.innerHTML = "";
    const count = window.innerWidth < 420 ? 12 : 20;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.className = "star-float";
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 100 + "%";
      s.style.animationDelay = Math.random() * 4 + "s";
      s.style.animationDuration = 2 + Math.random() * 3 + "s";
      field.appendChild(s);
    }
  }

  function resetFullAdventure() {
    cleanupGameActivity();
    cleanupLetterTypewriter();
    resetLoveLetter();
    game.catchScore = 0;
    game.catchSpot = 0;
    game.quizIndex = 0;
    game.quizAnswered = false;
    game.doorUnlocked = false;
    game.memoryPairs = 0;
    game.gardenOpen = new Set();
    session.mood = null;
    session.compensation.clear();
    session.verdict = null;
    navStack.length = 0;
    document.querySelectorAll('[data-choice="mood"]').forEach((btn) => {
      btn.classList.remove("choice-card--selected");
      btn.setAttribute("aria-checked", "false");
    });
    document.querySelectorAll('[data-choice="compensation"]').forEach((btn) => {
      btn.classList.remove("choice-card--selected");
      btn.setAttribute("aria-pressed", "false");
    });
    if (moodContinue) moodContinue.disabled = true;
    if (moodAck) moodAck.hidden = true;
    const hug = document.getElementById("hugReveal");
    if (hug) hug.hidden = true;
    clearCelebration();
  }

  function initDoor() {
    game.doorUnlocked = false;
    const door = document.getElementById("forgivenessDoor");
    const reveal = document.getElementById("doorReveal");
    const prompt = document.getElementById("doorPrompt");
    const cont = document.getElementById("doorContinue");

    if (door) door.classList.remove("forgiveness-door--unlocked");
    if (reveal) reveal.hidden = true;
    if (prompt) prompt.hidden = false;
    if (cont) cont.hidden = true;
  }

  function unlockDoor() {
    if (game.doorUnlocked) return;
    game.doorUnlocked = true;
    playGameSound("unlock");

    const door = document.getElementById("forgivenessDoor");
    const reveal = document.getElementById("doorReveal");
    const prompt = document.getElementById("doorPrompt");
    const cont = document.getElementById("doorContinue");

    if (door) door.classList.add("forgiveness-door--unlocked");
    if (prompt) prompt.hidden = true;
    if (reveal) reveal.hidden = false;
    gameSchedule(() => {
      if (cont) cont.hidden = false;
      playGameSound("success");
    }, 650);
  }

  function replayQuest() {
    cleanupGameActivity();
    game.catchScore = 0;
    game.catchSpot = 0;
    game.quizIndex = 0;
    game.quizAnswered = false;
    game.doorUnlocked = false;
    game.memoryPairs = 0;
    game.gardenOpen = new Set();
    showScreen("gameIntro");
  }

  function onScreenActivated(screenId) {
    if (screenId === "loveLetter") resetLoveLetter();
    if (screenId === "gameCatch") resetCatchLevel();
    if (screenId === "gameQuiz") initQuiz();
    if (screenId === "gameMemory") resetMemoryGame();
    if (screenId === "gameDoor") initDoor();
    if (screenId === "gameGarden") initGarden();
    if (screenId === "trophy") renderTrophy();
    if (screenId === "finale") {
      initFinale();
      spawnStars();
      const fin = screens.finale;
      if (fin) {
        fin.classList.add("finale--entrance");
        window.setTimeout(() => fin.classList.remove("finale--entrance"), 1200);
      }
    }
    if (GAME_SCREENS.includes(screenId)) syncMuteButtons();
  }

  function spawnHearts() {
    const field = document.getElementById("heartsField");
    if (!field || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const count = window.innerWidth < 480 ? 10 : 16;

    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.className = "heart-float";
      el.style.left = Math.random() * 100 + "%";
      el.style.setProperty("--drift", Math.random() * 60 - 30 + "px");
      el.style.animationDuration = 14 + Math.random() * 12 + "s";
      el.style.animationDelay = Math.random() * 14 + "s";
      field.appendChild(el);
    }
  }

  function showScreen(targetId, options = {}) {
    const { recordHistory = true } = options;

    if (transitioning || targetId === activeId || !screens[targetId]) return false;

    const leavingGame =
      GAME_SCREENS.includes(activeId) &&
      (!GAME_SCREENS.includes(targetId) || activeId !== targetId);
    if (leavingGame) {
      cleanupGameActivity();
    }
    if (activeId === "loveLetter" && targetId !== "loveLetter") {
      cleanupLetterTypewriter();
    }
    if (activeId === "finale" && targetId !== "finale") {
      const field = document.getElementById("starsField");
      if (field) field.innerHTML = "";
    }

    const current = screens[activeId];
    const next = screens[targetId];
    transitioning = true;

    if (recordHistory && activeId) {
      navStack.push(activeId);
    }

    current.classList.add("screen--leaving");
    current.classList.remove("screen--active");
    current.setAttribute("aria-hidden", "true");

    next.removeAttribute("hidden");
    next.style.display = "block";
    next.scrollTop = 0;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        next.classList.add("screen--active");
        next.setAttribute("aria-hidden", "false");
      });
    });

    window.setTimeout(() => {
      const leavingVerdictResult = activeId === "verdictResult" && targetId !== "verdictResult";

      current.classList.remove("screen--leaving");
      current.setAttribute("hidden", "");
      current.style.display = "";
      activeId = targetId;
      transitioning = false;
      if (typeof next.focus === "function") {
        next.tabIndex = -1;
        next.focus({ preventScroll: true });
      }
      if (targetId === "verdictResult") {
        onVerdictResultShown();
      } else if (leavingVerdictResult) {
        clearCelebration();
      }
      if (GAME_SCREENS.includes(targetId) || targetId === "loveLetter") {
        onScreenActivated(targetId);
      } else if (targetId === "trophy" || targetId === "finale") {
        onScreenActivated(targetId);
      }
    }, TRANSITION_MS);

    return true;
  }

  function goBack() {
    if (transitioning || navStack.length === 0) return;
    if (activeId === "verdictResult") {
      clearCelebration();
    }
    const previous = navStack.pop();
    showScreen(previous, { recordHistory: false });
  }

  function clearCelebration() {
    if (celebrationRaf) {
      cancelAnimationFrame(celebrationRaf);
      celebrationRaf = 0;
    }
    if (celebrationLayer) {
      celebrationLayer.innerHTML = "";
      celebrationLayer.hidden = true;
    }
  }

  function launchConfetti(options) {
    const opts = options || {};
    const showHeart = opts.showHeart !== false;
    const duration = opts.duration || 3200;
    const particleCount =
      opts.particleCount || (window.innerWidth < 420 ? 52 : 78);

    clearCelebration();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!celebrationLayer) return;

    celebrationLayer.hidden = false;

    if (showHeart) {
      const heart = document.createElement("div");
      heart.className = "celebration-heart";
      heart.textContent = "❤️";
      celebrationLayer.appendChild(heart);
    }

    const canvas = document.createElement("canvas");
    canvas.className = "celebration-canvas";
    celebrationLayer.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();

    const particles = [];

    for (let i = 0; i < particleCount; i++) {
      const isHeart = i % 9 === 0;
      particles.push({
        x: Math.random() * window.innerWidth,
        y: -20 - Math.random() * window.innerHeight * 0.4,
        w: isHeart ? 10 + Math.random() * 6 : 5 + Math.random() * 5,
        h: isHeart ? 10 + Math.random() * 6 : 8 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.08,
        vy: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 1.4,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        heart: isHeart,
        alpha: 0.55 + Math.random() * 0.4,
      });
    }

    const start = performance.now();

    function drawHeart(x, y, size, color, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.font = size + "px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♥", x, y);
      ctx.restore();
    }

    function tick(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.spin;
        p.vx *= 0.995;

        if (p.heart) {
          drawHeart(p.x, p.y, p.w * 1.4, p.color, p.alpha * (1 - elapsed / duration));
          return;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha * (1 - elapsed / duration);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (elapsed < duration) {
        celebrationRaf = requestAnimationFrame(tick);
      } else {
        clearCelebration();
      }
    }

    celebrationRaf = requestAnimationFrame(tick);
  }

  function launchFullMercyCelebration() {
    if (session.verdict !== "2") return;
    launchConfetti({ showHeart: true, duration: 3200 });
  }

  function goToTrophy() {
    if (!session.verdict || transitioning) return;
    const result = screens.verdictResult;
    if (result) result.classList.add("verdict-result--celebrating");
    playGameSound("success");
    launchConfetti({
      showHeart: true,
      duration: 2800,
      particleCount: window.innerWidth < 420 ? 48 : 72,
    });
    window.setTimeout(() => {
      if (result) result.classList.remove("verdict-result--celebrating");
      showScreen("trophy");
    }, 520);
  }

  function goToFinale() {
    if (transitioning) return;
    const trophy = screens.trophy;
    if (trophy) trophy.classList.add("trophy--departing");
    playGameSound("unlock");
    launchConfetti({
      showHeart: true,
      duration: 2600,
      particleCount: window.innerWidth < 420 ? 38 : 56,
    });
    window.setTimeout(() => {
      if (trophy) trophy.classList.remove("trophy--departing");
      showScreen("finale");
    }, 500);
  }

  function initFinale() {
    const hug = document.getElementById("hugReveal");
    const btn = document.getElementById("hugBtn");
    if (hug) {
      hug.hidden = true;
      hug.classList.remove("hug-reveal--active");
    }
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute("aria-disabled");
      btn.classList.remove("hug-btn--sent");
    }
  }

  function setMood(value) {
    session.mood = value;

    document.querySelectorAll('[data-choice="mood"]').forEach((btn) => {
      const selected = btn.getAttribute("data-value") === value;
      btn.classList.toggle("choice-card--selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    if (moodAck && MOOD_ACK[value]) {
      moodAck.textContent = MOOD_ACK[value];
      moodAck.hidden = false;
      moodAck.style.animation = "none";
      void moodAck.offsetWidth;
      moodAck.style.animation = "";
    }

    if (moodContinue) {
      moodContinue.disabled = false;
    }
  }

  function toggleCompensation(value) {
    const btn = document.querySelector(
      `[data-choice="compensation"][data-value="${value}"]`
    );
    if (!btn) return;

    if (session.compensation.has(value)) {
      session.compensation.delete(value);
      btn.classList.remove("choice-card--selected");
      btn.setAttribute("aria-pressed", "false");
    } else {
      session.compensation.add(value);
      btn.classList.add("choice-card--selected");
      btn.setAttribute("aria-pressed", "true");
    }
  }

  function renderVerdictResult() {
    const copy = VERDICT_COPY[session.verdict];
    if (!copy) return;

    if (resultDays) resultDays.textContent = copy.headline;
    if (resultTagline) resultTagline.textContent = copy.tagline;
    if (resultNote) resultNote.textContent = copy.note;

    if (verdictStamp) {
      verdictStamp.className = "verdict-stamp verdict-stamp--" + copy.tone;
      const seal = verdictStamp.querySelector(".verdict-stamp__seal");
      if (seal) {
        seal.style.animation = "none";
        void seal.offsetWidth;
        seal.style.animation = "";
      }
    }

    const resultScreen = screens.verdictResult;
    if (resultScreen) {
      resultScreen.classList.toggle("verdict-result--mercy", session.verdict === "2");
    }
  }

  function replayVerdictAnimation() {
    renderVerdictResult();
    if (!verdictStamp) return;
    verdictStamp.style.animation = "none";
    void verdictStamp.offsetWidth;
    verdictStamp.style.animation = "";
  }

  function onVerdictResultShown() {
    clearCelebration();
    replayVerdictAnimation();
    if (session.verdict === "2") {
      window.setTimeout(launchFullMercyCelebration, 350);
    }
  }

  function pickVerdict(value) {
    if (verdictSubmitting || transitioning) return;
    verdictSubmitting = true;
    session.verdict = value;

    document.querySelectorAll('[data-choice="verdict"]').forEach((btn) => {
      const selected = btn.getAttribute("data-value") === value;
      btn.classList.toggle("verdict-card--picked", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    renderVerdictResult();

    window.setTimeout(() => {
      showScreen("verdictResult");
      verdictSubmitting = false;
    }, 420);
  }

  function buildWhatsAppText() {
    const copy = VERDICT_COPY[session.verdict];
    if (!copy) return "";
    return (
      "A Case for Forgiveness ❤️\n\nMy verdict: " +
      copy.headline +
      "\n\n(Sent from our little courtroom—just the verdict, nothing else.)"
    );
  }

  function openWhatsApp() {
    if (!session.verdict) return;
    const text = buildWhatsAppText();
    const url = "https://wa.me/?text=" + encodeURIComponent(text);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function onAppClick(event) {
    const activeScreen = screens[activeId];
    if (!activeScreen || !activeScreen.contains(event.target)) return;

    const target = event.target.closest("[data-action],[data-choice]");
    if (!target) return;

    if (target.hasAttribute("data-choice")) {
      const kind = target.getAttribute("data-choice");
      const value = target.getAttribute("data-value");

      if (kind === "mood") {
        setMood(value);
        return;
      }
      if (kind === "compensation") {
        toggleCompensation(value);
        return;
      }
      if (kind === "verdict") {
        pickVerdict(value);
        return;
      }
    }

    const action = target.getAttribute("data-action");
    if (!action) return;

    switch (action) {
      case "goto-apology":
        showScreen("apology");
        break;
      case "goto-love-letter":
        showScreen("loveLetter");
        break;
      case "open-letter":
        withGameLock(openLoveLetter);
        break;
      case "goto-game-intro":
        showScreen("gameIntro");
        break;
      case "goto-game-catch":
        showScreen("gameCatch");
        break;
      case "goto-game-quiz":
        if (game.catchScore >= CATCH_GOAL) showScreen("gameQuiz");
        break;
      case "goto-game-door":
        showScreen("gameDoor");
        break;
      case "goto-garden":
        showScreen("gameGarden");
        break;
      case "goto-mood":
        showScreen("mood");
        break;
      case "goto-trophy":
        goToTrophy();
        break;
      case "goto-finale":
        goToFinale();
        break;
      case "goto-compensation":
        if (session.mood) showScreen("compensation");
        break;
      case "goto-verdict":
        showScreen("verdict");
        break;
      case "game-skip":
        cleanupGameActivity();
        showScreen("mood");
        break;
      case "game-restart-catch":
        withGameLock(resetCatchLevel);
        break;
      case "game-restart-quiz":
        withGameLock(resetQuiz);
        break;
      case "game-replay-quest":
        withGameLock(replayQuest);
        break;
      case "game-restart-memory":
        withGameLock(resetMemoryGame);
        break;
      case "replay-adventure":
        withGameLock(() => {
          resetFullAdventure();
          showScreen("welcome", { recordHistory: false });
        });
        break;
      case "memory-flip": {
        const idx = parseInt(target.getAttribute("data-index"), 10);
        if (!Number.isNaN(idx) && !transitioning) onMemoryFlip(idx);
        break;
      }
      case "garden-flower": {
        const flower = target.getAttribute("data-flower");
        if (flower && !transitioning) openGardenFlower(flower);
        break;
      }
      case "virtual-hug":
        withGameLock(() => {
          const hug = document.getElementById("hugReveal");
          const btn = document.getElementById("hugBtn");
          if (hug) {
            hug.hidden = false;
            hug.classList.add("hug-reveal--active");
          }
          if (btn) {
            btn.disabled = true;
            btn.setAttribute("aria-disabled", "true");
            btn.classList.add("hug-btn--sent");
          }
          playGameSound("success");
          launchConfetti({
            showHeart: true,
            duration: 2200,
            particleCount: window.innerWidth < 420 ? 36 : 50,
          });
        });
        break;
      case "game-catch-heart":
        withGameLock(onCatchHeartCollected);
        break;
      case "game-quiz-answer": {
        const idx = parseInt(target.getAttribute("data-quiz-idx"), 10);
        if (!Number.isNaN(idx)) withGameLock(() => onQuizAnswer(idx));
        break;
      }
      case "game-quiz-next":
        withGameLock(quizNext);
        break;
      case "game-unlock-door":
        withGameLock(unlockDoor);
        break;
      case "toggle-mute":
        game.muted = !game.muted;
        syncMuteButtons();
        if (!game.muted) playGameSound("tap");
        break;
      case "back":
        goBack();
        break;
      case "whatsapp":
        openWhatsApp();
        break;
      default:
        break;
    }
  }

  document.getElementById("app")?.addEventListener("click", onAppClick);

  spawnHearts();
})();