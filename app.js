// State management (persisted in localStorage)
const savedUser = JSON.parse(localStorage.getItem('qazaq_current_user') || 'null');

const state = {
  userName: savedUser?.name || localStorage.getItem('qazaq_user_name') || 'Бекзат Қайратқызы',
  userEmail: savedUser?.email || 'bekzat@gmail.com',
  isVerified: Boolean(savedUser?.verified),
  accounts: JSON.parse(localStorage.getItem('qazaq_accounts') || '[]'),
  apiKey: localStorage.getItem('qazaq_gemini_key') || '',
  emailjs: JSON.parse(localStorage.getItem('qazaq_emailjs_cfg') || '{"serviceId":"","templateId":"","publicKey":""}'),
  favorites: JSON.parse(localStorage.getItem('qazaq_favorites') || '["kazakh-lang-1"]'),
  quizScores: JSON.parse(localStorage.getItem('qazaq_quiz_scores') || '{}'),
  currentCategory: 'all',
  currentLessonId: 'kazakh-lang-1',
  activeQuizSubject: null,
  quizIndex: 0,
  quizScore: 0,
  quizAnswered: false,
  streakCount: Number(localStorage.getItem('qazaq_streak_count') || '5'),
  streakLastDate: localStorage.getItem('qazaq_streak_date') || '',
  insightOffset: 0,
  isPremium: localStorage.getItem('qazaq_is_premium') === 'true',
  aiQuotaDate: localStorage.getItem('qazaq_ai_quota_date') || '',
  aiQuotaUsed: Number(localStorage.getItem('qazaq_ai_quota_used') || '0'),
  pendingReg: null,
  generatedOtp: null,
  messages: [
    {
      sender: 'bot',
      text: 'Сәлем! 👋 Мен — Qazaq AI. Қандай сұрағыңыз бар?'
    }
  ]
};

const screens = {
  splash: document.getElementById('screen-splash'),
  auth: document.getElementById('screen-auth'),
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

  const hideNavOn = ['splash', 'auth', 'chat', 'lesson'];
  bottomNav.classList.toggle('hidden', hideNavOn.includes(screenName));

  const activeTab = screenName === 'lesson' ? 'library' : screenName;
  navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.nav === activeTab));
  sideNavBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.nav === activeTab));

  if (screenName === 'library') renderLibrary(document.getElementById('lib-search-input').value);
  if (screenName === 'favorites') renderFavorites();
  if (screenName === 'quiz') renderQuizHub();
  if (screenName === 'chat') renderChat();
}

function updateUserDisplay() {
  const firstName = state.userName.split(' ')[0] || 'Бекзат';
  document.getElementById('home-greeting').textContent = `Сәлем, ${firstName}! 👋`;
  document.getElementById('profile-name').textContent = state.userName;
  document.getElementById('profile-email').textContent = state.userEmail;
  document.querySelector('.avatar-circle').textContent = firstName.charAt(0).toUpperCase();
  document.getElementById('profile-verified').classList.toggle('hidden', !state.isVerified);
}

// Splash buttons
document.getElementById('btn-start-app').addEventListener('click', () => navigateTo('home'));
document.getElementById('btn-splash-auth').addEventListener('click', () => navigateTo('auth'));

// Bottom nav & sidebar nav
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
});

// Generic back buttons (except quiz back which has custom logic)
document.querySelectorAll('.back-btn:not(#btn-quiz-back)').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.back || 'home'));
});

// ========================
// AUTH & GMAIL OTP FLOW
// ========================
const tabRegister = document.getElementById('tab-register');
const tabLogin = document.getElementById('tab-login');
const regBox = document.getElementById('auth-register-box');
const loginBox = document.getElementById('auth-login-box');

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  regBox.classList.remove('hidden');
  loginBox.classList.add('hidden');
});

tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginBox.classList.remove('hidden');
  regBox.classList.add('hidden');
});

