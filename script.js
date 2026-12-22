/* Design Quest: цифровой город
   Автор проекта: Эльнур Байрамов
   5 этапов × 100 баллов = 500.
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

  let state = loadState();
  let settings = loadSettings();
  let currentScenario = null;
  let currentTaskIndex = 0;
  let currentTaskScore = 0;
  let taskResolved = false;
  let hintUsed = false;

  // ---------- Состояние ----------
  function defaultState() {
    return {
      currentStage: null,
      completed: {},
      scores: {},
      stageProgress: {},
      taskScores: {},
      unlocked: { studio: true }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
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
    document.documentElement.style.setProperty("--font-size", (settings.fontSize / 100 * 16) + "px");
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
    $("#scoreTotal").textContent = totalScore();
    $("#stageLabel").textContent = state.currentStage ? STAGE_TITLES[state.currentStage] : "—";
  }

  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    const el = document.getElementById(id);
    if (el) el.classList.add("active");
    window.scrollTo(0, 0);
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

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- Карта ----------
  function renderMap() {
    const list = $("#mapList");
    if (!list) return;
    list.innerHTML = "";
    STAGES.forEach((stage, idx) => {
      const li = document.createElement("li");
      li.className = "map-item";
      li.dataset.stage = stage;
      const unlocked = !!state.unlocked[stage] || idx === 0;
      const done = !!state.completed[stage];
      const current = state.currentStage === stage;
      if (unlocked) li.classList.add("open");
      if (done) li.classList.add("done");
      if (current) li.classList.add("current");

      const statusText = done ? "Завершено" : unlocked ? "Доступно" : "Закрыто";
      li.innerHTML =
        '<span class="map-dot" aria-hidden="true"></span>' +
        '<span class="map-name">' + STAGE_TITLES[stage] + "</span>" +
        '<span class="map-desc">' + stageDesc(stage) + "</span>" +
        '<span class="map-status">' + statusText + "</span>";

      if (unlocked) {
        li.tabIndex = 0;
        li.setAttribute("role", "button");
        li.addEventListener("click", function () { openStage(stage); });
        li.addEventListener("keydown", function (e) {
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

  // ---------- Сценарии ----------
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
          explanation: "Хорошая навигация содержит ссылки на основные разделы, понятные названия и ссылку на главную. Скрытые ссылки без текста мешают пользователю и недоступны для скринридеров.",
          max: 30
        }
      ]
    },

    library: {
      character: "Мария",
      avatar: "М",
      dialog: "Здравствуйте! Я Мария из городской библиотеки. Наш сайт читают и школьники, и пожилые люди. Помогите выбрать шрифты и настроить текст так, чтобы его было легко читать.",
      tasks: [
        {
          type: "single",
          title: "Какой шрифт лучше для основного текста?",
          desc: "Выбери вариант, который повышает читаемость.",
          options: [
            "Декоративный рукописный шрифт",
            "Простой шрифт без засечек, например Arial или Roboto",
            "Шрифт с сильными засечками и тонкими линиями",
            "Шрифт, где все буквы заглавные"
          ],
          correct: 1,
          hint: "Для длинного текста важна простота форм.",
          explanation: "Для основного текста лучше подходят простые шрифты без засечек: они легче читаются на экране, особенно при небольших размерах и для людей с нарушениями зрения.",
          max: 30
        },
        {
          type: "single",
          title: "Какой размер текста удобнее?",
          desc: "Выбери оптимальный вариант для основного текста.",
          options: [
            "10 px",
            "12 px",
            "16 px и больше",
            "24 px для всего текста"
          ],
          correct: 2,
          hint: "Слишком мелкий текст трудно читать, а слишком крупный ломает вёрстку.",
          explanation: "Для основного текста на сайте комфортен размер 16 px и больше. Он хорошо читается на большинстве экранов и доступен пользователям с ослабленным зрением.",
          max: 30
        },
        {
          type: "order",
          title: "Настрой читаемость",
          desc: "Расположи действия так, чтобы текст стал читаемым. Выбирай карточку и нажимай слот.",
          items: [
            { id: "size", label: "Увеличить размер шрифта", desc: "16 px и больше" },
            { id: "line", label: "Увеличить межстрочный интервал", desc: "1.4–1.6" },
            { id: "contrast", label: "Проверить контраст текста и фона", desc: "Тёмный текст на светлом" }
          ],
          correctOrder: ["size", "line", "contrast"],
          hint: "Сначала размер, потом интервал, затем контраст.",
          explanation: "Читаемость складывается из размера, межстрочного интервала и контраста. Увеличиваем размер, затем интервал, затем проверяем контраст текста и фона.",
          max: 40
        }
      ]
    },

    sport: {
      character: "Максим",
      avatar: "М",
      dialog: "Привет! Я Максим, руководитель спортивного клуба. Наш сайт яркий, но кнопки теряются, а текст плохо виден. Помоги навести порядок с цветом, контрастом и иерархией.",
      tasks: [
        {
          type: "single",
          title: "Какой контраст нужен для текста?",
          desc: "Выбери правильное утверждение.",
          options: [
            "Текст и фон могут быть почти одного цвета",
            "Контраст текста и фона должен быть достаточным для чтения",
            "Контраст важен только для заголовков",
            "Контраст не влияет на доступность"
          ],
          correct: 1,
          hint: "Если текст сливается с фоном, его трудно прочитать.",
          explanation: "Контраст текста и фона должен быть достаточным. Это особенно важно для людей с нарушениями зрения и для чтения на ярком солнце.",
          max: 30
        },
        {
          type: "color",
          title: "Выбери акцентный цвет для кнопки",
          desc: "Кнопка должна выделяться на тёмном фоне, но не резать глаз. Выбери цвет.",
          swatches: [
            { name: "Салатовый", color: "#a3e635", correct: true },
            { name: "Тёмно-серый", color: "#2a3448", correct: false },
            { name: "Кислотно-розовый", color: "#ff00ff", correct: false },
            { name: "Бледно-голубой", color: "#bae6fd", correct: false }
          ],
          hint: "Акцент должен быть заметным и приятным для глаз.",
          explanation: "Салатовый акцент хорошо выделяется на тёмно-синем фоне, не утомляет глаза и поддерживает единый стиль. Тёмно-серый сливается с фоном, кислотно-розовый слишком агрессивен, бледно-голубой теряется.",
          max: 35
        },
        {
          type: "single",
          title: "Что такое визуальная иерархия?",
          desc: "Выбери наиболее точное определение.",
          options: [
            "Порядок, в котором элементы привлекают внимание",
            "Количество цветов на странице",
            "Скорость загрузки сайта",
            "Размер файла изображения"
          ],
          correct: 0,
          hint: "Иерархия помогает понять, что главное на странице.",
          explanation: "Визуальная иерархия — это порядок, в котором элементы привлекают внимание. С её помощью пользователь сразу понимает, что главное: заголовок, кнопка, важный блок.",
          max: 35
        }
      ]
    },

    access: {
      character: "София",
      avatar: "С",
      dialog: "Здравствуйте! Я София, специалист по доступности. Наш центр помогает делать интерфейсы удобными для всех: людей с нарушениями зрения, слуха, дислексией и СДВГ. Проверим, что ты знаешь о доступности.",
      tasks: [
        {
          type: "multi",
          title: "Что помогает доступности?",
          desc: "Отметь все подходящие пункты.",
          options: [
            "Альтернативный текст для изображений",
            "Достаточный контраст текста",
            "Автоматически запускающаяся музыка",
            "Управление с клавиатуры"
          ],
          correct: [0, 1, 3],
          hint: "Подумай, что помогает пользователям с разными потребностями.",
          explanation: "Доступности помогают альтернативный текст для изображений, достаточный контраст и управление с клавиатуры. Автоматическая музыка мешает и отвлекает.",
          max: 35
        },
        {
          type: "single",
          title: "Зачем нужен альтернативный текст?",
          desc: "Выбери правильный ответ.",
          options: [
            "Чтобы изображение быстрее загружалось",
            "Чтобы описать изображение для тех, кто его не видит",
            "Чтобы улучшить SEO любой ценой",
            "Чтобы изображение было красивее"
          ],
          correct: 1,
          hint: "Подумай о пользователях скринридеров.",
          explanation: "Альтернативный текст описывает изображение для людей, которые не видят его: пользователей скринридеров и тех, у кого картинка не загрузилась.",
          max: 30
        },
        {
          type: "single",
          title: "Что помогает при дислексии?",
          desc: "Выбери наиболее полезный приём.",
          options: [
            "Очень плотный текст без интервалов",
            "Увеличенный межстрочный интервал и простой шрифт",
            "Много декоративных шрифтов",
            "Текст заглавными буквами"
          ],
          correct: 1,
          hint: "При дислексии важно, чтобы текст было легко различать.",
          explanation: "При дислексии помогают увеличенный межстрочный интервал, простой шрифт без засечек и короткие абзацы. Плотный текст и заглавные буквы, наоборот, затрудняют чтение.",
          max: 35
        }
      ]
    },

    final: {
      character: "Алекс",
      avatar: "А",
      dialog: "Отлично, ты дошёл до финального проекта! Собери простой макет сайта музея: выбери структуру, цвета и шрифт. Помни о контрасте, читаемости и доступности.",
      tasks: [
        {
          type: "builder",
          title: "Собери макет сайта музея",
          desc: "Настрой блоки, цвета и шрифт. Затем проверь результат.",
          hint: "Шапка сверху, основной контент в центре, подвал внизу. Контраст текста и фона должен быть достаточным.",
          explanation: "Хороший макет: шапка с навигацией, основной блок с заголовком и текстом, подвал с контактами. Тёмный текст на светлом фоне, простой шрифт, заметная кнопка.",
          max: 100
        }
      ]
    }
  };

  // ---------- Открытие этапа ----------
  function openStage(stage) {
    if (!state.unlocked[stage] && stage !== "studio") return;
    state.currentStage = stage;
    saveState();
    currentScenario = SCENARIOS[stage];
    currentTaskIndex = state.stageProgress[stage] || 0;
    if (currentTaskIndex >= currentScenario.tasks.length) currentTaskIndex = 0;
    currentTaskScore = state.taskScores[stage + ":" + currentTaskIndex] || 0;
    taskResolved = false;
    hintUsed = false;

    showScreen("screen-stage");
    $("#stageTitle").textContent = STAGE_TITLES[stage];
    $("#dialogueName").textContent = currentScenario.character;
    $("#dialogueAvatar").textContent = currentScenario.avatar;
    $("#dialogueText").textContent = currentScenario.dialog;
    updateTopbar();
    renderTask();
    updateStageProgress();
    speak(currentScenario.dialog);
  }

  function updateStageProgress() {
    const total = currentScenario.tasks.length;
    const idx = currentTaskIndex;
    const pct = Math.round((idx / total) * 100);
    const bar = $("#stageProgress");
    if (bar) bar.style.width = pct + "%";
    const score = state.scores[state.currentStage] || 0;
    const label = $("#stageScore");
    if (label) label.textContent = score + " / 100";
  }

  // ---------- Рендер задания ----------
  function renderTask() {
    const area = $("#taskArea");
    const fb = $("#feedback");
    const btnCheck = $("#btnCheck");
    const btnNext = $("#btnNextTask");
    const btnFinish = $("#btnFinishStage");
    const btnHint = $("#btnHint");

    area.innerHTML = "";
    fb.hidden = true;
    fb.className = "feedback";
    btnCheck.hidden = false;
    btnNext.hidden = true;
    btnFinish.hidden = true;
    btnHint.hidden = false;
    btnHint.disabled = false;
    taskResolved = false;

    const task = currentScenario.tasks[currentTaskIndex];
    if (!task) return;

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;
    area.appendChild(title);

    const desc = document.createElement("p");
    desc.className = "task-desc";
    desc.textContent = task.desc;
    area.appendChild(desc);

    if (task.type === "single") renderSingle(area, task);
    else if (task.type === "multi") renderMulti(area, task);
    else if (task.type === "order") renderOrder(area, task);
    else if (task.type === "color") renderColor(area, task);
    else if (task.type === "builder") renderBuilder(area, task);

    speak(task.title + ". " + task.desc);
  }

  function renderSingle(area, task) {
    const wrap = document.createElement("div");
    wrap.className = "options";
    task.options.forEach(function (opt, i) {
      const label = document.createElement("label");
      label.className = "option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "singleOption";
      input.value = String(i);
      const span = document.createElement("span");
      span.textContent = opt;
      label.appendChild(input);
      label.appendChild(span);
      wrap.appendChild(label);
    });
    area.appendChild(wrap);
  }

  function renderMulti(area, task) {
    const wrap = document.createElement("div");
    wrap.className = "options";
    task.options.forEach(function (opt, i) {
      const label = document.createElement("label");
      label.className = "option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = String(i);
      const span = document.createElement("span");
      span.textContent = opt;
      label.appendChild(input);
      label.appendChild(span);
      wrap.appendChild(label);
    });
    area.appendChild(wrap);
  }

  function renderOrder(area, task) {
    const pool = document.createElement("div");
    pool.className = "card-grid";
    pool.id = "orderPool";
    const slots = document.createElement("div");
    slots.className = "slots";
    slots.id = "orderSlots";

    const shuffled = shuffle(task.items);
    shuffled.forEach(function (item) {
      const card = makeOrderCard(item);
      pool.appendChild(card);
    });

    task.correctOrder.forEach(function (_, i) {
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.dataset.index = String(i);
      slot.innerHTML = '<span class="slot-label">Позиция ' + (i + 1) + "</span>";
      slot.tabIndex = 0;
      slot.addEventListener("click", function () { placeSelectedInSlot(slot); });
      slot.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          placeSelectedInSlot(slot);
        }
      });
      slots.appendChild(slot);
    });

    area.appendChild(pool);
    area.appendChild(slots);
  }

  let selectedCard = null;

  function makeOrderCard(item) {
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.id = item.id;
    card.tabIndex = 0;
    card.innerHTML = "<h4>" + item.label + "</h4><p>" + (item.desc || "") + "</p>";
    card.addEventListener("click", function () {
      selectCard(card);
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectCard(card);
      }
    });
    card.addEventListener("dragstart", function (e) {
      selectedCard = card;
      card.classList.add("dragging");
      try { e.dataTransfer.setData("text/plain", item.id); } catch (err) {}
    });
    card.addEventListener("dragend", function () {
      card.classList.remove("dragging");
    });
    card.draggable = true;
    return card;
  }

  function selectCard(card) {
    $$(".card").forEach(function (c) { c.classList.remove("selected"); });
    card.classList.add("selected");
    selectedCard = card;
  }

  function placeSelectedInSlot(slot) {
    if (!selectedCard) return;
    if (slot.classList.contains("filled")) {
      // вернуть старое содержимое в пул
      const old = slot.querySelector(".card");
      if (old) {
        const pool = document.getElementById("orderPool");
        if (pool) pool.appendChild(old);
      }
      slot.innerHTML = '<span class="slot-label">Позиция ' + (Number(slot.dataset.index) + 1) + "</span>";
    }
    slot.appendChild(selectedCard);
    slot.classList.add("filled");
    selectedCard.classList.remove("selected");
    selectedCard = null;
  }

  function renderColor(area, task) {
    const wrap = document.createElement("div");
    wrap.className = "color-swatches";
    task.swatches.forEach(function (sw) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch";
      btn.style.background = sw.color;
      btn.textContent = sw.name;
      btn.dataset.color = sw.color;
      btn.dataset.correct = sw.correct ? "1" : "0";
      btn.addEventListener("click", function () {
        $$(".swatch").forEach(function (s) { s.classList.remove("selected"); });
        btn.classList.add("selected");
      });
      wrap.appendChild(btn);
    });
    area.appendChild(wrap);

    const preview = document.createElement("div");
    preview.className = "preview dark";
    preview.innerHTML =
      '<h3>Спортивный клуб</h3>' +
      "<p>Запишись на тренировку сегодня.</p>" +
      '<span class="btn-demo">Записаться</span>';
    area.appendChild(preview);
  }

  function renderBuilder(area, task) {
    const wrap = document.createElement("div");
    wrap.className = "museum-builder";

    wrap.innerHTML =
      '<div class="builder-row">' +
        '<label>Заголовок сайта <input id="bTitle" type="text" value="Городской музей" /></label>' +
        '<label>Цвет фона <select id="bBg">' +
          '<option value="#ffffff">Светлый</option>' +
          '<option value="#0f172a">Тёмно-синий</option>' +
        "</select></label>" +
      "</div>" +
      '<div class="builder-row">' +
        '<label>Цвет текста <select id="bText">' +
          '<option value="#111827">Тёмный</option>' +
          '<option value="#e2e8f0">Светлый</option>' +
        "</select></label>" +
        '<label>Шрифт <select id="bFont">' +
          '<option value="Arial, sans-serif">Простой без засечек</option>' +
          '<option value="Georgia, serif">С засечками</option>' +
          '<option value="Comic Sans MS, cursive">Декоративный</option>' +
        "</select></label>" +
      "</div>" +
      '<div class="builder-row">' +
        '<label>Текст кнопки <input id="bBtn" type="text" value="Купить билет" /></label>' +
        '<label>Порядок блоков <select id="bOrder">' +
          '<option value="header-main-footer">Шапка → Контент → Подвал</option>' +
          '<option value="main-header-footer">Контент → Шапка → Подвал</option>' +
          '<option value="footer-main-header">Подвал → Контент → Шапка</option>' +
        "</select></label>" +
      "</div>" +
      '<div id="bPreview" class="preview"></div>';

    area.appendChild(wrap);

    function updatePreview() {
      const bg = document.getElementById("bBg").value;
      const text = document.getElementById("bText").value;
      const font = document.getElementById("bFont").value;
      const title = document.getElementById("bTitle").value || "Музей";
      const btn = document.getElementById("bBtn").value || "Кнопка";
      const order = document.getElementById("bOrder").value;
      const pv = document.getElementById("bPreview");
      pv.style.background = bg;
      pv.style.color = text;
      pv.style.fontFamily = font;

      const header = "<h3>" + title + "</h3>";
      const main = "<p>Экспозиции, события и билеты онлайн.</p>";
      const footer = '<p style="font-size:.8rem;opacity:.8">Контакты: ул. Городская, 1</p>';
      const button = '<span class="btn-demo">' + btn + "</span>";

      let html = "";
      if (order === "header-main-footer") html = header + main + button + footer;
      else if (order === "main-header-footer") html = main + header + button + footer;
      else html = footer + main + header + button;
      pv.innerHTML = html;
    }

    ["bBg", "bText", "bFont", "bTitle", "bBtn", "bOrder"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", updatePreview);
        el.addEventListener("change", updatePreview);
      }
    });
    updatePreview();
  }

  // ---------- Проверка ----------
  function checkTask() {
    if (taskResolved) return;
    const task = currentScenario.tasks[currentTaskIndex];
    let correct = false;

    if (task.type === "single") {
      const checked = document.querySelector('input[name="singleOption"]:checked');
      correct = checked && Number(checked.value) === task.correct;
    } else if (task.type === "multi") {
      const checked = $$('input[type="checkbox"]:checked').map(function (i) { return Number(i.value); });
      const sorted = checked.slice().sort();
      const target = task.correct.slice().sort();
      correct = sorted.length === target.length && sorted.every(function (v, i) { return v === target[i]; });
    } else if (task.type === "order") {
      const slots = $$("#orderSlots .slot");
      const order = slots.map(function (s) {
        const card = s.querySelector(".card");
        return card ? card.dataset.id : null;
      });
      correct = order.length === task.correctOrder.length &&
        order.every(function (id, i) { return id === task.correctOrder[i]; });
    } else if (task.type === "color") {
      const sel = document.querySelector(".swatch.selected");
      correct = sel && sel.dataset.correct === "1";
    } else if (task.type === "builder") {
      const bg = document.getElementById("bBg").value;
      const text = document.getElementById("bText").value;
      const font = document.getElementById("bFont").value;
      const order = document.getElementById("bOrder").value;
      const contrastOk =
        (bg === "#ffffff" && text === "#111827") ||
        (bg === "#0f172a" && text === "#e2e8f0");
      const fontOk = font === "Arial, sans-serif";
      const orderOk = order === "header-main-footer";
      correct = contrastOk && fontOk && orderOk;
    }

    if (correct) {
      taskResolved = true;
      const max = task.max;
      let score = max - (hintUsed ? 5 : 0);
      score = Math.max(0, score);
      state.taskScores[state.currentStage + ":" + currentTaskIndex] = score;
      // пересчёт этапа: сумма по заданиям, но не больше 100
      recalcStageScore();
      saveState();
      showFeedback(true, "Верно! +" + score + " баллов. " + task.explanation);
      $("#btnCheck").hidden = true;
      $("#btnHint").hidden = true;
      const isLast = currentTaskIndex === currentScenario.tasks.length - 1;
      if (isLast) {
        $("#btnFinishStage").hidden = false;
      } else {
        $("#btnNextTask").hidden = false;
      }
      updateStageProgress();
      updateTopbar();
    } else {
      // штраф: уменьшаем возможную награду за задание
      currentTaskScore = Math.max(0, currentTaskScore - 5);
      state.taskScores[state.currentStage + ":" + currentTaskIndex] = currentTaskScore;
      recalcStageScore();
      saveState();
      showFeedback(false, "Пока неверно. Попробуй ещё раз. Штраф −5 баллов.");
      updateTopbar();
    }
  }

  function recalcStageScore() {
    const stage = state.currentStage;
    let sum = 0;
    currentScenario.tasks.forEach(function (_, i) {
      const key = stage + ":" + i;
      if (typeof state.taskScores[key] === "number") sum += state.taskScores[key];
    });
    state.scores[stage] = Math.min(100, sum);
  }

  function showFeedback(ok, text) {
    const fb = $("#feedback");
    fb.hidden = false;
    fb.className = "feedback " + (ok ? "ok" : "wrong");
    fb.innerHTML = "<h3>" + (ok ? "Правильно" : "Ошибка") + "</h3><p>" + text + "</p>";
    speak(text);
  }

  // ---------- Навигация по заданиям ----------
  function nextTask() {
    currentTaskIndex++;
    state.stageProgress[state.currentStage] = currentTaskIndex;
    saveState();
    currentTaskScore = state.taskScores[state.currentStage + ":" + currentTaskIndex] || 0;
    hintUsed = false;
    renderTask();
    updateStageProgress();
  }

  function finishStage() {
    const stage = state.currentStage;
    recalcStageScore();
    state.completed[stage] = true;
    const idx = STAGES.indexOf(stage);
    if (idx < STAGES.length - 1) {
      const next = STAGES[idx + 1];
      state.unlocked[next] = true;
    }
    saveState();
    updateTopbar();
    renderMap();

    if (stage === "final") {
      showResults();
    } else {
      showScreen("screen-start");
      renderMap();
    }
  }

  // ---------- Результаты ----------
  function showResults() {
    const total = totalScore();
    let title, text;
    if (total >= 450) {
      title = "Ведущий веб-дизайнер";
      text = "Ты набрал " + total + " баллов. Алекс предлагает тебе возглавить новый проект студии. Отличная работа!";
    } else if (total >= 350) {
      title = "Сотрудник дизайн-студии";
      text = "Ты набрал " + total + " баллов. Стажировка успешно завершена — ты становишься сотрудником дизайн-студии.";
    } else {
      title = "Рекомендации и дальнейшее обучение";
      text = "Ты набрал " + total + " баллов. Есть над чем поработать. Повтори этапы и попробуй снова — у тебя всё получится.";
    }

    const list = STAGES.map(function (s) {
      return "<li><span>" + STAGE_TITLES[s] + "</span><strong>" + (state.scores[s] || 0) + " / 100</strong></li>";
    }).join("");

    $("#resultsContent").innerHTML =
      '<div class="result-card">' +
        '<p class="eyebrow">Итог</p>' +
        '<div class="result-score">' + total + " / 500</div>" +
        "<h3>" + title + "</h3>" +
        "<p>" + text + "</p>" +
      "</div>" +
      '<div class="result-card">' +
        "<h3>Баллы по этапам</h3>" +
        '<ul class="result-list">' + list + "</ul>" +
      "</div>";

    showScreen("screen-results");
    speak("Итог: " + total + " баллов из 500. " + title);
  }

  // ---------- Подсказка ----------
  function useHint() {
    if (taskResolved) return;
    const task = currentScenario.tasks[currentTaskIndex];
    if (!task) return;
    if (!hintUsed) {
      hintUsed = true;
      currentTaskScore = Math.max(0, currentTaskScore - 5);
      state.taskScores[state.currentStage + ":" + currentTaskIndex] = currentTaskScore;
      recalcStageScore();
      saveState();
      updateTopbar();
    }
    const fb = $("#feedback");
    fb.hidden = false;
    fb.className = "feedback";
    fb.innerHTML = "<h3>Подсказка</h3><p>" + task.hint + "</p>";
    speak("Подсказка. " + task.hint);
    $("#btnHint").disabled = true;
  }

  // ---------- Сброс ----------
  function resetProgress() {
    if (!confirm("Сбросить весь прогресс и начать заново?")) return;
    state = defaultState();
    saveState();
    renderMap();
    updateTopbar();
    showScreen("screen-start");
  }

  // ---------- Инициализация ----------
  function init() {
    applySettings();
    renderMap();
    updateTopbar();

    // Кнопки главного экрана
    const btnStart = $("#btnStart");
    const btnContinue = $("#btnContinue");
    if (btnStart) {
      btnStart.addEventListener("click", function () {
        state.currentStage = "studio";
        saveState();
        openStage("studio");
      });
    }
    if (btnContinue) {
      const hasProgress = Object.keys(state.completed).length > 0;
      btnContinue.hidden = !hasProgress;
      btnContinue.addEventListener("click", function () {
        const last = STAGES.find(function (s) { return state.unlocked[s] && !state.completed[s]; }) || "studio";
        openStage(last);
      });
    }

    // Кнопки этапа
    const btnBack = $("#btnBackToMap");
    if (btnBack) {
      btnBack.addEventListener("click", function () {
        showScreen("screen-start");
        renderMap();
      });
    }
    const btnCheck = $("#btnCheck");
    if (btnCheck) btnCheck.addEventListener("click", checkTask);
    const btnNext = $("#btnNextTask");
    if (btnNext) btnNext.addEventListener("click", nextTask);
    const btnFinish = $("#btnFinishStage");
    if (btnFinish) btnFinish.addEventListener("click", finishStage);
    const btnHint = $("#btnHint");
    if (btnHint) btnHint.addEventListener("click", useHint);

    const btnSpeak = $("#btnSpeak");
    if (btnSpeak) {
      btnSpeak.addEventListener("click", function () {
        const text = ($("#dialogueText").textContent || "") + " " +
          ($("#taskArea").textContent || "");
        speak(text);
      });
    }

    // Настройки
    const btnSettings = $("#btnSettings");
    const modal = $("#settingsModal");
    const btnClose = $("#btnCloseSettings");
    if (btnSettings && modal) {
      btnSettings.addEventListener("click", function () {
        modal.hidden = false;
        const first = modal.querySelector("input, button");
        if (first) first.focus();
      });
    }
    if (btnClose && modal) {
      btnClose.addEventListener("click", function () { modal.hidden = true; });
    }
    if (modal) {
      modal.addEventListener("keydown", function (e) {
        if (e.key === "Escape") modal.hidden = true;
      });
    }

    const fs = $("#fontSize");
    const lh = $("#lineHeight");
    const hc = $("#highContrast");
    const ve = $("#voiceEnabled");
    if (fs) fs.addEventListener("input", function () {
      settings.fontSize = Number(fs.value);
      saveSettings(); applySettings();
    });
    if (lh) lh.addEventListener("input", function () {
      settings.lineHeight = Number(lh.value);
      saveSettings(); applySettings();
    });
    if (hc) hc.addEventListener("change", function () {
      settings.highContrast = hc.checked;
      saveSettings(); applySettings();
    });
    if (ve) ve.addEventListener("change", function () {
      settings.voice = ve.checked;
      saveSettings();
    });

    // Сброс
    const btnReset = $("#btnReset");
    if (btnReset) btnReset.addEventListener("click", resetProgress);

    // Результаты
    const btnAgain = $("#btnPlayAgain");
    if (btnAgain) {
      btnAgain.addEventListener("click", function () {
        state = defaultState();
        saveState();
        renderMap();
        updateTopbar();
        showScreen("screen-start");
      });
    }
    const btnBackMap = $("#btnBackMapResults");
    if (btnBackMap) {
      btnBackMap.addEventListener("click", function () {
        showScreen("screen-start");
        renderMap();
      });
    }

    // Клавиатура: Enter на кнопках по умолчанию работает, добавим подсказку по H
    document.addEventListener("keydown", function (e) {
      if (e.key === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const screen = document.querySelector(".screen.active");
        if (screen && screen.id === "screen-stage") useHint();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();