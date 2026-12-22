/* Design Quest: цифровой город
   Автор проекта: Эльнур Байрамов
   Логика: 5 этапов, максимум 100 баллов за этап, 500 за игру.
   Штрафы: неверная попытка −5, подсказка −5 (не ниже 0 за задание).
*/

(function () {
  "use strict";

  const STORAGE_KEY = "designQuestSave_v1";
  const SETTINGS_KEY = "designQuestSettings_v1";

  const STAGES = ["studio", "library", "sport", "access", "final"];
  const STAGE_TITLES = {
    studio: "Дизайн-студия",
    library: "Городская библиотека",
    sport: "Спортивный клуб",
    access: "Центр цифровой доступности",
    final: "Финальный проект"
  };

  // ---------- Состояние ----------
  let state = loadState();
  let settings = loadSettings();

  function defaultState() {
    return {
      currentStage: null,
      completed: {},          // stage -> true
      scores: {},             // stage -> number (0..100)
      stageProgress: {},      // stage -> индекс задания
      taskScores: {},         // "stage:task" -> number
      unlocked: { studio: true }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function defaultSettings() {
    return { fontSize: 100, lineHeight: 140, highContrast: false, voice: true };
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaultSettings();
      return Object.assign(defaultSettings(), JSON.parse(raw));
    } catch (e) {
      return defaultSettings();
    }
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
  }

  function applySettings() {
    document.documentElement.style.setProperty("--font-size", settings.fontSize / 100 * 16 + "px");
    document.documentElement.style.setProperty("--line-height", (settings.lineHeight / 100).toFixed(2));
    document.body.classList.toggle("high-contrast", !!settings.highContrast);
    const fs = document.getElementById("fontSize");
    const lh = document.getElementById("lineHeight");
    const hc = document.getElementById("highContrast");
    const ve = document.getElementById("voiceEnabled");
    if (fs) fs.value = settings.fontSize;
    if (lh) lh.value = settings.lineHeight;
    if (hc) hc.checked = settings.highContrast;
    if (ve) ve.checked = settings.voice;
    const fsv = document.getElementById("fontSizeVal");
    const lhv = document.getElementById("lineHeightVal");
    if (fsv) fsv.textContent = settings.fontSize + "%";
    if (lhv) lhv.textContent = (settings.lineHeight / 100).toFixed(1);
  }

  // ---------- Утилиты ----------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function totalScore() {
    return STAGES.reduce((sum, s) => sum + (state.scores[s] || 0), 0);
  }

  function updateTopbar() {
    const total = totalScore();
    $("#scoreTotal").textContent = total;
    $("#stageLabel").textContent = state.currentStage ? STAGE_TITLES[state.currentStage] : "—";
  }

  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function speak(text) {
    if (!settings.voice) return;
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "ru-RU";
      utter.rate = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const ru = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("ru"));
      if (ru) utter.voice = ru;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  // ---------- Карта ----------
  function renderMap() {
    const list = $("#mapList");
    list.innerHTML = "";
    STAGES.forEach((stage, idx) => {
      const li = document.createElement("li");
      li.className = "map-item";
      li.dataset.stage = stage;
      const unlocked = state.unlocked[stage] || (idx === 0);
      const done = !!state.completed[stage];
      const current = state.currentStage === stage;
      if (unlocked) li.classList.add("open");
      if (done) li.classList.add("done");
      if (current) li.classList.add("current");

      const statusText = done ? "Завершено" : unlocked ? "Доступно" : "Закрыто";
      li.innerHTML = `
        <span class="map-dot" aria-hidden="true"></span>
        <span class="map-name">${STAGE_TITLES[stage]}</span>
        <span class="map-desc">${stageDesc(stage)}</span>
        <span class="map-status">${statusText}</span>
      `;
      if (unlocked) {
        li.tabIndex = 0;
        li.setAttribute("role", "button");
        li.addEventListener("click", () => openStage(stage));
        li.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openStage(stage);
          }
        });
      }
      list.appendChild(li);
    });
  }

  function stageDesc(stage) {
    return {
      studio: "Структура веб-страницы",
      library: "Шрифты и читаемость",
      sport: "Цвет, контраст, иерархия",
      access: "Доступность интерфейсов",
      final: "Собери макет сайта"
    }[stage];
  }

  // ---------- Сценарии этапов ----------
  // Каждый этап: dialog + массив заданий.
  // Задание: { type, title, desc, hint, explanation, max, render, validate }
  const SCENARIOS = {
    studio: {
      character: "Алекс",
      avatar: "А",
      dialog: "Привет! Я Алекс, руководитель дизайн-студии. Сегодня твой первый день. Городским организациям нужны сайты, которые понятны с первого взгляда. Начнём со структуры страницы: разберём, из каких блоков состоит сайт и в каком порядке они должны идти.",
      tasks: [
        {
          type: "single",
          title: "Что такое шапка сайта?",
          desc: "Выбери наиболее точное определение.",
          options: [
            "Верхний блок страницы с логотипом, названием и навигацией",
            "Нижний блок с контактами и ссылками",
            "Основной текстовый контент",
            "Всплывающее окно с рекламой"
          ],
          correct: 0,
          hint: "Шапка — это то, что пользователь видит первым в верхней части страницы.",
          explanation: "Шапка (header) — верхний блок сайта. В ней обычно размещают логотип, название, меню и контакты. Она помогает пользователю понять, куда он попал, и быстро перейти в нужный раздел.",
          max: 30
        },
        {
          type: "order",
          title: "Собери структуру страницы",
          desc: "Перетащи блоки в правильном порядке сверху вниз. Можно выбрать блок кликом и нажать на слот.",
          items: [
            { id: "header", label: "Шапка (header)", desc: "Логотип и меню" },
            { id: "main", label: "Основной контент (main)", desc: "Главная информация" },
            { id: "footer", label: "Подвал (footer)", desc: "Контакты и ссылки" }
          ],
          correctOrder: ["header", "main", "footer"],
          hint: "Пользователь сначала видит шапку, затем основной контент, а внизу — подвал.",
          explanation: "Классическая структура: шапка → основной контент → подвал. Такая последовательность помогает пользователю ориентироваться и соответствует привычной логике чтения.",
          max: 40
        },
        {
          type: "multi",
          title: "Что должно быть в навигации?",
          desc: "Отметь все подходящие пункты.",
          options: [
            "Ссылки на основные разделы сайта",
            "Понятные названия разделов",
            "Скрытые ссылки без текста",
            "Логотип или ссылка на главную"
          ],
          correct: [0, 1, 3],
          hint: "Навигация должна быть понятной и вести к основным разделам.",
          explanation: "Хорошая навигация содержит ссылки на основные разделы, понятные названия и ссылку на главную. Скрытые ссылки без тек