async function sendOtpToEmail(email, name, code) {
  const { serviceId, templateId, publicKey } = state.emailjs;
  if (serviceId && templateId && publicKey && window.emailjs) {
    try {
      window.emailjs.init({ publicKey });
      await window.emailjs.send(serviceId, templateId, {
        to_email: email,
        to_name: name,
        otp_code: code
      });
      return { sentViaEmailJS: true };
    } catch (err) {
      return { sentViaEmailJS: false, error: err?.text || 'EmailJS қатесі' };
    }
  }
  return { sentViaEmailJS: false };
}

document.getElementById('btn-send-otp').addEventListener('click', async () => {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const pass = document.getElementById('reg-pass').value;
  const errEl = document.getElementById('reg-error');

  errEl.classList.add('hidden');
  if (!name) {
    errEl.textContent = 'Аты-жөніңізді енгізіңіз.';
    errEl.classList.remove('hidden');
    return;
  }
  if (!email.includes('@') || !email.endsWith('gmail.com')) {
    errEl.textContent = 'Жарамды @gmail.com поштасын енгізіңіз.';
    errEl.classList.remove('hidden');
    return;
  }
  if (pass.length < 6) {
    errEl.textContent = 'Құпия сөз кемінде 6 таңбадан тұруы керек.';
    errEl.classList.remove('hidden');
    return;
  }
  if (state.accounts.some((a) => a.email === email)) {
    errEl.textContent = 'Бұл Gmail поштасы бұрын тіркелген. «Кіру» бөлімін қолданыңыз.';
    errEl.classList.remove('hidden');
    return;
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.pendingReg = { name, email, pass };
  state.generatedOtp = code;

  const btn = document.getElementById('btn-send-otp');
  btn.disabled = true;
  btn.textContent = 'Жіберілуде...';

  const result = await sendOtpToEmail(email, name, code);

  btn.disabled = false;
  btn.textContent = 'Gmail-ға код жіберу →';

  document.getElementById('reg-step-1').classList.add('hidden');
  document.getElementById('reg-step-2').classList.remove('hidden');
  document.getElementById('otp-sent-desc').textContent = `${email} поштасына 6 таңбалы растау коды жіберілді.`;

  const demoBanner = document.getElementById('demo-otp-banner');
  if (result.sentViaEmailJS) {
    demoBanner.classList.add('hidden');
  } else {
    demoBanner.innerHTML = `<strong>Демо режим:</strong> Нақты хат жіберу үшін Параметрлерде EmailJS кілттерін қосыңыз. Тестілеуге арналған код: <strong>${code}</strong>`;
    demoBanner.classList.remove('hidden');
  }
});

document.getElementById('btn-resend-otp').addEventListener('click', async () => {
  if (!state.pendingReg) return;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.generatedOtp = code;
  const result = await sendOtpToEmail(state.pendingReg.email, state.pendingReg.name, code);
  const demoBanner = document.getElementById('demo-otp-banner');
  if (!result.sentViaEmailJS) {
    demoBanner.innerHTML = `<strong>Жаңа демо код:</strong> <strong>${code}</strong>`;
    demoBanner.classList.remove('hidden');
  }
});

document.getElementById('btn-back-reg').addEventListener('click', () => {
  document.getElementById('reg-step-2').classList.add('hidden');
  document.getElementById('reg-step-1').classList.remove('hidden');
});

document.getElementById('btn-verify-otp').addEventListener('click', () => {
  const entered = document.getElementById('reg-otp-input').value.trim();
  const otpErr = document.getElementById('otp-error');
  otpErr.classList.add('hidden');

  if (entered !== state.generatedOtp) {
    otpErr.textContent = 'Код қате. Поштадағы 6 таңбалы кодты тексеріңіз.';
    otpErr.classList.remove('hidden');
    return;
  }

  const newUser = {
    name: state.pendingReg.name,
    email: state.pendingReg.email,
    pass: state.pendingReg.pass,
    verified: true
  };
  state.accounts.push(newUser);
  localStorage.setItem('qazaq_accounts', JSON.stringify(state.accounts));
  localStorage.setItem('qazaq_current_user', JSON.stringify(newUser));

  state.userName = newUser.name;
  state.userEmail = newUser.email;
  state.isVerified = true;
  state.pendingReg = null;
  state.generatedOtp = null;

  document.getElementById('reg-otp-input').value = '';
  document.getElementById('reg-step-2').classList.add('hidden');
  document.getElementById('reg-step-1').classList.remove('hidden');

  updateUserDisplay();
  navigateTo('home');
});

document.getElementById('btn-login-submit').addEventListener('click', () => {
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass = document.getElementById('login-pass').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');

  const user = state.accounts.find((a) => a.email === email && a.pass === pass);
  if (!user) {
    errEl.textContent = 'Пошта немесе құпия сөз қате.';
    errEl.classList.remove('hidden');
    return;
  }

  localStorage.setItem('qazaq_current_user', JSON.stringify(user));
  state.userName = user.name;
  state.userEmail = user.email;
  state.isVerified = Boolean(user.verified);
  updateUserDisplay();
  navigateTo('home');
});

// ========================
// HOME & LIBRARY
// ========================
document.querySelectorAll('.cat-card').forEach((card) => {
  card.addEventListener('click', () => {
    const action = card.dataset.action;
    if (action === 'library-cat') {
      state.currentCategory = card.dataset.cat;
      syncFilterPills();
      navigateTo('library');
    } else if (action === 'nav') {
      navigateTo(card.dataset.target);
    }
  });
});

document.getElementById('home-search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('home-search-input');
  const query = input.value.trim();
  if (!query) return;
  input.value = '';
  navigateTo('chat');
  sendUserMessage(query);
});

