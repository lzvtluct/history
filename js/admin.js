(function () {
  const REPO_OWNER = "lzvtluct";
  const REPO_NAME = "lzvtluct.github.io";
  const FILE_PATH = "js/data.js";
  const BRANCH = "main";
  const TOKEN_KEY = "gh_admin_token";
  const DRAFT_KEY = "romanovData";

  const $ = s => document.querySelector(s);
  const select = $("#rulerSelect");
  if (!select) return;

  // --- Токен ---
  let token = localStorage.getItem(TOKEN_KEY) || "";
  if (!token) {
    const entered = prompt(
      "Введите GitHub-токен (fine-grained, Contents: Read and write для репозитория history):"
    );
    if (!entered) {
      document.body.innerHTML = `<div style="padding:40px;font-family:'PT Serif',serif;text-align:center;">
        <h2>Доступ запрещён</h2><p>Токен не введён.</p><a href="index.html">← На сайт</a></div>`;
      return;
    }
    token = entered.trim();
    localStorage.setItem(TOKEN_KEY, token);
  }

  const DEFAULT = window.RULERS || [];
  let data = JSON.parse(JSON.stringify(DEFAULT));
  try {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (draft) {
      const parsed = JSON.parse(draft);
      if (Array.isArray(parsed)) data = parsed;
    }
  } catch (e) { console.warn(e); }

  const fields = {
    id: $("#f_id"), image: $("#f_image"), color: $("#f_color"),
    years: $("#f_years"), reign: $("#f_reign"),
    name_ru: $("#f_name_ru"), name_en: $("#f_name_en"),
    title_ru: $("#f_title_ru"), title_en: $("#f_title_en"),
    bio_ru: $("#f_bio_ru"), bio_en: $("#f_bio_en"),
    events_ru: $("#f_events_ru"), events_en: $("#f_events_en"),
    quote_ru: $("#f_quote_ru"), quote_en: $("#f_quote_en")
  };

  function fillSelect() {
    select.innerHTML = data.map(r => `<option value="${r.id}">${r.name.ru} (${r.reign})</option>`).join("");
  }

  function loadRuler(id) {
    const r = data.find(x => x.id === id);
    if (!r) return;
    fields.id.value = r.id;
    fields.image.value = r.image;
    fields.color.value = r.color;
    fields.years.value = r.years;
    fields.reign.value = r.reign;
    fields.name_ru.value = r.name.ru;
    fields.name_en.value = r.name.en;
    fields.title_ru.value = r.title.ru;
    fields.title_en.value = r.title.en;
    fields.bio_ru.value = r.bio.ru;
    fields.bio_en.value = r.bio.en;
    fields.events_ru.value = r.events.ru.join("\n");
    fields.events_en.value = r.events.en.join("\n");
    fields.quote_ru.value = r.quote.ru;
    fields.quote_en.value = r.quote.en;
    setStatus("");
  }

  function collect() {
    const id = fields.id.value;
    const r = data.find(x => x.id === id);
    if (!r) return null;
    r.image = fields.image.value.trim();
    r.color = fields.color.value;
    r.years = fields.years.value.trim();
    r.reign = fields.reign.value.trim();
    r.name = { ru: fields.name_ru.value.trim(), en: fields.name_en.value.trim() };
    r.title = { ru: fields.title_ru.value.trim(), en: fields.title_en.value.trim() };
    r.bio = { ru: fields.bio_ru.value.trim(), en: fields.bio_en.value.trim() };
    r.events = {
      ru: fields.events_ru.value.split("\n").map(s => s.trim()).filter(Boolean),
      en: fields.events_en.value.split("\n").map(s => s.trim()).filter(Boolean)
    };
    r.quote = { ru: fields.quote_ru.value.trim(), en: fields.quote_en.value.trim() };
    return r;
  }

  function setStatus(msg, ok = true) {
    const el = $("#status");
    el.textContent = msg;
    el.style.color = ok ? "var(--burgundy)" : "#8a1f1f";
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildDataJs() {
    return `// Автосгенерированный файл данных\nwindow.RULERS = ${JSON.stringify(data, null, 2)};\n\nwindow.ERA_VIDEOS = ${JSON.stringify(window.ERA_VIDEOS || {}, null, 2)};\n\nwindow.TREE_NODES = ${JSON.stringify(window.TREE_NODES || [], null, 2)};\n`;
  }

  // --- GitHub API ---
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin);
  }
  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\n/g, ""));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function ghGetSha() {
    const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`;
    const res = await fetch(url, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("GitHub GET: " + res.status + " " + (await res.text()));
    const json = await res.json();
    return json.sha;
  }

  async function ghPutFile(content, sha) {
    const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}`;
    const body = {
      message: "Update data.js via admin",
      content: utf8ToBase64(content),
      branch: BRANCH
    };
    if (sha) body.sha = sha;
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error("GitHub PUT: " + res.status + " " + (await res.text()));
    return res.json();
  }

  // --- Загрузка актуального data.js из репозитория (чтобы не перетирать чужие правки) ---
  async function ghLoadRemoteDataJs() {
    const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${FILE_PATH}?ref=${BRANCH}`;
    const res = await fetch(url, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!res.ok) return null;
    const json = await res.json();
    return base64ToUtf8(json.content);
  }

  async function pullRemote() {
    try {
      const remoteJs = await ghLoadRemoteDataJs();
      if (!remoteJs) { setStatus("В репозитории ещё нет js/data.js — создадим при сохранении."); return; }
      // выполним remoteJs в изолированном контексте, чтобы получить актуальные RULERS/ERA_VIDEOS/TREE_NODES
      const sandbox = { window: {} };
      new Function("window", remoteJs)(sandbox.window);
      if (Array.isArray(sandbox.window.RULERS) && sandbox.window.RULERS.length) {
        data = sandbox.window.RULERS;
        if (sandbox.window.ERA_VIDEOS) window.ERA_VIDEOS = sandbox.window.ERA_VIDEOS;
        if (sandbox.window.TREE_NODES) window.TREE_NODES = sandbox.window.TREE_NODES;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
        fillSelect();
        if (data[0]) loadRuler(data[0].id);
        setStatus("Данные подтянуты из репозитория.");
      }
    } catch (e) {
      setStatus("Не удалось загрузить данные из репозитория: " + e.message, false);
    }
  }

  // --- обработчики ---
  select.addEventListener("change", () => loadRuler(select.value));

  $("#saveBtn").addEventListener("click", async () => {
    if (!collect()) return;
    setStatus("Сохраняю на GitHub...");
    try {
      const sha = await ghGetSha();
      const content = buildDataJs();
      await ghPutFile(content, sha);
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
      setStatus("Готово! Файл js/data.js обновлён в репозитории. Сайт обновится через 1–2 минуты.");
    } catch (e) {
      setStatus("Ошибка публикации: " + e.message, false);
    }
  });

  $("#exportJsBtn").addEventListener("click", () => {
    download("data.js", buildDataJs(), "text/javascript");
    setStatus("Файл data.js скачан локально.");
  });

  $("#exportJsonBtn").addEventListener("click", () => {
    download("romanovs.json", JSON.stringify(data, null, 2), "application/json");
    setStatus("JSON скачан.");
  });

  $("#importInput").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed)) throw new Error("Ожидался массив правителей");
        data = parsed;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
        fillSelect();
        if (data[0]) loadRuler(data[0].id);
        setStatus("Импорт выполнен (в черновик). Нажмите «Сохранить на сайт», чтобы опубликовать.");
      } catch (err) {
        setStatus("Ошибка импорта: " + err.message, false);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("Сбросить черновик и вернуться к данным из data.js?")) return;
    localStorage.removeItem(DRAFT_KEY);
    data = JSON.parse(JSON.stringify(DEFAULT));
    fillSelect();
    if (data[0]) loadRuler(data[0].id);
    setStatus("Черновик сброшен.");
  });

  $("#logoutBtn").addEventListener("click", () => {
    if (!confirm("Забыть токен на этом устройстве?")) return;
    localStorage.removeItem(TOKEN_KEY);
    location.reload();
  });

  fillSelect();
  if (data[0]) loadRuler(data[0].id);
  pullRemote();
})();
