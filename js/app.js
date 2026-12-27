(function () {
  const DEFAULT_RULERS = window.RULERS || [];
  const TREE_NODES = window.TREE_NODES || [];
  const ERA_VIDEOS = window.ERA_VIDEOS || {};
  const HISTORY_EVENTS = window.HISTORY_EVENTS || [];

  let rulers = DEFAULT_RULERS;
  try {
    const draft = localStorage.getItem("romanovData");
    if (draft) {
      const parsed = JSON.parse(draft);
      if (Array.isArray(parsed)) rulers = parsed;
    }
  } catch (e) {
    console.warn("Не удалось прочитать черновик:", e);
  }

  const state = {
    lang: localStorage.getItem("lang") || "ru",
    dynasty: localStorage.getItem("dynasty") || "romanovs",
    view: window.innerWidth < 760 ? "list" : "tree",
    currentRulerId: null,
    zoom: 1
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const I18N = {
    title1: { ru: "Летопись власти:", en: "Chronicle of Power:" },
    title2: { ru: "правители российской истории", en: "Rulers of Russian History" },
    tabRurikids: { ru: "Рюриковичи", en: "Rurikids" },
    tabRomanovs: { ru: "Романовы", en: "Romanovs" },
    tabSovietModern: { ru: "Советская эпоха и современность", en: "Soviet Era and Modernity" },
    viewTree: { ru: "Древо", en: "Tree" },
    viewList: { ru: "Список", en: "List" },
    viewTimeline: { ru: "Хронология", en: "Timeline" },
    footerYear: { ru: "© 2026–2027 учебный год", en: "© 2026–2027 academic year" },
    footerAuthor: { ru: "Автор: Луцикова Елизавета", en: "Author: Elizaveta Lutsikova" },
    footerNote: { ru: "Учебный исторический проект", en: "Educational history project" },
    adminLink: { ru: "Админка", en: "Admin" },
    quizLink: { ru: "Проверь свои знания →", en: "Test your knowledge →" },
    more: { ru: "Подробнее", en: "Learn more" },
    treeHint: { ru: "Прокручивайте древо по горизонтали • нажмите на портрет правителя", en: "Scroll horizontally • click a ruler’s portrait" },
    timelineHint: { ru: "Прокручивайте хронологию по горизонтали • нажмите на портрет", en: "Scroll horizontally • click a portrait" },
    lifeYears: { ru: "Годы жизни", en: "Life years" },
    reignYears: { ru: "Годы правления", en: "Reign" },
    bio: { ru: "Краткая биография", en: "Short biography" },
    keyEvents: { ru: "Ключевые события", en: "Key events" },
    quote: { ru: "Цитата", en: "Quote" },
    videoLessons: { ru: "Видеоуроки", en: "Video lessons" },
    todayTitle: { ru: "Этот день в истории", en: "This day in history" },
    yearsAgo: { ru: "лет назад", en: "years ago" },
    yearAgo: { ru: "год назад", en: "year ago" },
    yearsAgoFew: { ru: "года назад", en: "years ago" }
  };

  function t(key) {
    return (I18N[key] && I18N[key][state.lang]) || key;
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function rulerById(id) {
    return rulers.find(r => r.id === id);
  }

  function rulersForDynasty(d) {
    return rulers.filter(r => (r.dynasty || "romanovs") === d);
  }

  function getInitials(name) {
    return String(name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0].toUpperCase())
      .join("");
  }

  function contrastColor(hex) {
    const h = String(hex || "#6b1f2a").replace("#", "");
    const n = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
    const r = parseInt(n.slice(0, 2), 16) / 255;
    const g = parseInt(n.slice(2, 4), 16) / 255;
    const b = parseInt(n.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.55 ? "#2b2520" : "#f7eedc";
  }

  function portraitHTML(ruler, extraClass = "") {
    const initials = getInitials(ruler.name[state.lang]);
    const fg = contrastColor(ruler.color);
    return `<span class="portrait ${extraClass}" style="--accent:${ruler.color};--mono-fg:${fg}">
      <span class="monogram">${esc(initials)}</span>
      <img src="assets/${esc(ruler.image)}" alt="${esc(ruler.name[state.lang])}" onerror="this.style.display='none'">
    </span>`;
  }

  function animateView(renderFn) {
    const root = $("#viewRoot");
    root.classList.add("page-leave");
    setTimeout(() => {
      renderFn();
      root.classList.remove("page-leave");
      root.classList.add("page-enter");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => root.classList.remove("page-enter"));
      });
    }, 180);
  }

  function renderEraVideo() {
    const link = $("#eraVideoLink");
    if (!link) return;
    const era = ERA_VIDEOS[state.dynasty];
    if (era && era.url) {
      link.hidden = false;
      link.href = era.url;
      link.textContent = era.label[state.lang] || era.label.ru;
    } else {
      link.hidden = true;
    }
  }

  function renderTodayBlock() {
    const block = $("#todayBlock");
    if (!block) return;
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const todayEvents = HISTORY_EVENTS.filter(e => e.month === m && e.day === d);
    if (!todayEvents.length) {
      block.hidden = true;
      block.innerHTML = "";
      return;
    }
    block.hidden = false;

    function yearsWord(n) {
      const n10 = n % 10, n100 = n % 100;
      if (state.lang === "en") return n === 1 ? t("yearAgo") : t("yearsAgo");
      if (n10 === 1 && n100 !== 11) return t("yearAgo");
      if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return t("yearsAgoFew");
      return t("yearsAgo");
    }

    const cards = todayEvents.map(e => {
      const years = now.getFullYear() - e.year;
      const ago = years > 0 ? `${years} ${yearsWord(years)}` : "";
      return `
        <article class="today-card" style="--accent:var(--burgundy)">
          <div class="today-year">${e.year}${ago ? ` · ${ago}` : ""}</div>
          <h3>${esc(e.title[state.lang])}</h3>
          <p>${esc(e.desc[state.lang])}</p>
        </article>`;
    }).join("");

    block.innerHTML = `
      <div class="today-head">
        <div class="today-ornament">✦</div>
        <h2 class="today-title">${t("todayTitle")}</h2>
        <div class="today-date">${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.${now.getFullYear()}</div>
      </div>
      <div class="today-grid">${cards}</div>`;
  }

  function renderList() {
    const root = $("#viewRoot");
    const list = rulersForDynasty(state.dynasty);
    root.innerHTML = `<div class="ruler-grid">` + list.map(r => `
      <article class="ruler-card" tabindex="0" data-id="${r.id}" style="--accent:${r.color}">
        ${portraitHTML(r, "portrait-card")}
        <h3>${esc(r.name[state.lang])}</h3>
        <div class="years">${esc(r.reign)}</div>
        <div class="card-title">${esc(r.title[state.lang])}</div>
        <span class="more">${t("more")} →</span>
      </article>`).join("") + `</div>`;

    $$(".ruler-card", root).forEach(el => {
      el.addEventListener("click", () => openRuler(el.dataset.id));
      el.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openRuler(el.dataset.id);
        }
      });
    });
  }

  function renderTree() {
    const root = $("#viewRoot");
    const nodes = TREE_NODES.filter(n => (n.dynasty || "romanovs") === state.dynasty);
    if (!nodes.length) {
      renderList();
      return;
    }
    const W = 2000;
    const H = state.dynasty === "rurikids" ? 2000 : 1450;
    const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));

    let lines = "";

    nodes.forEach(n => {
      if (!n.parents) return;
      n.parents.forEach(pid => {
        const p = nodeMap[pid];
        if (!p) return;
        const pr = p.rulerId ? 34 : 22;
        const cr = n.rulerId ? 34 : 22;
        const x1 = p.x;
        const y1 = p.y + pr;
        const x2 = n.x;
        const y2 = n.y - cr;
        const midY = y1 + (y2 - y1) / 2;
        lines += `<path d="M${x1} ${y1} V${midY} H${x2} V${y2}" class="tree-line"/>`;
      });
    });

    nodes.forEach(n => {
      if (n.spouse) {
        const s = nodeMap[n.spouse];
        if (!s) return;
        lines += `<line x1="${n.x}" y1="${n.y}" x2="${s.x}" y2="${s.y}" class="tree-line spouse"/>`;
      }
    });

    const nodesHTML = nodes.map(n => {
      if (n.rulerId) {
        const r = rulerById(n.rulerId);
        if (!r) return "";
        return `<div class="tree-node" style="left:${n.x}px;top:${n.y}px">
          <button class="node-btn" data-id="${r.id}" style="--accent:${r.color}" title="${esc(r.name[state.lang])}">
            ${portraitHTML(r, "portrait-tree")}
            <span class="node-label">${esc(r.name[state.lang])}</span>
          </button>
        </div>`;
      } else {
        const label = n.label ? n.label[state.lang] : "";
        return `<div class="tree-node minor" style="left:${n.x}px;top:${n.y}px">
          <span class="minor-circle">${esc(getInitials(label))}</span>
          <span class="node-label minor-label">${esc(label)}</span>
        </div>`;
      }
    }).join("");

    root.innerHTML = `<div class="tree-wrap">
      <div class="tree-hint">${t("treeHint")}</div>
      <div class="tree-scroll">
        <div class="tree-zoom" id="treeZoom" style="width:${W * state.zoom}px;height:${H * state.zoom}px">
          <div class="tree-canvas" id="treeCanvas" style="width:${W}px;height:${H}px;transform:scale(${state.zoom})">
            <svg class="tree-lines" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${lines}</svg>
            ${nodesHTML}
          </div>
        </div>
      </div>
    </div>`;

    $$(".node-btn", root).forEach(b => b.addEventListener("click", () => openRuler(b.dataset.id)));
    $("#treeZoomControls").hidden = false;
  }

  function applyZoom() {
    const zoomEl = $("#treeZoom");
    const canvas = $("#treeCanvas");
    if (!zoomEl || !canvas) return;
    const W = 2000;
    const H = state.dynasty === "rurikids" ? 2000 : 1450;
    zoomEl.style.width = (W * state.zoom) + "px";
    zoomEl.style.height = (H * state.zoom) + "px";
    canvas.style.transform = `scale(${state.zoom})`;
  }

  function buildTimelineItems() {
    const list = rulersForDynasty(state.dynasty);
    const items = [];

    list.forEach(r => {
      const matches = [...String(r.reign || "").matchAll(/(\d{4})/g)].map(m => +m[1]);
      if (r.id === "putin" && matches.length >= 2) {
        items.push({ ruler: r, startYear: matches[0], label: state.lang === "ru" ? "1-й срок" : "1st term" });
        items.push({ ruler: r, startYear: matches[1], label: state.lang === "ru" ? "2-й срок" : "2nd term" });
      } else if (matches.length) {
        items.push({ ruler: r, startYear: matches[0] });
      } else {
        items.push({ ruler: r, startYear: 862 });
      }
    });

    return items.sort((a, b) => a.startYear - b.startYear);
  }

  function renderTimeline() {
    const root = $("#viewRoot");
    const items = buildTimelineItems();
    const W = 2800;
    const H = 680;
    const axisY = 340;
    const padX = 140;

    const startAll = state.dynasty === "romanovs" ? 1613
      : state.dynasty === "rurikids" ? 862
      : Math.min(...items.map(i => i.startYear));
    const endAll = state.dynasty === "romanovs" ? 1917
      : state.dynasty === "rurikids" ? 1598
      : 2026;

    const offsets = [-110, 110, -200, 200, -290, 290];
    const rowsLast = [];

    const placed = items.map(item => {
      const x = padX + (item.startYear - startAll) / (endAll - startAll) * (W - padX * 2);
      let row = offsets.findIndex((off, idx) => {
        if (rowsLast[idx] === undefined || x - rowsLast[idx] > 120) {
          rowsLast[idx] = x;
          return true;
        }
        return false;
      });
      if (row === -1) {
        row = rowsLast.length;
        rowsLast[row] = x;
      }
      const off = offsets[row] ?? (row % 2 ? 290 + row * 40 : -290 - row * 40);
      return { ruler: item.ruler, startYear: item.startYear, label: item.label, x, y: axisY + off };
    });

    const nodesHTML = placed.map(p => {
      const r = p.ruler;
      return `<div class="tl-node" style="left:${p.x}px;top:${p.y}px;--accent:${r.color}">
        <button class="tl-btn" data-id="${r.id}" title="${esc(r.name[state.lang])}">
          ${portraitHTML(r, "portrait-timeline")}
          <span class="tl-year">${p.startYear}${p.label ? ` (${esc(p.label)})` : ""}</span>
          <span class="tl-name">${esc(r.name[state.lang])}</span>
        </button>
      </div>`;
    }).join("");

    root.innerHTML = `<div class="timeline-wrap">
      <div class="timeline-hint">${t("timelineHint")}</div>
      <div class="timeline-scroll">
        <div class="timeline-canvas" style="width:${W}px;height:${H}px">
          <div class="timeline-axis" style="top:${axisY}px"></div>
          <div class="timeline-axis-label" style="left:${padX}px;top:${axisY + 12}px">${startAll}</div>
          <div class="timeline-axis-label" style="left:${W - padX}px;top:${axisY + 12}px">${endAll}</div>
          ${nodesHTML}
        </div>
      </div>
    </div>`;

    $$(".tl-btn", root).forEach(b => b.addEventListener("click", () => openRuler(b.dataset.id)));
  }

  function renderView() {
    const zoomControls = $("#treeZoomControls");
    renderEraVideo();
    renderTodayBlock();

    if (state.view === "tree") {
      const nodes = TREE_NODES.filter(n => (n.dynasty || "romanovs") === state.dynasty);
      if (nodes.length) {
        zoomControls.hidden = false;
        renderTree();
      } else {
        zoomControls.hidden = true;
        renderList();
      }
    } else if (state.view === "timeline") {
      zoomControls.hidden = true;
      renderTimeline();
    } else {
      zoomControls.hidden = true;
      renderList();
    }

    $$(".view-switch button").forEach(b => {
      b.classList.toggle("active", b.dataset.view === state.view);
    });
  }

  function openRuler(id) {
    const r = rulerById(id);
    if (!r) return;
    state.currentRulerId = id;

    const modal = $("#modalOverlay");
    const content = $("#modalContent");
    const card = $("#modalCard");

    card.style.setProperty("--accent", r.color);

    const videos = Array.isArray(r.videos) && r.videos.length
      ? `<h3>${t("videoLessons")}</h3><div class="video-block">${r.videos.map((v, i) =>
          `<a class="video-link${i > 0 ? " secondary" : ""}" href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.label)}</a>`
        ).join("")}</div>`
      : "";

    content.innerHTML = `
      <div class="modal-head">
        ${portraitHTML(r, "portrait-modal")}
        <div class="modal-head-text">
          <div class="modal-kicker">${esc(r.title[state.lang])}</div>
          <h2>${esc(r.name[state.lang])}</h2>
          <div class="modal-meta">
            <span><b>${t("lifeYears")}:</b> ${esc(r.years)}</span>
            <span><b>${t("reignYears")}:</b> ${esc(r.reign)}</span>
          </div>
        </div>
      </div>
      <div class="modal-body">
        <h3>${t("bio")}</h3>
        <p>${esc(r.bio[state.lang])}</p>
        <h3>${t("keyEvents")}</h3>
        <ul class="events">${r.events[state.lang].map(e => `<li>${esc(e)}</li>`).join("")}</ul>
        <h3>${t("quote")}</h3>
        <blockquote class="quote">${esc(r.quote[state.lang])}</blockquote>
        ${videos}
      </div>`;

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeModal() {
    const modal = $("#modalOverlay");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    state.currentRulerId = null;
  }

  function updateStaticText() {
    $$("[data-i18n]").forEach(el => {
      el.textContent = t(el.dataset.i18n);
    });
    $$(".lang-switch button").forEach(b => {
      b.classList.toggle("active", b.dataset.lang === state.lang);
    });
    document.documentElement.lang = state.lang;
  }

  function setLang(lang) {
    state.lang = lang;
    localStorage.setItem("lang", lang);
    updateStaticText();
    animateView(() => renderView());
    if (state.currentRulerId) openRuler(state.currentRulerId);
  }

  function setView(view) {
    state.view = view;
    animateView(() => renderView());
  }

  function setDynasty(d) {
    state.dynasty = d;
    localStorage.setItem("dynasty", d);
    $$(".dynasty-tabs .tab").forEach(b => {
      b.classList.toggle("active", b.dataset.dynasty === d);
    });
    if (d === "soviet_modern" && state.view === "tree") {
      state.view = "list";
    }
    animateView(() => renderView());
  }

  $$(".lang-switch button").forEach(b => {
    b.addEventListener("click", () => setLang(b.dataset.lang));
  });

  $$(".view-switch button").forEach(b => {
    b.addEventListener("click", () => setView(b.dataset.view));
  });

  $$(".dynasty-tabs .tab").forEach(b => {
    if (b.disabled) return;
    b.addEventListener("click", () => setDynasty(b.dataset.dynasty));
  });

  $("#zoomIn").addEventListener("click", () => {
    state.zoom = Math.min(1.6, state.zoom + 0.1);
    applyZoom();
  });

  $("#zoomOut").addEventListener("click", () => {
    state.zoom = Math.max(0.5, state.zoom - 0.1);
    applyZoom();
  });

  $("#modalClose").addEventListener("click", closeModal);
  $("#modalOverlay").addEventListener("click", e => {
    if (e.target === $("#modalOverlay")) closeModal();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
  });

  function runPreloader() {
    const preloader = $("#preloader");
    const fill = $("#preloaderFill");
    const percent = $("#preloaderPercent");
    if (!preloader || !fill || !percent) return;

    const duration = 5000;
    const start = performance.now();

    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const val = Math.round(p * 100);
      fill.style.width = val + "%";
      percent.textContent = val + "%";

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          preloader.classList.add("hidden");
          renderView();
        }, 250);
      }
    }

    requestAnimationFrame(tick);
  }

  updateStaticText();
  $$(".dynasty-tabs .tab").forEach(b => {
    b.classList.toggle("active", b.dataset.dynasty === state.dynasty);
  });
  runPreloader();
})();