document.getElementById('btn-voice-hint').addEventListener('click', () => navigateTo('chat'));

function syncFilterPills() {
  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.cat === state.currentCategory);
  });
}

document.querySelectorAll('.filter-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    state.currentCategory = pill.dataset.cat;
    syncFilterPills();
    renderLibrary(document.getElementById('lib-search-input').value);
  });
});

function renderLibrary(filter = '') {
  const list = document.getElementById('library-list');
  const q = filter.toLowerCase();
  const filtered = LESSONS.filter((item) => {
    const matchesCat = state.currentCategory === 'all' || item.category === state.currentCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  if (!filtered.length) {
    list.innerHTML = `<p style="text-align:center;color:#6C6E68;margin-top:30px;">Сұраныс бойынша сабақ табылмады.</p>`;
    return;
  }

  list.innerHTML = filtered
    .map(
      (item) => `
      <button class="lib-card" data-lesson-id="${item.id}">
        <img src="${item.image}" alt="${item.title}" class="lib-thumb" />
        <div class="lib-info">
          <h4>${item.title}</h4>
          <p>${item.categoryLabel} · ${item.readTime}</p>
        </div>
        <span class="chevron">›</span>
      </button>
    `
    )
    .join('');

  if (state.currentCategory === 'all' && (!q || 'аудармашы'.includes(q))) {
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

  document.getElementById('lesson-header-title').textContent = lesson.categoryLabel;
  document.getElementById('lesson-img').src = lesson.image;
  document.getElementById('lesson-tag').textContent = lesson.categoryLabel;
  document.getElementById('lesson-read-time').textContent = `⏱ ${lesson.readTime} оқу`;
  document.getElementById('lesson-title').textContent = lesson.headline;
  document.getElementById('lesson-summary').textContent = lesson.summary;
  document.getElementById('lesson-quiz-title').textContent = `${lesson.categoryLabel}: Тест тапсырмасы`;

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
  document.getElementById('btn-read-more').textContent = isHidden ? 'Толығырақ оқу →' : 'Жасыру ↑';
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
  const lesson = LESSONS.find((l) => l.id === state.currentLessonId) || LESSONS[0];
  startSubjectQuiz(lesson.category);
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
          <p>${item.categoryLabel} · ${item.readTime}</p>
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

// ========================
// AI CHAT & TRANSLATOR
// ========================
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
  const today = new Date().toISOString().slice(0, 10);
  if (state.aiQuotaDate !== today) {
    state.aiQuotaDate = today;
    state.aiQuotaUsed = 0;
  }

  if (!state.isPremium && state.aiQuotaUsed >= 5) {
    openPremiumModal();
    return;
  }

  if (!state.isPremium) {
    state.aiQuotaUsed++;
    localStorage.setItem('qazaq_ai_quota_date', state.aiQuotaDate);
    localStorage.setItem('qazaq_ai_quota_used', String(state.aiQuotaUsed));
    updateChatLimitBar();
  }

  state.messages.push({ sender: 'user', text });
  renderChat();

  const reply = await getAIReply(text);
  state.messages.push({ sender: 'bot', text: reply.text, image: reply.image });
  renderChat();
}

async function getAIReply(prompt) {
  if (state.apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Сен Qazaq AI көмекшісісің. Қазақ тілінде, нақты әрі сауатты жауап бер. Сұрақ: ${prompt}` }] }]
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
    resultEl.textContent = `[Демо аударма (${from} → ${to})]: ${text}\n\nТолық мәтіндерді аудару үшін Параметрлерде Gemini API кілтін қосыңыз.`;
  }
});

// ========================
// SUBJECT-SPECIFIC QUIZZES
// ========================
function renderQuizHub() {
  state.activeQuizSubject = null;
  document.getElementById('quiz-header-title').textContent = 'Пәндер бойынша тест';
  document.getElementById('quiz-progress-badge').classList.add('hidden');
  document.getElementById('quiz-container').classList.add('hidden');

  const hub = document.getElementById('quiz-subject-hub');
  hub.classList.remove('hidden');

  hub.innerHTML = Object.values(QUIZZES_BY_SUBJECT)
    .map((subj) => {
      const best = state.quizScores[subj.id];
      const badge = best !== undefined ? `<span class="quiz-score-pill">${best}/${subj.questions.length}</span>` : '';
      return `
        <button class="quiz-hub-card" data-quiz-subj="${subj.id}">
          <div class="quiz-hub-icon">${subj.icon}</div>
          <div class="quiz-hub-info">
            <h4>${subj.title}</h4>
            <p>${subj.description}</p>
          </div>
          ${badge}
          <span class="chevron">›</span>
        </button>
      `;
    })
    .join('');

  hub.querySelectorAll('[data-quiz-subj]').forEach((btn) => {
    btn.addEventListener('click', () => startSubjectQuiz(btn.dataset.quizSubj));
  });
}

function startSubjectQuiz(subjectId) {
  const subject = QUIZZES_BY_SUBJECT[subjectId] || QUIZZES_BY_SUBJECT['kazakh-lang'];
  state.activeQuizSubject = subject.id;
  state.quizIndex = 0;
  state.quizScore = 0;
  navigateTo('quiz');
  renderActiveQuiz();
}

function renderActiveQuiz() {
  const subject = QUIZZES_BY_SUBJECT[state.activeQuizSubject];
  if (!subject) return renderQuizHub();

  const hub = document.getElementById('quiz-subject-hub');
  const container = document.getElementById('quiz-container');
  const badge = document.getElementById('quiz-progress-badge');

  hub.classList.add('hidden');
  container.classList.remove('hidden');
  badge.classList.remove('hidden');
  document.getElementById('quiz-header-title').textContent = subject.title;

  const questions = subject.questions;

  if (state.quizIndex >= questions.length) {
    const prevBest = state.quizScores[subject.id] || 0;
    if (state.quizScore >= prevBest) {
      state.quizScores[subject.id] = state.quizScore;
      localStorage.setItem('qazaq_quiz_scores', JSON.stringify(state.quizScores));
    }
    badge.textContent = 'Дайын';
    container.innerHTML = `
      <div style="text-align:center; padding: 12px 0;">
        <div style="font-size:44px; margin-bottom:10px;">🏆</div>
        <h3 style="margin-bottom:8px;">${subject.title}: Тест аяқталды!</h3>
        <p style="color:#6C6E68; margin-bottom:18px;">Сіздің нәтижеңіз: <strong>${state.quizScore} / ${questions.length}</strong></p>
        <button class="primary-btn" id="btn-retry-quiz" style="margin-bottom:10px;">Қайта тапсыру</button>
        <button class="logout-btn" id="btn-other-quizzes">Басқа пәндерге оралу</button>
      </div>
    `;
    document.getElementById('btn-retry-quiz').addEventListener('click', () => startSubjectQuiz(subject.id));
    document.getElementById('btn-other-quizzes').addEventListener('click', renderQuizHub);
    return;
  }

  const q = questions[state.quizIndex];
  state.quizAnswered = false;
  badge.textContent = `${state.quizIndex + 1}/${questions.length}`;

  container.innerHTML = `
    <div class="quiz-question">${q.question}</div>
    <div class="quiz-options">
      ${q.options.map((opt, idx) => `<button class="quiz-opt" data-opt="${idx}">${opt}</button>`).join('')}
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
        renderActiveQuiz();
      }, 900);
    });
  });
}

