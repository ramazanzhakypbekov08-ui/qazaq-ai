// State management (persisted in localStorage)
const state = {
  userName: localStorage.getItem('qazaq_user_name') || 'Бекзат Қайратқызы',
  apiKey: localStorage.getItem('qazaq_gemini_key') || '',
  favorites: JSON.parse(localStorage.getItem('qazaq_favorites') || '["kazakh-lang"]'),
  currentLessonId: 'kazakh-lang',
  quizIndex: 0,
  quizScore: 0,
  quizAnswered: false,
  messages: [
    {
      sender: 'bot',
      text: 'Сәлем! 👋 Мен — Qazaq AI. Қандай сұрағыңыз бар?'
    }
  ]
};

const screens = {
  splash: document.getElementById('screen-splash'),
  home: document.getElementById('screen-home'),
  chat: document.getElementById('screen-chat'),
  library: document.getElementById('screen-library'),
  lesson: document.getElementById('screen-lesson'),
  favorites: document.getElementById('screen-favorites'),
  translator: document.getElementById('screen-translator'),
  quiz: document.getElementById('screen-quiz'),
  profile: document.getElementById('screen-profile')
};

const bottomNav = document.getElementById('bottom-nav');
const navItems = document.querySelectorAll('.nav-item');
const sideNavBtns = document.querySelectorAll('.side-nav-btn');

function navigateTo(screenName) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  if (screens[screenName]) {
    screens[screenName].classList.add('active');
  }

  // Show bottom nav on main screens, hide on splash/chat/lesson detail
  const hideNavOn = ['splash', 'chat', 'lesson'];
  bottomNav.classList.toggle('hidden', hideNavOn.includes(screenName));

  // Sync active tab highlights
  const activeTab = screenName === 'lesson' ? 'library' : screenName;
  navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.nav === activeTab));
  sideNavBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.nav === activeTab));

  if (screenName === 'library') renderLibrary();
  if (screenName === 'favorites') renderFavorites();
  if (screenName === 'quiz') renderQuiz();
  if (screenName === 'chat') renderChat();
}

function updateUserDisplay() {
  const firstName = state.userName.split(' ')[0] || 'Бекзат';
  document.getElementById('home-greeting').textContent = `Сәлем, ${firstName}! 👋`;
  document.getElementById('profile-name').textContent = state.userName;
  document.querySelector('.avatar-circle').textContent = firstName.charAt(0).toUpperCase();
}

// Splash start
document.getElementById('btn-start-app').addEventListener('click', () => navigateTo('home'));

// Bottom nav & sidebar nav
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
});

// Back buttons
document.querySelectorAll('.back-btn').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.back || 'home'));
});

// Home category cards
document.querySelectorAll('.cat-card').forEach((card) => {
  card.addEventListener('click', () => {
    const action = card.dataset.action;
    if (action === 'lesson') {
      openLesson(card.dataset.id);
    } else if (action === 'nav') {
      navigateTo(card.dataset.target);
    }
  });
});

// Home search -> AI Chat
document.getElementById('home-search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('home-search-input');
  const query = input.value.trim();
  if (!query) return;
  input.value = '';
  navigateTo('chat');
  sendUserMessage(query);
});

document.getElementById('btn-voice-hint').addEventListener('click', () => {
  navigateTo('chat');
});

// Library rendering
function renderLibrary(filter = '') {
  const list = document.getElementById('library-list');
  const q = filter.toLowerCase();
  const filtered = LESSONS.filter(
    (item) => item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
  );

  list.innerHTML = filtered
    .map(
      (item) => `
      <button class="lib-card" data-lesson-id="${item.id}">
        <img src="${item.image}" alt="${item.title}" class="lib-thumb" />
        <div class="lib-info">
          <h4>${item.title}</h4>
          <p>${item.subtitle}</p>
        </div>
        <span class="chevron">›</span>
      </button>
    `
    )
    .join('');

  // Append translator shortcut card at bottom like mockup
  if (!q || 'аудармашы'.includes(q)) {
    list.innerHTML += `
      <button class="lib-card" id="lib-translator-shortcut">
        <img src="assets/astana-banner.jpg" alt="Аудармашы" class="lib-thumb" />
        <div class="lib-info">
          <h4>Аудармашы</h4>
          <p>Көптілді аудару</p>
        </div>
        <span class="chevron">›</span>
      </button>
    `;
  }

  list.querySelectorAll('[data-lesson-id]').forEach((btn) => {
    btn.addEventListener('click', () => openLesson(btn.dataset.lessonId));
  });

  const transBtn = document.getElementById('lib-translator-shortcut');
  if (transBtn) transBtn.addEventListener('click', () => navigateTo('translator'));
}

