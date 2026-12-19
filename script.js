/* ============================================================
   Антипрокрастинатор — script.js
   7 вопросов «да/нет» с ответами во всплывающем окне,
   фильтры методов, таймер, чек-лист с localStorage,
   тосты, навигация и анимации.
   Комментарии на русском — проект можно объяснить на защите.
   ============================================================ */
(() => {
  'use strict';

  // Класс js включает анимации появления (без JS контент виден сразу)
  document.documentElement.classList.add('js');

  /* ================= Утилиты ================= */
  const $  = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smooth = prefersReduced ? 'auto' : 'smooth';

  // Безопасная работа с localStorage (приватный режим может его блокировать)
  const store = {
    get(key)      { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  };
  let storageWarned = false;
  const save = (key, val) => {
    if (!store.set(key, val) && !storageWarned) {
      storageWarned = true;
      toast('⚠️ Браузер не разрешает сохранять данные — прогресс пропадёт после закрытия страницы.');
    }
  };
  const KEY_PLAN = 'antiproc.plan.v1';
  const KEY_QUIZ = 'antiproc.quiz.v2';

  /* ================= Данные сайта ================= */

  // Пять причин откладывания — по ним строятся фильтры
  const CAUSES = [
    { id: 'fear',   label: 'страшно начинать',        emoji: '😨' },
    { id: 'focus',  label: 'не могу сосредоточиться', emoji: '🌀' },
    { id: 'big',    label: 'слишком большое дело',    emoji: '🏔️' },
    { id: 'energy', label: 'нет сил',                 emoji: '🔋' },
    { id: 'time',   label: 'нет времени',             emoji: '⏰' }
  ];
  const causeById = id => CAUSES.find(c => c.id === id);

  // 12 методов: название, описание, причины, первый шаг (+ запуск таймера, где уместно)
  const METHODS = [
    { slug: 'five-min', emoji: '⏱️', title: 'Правило пяти минут',
      text: 'Договорись с собой: «поработаю всего 5 минут». Старт — самая трудная часть; дальше мозг обычно втягивается.',
      causes: ['fear', 'energy'], step: 'Поставь таймер на 5 минут и открой задание прямо сейчас.', launch: 5 },
    { slug: 'pomodoro', emoji: '🍅', title: 'Метод Помодоро',
      text: '25 минут работы, 5 минут отдыха. Короткие отрезки не пугают и помогают удерживать внимание.',
      causes: ['focus', 'time'], step: 'Выбери одно дело и запусти первый 25-минутный отрезок.', launch: 25 },
    { slug: 'elephant', emoji: '🐘', title: 'Ешь слона по кусочкам',
      text: 'Огромное дело пугает целиком. Разрежь его на кусочки по 15–20 минут и «съедай» по одному.',
      causes: ['big'], step: 'Выпиши три самых маленьких шага своего большого дела.' },
    { slug: 'cheese', emoji: '🧀', title: 'Швейцарский сыр',
      text: 'Делай «дырки» в задаче: выхватывай простые кусочки в любом порядке — целое станет менее страшным.',
      causes: ['big', 'fear'], step: 'Найди в задании самый лёгкий пункт и сделай только его.' },
    { slug: 'digital-quiet', emoji: '📵', title: 'Цифровая тишина',
      text: 'Внимание — ресурс. Убери телефон из поля зрения: то, что не видно, не отвлекает.',
      causes: ['focus'], step: 'Прямо сейчас унеси телефон в другую комнату или включи режим «не беспокоить».' },
    { slug: 'two-min', emoji: '⚡', title: 'Правило двух минут',
      text: 'Если дело занимает меньше двух минут — сделай сразу. Список дел короче, голова свободнее.',
      causes: ['time'], step: 'Найди одно двухминутное дело и закрой его сию минуту.' },
    { slug: 'if-then', emoji: '🎯', title: 'Планы «если — то»',
      text: 'Реши заранее: «если случится X — я сделаю Y». В нужный момент не придётся уговаривать себя.',
      causes: ['focus', 'big'], step: 'Запиши одну связку: «Если позавтракаю, то 10 минут почитаю параграф».' },
    { slug: 'draft', emoji: '📝', title: 'Худший первый черновик',
      text: 'Разреши себе сделать плохо. Черновик можно улучшить — пустую страницу нельзя.',
      causes: ['fear'], step: 'Напиши три любых предложения по теме. Без правок и оценок.' },
    { slug: 'rest', emoji: '🌿', title: 'Честный отдых',
      text: 'Иногда «не могу начать» значит «я устал». 15 минут отдыха без экрана восстанавливают лучше, чем час ленты.',
      causes: ['energy'], step: 'Поставь будильник на 15 минут: пройдись, полежи, посмотри в окно.' },
    { slug: 'frog', emoji: '🐸', title: 'Лягушка с утра',
      text: 'Самое неприятное дело — первым, пока есть силы. Остальной день пойдёт заметно легче.',
      causes: ['fear', 'time'], step: 'С вечера положи на стол всё для утренней «лягушки»: тетрадь, файл, учебник.' },
    { slug: 'false-deadline', emoji: '⏳', title: 'Ложный дедлайн',
      text: 'Поставь срок на 2–3 дня раньше реального и пообещай одному человеку черновик к этому дню. Внешнее обязательство сильнее самообещаний.',
      causes: ['time', 'fear'], step: 'Напиши другу: «Пришлю тебе черновик в четверг» — до настоящего срока.' },
    { slug: 'calendar-slot', emoji: '📅', title: 'Жёсткий слот в календаре',
      text: 'Забронируй конкретный час под задачу, как встречу. Визуальный слот снижает соблазн «ещё чуть-чуть подождать».',
      causes: ['time', 'focus'], step: 'Открой календарь и поставь один час на завтра с названием задачи.' }
  ];

  // 7 вопросов: на «да» — свой приём, на «нет» — поддерживающий ответ.
  // action связывает ответ с карточкой метода или с таймером.
  const QUIZ = [
    {
      text: 'Ты чаще всего тянешь до последнего, потому что думаешь: «Под давлением у меня лучше получается»?',
      name: 'Ложный дедлайн', emoji: '⏳',
      yesText: 'Поставь себе срок на 2–3 дня раньше реального. Скажи только одному человеку (другу, наставнику), что сдашь ему черновик в этот ранний день. Внешнее обязательство работает лучше самообещаний.',
      noTitle: 'Стресс — не твой двигатель',
      noText: 'Здорово: ты не зависишь от адреналина последней ночи. Чтобы так и оставалось, оставляй себе запас хотя бы в один день на форс-мажоры — и не трать его на «ещё чуть-чуть подождать».',
      short: 'Срок на 2–3 дня раньше + обещание одному человеку.',
      action: { type: 'method', slug: 'false-deadline' }
    },
    {
      text: 'Когда видишь большую задачу (курсовая, проект, подготовка к экзамену), первая мысль: «Это слишком много, даже не знаю, с чего начать»?',
      name: 'Правило первого шага', emoji: '👣',
      yesText: 'Не планируй весь проект. Сделай ровно один крошечный шаг: открыть файл, написать заголовок, выписать 3 пункта плана. Дальше мозг сам потянется продолжать.',
      noTitle: 'Большие задачи тебя не пугают',
      noText: 'Похоже, ты умеешь видеть в большом деле структуру, а не туман. Если какой-то проект всё же покажется неподъёмным — вспомни правило первого шага: один крошечный шаг вместо всего плана.',
      short: 'Один крошечный шаг: открыть файл, заголовок, 3 пункта плана.',
      action: { type: 'method', slug: 'elephant' }
    },
    {
      text: 'Ты долго подбираешь «идеальный» план, ищешь лучшие примеры и шаблоны, а сам черновик всё не начинается?',
      name: 'Черновик без правок', emoji: '📝',
      yesText: 'Договорись с собой: сейчас делаешь только структуру и тезисы. Никаких красивых формулировок и правок. Правки — отдельным шагом позже.',
      noTitle: 'Перфекционизм не тормозит старт',
      noText: 'Ты начинаешь раньше, чем план становится идеальным, — это сильная привычка. Береги её: любой черновик можно улучшить, а пустую страницу — нет.',
      short: 'Только структура и тезисы. Правки — отдельным шагом.',
      action: { type: 'method', slug: 'draft' }
    },
    {
      text: 'Самое неприятное — это первые 10–15 минут: как только садишься, хочется заняться чем угодно другим?',
      name: 'Таймер на 10 минут', emoji: '⏱️',
      yesText: 'Поставь таймер и скажи себе: «Работаю ровно 10 минут, и если не пойдёт — брошу». Часто после этих 10 минут продолжать уже легче.',
      noTitle: 'Старт даётся тебе легко',
      noText: 'Первые минуты — не самое трудное место. Тогда твоя зона внимания — середина дистанции: короткие перерывы помогут не выгореть на длинных задачах.',
      short: 'Таймер на 10 минут — и можно честно остановиться.',
      action: { type: 'timer', min: 10 }
    },
    {
      text: 'Мелкие, но нудные дела (отправить файл, написать письмо преподавателю, оформить титульник) ты оставляешь на самый конец и они копятся?',
      name: 'Правило 2 минут', emoji: '⚡',
      yesText: 'Если действие занимает ≤2 минут (отправить, прикрепить, подписать) — делай сразу, не откладывай. Это освобождает голову от фонового стресса.',
      noTitle: 'Мелочи не копятся в снежный ком',
      noText: 'Ты закрываешь рутину по ходу дела — и голова остаётся свободной. Если нудных мелочей станет больше, правило двух минут всегда под рукой.',
      short: 'Дело ≤ 2 минут — делай сразу, не в список.',
      action: { type: 'method', slug: 'two-min' }
    },
    {
      text: 'Ты часто говоришь себе: «Сначала досмотрю одну серию/отвечу на пару сообщений, потом сразу за дело» — и «потом» не наступает?',
      name: 'Зона без отвлечений', emoji: '📵',
      yesText: 'Телефон — в другую комнату или в режим «Не беспокоить». На рабочем столе — только то, что нужно для задачи. Если тянет отвлечься — запиши мысль на листок и вернись к делу.',
      noTitle: '«Одна серия» не съедает вечер',
      noText: 'Ты умеешь ставить развлечения после дела, а не вместо него. Это редкая привычка — особенно береги её в сессию и перед экзаменами.',
      short: 'Телефон — в другую комнату, на столе только нужное.',
      action: { type: 'method', slug: 'digital-quiet' }
    },
    {
      text: 'После срыва дедлайна ты искренне обещаешь себе: «В следующий раз начну заранее», но снова оказываешься в той же точке?',
      name: 'Жёсткий слот в календаре', emoji: '📅',
      yesText: 'Забронируй в календаре конкретный час под задачу, как встречу. Не переноси без веской причины. Визуальный слот снижает соблазн «ещё чуть-чуть подождать».',
      noTitle: 'Обещания себе ты выполняешь',
      noText: 'Похоже, твои «начну заранее» превращаются в действия. Закрепляй успех: отмечай выполненные обещания — мозгу нравится видеть доказательства, что он может.',
      short: 'Час в календаре как встреча. Без переносов.',
      action: { type: 'method', slug: 'calendar-slot' }
    }
  ];

  // Чек-лист «План на 7 дней»
  const PLAN = [
    { emoji: '🔍', title: 'Поймай момент',      text: 'Заметь и запиши одно дело, которое сегодня откладываешь, и причину: страшно / отвлекаюсь / большое / нет сил / нет времени.' },
    { emoji: '⏱️', title: 'Пять минут',         text: 'Попробуй правило пяти минут на этом деле. Всего пять — и можно честно остановиться.' },
    { emoji: '🧩', title: 'Раздели слона',      text: 'Разбей одно большое задание на 3–5 кусочков и сделай самый маленький.' },
    { emoji: '📵', title: 'Один фокус-отрезок', text: 'Поработай 25 минут без телефона. Потом — 5 минут честного отдыха.' },
    { emoji: '🐸', title: 'Лягушка с утра',     text: 'Начни день с самого неприятного дела — хотя бы с его первого шага.' },
    { emoji: '🎁', title: 'Награди себя',       text: 'Заверши один кусок и осознанно порадуй себя: прогулка, чай, любимая серия.' },
    { emoji: '🪞', title: 'Оглянись',           text: 'Сравни ощущения с днём 1. Что сработало? Запиши один приём, который оставишь себе.' }
  ];

  /* ================= Тосты (всплывающие уведомления) ================= */
  function toast(msg, action) {
    const box = $('#toasts');
    if (box.children.length >= 3) box.firstElementChild.remove(); // не больше трёх сразу
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    const span = document.createElement('span');
    span.textContent = msg;
    el.append(span);
    let timer;
    const dismiss = () => { clearTimeout(timer); el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'toast-act'; btn.textContent = action.label;
      btn.addEventListener('click', () => { action.fn(); dismiss(); });
      el.append(btn);
    }
    box.append(el);
    timer = setTimeout(dismiss, action ? 7000 : 4500);
  }

  /* ================= Конфетти (спокойное, в палитре сайта) ================= */
  const CONF_COLORS = ['#0c7a6b', '#6b4fc6', '#e9a23b', '#c94f35', '#2b6fbf', '#2e8f63'];
  function confettiAt(el) {
    if (prefersReduced || !el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i');
      p.style.left = cx + 'px';
      p.style.top = cy + 'px';
      p.style.background = CONF_COLORS[i % CONF_COLORS.length];
      p.style.setProperty('--dx', ((Math.random() - .5) * 280).toFixed(0) + 'px');
      p.style.setProperty('--up', (-(50 + Math.random() * 130)).toFixed(0) + 'px');
      p.style.setProperty('--down', (130 + Math.random() * 160).toFixed(0) + 'px');
      p.style.setProperty('--rz', ((Math.random() - .5) * 720).toFixed(0) + 'deg');
      p.style.setProperty('--t', (0.9 + Math.random() * 0.5).toFixed(2) + 's');
      layer.append(p);
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 1700); // убираем узлы, чтобы не копились
  }

  /* ================= Всплывающее окно (модалка) ================= */
  const modal = $('#modal');
  const modalCard = $('#modalCard');
  let modalOpen = false;
  let lastFocus = null;

  // Открыть окно с готовой разметкой; tone задаёт цвет-настроение
  function openModal(html, tone) {
    modalCard.className = 'modal-card ' + tone;
    modalCard.innerHTML = '<div class="modal-inner">' + html + '</div>';
    if (!modalOpen) {
      lastFocus = document.activeElement;
      modal.hidden = false;
      document.body.classList.add('modal-open');
      modalOpen = true;
      requestAnimationFrame(() => modal.classList.add('open'));
    }
    const target = $('[data-autofocus]', modalCard) || modalCard;
    target.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    modal.classList.remove('open');
    setTimeout(() => {
      modal.hidden = true;
      document.body.classList.remove('modal-open');
      // возвращаем фокус: на прежний элемент или на ближайший живой
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
      else {
        const fallback = !quizView.hidden ? $('.ans', quizView) : $('#showSummary');
        if (fallback) fallback.focus({ preventScroll: true });
      }
    }, 240);
  }

  // Ловушка фокуса: Tab не уходит за пределы окна
  function trapFocus(e) {
    const items = $$('button, a[href], [tabindex]:not([tabindex="-1"])', modalCard)
      .filter(el => !el.disabled && el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (!modalCard.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // Все действия окна — через делегирование по data-action
  modal.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    if (a === 'close') closeModal();
    else if (a === 'summary') showSummary();
    else if (a === 'method') { closeModal(); gotoMethod(el.dataset.slug); }
    else if (a === 'timer') {
      closeModal();
      setPreset(Number(el.dataset.min));
      startTimer();
      $('#timerPanel').scrollIntoView({ behavior: smooth, block: 'center' });
    }
    else if (a === 'plan') { closeModal(); $('#plan').scrollIntoView({ behavior: smooth }); }
    else if (a === 'retry') { closeModal(); retryQuiz(); }
  });

  /* ================= Шапка: меню, прогресс чтения, активный раздел ================= */
  const header = $('#siteHeader');
  const navToggle = $('#navToggle');
  const navList = $('#navList');
  const readBar = $('#readBar');
  const sections = ['about', 'test', 'signs', 'methods', 'plan', 'sources'].map(id => $('#' + id));
  const navLinks = $$('.nav-link');

  const closeMenu = () => {
    header.classList.remove('menu-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Открыть меню');
  };
  navToggle.addEventListener('click', () => {
    const open = header.classList.toggle('menu-open');
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  });
  navList.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('click', e => {
    if (header.classList.contains('menu-open') && !header.contains(e.target)) closeMenu();
  });

  // Прокрутка: полоска прогресса и подсветка текущего раздела (через rAF)
  let scrollScheduled = false;
  function onScroll() {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(() => {
      scrollScheduled = false;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      readBar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      header.classList.toggle('scrolled', y > 8);
      let current = null;
      const line = innerHeight * 0.4;
      for (const sec of sections) {
        if (sec && sec.getBoundingClientRect().top <= line) current = sec.id;
      }
      navLinks.forEach(a => {
        const active = a.getAttribute('href') === '#' + current;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ================= Появление блоков при прокрутке ================= */
  function initReveal() {
    $$('.stagger').forEach(group => {
      [...group.children].forEach((child, i) => child.style.setProperty('--d', (i % 4) * 70 + 'ms'));
    });
    const items = $$('.reveal');
    if (prefersReduced || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
    items.forEach(el => io.observe(el));
  }

  /* ================= Методы: рендер карточек и фильтры ================= */
  const methodsGrid = $('#methodsGrid');
  const causeChips = $('#causeChips');
  const filterCount = $('#filterCount');

  function renderMethods() {
    methodsGrid.innerHTML = METHODS.map((m, i) => {
      const primary = causeById(m.causes[0]);
      const tags = m.causes.map(id => {
        const c = causeById(id);
        return `<button type="button" class="tag c-${id}" data-cause="${id}" title="Показать методы для причины «${c.label}»">${c.emoji} ${c.label}</button>`;
      }).join('');
      const launch = m.launch
        ? `<button type="button" class="m-launch" data-launch="${m.launch}">⏱️ Запустить таймер на ${m.launch} минут</button>`
        : '';
      return `
      <article class="m-card reveal c-${primary.id}" id="m-${m.slug}" data-causes="${m.causes.join(' ')}" style="--d:${(i % 3) * 80}ms">
        <div class="m-top"><span class="m-emoji" aria-hidden="true">${m.emoji}</span><h3>${m.title}</h3></div>
        <p class="m-text">${m.text}</p>
        <div class="m-tags">${tags}</div>
        <div class="m-step">
          <div><span class="m-step-label">Первый шаг</span><p>${m.step}</p></div>
          <button type="button" class="copy-btn" data-copy-index="${i}" aria-label="Скопировать первый шаг метода «${m.title}»" title="Скопировать первый шаг">📋</button>
        </div>
        ${launch}
      </article>`;
    }).join('');
  }

  function renderChips() {
    const countFor = id => METHODS.filter(m => m.causes.includes(id)).length;
    const all = `<button type="button" class="chip" data-cause="all" aria-pressed="true">✨ Все <i>${METHODS.length}</i></button>`;
    causeChips.innerHTML = all + CAUSES.map(c =>
      `<button type="button" class="chip c-${c.id}" data-cause="${c.id}" aria-pressed="false">${c.emoji} ${c.label} <i>${countFor(c.id)}</i></button>`
    ).join('');
  }

  // Фильтрация без перезагрузки
  function setFilter(id, scrollToGrid = false) {
    $$('.chip', causeChips).forEach(chip => {
      const on = chip.dataset.cause === id;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
    let shown = 0;
    $$('.m-card', methodsGrid).forEach(card => {
      const match = id === 'all' || card.dataset.causes.split(' ').includes(id);
      card.hidden = !match;
      if (match) {
        shown++;
        card.classList.remove('pop');
        void card.offsetWidth; // перезапуск анимации появления
        card.classList.add('pop');
      }
    });
    filterCount.textContent = `Показано: ${shown} из ${METHODS.length}`;
    if (scrollToGrid) $('#methods').scrollIntoView({ behavior: smooth });
  }

  // Переход к конкретному методу из окна ответа: показать все + подсветить карточку
  function gotoMethod(slug) {
    setFilter('all');
    const card = $('#m-' + slug);
    if (!card) return;
    card.classList.add('in');
    card.scrollIntoView({ behavior: smooth, block: 'center' });
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
    setTimeout(() => card.classList.remove('flash'), 2200);
  }

  causeChips.addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (chip) setFilter(chip.dataset.cause);
  });

  // Клики внутри карточек: теги-причины, копирование шага, запуск таймера
  methodsGrid.addEventListener('click', e => {
    const tag = e.target.closest('.tag');
    if (tag) { setFilter(tag.dataset.cause); return; }
    const launch = e.target.closest('.m-launch');
    if (launch) {
      setPreset(Number(launch.dataset.launch));
      startTimer();
      $('#timerPanel').scrollIntoView({ behavior: smooth, block: 'center' });
      return;
    }
    const copy = e.target.closest('.copy-btn');
    if (copy) copyFirstStep(Number(copy.dataset.copyIndex));
  });

  // Карточки причин в разделе «Что это такое» ведут к отфильтрованным методам
  $('#about').addEventListener('click', e => {
    const card = e.target.closest('[data-goto]');
    if (card) setFilter(card.dataset.goto, true);
  });

  // Копирование первого шага (с запасным способом для старых браузеров)
  async function copyFirstStep(i) {
    const m = METHODS[i];
    const text = `«${m.title}» — первый шаг: ${m.step}`;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch (err) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.append(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (e2) { ok = false; }
    }
    toast(ok ? '📋 Первый шаг скопирован — вставь в заметки!' : 'Не получилось скопировать — выдели текст вручную.');
  }

  /* ================= Таймер первого шага ================= */
  const RING = 326.73; // длина окружности r=52
  const T = { total: 300, left: 300, running: false, finished: false, endAt: 0, tick: null };
  const timerPanel = $('#timerPanel');
  const timerTime = $('#timerTime');
  const timerToggle = $('#timerToggle');
  const timerStatus = $('#timerStatus');
  const ringFg = $('#ringFg');

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const setStatus = txt => { timerStatus.textContent = txt; };

  function renderTimer() {
    timerTime.textContent = fmt(Math.ceil(T.left));
    ringFg.style.strokeDashoffset = (RING * (1 - T.left / T.total)).toFixed(2);
    timerToggle.textContent = T.running ? '⏸ Пауза'
      : T.finished ? '↺ Ещё раз'
      : (T.left < T.total && T.left > 0) ? '▶ Продолжить' : '▶ Старт';
    $$('.preset').forEach(p => p.classList.toggle('active', Number(p.dataset.min) * 60 === T.total));
    timerPanel.classList.toggle('running', T.running);
    timerPanel.classList.toggle('finished', T.finished);
  }

  function stopTick() { clearInterval(T.tick); T.tick = null; }

  function setPreset(min) {
    stopTick();
    T.running = false; T.finished = false;
    T.total = T.left = min * 60;
    setStatus('Выбери время и нажми «Старт».');
    renderTimer();
  }

  function startTimer() {
    if (T.running) return;
    if (T.left <= 0) T.left = T.total; // после завершения — новый круг
    T.finished = false;
    T.running = true;
    T.endAt = Date.now() + T.left * 1000; // считаем по времени — точно даже в фоновой вкладке
    stopTick();
    T.tick = setInterval(tick, 200);
    setStatus('Фокус-сессия идёт. Телефон — экраном вниз 📵');
    renderTimer();
  }

  function tick() {
    T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
    if (T.left <= 0) finishTimer(); else renderTimer();
  }

  function pauseTimer() {
    T.running = false;
    stopTick();
    setStatus('Пауза. Таймер подождёт — вернись, когда сможешь.');
    renderTimer();
  }

  function finishTimer() {
    stopTick();
    T.running = false; T.finished = true; T.left = 0;
    renderTimer();
    setStatus('Время вышло! 🎉 Первый шаг сделан. Можно добавить ещё один отрезок.');
    confettiAt($('#timerDial'));
    toast('⏱️ Сессия завершена — маленький шаг сделан!');
  }

  function resetTimer() {
    stopTick();
    T.running = false; T.finished = false; T.left = T.total;
    setStatus('Выбери время и нажми «Старт».');
    renderTimer();
  }

  timerToggle.addEventListener('click', () => T.running ? pauseTimer() : startTimer());
  $('#timerReset').addEventListener('click', resetTimer);
  $$('.preset').forEach(p => p.addEventListener('click', () => setPreset(Number(p.dataset.min))));

  /* ================= Вопросы «Проверь себя» ================= */
  const quizView = $('#quizView'), doneView = $('#doneView');
  const qCount = $('#qCount'), qBar = $('#qBar'), qBarWrap = $('#qBarWrap');
  const qBody = $('#qBody'), qText = $('#qText'), qAnswers = $('#qAnswers'), qBack = $('#qBack');
  const prevPill = $('#prevPill');
  const quiz = { idx: 0, answers: Array(QUIZ.length).fill(null), finished: false };
  let celebrated = false;
  let testInView = false;

  // Рисуем текущий вопрос; dir — направление анимации ('fwd' / 'back')
  function renderQuestion(dir) {
    qCount.textContent = `Вопрос ${quiz.idx + 1} из ${QUIZ.length}`;
    qBar.style.width = (quiz.idx / QUIZ.length * 100) + '%';
    qBarWrap.setAttribute('aria-valuenow', String(quiz.idx));
    qText.textContent = QUIZ[quiz.idx].text;
    const a = quiz.answers[quiz.idx];
    qAnswers.innerHTML = `
      <button type="button" class="ans ans-yes ${a === true ? 'selected' : ''}" data-answer="yes" aria-pressed="${a === true}">
        <span class="ans-key" aria-hidden="true">1</span>
        <span class="ans-main"><b>Да</b><small>это про меня</small></span>
        <span class="ans-emoji" aria-hidden="true">👍</span>
      </button>
      <button type="button" class="ans ans-no ${a === false ? 'selected' : ''}" data-answer="no" aria-pressed="${a === false}">
        <span class="ans-key" aria-hidden="true">2</span>
        <span class="ans-main"><b>Нет</b><small>не про меня</small></span>
        <span class="ans-emoji" aria-hidden="true">👎</span>
      </button>`;
    qBack.disabled = quiz.idx === 0;
    qBody.classList.remove('anim-fwd', 'anim-back');
    void qBody.offsetWidth;
    qBody.classList.add(dir === 'back' ? 'anim-back' : 'anim-fwd');
  }

  // Ответ: запоминаем, показываем следующий вопрос и открываем окно с приёмом
  function answer(val) {
    if (modalOpen || quiz.finished) return;
    const n = quiz.idx + 1;
    const item = QUIZ[quiz.idx];
    quiz.answers[quiz.idx] = val;
    const last = quiz.idx === QUIZ.length - 1;
    if (last) {
      quiz.finished = true;
      saveQuizResult();
      showDone();
    } else {
      quiz.idx++;
      renderQuestion('fwd');
    }
    openResponse(item, val, n, last);
  }

  qAnswers.addEventListener('click', e => {
    const btn = e.target.closest('.ans');
    if (btn) answer(btn.dataset.answer === 'yes');
  });
  qBack.addEventListener('click', () => {
    if (quiz.idx === 0) return;
    quiz.idx--;
    renderQuestion('back');
  });

  // Ответы клавишами 1–2, когда вопросы видны на экране
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(en => { testInView = en[0].isIntersecting; }, { threshold: 0.2 }).observe($('#test'));
  } else { testInView = true; }

  // Окно с ответом на конкретный вопрос
  function openResponse(item, yes, n, last) {
    const actionBtn = item.action.type === 'timer'
      ? `<button type="button" class="extra-chip" data-action="timer" data-min="${item.action.min}">⏱️ Запустить таймер на ${item.action.min} минут</button>`
      : `<button type="button" class="extra-chip" data-action="method" data-slug="${item.action.slug}">🧰 Открыть приём в подборке методов</button>`;
    const extra = yes
      ? actionBtn
      : `<p class="spare-note">🎒 На всякий случай: приём «${item.name}» пусть лежит в запасе — привычки меняются.</p>${actionBtn}`;
    const primary = last
      ? `<button type="button" class="btn btn-primary" data-action="summary" data-autofocus>Показать итог ✨</button>`
      : `<button type="button" class="btn btn-primary" data-action="close" data-autofocus>Дальше →</button>`;
    openModal(`
      <button type="button" class="modal-x" data-action="close" aria-label="Закрыть окно">✕</button>
      <span class="modal-eyebrow">Вопрос ${n} из ${QUIZ.length} · твой ответ: «${yes ? 'да' : 'нет'}»</span>
      <div class="modal-title-row">
        <span class="modal-emoji" aria-hidden="true">${yes ? item.emoji : '🌿'}</span>
        <h3 id="modalTitle">${yes ? `Твой приём: «${item.name}»` : item.noTitle}</h3>
      </div>
      <div class="modal-body"><p>${yes ? item.yesText : item.noText}</p></div>
      <div class="modal-extra">${extra}</div>
      <div class="modal-foot">${primary}<button type="button" class="btn btn-ghost" data-action="close">Закрыть</button></div>
      <p class="modal-note">ℹ️ Это не диагностика, а инструмент самонаблюдения.</p>
    `, yes ? 'modal-yes' : 'modal-no');
  }

  // Сохраняем результат пройденного опроса (для сравнения в следующий раз)
  function saveQuizResult() {
    const picks = QUIZ.map((_, i) => quiz.answers[i] === true ? i : -1).filter(i => i >= 0);
    save(KEY_QUIZ, { yes: picks.length, picks, date: Date.now() });
    renderPrevPill();
  }

  function renderPrevPill() {
    const prev = store.get(KEY_QUIZ);
    if (prev && typeof prev.yes === 'number') {
      const date = new Date(prev.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
      prevPill.textContent = `📈 Прошлый раз: ${prev.yes} «да» из ${QUIZ.length} · ${date}`;
      prevPill.hidden = false;
    } else prevPill.hidden = true;
  }

  function showDone() {
    const y = quiz.answers.filter(a => a === true).length;
    $('#doneStats').textContent = `Твой результат: «да» — ${y}, «нет» — ${QUIZ.length - y}. ` +
      (y > 0 ? 'Твои приёмы уже ждут в итоге.' : 'Похоже, сейчас откладывание тебя почти не трогает.');
    quizView.hidden = true;
    doneView.hidden = false;
  }

  // Итоговое окно: все приёмы, на которые ответили «да»
  function showSummary() {
    const picks = QUIZ.map((_, i) => quiz.answers[i] === true ? i : -1).filter(i => i >= 0);
    const rowFor = i => {
      const q = QUIZ[i];
      const act = q.action.type === 'timer'
        ? `data-action="timer" data-min="${q.action.min}"`
        : `data-action="method" data-slug="${q.action.slug}"`;
      return `<button type="button" class="sum-row" ${act} title="Открыть приём">
        <span class="sum-emoji" aria-hidden="true">${q.emoji}</span>
        <span><b>«${q.name}»</b><small>${q.short}</small></span>
        <span class="sum-go" aria-hidden="true">→</span>
      </button>`;
    };
    let body;
    if (picks.length === 0) {
      body = `<div class="sum-empty">🌿 Ни одного «да» — похоже, откладывание сейчас почти не мешает тебе. Это отлично! Оставь пару приёмов в запасе:</div>
        <div class="sum-list">${rowFor(3)}${rowFor(4)}</div>
        <p class="sum-hint">Нажми на приём, чтобы открыть его в подборке или запустить таймер.</p>`;
    } else {
      body = `<div class="sum-counts"><span class="count-chip cc-yes">«Да» — ${picks.length}</span><span class="count-chip cc-no">«Нет» — ${QUIZ.length - picks.length}</span></div>
        <div class="sum-list">${picks.map(rowFor).join('')}</div>
        <p class="sum-hint">Не бери всё сразу: выбери 1–2 приёма и попробуй их на этой неделе. Нажми на приём, чтобы открыть его.</p>`;
    }
    openModal(`
      <button type="button" class="modal-x" data-action="close" aria-label="Закрыть окно">✕</button>
      <span class="modal-eyebrow">Итог · ${QUIZ.length} вопросов</span>
      <div class="modal-title-row">
        <span class="modal-emoji" aria-hidden="true">🧰</span>
        <h3 id="modalTitle">Твои приёмы на неделю</h3>
      </div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot">
        <button type="button" class="btn btn-primary" data-action="plan" data-autofocus>📅 В план на 7 дней</button>
        <button type="button" class="btn btn-ghost" data-action="retry">↺ Пройти заново</button>
      </div>
      <p class="modal-note">ℹ️ Это не диагностика, а инструмент самонаблюдения.</p>
    `, 'modal-sum');
    if (!celebrated) { celebrated = true; confettiAt(modalCard); }
  }

  function retryQuiz() {
    quiz.idx = 0;
    quiz.answers.fill(null);
    quiz.finished = false;
    celebrated = false;
    doneView.hidden = true;
    quizView.hidden = false;
    renderQuestion('fwd');
    renderPrevPill();
  }

  $('#showSummary').addEventListener('click', showSummary);
  $('#retryBtn').addEventListener('click', retryQuiz);

  /* ================= План на 7 дней (localStorage) ================= */
  const planList = $('#planList');
  const planBar = $('#planBar'), planBarWrap = $('#planBarWrap');
  const planCount = $('#planCount'), planMsg = $('#planMsg'), planDone = $('#planDone');
  const planReset = $('#planReset'), resetConfirm = $('#resetConfirm');
  let checks = Array(PLAN.length).fill(false);
  let wasAllDone = false;

  function renderPlan() {
    planList.innerHTML = PLAN.map((p, i) => `
      <li>
        <label class="plan-item" data-day="${i}">
          <input type="checkbox" class="sr-input" data-day="${i}" aria-label="День ${i + 1}: ${p.title}">
          <span class="p-box" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none"><path d="M2.5 8.5l3.5 3.5 7-8" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span class="p-day">День ${i + 1}</span>
          <span class="p-body"><span class="p-title">${p.emoji} ${p.title}</span><span class="p-text">${p.text}</span></span>
        </label>
      </li>`).join('');
  }

  function loadPlan() {
    const saved = store.get(KEY_PLAN);
    if (Array.isArray(saved)) checks = PLAN.map((_, i) => Boolean(saved[i]));
    syncPlanUI();
    refreshPlan(false);
  }

  function syncPlanUI() {
    $$('.plan-item', planList).forEach((label, i) => {
      label.classList.toggle('done', checks[i]);
      $('input', label).checked = checks[i];
    });
  }

  function refreshPlan(allowCelebrate) {
    const n = checks.filter(Boolean).length;
    planCount.textContent = `${n} / ${PLAN.length}`;
    planBar.style.width = (n / PLAN.length * 100) + '%';
    planBarWrap.setAttribute('aria-valuenow', String(n));
    planMsg.textContent =
      n === 0 ? 'Начни с любого дня — порядок не обязателен.' :
      n <= 2  ? 'Хорошее начало! Маленькие шаги считаются.' :
      n <= 4  ? 'Уже больше половины — держи темп 💪' :
      n <= 6  ? 'Осталось совсем чуть-чуть!' :
                'Все семь дней закрыты — это система! 🎉';
    const all = n === PLAN.length;
    planDone.hidden = !all;
    if (all && allowCelebrate && !wasAllDone) {
      confettiAt(planDone);
      toast('🎉 Все 7 дней закрыты! Неделя маленьких шагов пройдена.');
    }
    wasAllDone = all;
  }

  planList.addEventListener('change', e => {
    const input = e.target.closest('input[data-day]');
    if (!input) return;
    checks[Number(input.dataset.day)] = input.checked;
    save(KEY_PLAN, checks);
    syncPlanUI();
    refreshPlan(true);
  });

  // Сброс с подтверждением и возможностью вернуть (тост «Вернуть»)
  const hideConfirm = () => { resetConfirm.hidden = true; planReset.hidden = false; };
  planReset.addEventListener('click', () => { planReset.hidden = true; resetConfirm.hidden = false; });
  $('#resetNo').addEventListener('click', hideConfirm);
  $('#resetYes').addEventListener('click', () => {
    const snapshot = [...checks];
    checks.fill(false);
    save(KEY_PLAN, checks);
    syncPlanUI();
    refreshPlan(false);
    hideConfirm();
    toast('🗑️ Прогресс сброшен.', {
      label: 'Вернуть',
      fn: () => { checks = snapshot; save(KEY_PLAN, checks); syncPlanUI(); refreshPlan(false); }
    });
  });

  /* ================= Клавиатура ================= */
  document.addEventListener('keydown', e => {
    // Сначала обрабатываем открытое окно
    if (modalOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') trapFocus(e);
      return;
    }
    if (e.key === 'Escape') { closeMenu(); hideConfirm(); return; }
    // Ответы на вопросы клавишами 1 и 2
    if (testInView && !quiz.finished && !quizView.hidden &&
        !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.matches('input, textarea')) {
      if (e.key === '1') answer(true);
      if (e.key === '2') answer(false);
    }
  });

  /* ================= Прочее ================= */
  $('#year').textContent = String(new Date().getFullYear());
  $('#printBtn').addEventListener('click', () => window.print());

  /* ================= Запуск ================= */
  renderMethods();
  renderChips();
  setFilter('all');
  renderPlan();
  loadPlan();
  renderQuestion('fwd');
  renderPrevPill();
  setPreset(5);
  initReveal();
})();