(() => {
  'use strict';

  const lessons = Array.isArray(window.COURSE_DATA) ? window.COURSE_DATA : [];
  const byNumber = new Map(lessons.map(lesson => [lesson.n, lesson]));
  const params = new URLSearchParams(location.search);
  const ru = window.SIRA_LANG === 'ru';
  const tr = (tt, russian) => ru ? russian : tt;
  const requested = Number(params.get('lesson'));
  let current = byNumber.get(requested) || lessons[0];
  let reviewIndex = 0;
  let quizIndex = 0;
  let quizAnswers = [];
  let openText = '';
  let checked = false;
  let startedAt = 0;
  let attemptId = '';
  let sent = false;
  let sending = false;
  const resultsEndpoint = 'https://kxwhwmxzmtvueksyayvz.supabase.co/functions/v1/submit-sira-quiz';
  const localPreview = location.protocol === 'file:' || ['127.0.0.1', 'localhost'].includes(location.hostname);
  const $ = id => document.getElementById(id);
  function fillGroupSelect(id, placeholder) {
    const select = $(id);
    select.add(new Option(placeholder, ''));
    for (const [label, count] of [['4 курс', 8], ['Онлайн 4 курс', 10]]) {
      const block = document.createElement('optgroup');
      block.label = label;
      for (let number = 1; number <= count; number++) {
        const value = `${label} — ${number} группа`;
        block.append(new Option(value, value));
      }
      select.add(block);
    }
  }
  const screens = ['home', 'intro', 'review', 'identity', 'quiz', 'result'];
  const stageNames = {
    intro: tr('Дәрес белән танышу', 'Знакомство с уроком'),
    review: tr('Сораулар аша кабатлау', 'Повторение по вопросам'),
    identity: tr('Укучы турында мәгълүмат', 'Данные ученика'),
    quiz: tr('Белемне тикшерү', 'Проверка знаний'),
    result: tr('Дәрес тәмам', 'Урок завершён')
  };

  function show(screen) {
    screens.forEach(name => $(name).classList.toggle('hidden', name !== screen));
    $('progress').classList.toggle('hidden', screen === 'home');
    if (screen !== 'home') {
      const step = screens.indexOf(screen);
      $('stageName').textContent = stageNames[screen];
      $('stageCount').textContent = `${step} / 5`;
      $('stageFill').style.width = `${step * 20}%`;
    }
    window.scrollTo(0, 0);
  }

  function setupHome() {
    const cards = $('lessonCards');
    lessons.forEach(lesson => {
      const link = document.createElement('a');
      link.className = 'card';
      link.href = `?lesson=${lesson.n}${ru ? '&lang=ru' : ''}`;
      const number = document.createElement('span');
      number.className = 'number';
      number.textContent = lesson.n;
      const title = document.createElement('strong');
      title.textContent = lesson.title;
      link.append(number, title);
      cards.append(link);
      const option = document.createElement('option');
      option.value = lesson.n;
      option.textContent = `${lesson.n}. ${lesson.title}`;
      $('teacherLesson').append(option);
    });
    if (current) $('teacherLesson').value = current.n;
  }

  function setupLesson() {
    if (!current) return;
    $('introTitle').textContent = current.title;
    const reading = window.SIRA_READING_DATA?.[current.n];
    const article = $('lessonReading');
    article.replaceChildren();
    if (reading) {
      const splitForDisplay = text => {
        if (text.length <= 400) return [text];
        const sentences = text.split(/(?<=[.!?…])\s+(?=[«“„А-ЯӘӨҮҖҢҺA-Z])/u);
        const pieces = sentences.flatMap(sentence => sentence.length > 520 ? sentence.split(/(?<=;)\s+/u) : [sentence]);
        const chunks = [];
        let chunk = '';
        for (const piece of pieces) {
          if (chunk && chunk.length + piece.length + 1 > 390) {
            chunks.push(chunk);
            chunk = '';
          }
          chunk = chunk ? `${chunk} ${piece}` : piece;
        }
        if (chunk) chunks.push(chunk);
        return chunks;
      };
      reading.paragraphs.forEach((source, index) => {
        const colon = source.indexOf(':');
        const titled = colon > 0 && colon <= 105 && !/[.!?]/.test(source.slice(0, colon));
        if (index === 0 && !titled) {
          const introduction = document.createElement('p');
          introduction.className = 'reading-intro';
          introduction.textContent = source;
          article.append(introduction);
          return;
        }
        const body = source.slice(titled ? colon + 1 : 0).trim();
        const chunks = splitForDisplay(body);
        chunks.forEach((part, partIndex) => {
          const block = document.createElement('section');
          block.className = `reading-block ${['blue', 'warm', 'sage'][(index + partIndex) % 3]}`;
          if (titled && partIndex === 0) {
            const heading = document.createElement('h2');
            heading.textContent = source.slice(0, colon).trim();
            block.append(heading);
          }
          const paragraph = document.createElement('p');
          paragraph.textContent = part;
          block.append(paragraph);
          article.append(block);
        });
      });
    }
    if (byNumber.has(requested)) {
      document.title = tr(`${current.n} нче дәрес — Сира`, `Урок ${current.n} — Сира`);
      $('coursePill').textContent = tr(`${current.n} нче дәрес`, `Урок ${current.n}`);
    }
  }

  function lessonUrl() {
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('lesson', $('teacherLesson').value);
    if (ru) url.searchParams.set('lang', 'ru');
    const group = $('teacherGroup').value.trim();
    if (group) url.searchParams.set('group', group);
    return url.toString();
  }

  async function copyText(text, fallbackInput) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      if (fallbackInput) {
        fallbackInput.value = text;
        fallbackInput.classList.remove('hidden');
        fallbackInput.focus();
        fallbackInput.select();
      }
      return false;
    }
  }

  function renderReview() {
    const item = current.study[reviewIndex];
    $('reviewCounter').textContent = `${reviewIndex + 1} / ${current.study.length}`;
    $('reviewQuestion').textContent = `${reviewIndex + 1}. ${item.q}`;
    $('reviewAnswerText').textContent = item.a;
    $('reviewAnswer').classList.add('hidden');
    $('showAnswerBtn').classList.remove('hidden');
    $('nextReviewBtn').classList.add('hidden');
    $('nextReviewBtn').textContent = reviewIndex === current.study.length - 1
      ? tr('Тестка әзерләнергә', 'Перейти к тесту')
      : tr('Киләсе сорау', 'Следующий вопрос');
  }

  function renderQuiz() {
    const isOpen = quizIndex === current.questions.length;
    checked = false;
    $('quizError').classList.add('hidden');
    $('quizFeedback').classList.add('hidden');
    $('quizOptions').replaceChildren();
    $('quizOptions').classList.toggle('hidden', isOpen);
    $('openWrap').classList.toggle('hidden', !isOpen);
    $('quizEyebrow').textContent = isOpen ? tr('Ачык бирем · 7 / 7', 'Открытое задание · 7 / 7') : `Тест · ${quizIndex + 1} / ${current.questions.length}`;
    $('nextQuizBtn').textContent = isOpen ? tr('Дәресне тәмамларга', 'Завершить урок') : tr('Тикшерергә', 'Проверить');
    if (isOpen) {
      $('quizQuestion').textContent = current.open;
      $('openAnswer').value = openText;
      return;
    }
    const item = current.questions[quizIndex];
    $('quizQuestion').textContent = item.q;
    item.o.forEach((answer, index) => {
      const label = document.createElement('label');
      label.className = 'option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'choice';
      input.value = String(index);
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = (ru ? ['А', 'Б', 'В'] : ['А', 'Ә', 'Б'])[index];
      const text = document.createElement('span');
      text.textContent = answer;
      label.append(input, letter, text);
      $('quizOptions').append(label);
    });
  }

  function finish() {
    const right = current.questions.map((question, index) => Number(quizAnswers[index] === question.a));
    $('scoreText').textContent = `${right.reduce((a, b) => a + b, 0)} / ${current.questions.length}`;
    $('resultText').textContent = `${$('studentName').value.trim()} · ${$('studentGroup').value.trim()}. ${tr('Җавапларны карап, дәресне кабат үтәргә мөмкин.', 'Вы можете посмотреть ответы и пройти урок ещё раз.')}`;
    $('openPreview').textContent = openText;
    $('sendResultBtn').classList.add('hidden');
    $('sendInstruction').textContent = '';
    $('sendInstruction').classList.add('hidden');
    $('resultSendNote').textContent = '';
    show('result');
    if (localPreview) {
      $('sendInstruction').textContent = tr('Бу — карау өчен үрнәк. Әлегә нәтиҗә укытучы журналына җибәрелми.', 'Это предварительный просмотр. Результат не отправляется в журнал преподавателя.');
      $('sendInstruction').classList.remove('hidden');
    } else {
      void sendResult();
    }
  }

  if (!current || lessons.length !== 25) {
    document.querySelector('main').textContent = tr('Дәрес мәгълүматларын йөкләп булмады.', 'Не удалось загрузить данные урока.');
    return;
  }
  setupHome();
  setupLesson();
  fillGroupSelect('teacherGroup', 'Группу выберет ученик');
  fillGroupSelect('studentGroup', 'Выберите группу');
  const presetGroup = params.get('group') || '';
  if (presetGroup && [...$('studentGroup').options].some(option => option.value === presetGroup)) {
    $('studentGroup').value = presetGroup;
  }

  $('copyLinkBtn').addEventListener('click', async () => {
    const copied = await copyText(lessonUrl(), $('teacherLink'));
    $('copyNote').textContent = copied
      ? tr('Сылтама күчереп алынды.', 'Ссылка скопирована.')
      : tr('Сылтаманы астагы юлдан күчереп алыгыз.', 'Скопируйте ссылку из поля ниже.');
  });
  for (const id of ['teacherLesson', 'teacherGroup']) {
    $(id).addEventListener('change', () => {
      $('teacherLink').classList.add('hidden');
      $('copyNote').textContent = '';
    });
  }
  $('startReviewBtn').addEventListener('click', () => { reviewIndex = 0; renderReview(); show('review'); });
  $('showAnswerBtn').addEventListener('click', () => {
    $('reviewAnswer').classList.remove('hidden');
    $('showAnswerBtn').classList.add('hidden');
    $('nextReviewBtn').classList.remove('hidden');
  });
  $('nextReviewBtn').addEventListener('click', () => {
    if (++reviewIndex < current.study.length) { renderReview(); window.scrollTo(0, 0); }
    else show('identity');
  });
  $('startTestBtn').addEventListener('click', () => {
    if (!$('studentName').value.trim() || !$('studentGroup').value.trim()) {
      $('identityError').textContent = tr('Исем-фамилияне языгыз һәм группаны сайлагыз.', 'Укажите имя и фамилию и выберите группу.');
      $('identityError').classList.remove('hidden');
      return;
    }
    $('identityError').classList.add('hidden');
    quizIndex = 0;
    quizAnswers = Array(current.questions.length).fill(null);
    openText = '';
    startedAt = Date.now();
    attemptId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sent = false;
    renderQuiz();
    show('quiz');
  });
  $('nextQuizBtn').addEventListener('click', () => {
    if (quizIndex < current.questions.length) {
      if (checked) { quizIndex++; renderQuiz(); window.scrollTo(0, 0); return; }
      const chosen = document.querySelector('input[name="choice"]:checked');
      if (!chosen) {
        $('quizError').textContent = tr('Бер җавапны сайлагыз.', 'Выберите один ответ.');
        $('quizError').classList.remove('hidden');
        return;
      }
      const selected = Number(chosen.value);
      const item = current.questions[quizIndex];
      const correct = selected === item.a;
      quizAnswers[quizIndex] = selected;
      checked = true;
      document.querySelectorAll('.option').forEach((option, index) => {
        option.classList.add('locked');
        option.querySelector('input').disabled = true;
        if (index === item.a) option.classList.add('correct');
        if (index === selected && !correct) option.classList.add('wrong');
      });
      $('quizFeedback').className = `feedback ${correct ? 'right' : 'wrong'}`;
      $('feedbackTitle').textContent = correct ? tr('Дөрес җавап!', 'Верно!') : tr('Бу җавап дөрес түгел.', 'Этот ответ неверный.');
      $('feedbackText').textContent = `${tr('Дөрес җавап', 'Правильный ответ')}: ${item.o[item.a]}`;
      $('quizError').classList.add('hidden');
      $('nextQuizBtn').textContent = tr('Алга', 'Далее');
      return;
    }
    openText = $('openAnswer').value.trim();
    if (!openText) {
      $('quizError').textContent = tr('Ачык биремгә җавап языгыз.', 'Напишите ответ на открытое задание.');
      $('quizError').classList.remove('hidden');
      return;
    }
    finish();
  });
  async function sendResult() {
    if (sent || sending) return;
    const button = $('sendResultBtn');
    button.disabled = true;
    sending = true;
    button.classList.add('hidden');
    $('sendInstruction').textContent = '';
    $('sendInstruction').classList.add('hidden');
    $('resultSendNote').textContent = '';
    const score = current.questions.reduce((sum, question, index) => sum + Number(quizAnswers[index] === question.a), 0);
    const payload = {
      attemptId,
      studentName: $('studentName').value.trim(),
      group: $('studentGroup').value.trim(),
      lessonId: current.n,
      lessonTitle: window.SIRA_TT_TITLES.get(current.n) || current.title,
      score,
      total: current.questions.length,
      durationSeconds: Math.min(86400, Math.max(1, Math.round((Date.now() - startedAt) / 1000))),
      answers: current.questions.map((question, index) => ({
        number: index + 1,
        selected: quizAnswers[index],
        correct: question.a,
        isCorrect: quizAnswers[index] === question.a
      })),
      openQuestion: current.open,
      openAnswer: openText
    };
    try {
      const response = await fetch(resultsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'send_failed');
      sent = true;
      $('sendInstruction').textContent = tr('Эшегез укытучы журналына теркәлде.', 'Ваша работа записана в журнале преподавателя.');
      $('sendInstruction').classList.remove('hidden');
      $('resultSendNote').textContent = '';
    } catch {
      button.disabled = false;
      button.textContent = tr('Кабат җибәрергә', 'Отправить ещё раз');
      button.classList.remove('hidden');
      $('sendInstruction').textContent = tr('Эшегез журналга теркәлмәде. Кабат җибәрергә кирәк.', 'Работа не записана в журнале. Отправьте ещё раз.');
      $('sendInstruction').classList.remove('hidden');
      $('resultSendNote').textContent = '';
    } finally {
      sending = false;
    }
  }
  $('sendResultBtn').addEventListener('click', sendResult);
  $('retryBtn').addEventListener('click', () => {
    if (!sent && !confirm(tr('Нәтиҗә әле укытучыга җибәрелмәде. Чыннан да кабат үтәргәме?', 'Результат ещё не записан в журнале. Действительно пройти урок заново?'))) return;
    reviewIndex = quizIndex = 0;
    quizAnswers = [];
    openText = '';
    $('openAnswer').value = '';
    show('intro');
  });
  show(byNumber.has(requested) ? 'intro' : 'home');
})();
