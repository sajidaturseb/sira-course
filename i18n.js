(() => {
  const params = new URLSearchParams(location.search);
  const ru = params.get('lang') === 'ru';
  window.SIRA_LANG = ru ? 'ru' : 'tt';
  window.SIRA_TT_TITLES = new Map((window.COURSE_DATA || []).map(lesson => [lesson.n, lesson.title]));

  const brand = document.querySelector('.brand');
  const switcher = document.createElement('nav');
  switcher.className = 'lang-switch';
  switcher.setAttribute('aria-label', ru ? 'Язык урока' : 'Дәрес теле');
  for (const [label, lang] of [['Татарча', 'tt'], ['Русский', 'ru']]) {
    const link = document.createElement('a');
    link.textContent = label;
    const url = new URL(location.href);
    if (lang === 'ru') url.searchParams.set('lang', 'ru');
    else url.searchParams.delete('lang');
    link.href = url.toString();
    link.classList.toggle('selected', lang === window.SIRA_LANG);
    if (lang === window.SIRA_LANG) link.setAttribute('aria-current', 'page');
    switcher.append(link);
  }
  brand.after(switcher);

  if (!ru) return;
  window.COURSE_DATA = window.COURSE_DATA_RU;
  window.SIRA_READING_DATA = window.SIRA_READING_DATA_RU;
  document.documentElement.lang = 'ru';
  document.title = 'Уроки сиры';

  const set = (selector, value) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error(`Missing translation target: ${selector}`);
    element.textContent = value;
  };
  const setLabel = (selector, value) => {
    const element = document.querySelector(selector);
    if (!element || element.firstChild.nodeType !== Node.TEXT_NODE) throw new Error(`Missing label: ${selector}`);
    element.firstChild.textContent = value;
  };

  const labels = [
    ['.brand strong', 'Уроки сиры'],
    ['.brand small', '25 УРОКОВ'],
    ['#coursePill', '25 уроков'],
    ['#home .eyebrow', 'Сира'],
    ['#home h1', 'Уроки и проверка знаний'],
    ['#home .lead', 'В каждом уроке сначала читаем текст, затем повторяем тему с помощью семи вопросов. После этого отвечаем на шесть тестовых вопросов и одно открытое задание.'],
    ['.teacher .eyebrow', 'Для преподавателя'],
    ['.teacher h2', 'Ссылка на урок'],
    ['.teacher > p:not(.eyebrow):not(.small):not(:has(a))', 'Выберите урок и группу, затем отправьте ученику готовую ссылку.'],
    ['#copyLinkBtn', 'Скопировать ссылку'],
    ['.teacher a', 'Журнал результатов →'],
    ['#intro .eyebrow', 'Текст урока'],
    ['#intro > .lead', 'После чтения текста попробуйте самостоятельно ответить на семь вопросов, а затем сравните свои ответы с готовыми. Далее вас ждут шесть тестовых вопросов и одно открытое задание.'],
    ['#startReviewBtn', 'Перейти к вопросам'],
    ['#review .eyebrow', 'Повторение по вопросам'],
    ['#review .lead', 'Сначала подумайте над ответом, затем сравните его с готовым.'],
    ['#reviewAnswer strong', 'Ответ'],
    ['#showAnswerBtn', 'Показать ответ'],
    ['#nextReviewBtn', 'Следующий вопрос'],
    ['#identity .eyebrow', 'Об ученике'],
    ['#identity h2', 'Кто проходит тест?'],
    ['#identity .lead', 'Укажите имя и фамилию и выберите группу, чтобы результат появился в журнале.'],
    ['#startTestBtn', 'Начать тест'],
    ['#nextQuizBtn', 'Проверить'],
    ['#result .eyebrow', 'Урок завершён'],
    ['#result h1', 'Вы завершили урок!'],
    ['#result .score span', 'Верных ответов'],
    ['#result .note', 'Преподаватель увидит ваш открытый ответ в журнале.'],
    ['#result h2', 'Ваш открытый ответ'],
    ['#sendResultBtn', 'Отправить ещё раз'],
    ['#retryBtn', 'Пройти ещё раз']
  ];
  for (const [selector, value] of labels) set(selector, value);
  setLabel('label.field:has(#teacherLesson)', 'Урок');
  setLabel('label.field:has(#teacherGroup)', 'Группа');
  setLabel('label.field:has(#studentName)', 'Имя и фамилия');
  setLabel('label.field:has(#studentGroup)', 'Группа');
  setLabel('label.field:has(#openAnswer)', 'Ваш ответ');
  document.querySelector('#openAnswer').placeholder = 'Напишите здесь свой ответ';
  document.querySelector('#teacherLink').setAttribute('aria-label', 'Ссылка на урок');
})();