document.getElementById('btn-quiz-back').addEventListener('click', () => {
  if (state.activeQuizSubject) {
    renderQuizHub();
  } else {
    navigateTo('home');
  }
});

// ========================
// MODALS & SETTINGS
// ========================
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
    `<p>✨ <strong>Qazaq AI</strong> жаңартылды! Енді 8 сабақ, 4 пән бойынша бөлек тесттер және Gmail арқылы тіркелу қолжетімді.</p>`
  );
});

function openPremiumModal() {
  openModal(
    'Qazaq AI Premium 👑',
    `<div class="plan-cards">
      <div class="plan-box">
        <div class="plan-box-head">
          <strong>Тегін тариф</strong>
          <span class="plan-price">0 ₸ / ай</span>
        </div>
        <ul>
          <li>Негізгі сабақтар мен библиотека</li>
          <li>Күніне 5 AI сұрақ</li>
          <li>Пәндер бойынша тесттер</li>
        </ul>
      </div>
      <div class="plan-box premium">
        <div class="plan-box-head">
          <strong>Qazaq AI Premium 👑</strong>
          <span class="plan-price">1 990 ₸ / ай</span>
        </div>
        <ul>
          <li>Шексіз AI көмекші</li>
          <li>Эссе және мәтін тексеру</li>
          <li>Толық ҰБТ нұсқалары мен талдау</li>
        </ul>
      </div>
    </div>
    <button class="kaspi-btn" id="btn-kaspi-pay-demo">Kaspi Pay арқылы төлеу (Демо)</button>`
  );

  document.getElementById('btn-kaspi-pay-demo').addEventListener('click', () => {
    state.isPremium = true;
    localStorage.setItem('qazaq_is_premium', 'true');
    updateChatLimitBar();
    openModal(
      'Kaspi Pay (Демо) ✅',
      `<p style="margin-bottom:12px;">Төлем сәтті өтті (демо-көрсетілім)! Сізде <strong>Qazaq AI Premium</strong> белсендірілді — енді AI сұрақтар шексіз.</p>
      <button class="primary-btn" onclick="document.getElementById('modal-backdrop').classList.add('hidden')">Тамаша!</button>`
    );
  });
}

