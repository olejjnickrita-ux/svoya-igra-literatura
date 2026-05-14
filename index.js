/* global GAME_DATA, TEAMS, SPECIALS */

(() => {
  const $ = (id) => document.getElementById(id);

  const introScreen = $("introScreen");
  const startGameBtn = $("startGameBtn");
  const gameScreen = $("gameScreen");
  const roundNameEl = $("roundName");
  const chooserNameEl = $("chooserName");
  const statusLineEl = $("statusLine");
  const prevRoundBtn = $("prevRoundBtn");
  const nextRoundBtn = $("nextRoundBtn");
  const resetBtn = $("resetBtn");
  const playersEl = $("players");
  const gridEl = $("grid");
  const modalOverlay = $("modalOverlay");
  const modalCloseBtn = $("modalCloseBtn");
  const qMeta1 = $("qMeta1");
  const qMeta2 = $("qMeta2");
  const questionTextEl = $("questionText");
  const mediaWrap = $("mediaWrap");
  const answerBox = $("answerBox");
  const answerTextEl = $("answerText");
  const timerBtn = $("timerBtn");
  const showAnswerBtn = $("showAnswerBtn");
  const whoAnswersSelect = $("whoAnswersSelect");
  const correctBtn = $("correctBtn");
  const wrongBtn = $("wrongBtn");
  const closeNoScoreBtn = $("closeNoScoreBtn");
  const toastEl = $("toast");

  const TEAMS_SAFE = Array.isArray(TEAMS) && TEAMS.length ? TEAMS : [
    { id: "t1", name: "Команда 1" },
    { id: "t2", name: "Команда 2" },
    { id: "t3", name: "Команда 3" },
  ];

  const rounds = GAME_DATA && Array.isArray(GAME_DATA.rounds) ? GAME_DATA.rounds : [];
  const prices = [100, 200, 300, 400, 500];

  const audio = {
    categories: SPECIALS?.categoriesSound ? new Audio(SPECIALS.categoriesSound) : null,
    timer: SPECIALS?.timerSound ? new Audio(SPECIALS.timerSound) : null,
  };

  const state = {
    roundIndex: 0,
    chooserTeamId: TEAMS_SAFE[0].id,
    scores: Object.fromEntries(TEAMS_SAFE.map((t) => [t.id, 0])),
    used: {},
    current: null,
    timer: { left: 0, intervalId: null },
  };

  function playSound(aud) {
    if (!aud) return;
    try {
      aud.currentTime = 0;
      const p = aud.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(() => toastEl.classList.remove("show"), 1500);
  }

  function setStatus(message) {
    if (statusLineEl) statusLineEl.textContent = message;
  }

  function teamName(id) {
    return TEAMS_SAFE.find((t) => t.id === id)?.name || "—";
  }

  function roundTitle(index) {
    return rounds[index]?.name || `Раунд ${index + 1}`;
  }

  function clamp(number, min, max) {
    return Math.max(min, Math.min(max, number));
  }

  function isUsed(r, c, value) {
    return Boolean(state.used?.[r]?.[c]?.[value]);
  }

  function markUsed(r, c, value) {
    if (!state.used[r]) state.used[r] = {};
    if (!state.used[r][c]) state.used[r][c] = {};
    state.used[r][c][value] = true;
  }

  function buildSelectOptions(selectEl) {
    if (!selectEl) return;
    selectEl.innerHTML = "";
    TEAMS_SAFE.forEach((team) => {
      const option = document.createElement("option");
      option.value = team.id;
      option.textContent = team.name;
      selectEl.appendChild(option);
    });
  }

  function renderHeader() {
    if (roundNameEl) roundNameEl.textContent = roundTitle(state.roundIndex);
    if (chooserNameEl) chooserNameEl.textContent = teamName(state.chooserTeamId);

    [...(playersEl?.querySelectorAll(".playerCard") || [])].forEach((card) => {
      card.classList.toggle("active", card.getAttribute("data-team") === state.chooserTeamId);
    });
  }

  function renderPlayers() {
    if (!playersEl) return;
    playersEl.innerHTML = "";

    TEAMS_SAFE.forEach((team) => {
      const card = document.createElement("div");
      card.className = "playerCard";
      card.setAttribute("data-team", team.id);

      const head = document.createElement("div");
      head.className = "playerHead";

      const name = document.createElement("div");
      name.className = "playerName";
      name.innerHTML = `<span class="dot"></span>${team.name}`;

      const score = document.createElement("div");
      score.className = "score";
      score.textContent = String(state.scores[team.id] ?? 0);

      head.appendChild(name);
      head.appendChild(score);

      const actions = document.createElement("div");
      actions.className = "playerActions";

      const chooseBtn = document.createElement("button");
      chooseBtn.className = "btn";
      chooseBtn.textContent = "Выбирает";
      chooseBtn.addEventListener("click", () => {
        state.chooserTeamId = team.id;
        renderHeader();
        toast(`Теперь выбирает: ${team.name}`);
      });

      const plusBtn = document.createElement("button");
      plusBtn.className = "btn";
      plusBtn.textContent = "+100";
      plusBtn.addEventListener("click", () => {
        state.scores[team.id] = (state.scores[team.id] ?? 0) + 100;
        renderPlayers();
      });

      actions.appendChild(chooseBtn);
      actions.appendChild(plusBtn);
      card.appendChild(head);
      card.appendChild(actions);
      playersEl.appendChild(card);
    });

    renderHeader();
  }

  function renderBoard() {
    if (!gridEl) return;
    const round = rounds[state.roundIndex];
    const categories = round?.categories || [];

    gridEl.style.gridTemplateColumns = `2.7fr repeat(${prices.length}, 1fr)`;
    gridEl.innerHTML = "";

    const empty = document.createElement("div");
    empty.className = "cell header";
    gridEl.appendChild(empty);

    prices.forEach((value) => {
      const cell = document.createElement("div");
      cell.className = "cell header priceHeader";
      cell.textContent = String(value);
      gridEl.appendChild(cell);
    });

    categories.forEach((category, cIndex) => {
      const topicCell = document.createElement("div");
      topicCell.className = "cell header topicCell";
      topicCell.textContent = String(category.title || "ТЕМА").toUpperCase();
      gridEl.appendChild(topicCell);

      prices.forEach((value) => {
        const question = (category.questions || []).find((q) => Number(q.value) === value);
        const cell = document.createElement("div");
        cell.className = "cell";

        if (question) {
          const button = document.createElement("button");
          button.className = "questionBtn";
          button.textContent = String(value);
          if (isUsed(state.roundIndex, cIndex, value)) {
            button.classList.add("used");
            button.disabled = true;
          }
          button.addEventListener("click", () => openQuestion(state.roundIndex, cIndex, question));
          cell.appendChild(button);
        }

        gridEl.appendChild(cell);
      });
    });

    setStatus("Выберите вопрос.");
  }

  function renderAll() {
    renderPlayers();
    renderBoard();
    renderHeader();
  }

  function renderMedia(question) {
    if (!mediaWrap) return;
    mediaWrap.style.display = "none";
    mediaWrap.innerHTML = "";

    const media = question.media;
    if (!media?.kind || !media?.src) return;

    mediaWrap.style.display = "grid";
    if (media.kind === "img") {
      const img = document.createElement("img");
      img.src = media.src;
      img.alt = "Иллюстрация к вопросу";
      mediaWrap.appendChild(img);
    }
    if (media.kind === "video") {
      const video = document.createElement("video");
      video.src = media.src;
      video.controls = true;
      video.playsInline = true;
      mediaWrap.appendChild(video);
    }
  }

  function openQuestion(rIndex, cIndex, question) {
    const round = rounds[rIndex];
    const category = round.categories[cIndex];

    state.current = { rIndex, cIndex, question };

    if (qMeta1) qMeta1.textContent = `${roundTitle(rIndex)} · ${category.title}`;
    if (qMeta2) qMeta2.textContent = `Цена: ${question.value}`;
    if (questionTextEl) questionTextEl.textContent = question.text || "—";
    if (answerTextEl) answerTextEl.textContent = question.answer || "Ответ не указан";
    answerBox?.classList.remove("show");

    buildSelectOptions(whoAnswersSelect);
    if (whoAnswersSelect) whoAnswersSelect.value = state.chooserTeamId;

    renderMedia(question);
    modalOverlay?.classList.add("show");
    setStatus("Выберите команду и отметьте результат ответа.");
  }

  function stopTimer() {
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    state.timer.left = 0;
    if (timerBtn) timerBtn.textContent = "⏱ 30 сек";
    if (audio.timer) {
      try { audio.timer.pause(); audio.timer.currentTime = 0; } catch (_) {}
    }
  }

  function startTimer30() {
    if (!modalOverlay?.classList.contains("show")) return;
    stopTimer();
    state.timer.left = 30;
    if (timerBtn) timerBtn.textContent = `⏱ ${state.timer.left} сек`;
    playSound(audio.timer);
    state.timer.intervalId = setInterval(() => {
      state.timer.left -= 1;
      if (timerBtn) timerBtn.textContent = `⏱ ${state.timer.left} сек`;
      if (state.timer.left <= 0) {
        stopTimer();
        toast("Время вышло");
      }
    }, 1000);
  }

  function toggleAnswer() {
    answerBox?.classList.toggle("show");
  }

  function closeQuestion() {
    stopTimer();
    modalOverlay?.classList.remove("show");
    state.current = null;
    try {
      const video = mediaWrap?.querySelector("video");
      if (video) video.pause();
    } catch (_) {}
  }

  function applyResult(isCorrect) {
    if (!state.current) return;

    const teamId = whoAnswersSelect?.value;
    if (!teamId) {
      toast("Выберите команду");
      return;
    }

    const { rIndex, cIndex, question } = state.current;
    const points = Number(question.value || 0);

    state.scores[teamId] = (state.scores[teamId] ?? 0) + (isCorrect ? points : -points);
    if (isCorrect) state.chooserTeamId = teamId;
    markUsed(rIndex, cIndex, question.value);

    closeQuestion();
    renderAll();
    setStatus(`${isCorrect ? "Верно" : "Неверно"}: ${teamName(teamId)} ${isCorrect ? "+" : "−"}${points}`);
  }

  function changeRound(delta) {
    const next = clamp(state.roundIndex + delta, 0, rounds.length - 1);
    if (next === state.roundIndex) return;
    state.roundIndex = next;
    playSound(audio.categories);
    renderAll();
    toast(`Раунд ${next + 1}`);
  }

  function resetGame() {
    state.roundIndex = 0;
    state.chooserTeamId = TEAMS_SAFE[0].id;
    state.scores = Object.fromEntries(TEAMS_SAFE.map((t) => [t.id, 0]));
    state.used = {};
    closeQuestion();
    renderAll();
    toast("Сброс выполнен");
  }

  document.addEventListener("DOMContentLoaded", () => {
    startGameBtn?.addEventListener("click", () => {
      introScreen?.classList.remove("show");
      gameScreen?.classList.remove("hidden");
      playSound(audio.categories);
      renderAll();
      toast("Игра началась");
    });

    prevRoundBtn?.addEventListener("click", () => changeRound(-1));
    nextRoundBtn?.addEventListener("click", () => changeRound(1));
    resetBtn?.addEventListener("click", resetGame);
    modalCloseBtn?.addEventListener("click", closeQuestion);
    modalOverlay?.addEventListener("click", (event) => {
      if (event.target === modalOverlay) closeQuestion();
    });
    timerBtn?.addEventListener("click", startTimer30);
    showAnswerBtn?.addEventListener("click", toggleAnswer);
    correctBtn?.addEventListener("click", () => applyResult(true));
    wrongBtn?.addEventListener("click", () => applyResult(false));
    closeNoScoreBtn?.addEventListener("click", closeQuestion);

    document.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === "escape") closeQuestion();
      if (key === "r") startTimer30();
      if (key === "a") toggleAnswer();
    });

    setStatus("Нажмите «Начать игру».");
  });
})();