document.getElementById('btn-lib-search-toggle').addEventListener('click', () => {
  document.getElementById('lib-search-wrap').classList.toggle('hidden');
});

document.getElementById('lib-search-input').addEventListener('input', (e) => {
  renderLibrary(e.target.value);
});

// Lesson Detail
function openLesson(id) {
  const lesson = LESSONS.find((l) => l.id === id) || LESSONS[0];
  state.currentLessonId = lesson.id;

  document.getElementById('lesson-header-title').textContent = lesson.title;
  document.getElementById('lesson-img').src = lesson.image;
  document.getElementById('lesson-title').textContent = lesson.headline;
  document.getElementById('lesson-summary').textContent = lesson.summary;

  const fullEl = document.getElementById('lesson-full-text');
  fullEl.textContent = lesson.fullText;
  fullEl.classList.add('hidden');
  document.getElementById('btn-read-more').textContent = 'Толығырақ оқу →';

  updateBookmarkIcon();
  navigateTo('lesson');
}

document.getElementById('btn-read-more').addEventListener('click', () => {
  const fullEl = document.getElementById('lesson-full-text');
  const isHidden = fullEl.classList.toggle('hidden');
  document.getElementById('btn-read-more').textContent = isHidden
    ? 'Толығырақ оқу →'
    : 'Жасыру ↑';
});

function updateBookmarkIcon() {
  const btn = document.getElementById('btn-bookmark-lesson');
  const isSaved = state.favorites.includes(state.currentLessonId);
  btn.style.color = isSaved ? '#B68F54' : '#1F2421';
  btn.querySelector('path').setAttribute('fill', isSaved ? '#B68F54' : 'none');
}

document.getElementById('btn-bookmark-lesson').addEventListener('click', () => {
  const id = state.currentLessonId;
  if (state.favorites.includes(id)) {
    state.favorites = state.favorites.filter((f) => f !== id);
  } else {
    state.favorites.push(id);
  }
  localStorage.setItem('qazaq_favorites', JSON.stringify(state.favorites));
  updateBookmarkIcon();
});

document.getElementById('btn-open-lesson-quiz').addEventListener('click', () => {
  state.quizIndex = 0;
  state.quizScore = 0;
  navigateTo('quiz');
});

// Favorites
function renderFavorites() {
  const list = document.getElementById('favorites-list');
  const saved = LESSONS.filter((l) => state.favorites.includes(l.id));
  if (!saved.length) {
    list.innerHTML = `<p style="text-align:center;color:#6C6E68;margin-top:40px;">Әзірге сүйікті материалдар жоқ. Сабақ ішіндегі белгіше арқылы сақтаңыз.</p>`;
    return;
  }
  list.innerHTML = saved
    .map(
      (item) => `
      <button class="lib-card" data-fav-id="${item.id}">
        <img src="${item.image}" alt="${item.title}" class="lib-thumb" />
        <div class="lib-info">
          <h4>${item.title}</h4>
          <p>${item.headline}</p>
        </div>
        <span class="chevron">›</span>
      </button>
    `
    )
    .join('');

  list.querySelectorAll('[data-fav-id]').forEach((btn) => {
    btn.addEventListener('click', () => openLesson(btn.dataset.favId));
  });
}

// AI Chat
function renderChat() {
  const box = document.getElementById('chat-messages');
  box.innerHTML = state.messages
    .map((m) => {
      if (m.sender === 'user') {
        return `<div class="msg-row user"><div class="msg-bubble">${escapeHtml(m.text)}</div></div>`;
      }
      return `
        <div class="msg-row bot">
          <div class="bot-avatar">❖</div>
          <div class="msg-bubble">
            ${escapeHtml(m.text)}
            ${m.image ? `<img src="${m.image}" class="msg-image" alt="Иллюстрация" />` : ''}
          </div>
        </div>
      `;
    })
    .join('');
  box.scrollTop = box.scrollHeight;
}