document.getElementById('btn-premium-modal').addEventListener('click', openPremiumModal);
document.getElementById('btn-chat-upgrade').addEventListener('click', openPremiumModal);

// Daily Streak & Word/Fact of the Day
function renderDailyFeatures() {
  const today = new Date().toISOString().slice(0, 10);
  const claimedToday = state.streakLastDate === today;

  document.getElementById('streak-count-text').textContent = `${state.streakCount} күн қатарынан`;
  const streakBtn = document.getElementById('btn-claim-streak');
  streakBtn.textContent = claimedToday ? 'Бүгін белгіленді ✓' : 'Белгілеу';
  streakBtn.classList.toggle('done', claimedToday);

  const dayNum = Math.floor(Date.now() / 86400000);
  const idx = (dayNum + state.insightOffset) % DAILY_INSIGHTS.length;
  const item = DAILY_INSIGHTS[idx];

  document.getElementById('daily-insight-card').innerHTML = `
    <div class="insight-header">
      <span class="insight-badge">${item.icon} ${item.type}</span>
      <button type="button" class="insight-next-btn" id="btn-next-insight">Келесі →</button>
    </div>
    <h4>${item.title}</h4>
    <p>${item.meaning}</p>
    <div class="insight-example">${item.example}</div>
  `;

  document.getElementById('btn-next-insight').addEventListener('click', () => {
    state.insightOffset++;
    renderDailyFeatures();
  });
}

