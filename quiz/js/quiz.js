(function () {
  const DATA = window.QUIZ_DATA || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const state = {
    mode: null,
    questions: [],
    index: 0,
    score: 0,
    answered: false,
    orderSelection: []
  };

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function renderHome() {
    const root = $("#quizRoot");
    root.innerHTML = `
      <div class="quiz-card">
        <h2 class="quiz-title">Выбери эпоху</h2>
        <p class="quiz-desc">Проверь себя по одному из разделов: вопросы на выбор ответа, биографии, даты и хронологический порядок.</p>
        <div class="quiz-grid">
          <button class="quiz-option-btn" data-mode="rurikids">
            <strong>Рюриковичи</strong>
            <span>862–1598</span>
          </button>
          <button class="quiz-option-btn" data-mode="romanovs">
            <strong>Романовы</strong>
            <span>1613–1917</span>
          </button>
          <button class="quiz-option-btn" data-mode="soviet_modern">
            <strong>Советская эпоха и современность</strong>
            <span>1917–н.в.</span>
          </button>
        </div>
      </div>`;

    $$(".quiz-option-btn", root).forEach(b => {
      b.addEventListener("click", () => startMode(b.dataset.mode));
    });
  }

  function startMode(mode) {
    state.mode = mode;
    state.questions = shuffle((DATA[mode] || []).slice()).slice(0, 8);
    state.index = 0;
    state.score = 0;
    state.answered = false;
    state.orderSelection = [];
    renderQuestion();
  }

  function renderQuestion() {
    const root = $("#quizRoot");
    const q = state.questions[state.index];
    if (!q) return renderResult();

    state.answered = false;

    if (q.type === "order") {
      state.orderSelection = shuffle(q.items.slice());
      renderOrderQuestion(q);
      return;
    }

    const optionsHTML = q.options.map((opt, i) =>
      `<button class="answer-btn" data-idx="${i}">${esc(opt)}</button>`
    ).join("");

    root.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-footer" style="margin-top:0;margin-bottom:12px">
          <span class="progress">Вопрос ${state.index + 1} из ${state.questions.length}</span>
          <span class="progress">Очки: ${state.score}</span>
        </div>
        <h2 class="question-text">${esc(q.q)}</h2>
        <div class="answers">${optionsHTML}</div>
        <div id="explainArea"></div>
        <div class="quiz-footer">
          <button class="btn" id="backToHome">← К выбору эпохи</button>
          <button class="btn primary" id="nextBtn" disabled>Далее →</button>
        </div>
      </div>`;

    $$(".answer-btn", root).forEach(btn => {
      btn.addEventListener("click", () => {
        if (state.answered) return;
        state.answered = true;
        const idx = +btn.dataset.idx;
        const isCorrect = idx === q.answer;
        if (isCorrect) state.score++;

        $$(".answer-btn", root).forEach((b, i) => {
          if (i === q.answer) b.classList.add("correct");
          else if (i === idx && !isCorrect) b.classList.add("wrong");
          b.disabled = true;
        });

        $("#explainArea").innerHTML = `
          <div class="explanation">
            ${isCorrect ? "✅ Верно! " : "❌ Неверно. "}${esc(q.explanation || "")}
          </div>`;
        $("#nextBtn").disabled = false;
      });
    });

    $("#nextBtn").addEventListener("click", () => {
      state.index++;
      renderQuestion();
    });
    $("#backToHome").addEventListener("click", renderHome);
  }

  function renderOrderQuestion(q) {
    const root = $("#quizRoot");
    root.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-footer" style="margin-top:0;margin-bottom:12px">
          <span class="progress">Вопрос ${state.index + 1} из ${state.questions.length}</span>
          <span class="progress">Очки: ${state.score}</span>
        </div>
        <h2 class="question-text">${esc(q.q)}</h2>
        <div class="order-list" id="orderList"></div>
        <div id="explainArea"></div>
        <div class="quiz-footer">
          <button class="btn" id="backToHome">← К выбору эпохи</button>
          <button class="btn primary" id="checkOrderBtn">Проверить</button>
          <button class="btn primary" id="nextBtn" disabled>Далее →</button>
        </div>
      </div>`;

    renderOrderList(q);

    $("#checkOrderBtn").addEventListener("click", () => {
      if (state.answered) return;
      state.answered = true;
      const list = $$(".order-item", root).map(el => el.dataset.value);
      const correct = q.items;
      const ok = list.every((v, i) => v === correct[i]);
      if (ok) state.score++;

      $("#explainArea").innerHTML = `
        <div class="explanation">
          ${ok ? "✅ Верно! " : "❌ Неверно. "}${esc(q.explanation || "")}
        </div>`;

      $("#checkOrderBtn").disabled = true;
      $("#nextBtn").disabled = false;
      $$(".order-item", root).forEach(el => {
        el.draggable = false;
        el.style.cursor = "default";
      });
    });

    $("#nextBtn").addEventListener("click", () => {
      state.index++;
      renderQuestion();
    });
    $("#backToHome").addEventListener("click", renderHome);
  }

  function renderOrderList(q) {
    const list = $("#orderList");
    list.innerHTML = state.orderSelection.map((v, i) => `
      <div class="order-item" draggable="true" data-value="${esc(v)}">
        <span class="handle">≡</span>
        <span class="num">${i + 1}</span>
        <span style="flex:1">${esc(v)}</span>
        <span class="order-arrows">
          <button class="arrow-btn" data-dir="up" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="arrow-btn" data-dir="down" ${i === state.orderSelection.length - 1 ? "disabled" : ""}>↓</button>
        </span>
      </div>`).join("");

    function refresh() {
      renderOrderList(q);
    }

    $$(".arrow-btn", list).forEach(btn => {
      btn.addEventListener("click", e => {
        if (state.answered) return;
        const item = btn.closest(".order-item");
        const idx = Array.from(list.children).indexOf(item);
        const dir = btn.dataset.dir;
        const target = dir === "up" ? idx - 1 : idx + 1;
        if (target < 0 || target >= state.orderSelection.length) return;

        const tmp = state.orderSelection[idx];
        state.orderSelection[idx] = state.orderSelection[target];
        state.orderSelection[target] = tmp;
        refresh();
      });
    });

    let dragged = null;

    $$(".order-item", list).forEach(el => {
      el.addEventListener("dragstart", () => {
        if (state.answered) return;
        dragged = el;
        el.classList.add("dragging");
      });
      el.addEventListener("dragend", () => {
        el.classList.remove("dragging");
        dragged = null;
      });
      el.addEventListener("dragover", e => {
        e.preventDefault();
        if (!dragged || dragged === el || state.answered) return;
        const rect = el.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        list.insertBefore(dragged, before ? el : el.nextSibling);
      });
      el.addEventListener("drop", () => {
        if (state.answered) return;
        state.orderSelection = $$(".order-item", list).map(x => x.dataset.value);
        refresh();
      });
    });
  }

  function renderResult() {
    const root = $("#quizRoot");
    const total = state.questions.length;
    root.innerHTML = `
      <div class="quiz-card">
        <h2 class="quiz-title">Результат</h2>
        <div class="score-big">${state.score} / ${total}</div>
        <p class="quiz-desc">Ты прошёл(ла) раздел. Можно выбрать другую эпоху или пройти ещё раз.</p>
        <div class="quiz-footer">
          <button class="btn" id="backToHome">← К выбору эпохи</button>
          <button class="btn primary" id="repeatBtn">Пройти ещё раз</button>
        </div>
      </div>`;

    $("#backToHome").addEventListener("click", renderHome);
    $("#repeatBtn").addEventListener("click", () => startMode(state.mode));
  }

  renderHome();
})();