async function sendUserMessage(text) {
  state.messages.push({ sender: 'user', text });
  renderChat();

  const reply = await getAIReply(text);
  state.messages.push({ sender: 'bot', text: reply.text, image: reply.image });
  renderChat();
}

async function getAIReply(prompt) {
  // If user configured a Gemini API key in Profile -> Параметрлер
  if (state.apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Сен Qazaq AI көмекшісісің. Қазақ тілінде, нақты әрі сауатты жауап бер. Сұрақ: ${prompt}`
                  }
                ]
              }
            ]
          })
        }
      );
      const data = await res.json();
      const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (answer) return { text: answer };
    } catch (err) {
      return { text: 'API қосылу кезінде қате шықты. Кілт дұрыстығын тексеріңіз.' };
    }
  }

  // Built-in smart demo fallback
  const lower = prompt.toLowerCase();
  const match = AI_KNOWLEDGE.find((item) => item.keywords.some((k) => lower.includes(k)));
  if (match) return { text: match.text, image: match.image };

  return {
    text: `«${prompt}» сұрағыңыз қабылданды! Толыққанды жасанды интеллект жауаптары үшін Профиль → Параметрлер бөліміне Gemini API кілтін қоса аласыз.`
  };
}

document.getElementById('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('chat-input');
  const val = input.value.trim();
  if (!val) return;
  input.value = '';
  sendUserMessage(val);
});

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => sendUserMessage(chip.dataset.prompt));
});

document.getElementById('btn-clear-chat').addEventListener('click', () => {
  state.messages = [{ sender: 'bot', text: 'Сәлем! 👋 Мен — Qazaq AI. Қандай сұрағыңыз бар?' }];
  renderChat();
});

// Translator
document.getElementById('btn-swap-lang').addEventListener('click', () => {
  const from = document.getElementById('trans-from');
  const to = document.getElementById('trans-to');
  const tmp = from.value;
  from.value = to.value;
  to.value = tmp;
});

document.getElementById('btn-translate').addEventListener('click', async () => {
  const text = document.getElementById('trans-input').value.trim();
  const from = document.getElementById('trans-from').value;
  const to = document.getElementById('trans-to').value;
  const resultEl = document.getElementById('trans-result');

  if (!text) {
    resultEl.textContent = 'Аударылатын мәтінді енгізіңіз.';
    return;
  }

  resultEl.textContent = 'Аударылуда...';

  if (state.apiKey) {
    const langMap = { kk: 'қазақ тіліне', ru: 'орыс тіліне', en: 'ағылшын тіліне' };
    const reply = await getAIReply(`Мына мәтінді тек ${langMap[to]} аудар (басқа сөз қоспа): ${text}`);
    resultEl.textContent = reply.text;
    return;
  }

  // Offline demo dictionary
  const dict = {
    'сәлем': { en: 'Hello', ru: 'Привет', kk: 'Сәлем' },
    'рахмет': { en: 'Thank you', ru: 'Спасибо', kk: 'Рахмет' },
    'білім': { en: 'Knowledge', ru: 'Знание', kk: 'Білім' },
    'қазақстан': { en: 'Kazakhstan', ru: 'Казахстан', kk: 'Қазақстан' }
  };
  const key = text.toLowerCase();
  if (dict[key] && dict[key][to]) {
    resultEl.textContent = dict[key][to];
  } else {
    resultEl.textContent = `[Демо аударма (${from} → ${to})]: ${text}\n\nТолық мәтіндерді аудару үшін Профиль → Параметрлер бөлімінде Gemini API кілтін қосыңыз.`;
  }
});

// Quiz
function renderQuiz() {
  const container = document.getElementById('quiz-container');
  const badge = document.getElementById('quiz-progress-badge');

  if (state.quizIndex >= QUIZ_QUESTIONS.length) {
    badge.textContent = 'Дайын';
    container.innerHTML = `
      <div style="text-align:center; padding: 12px 0;">
        <div style="font-size:44px; margin-bottom:10px;">🏆</div>
        <h3 style="margin-bottom:8px;">Тест аяқталды!</h3>
        <p style="color:#6C6E68; margin-bottom:18px;">Сіздің нәтижеңіз: <strong>${state.quizScore} / ${QUIZ_QUESTIONS.length}</strong></p>
        <button class="primary-btn" id="btn-retry-quiz">Қайта тапсыру</button>
      </div>
    `;
    document.getElementById('btn-retry-quiz').addEventListener('click', () => {
      state.quizIndex = 0;
      state.quizScore = 0;
      renderQuiz();
    });
    return;
  }

  const q = QUIZ_QUESTIONS[state.quizIndex];
  state.quizAnswered = false;
  badge.textContent = `${state.quizIndex + 1}/${QUIZ_QUESTIONS.length}`;

  container.innerHTML = `
    <div class="quiz-question">${q.question}</div>
    <div class="quiz-options">
      ${q.options
        .map((opt, idx) => `<button class="quiz-opt" data-opt="${idx}">${opt}</button>`)
        .join('')}
    </div>
  `;

  container.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.quizAnswered) return;
      state.quizAnswered = true;
      const chosen = Number(btn.dataset.opt);
      if (chosen === q.correctIndex) {
        btn.classList.add('correct');
        state.quizScore++;
      } else {
        btn.classList.add('wrong');
        container.querySelector(`[data-opt="${q.correctIndex}"]`).classList.add('correct');
      }
      setTimeout(() => {
        state.quizIndex++;
        renderQuiz();
      }, 900);
    });
  });
}

// Modals (Notifications, Premium, Settings, Support)
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');

function openModal(title, html) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.remove('hidden');
}

document.getElementById('btn-close-modal').addEventListener('click', () => {
  modalBackdrop.classList.add('hidden');
});

document.getElementById('btn-notifications').addEventListener('click', () => {
  openModal(
    'Хабарландырулар',
    `<p>✨ <strong>Qazaq AI</strong> веб-қосымшасына қош келдіңіз! Бүгінгі «Қазақ тарихы» сабағы мен 5 сұрақтық тест сізді күтуде.</p>`
  );
});

document.getElementById('btn-premium-modal').addEventListener('click', () => {
  openModal(
    'Qazaq AI Premium 👑',
    `<ul style="padding-left:18px; margin-bottom:14px;">
      <li>Шексіз AI көмекші сұрақтары</li>
      <li>Толық мәтіндік аудармашы</li>
      <li>Барлық пәндер бойынша кеңейтілген тесттер</li>
    </ul>
    <button class="primary-btn" onclick="document.getElementById('modal-backdrop').classList.add('hidden')">Түсінікті</button>`
  );
});

function openSettingsModal() {
  openModal(
    'Параметрлер',
    `<label>Аты-жөніңіз:</label>
    <input type="text" id="input-user-name" class="modal-input" value="${escapeHtml(state.userName)}" />
    <label>Gemini API кілті (міндетті емес):</label>
    <input type="password" id="input-api-key" class="modal-input" placeholder="AIza..." value="${escapeHtml(state.apiKey)}" />
    <button class="primary-btn" id="btn-save-settings">Сақтау</button>`
  );

  document.getElementById('btn-save-settings').addEventListener('click', () => {
    state.userName = document.getElementById('input-user-name').value.trim() || 'Бекзат Қайратқызы';
    state.apiKey = document.getElementById('input-api-key').value.trim();
    localStorage.setItem('qazaq_user_name', state.userName);
    localStorage.setItem('qazaq_gemini_key', state.apiKey);
    updateUserDisplay();
    modalBackdrop.classList.add('hidden');
  });
}

document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
document.getElementById('btn-api-settings').addEventListener('click', openSettingsModal);
document.getElementById('btn-edit-name').addEventListener('click', openSettingsModal);

document.getElementById('btn-support').addEventListener('click', () => {
  openModal('Қолдау көрсету', '<p>Сұрақтарыңыз болса: <strong>support@qazaqai.kz</strong> поштасына жазыңыз.</p>');
});

document.getElementById('btn-logout').addEventListener('click', () => {
  navigateTo('splash');
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Init
updateUserDisplay();
renderLibrary();
renderChat();