document.getElementById('btn-claim-streak').addEventListener('click', () => {
  const today = new Date().toISOString().slice(0, 10);
  if (state.streakLastDate === today) return;
  state.streakCount++;
  state.streakLastDate = today;
  localStorage.setItem('qazaq_streak_count', String(state.streakCount));
  localStorage.setItem('qazaq_streak_date', today);
  renderDailyFeatures();
});

function updateChatLimitBar() {
  const today = new Date().toISOString().slice(0, 10);
  if (state.aiQuotaDate !== today) {
    state.aiQuotaDate = today;
    state.aiQuotaUsed = 0;
  }
  const textEl = document.getElementById('chat-limit-text');
  const upgradeBtn = document.getElementById('btn-chat-upgrade');
  if (state.isPremium) {
    textEl.textContent = 'Qazaq AI Premium: Шексіз сұрақтар 👑';
    upgradeBtn.classList.add('hidden');
  } else {
    const left = Math.max(0, 5 - state.aiQuotaUsed);
    textEl.textContent = `Тегін сұрақтар: ${left} / 5 қалды`;
    upgradeBtn.classList.remove('hidden');
  }
}

function openSettingsModal() {
  openModal(
    'Параметрлер',
    `<label>Аты-жөніңіз:</label>
    <input type="text" id="input-user-name" class="modal-input" value="${escapeHtml(state.userName)}" />
    <label>Gemini API кілті (AI чат үшін):</label>
    <input type="password" id="input-api-key" class="modal-input" placeholder="AIza..." value="${escapeHtml(state.apiKey)}" />
    <hr style="border:none;border-top:1px solid #EAE2D3;margin:10px 0;">
    <p style="font-size:12px;color:#6C6E68;margin-bottom:8px;"><strong>EmailJS</strong> (нақты Gmail-ға растау кодын жіберу үшін):</p>
    <input type="text" id="input-ejs-service" class="modal-input" placeholder="Service ID (service_...)" value="${escapeHtml(state.emailjs.serviceId)}" />
    <input type="text" id="input-ejs-template" class="modal-input" placeholder="Template ID (template_...)" value="${escapeHtml(state.emailjs.templateId)}" />
    <input type="text" id="input-ejs-public" class="modal-input" placeholder="Public Key" value="${escapeHtml(state.emailjs.publicKey)}" />
    <button class="primary-btn" id="btn-save-settings">Сақтау</button>`
  );

  document.getElementById('btn-save-settings').addEventListener('click', () => {
    state.userName = document.getElementById('input-user-name').value.trim() || 'Бекзат Қайратқызы';
    state.apiKey = document.getElementById('input-api-key').value.trim();
    state.emailjs = {
      serviceId: document.getElementById('input-ejs-service').value.trim(),
      templateId: document.getElementById('input-ejs-template').value.trim(),
      publicKey: document.getElementById('input-ejs-public').value.trim()
    };
    localStorage.setItem('qazaq_user_name', state.userName);
    localStorage.setItem('qazaq_gemini_key', state.apiKey);
    localStorage.setItem('qazaq_emailjs_cfg', JSON.stringify(state.emailjs));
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
  localStorage.removeItem('qazaq_current_user');
  state.isVerified = false;
  navigateTo('auth');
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
renderDailyFeatures();
updateChatLimitBar();
renderLibrary();
renderChat();
