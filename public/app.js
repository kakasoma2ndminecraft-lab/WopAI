const STORAGE_KEYS = {
  chats: 'buddy.chats.v1',
  settings: 'buddy.settings.v1',
  prefs: 'buddy.prefs.v1',
};

const DEFAULT_SETTINGS = {
  apiKey: '',
  baseUrl: 'https://api.mistral.ai/v1',
  model: 'mistral-small-latest',
  extraModels: '',
};

const MODE_PROMPTS = {
  work: 'あなたは「Buddy」というAIアシスタントです。簡潔で実用的な回答を日本語で返してください。',
  code: 'あなたは「Buddy」というAIコーディングアシスタントです。コードと技術的な説明を日本語で返してください。',
};

const CREATIVITY_TEMPERATURE = { Low: 0.3, Mid: 0.7, High: 1.0 };

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

let chats = loadJSON(STORAGE_KEYS.chats, []);
let settings = Object.assign({}, DEFAULT_SETTINGS, loadJSON(STORAGE_KEYS.settings, {}));
let prefs = Object.assign(
  { mode: 'work', modelChoice: 'Bunsetsu', creativity: 'Mid' },
  loadJSON(STORAGE_KEYS.prefs, {})
);
let currentId = null;
let loading = false;

const $ = (id) => document.getElementById(id);

const mainEl = $('main');
const welcomeHead = $('welcome-head');
const messagesEl = $('messages');
const chipsEl = $('chips');
const formEl = $('composer');
const inputEl = $('message-input');
const sendButton = $('send-button');
const chatListEl = $('chat-list');
const modelLabel = $('model-label');
const modelMenu = $('model-menu');
const creativityLabel = $('creativity-label');
const creativityMenu = $('creativity-menu');
const settingsModal = $('settings-modal');
const planModal = $('plan-modal');
const toastEl = $('toast');

function persist() {
  localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(chats));
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
}

let toastTimer = null;
function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2500);
}

function currentChat() {
  return chats.find((c) => c.id === currentId) || null;
}

function resolveModel() {
  if (prefs.modelChoice && prefs.modelChoice !== 'Bunsetsu') {
    return prefs.modelChoice;
  }
  return settings.model || DEFAULT_SETTINGS.model;
}

function setView(view) {
  const welcome = view === 'welcome';
  mainEl.classList.toggle('welcome', welcome);
  mainEl.classList.toggle('conversation', !welcome);
  welcomeHead.hidden = !welcome;
  messagesEl.hidden = welcome;
  chipsEl.hidden = !welcome;
}

function renderChatList() {
  chatListEl.innerHTML = '';
  chats.forEach((chat) => {
    const item = document.createElement('button');
    item.className = 'chat-list-item' + (chat.id === currentId ? ' active' : '');
    item.textContent = chat.title;
    item.title = chat.title;
    item.addEventListener('click', () => {
      currentId = chat.id;
      renderAll();
    });
    chatListEl.appendChild(item);
  });
}

function renderMessages() {
  messagesEl.innerHTML = '';
  const chat = currentChat();
  if (!chat) return;
  chat.messages.forEach((msg) => {
    const row = document.createElement('div');
    row.className = 'message ' + (msg.role === 'user' ? 'user' : 'assistant');
    const bubble = document.createElement('div');
    bubble.className = 'bubble' + (msg.error ? ' error' : '');
    bubble.textContent = msg.content;
    row.appendChild(bubble);
    messagesEl.appendChild(row);
  });
  if (loading) {
    const row = document.createElement('div');
    row.className = 'message assistant';
    const bubble = document.createElement('div');
    bubble.className = 'bubble typing';
    bubble.textContent = 'Buddyは考え中…';
    row.appendChild(bubble);
    messagesEl.appendChild(row);
  }
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function availableModels() {
  const models = ['Bunsetsu'];
  const extra = settings.extraModels ? settings.extraModels.split(',') : [];
  [settings.model].concat(extra)
    .map((m) => m.trim())
    .filter(Boolean)
    .forEach((m) => {
      if (!models.includes(m)) models.push(m);
    });
  return models;
}

function renderModelMenu() {
  modelMenu.innerHTML = '';
  availableModels().forEach((model) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'dropdown-item' + (prefs.modelChoice === model ? ' selected' : '');
    item.textContent = model === 'Bunsetsu' ? 'Bunsetsu（設定のモデルを使用）' : model;
    item.addEventListener('click', () => {
      prefs.modelChoice = model;
      modelMenu.hidden = true;
      persist();
      renderModelMenu();
    });
    modelMenu.appendChild(item);
  });
  modelLabel.textContent = prefs.modelChoice;
}

function renderCreativityMenu() {
  creativityMenu.innerHTML = '';
  Object.keys(CREATIVITY_TEMPERATURE).forEach((level) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'dropdown-item' + (prefs.creativity === level ? ' selected' : '');
    item.textContent = level;
    item.addEventListener('click', () => {
      prefs.creativity = level;
      creativityMenu.hidden = true;
      persist();
      renderCreativityMenu();
    });
    creativityMenu.appendChild(item);
  });
  creativityLabel.textContent = prefs.creativity;
}

function renderAll() {
  renderChatList();
  renderMessages();
  renderModelMenu();
  renderCreativityMenu();
  setView(currentChat() ? 'conversation' : 'welcome');
}

function updateSendState() {
  sendButton.disabled = loading || !inputEl.value.trim();
}

async function sendMessage(text) {
  const content = text.trim();
  if (!content || loading) return;
  if (!settings.apiKey) {
    toast('先に「設定」でAPIキーを追加してください');
    settingsModal.hidden = false;
    return;
  }
  let chat = currentChat();
  if (!chat) {
    chat = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      title: content.length > 24 ? content.slice(0, 24) + '…' : content,
      mode: prefs.mode,
      messages: [],
      createdAt: Date.now(),
    };
    chats.unshift(chat);
    currentId = chat.id;
  }
  chat.messages.push({ role: 'user', content });
  inputEl.value = '';
  inputEl.style.height = 'auto';
  updateSendState();
  loading = true;
  persist();
  renderAll();

  const history = [{ role: 'system', content: MODE_PROMPTS[chat.mode] || MODE_PROMPTS.work }].concat(chat.messages);
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': settings.apiKey },
      body: JSON.stringify({
        messages: history,
        model: resolveModel(),
        temperature: CREATIVITY_TEMPERATURE[prefs.creativity] || 0.7,
        baseUrl: settings.baseUrl,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'リクエストに失敗しました (' + res.status + ')');
    }
    chat.messages.push({ role: 'assistant', content: data.content || '（空の応答でした）' });
  } catch (err) {
    chat.messages.push({ role: 'assistant', content: 'エラー: ' + err.message, error: true });
  }
  loading = false;
  persist();
  renderAll();
}

formEl.addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage(inputEl.value);
});

inputEl.addEventListener('input', () => {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 160) + 'px';
  updateSendState();
});

inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(inputEl.value);
  }
});

$('model-button').addEventListener('click', (e) => {
  e.stopPropagation();
  creativityMenu.hidden = true;
  modelMenu.hidden = !modelMenu.hidden;
});

$('creativity-button').addEventListener('click', (e) => {
  e.stopPropagation();
  modelMenu.hidden = true;
  creativityMenu.hidden = !creativityMenu.hidden;
});

modelMenu.addEventListener('click', (e) => e.stopPropagation());
creativityMenu.addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', () => {
  modelMenu.hidden = true;
  creativityMenu.hidden = true;
});

chipsEl.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => sendMessage(chip.textContent));
});

document.querySelectorAll('.mode-tab').forEach((tab) => {
  tab.classList.toggle('active', tab.dataset.mode === prefs.mode);
  tab.addEventListener('click', () => {
    prefs.mode = tab.dataset.mode;
    document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t === tab));
    persist();
    toast(prefs.mode === 'code' ? 'Codeモードに切り替えました' : 'Workモードに切り替えました');
  });
});

$('new-chat').addEventListener('click', () => {
  currentId = null;
  renderAll();
  inputEl.focus();
});

$('nav-chats').addEventListener('click', () => renderAll());
$('nav-files').addEventListener('click', () => toast('Filesはまだ実装されていません'));
$('attach-button').addEventListener('click', () => toast('ファイル添付はまだ実装されていません'));

$('collapse-btn').addEventListener('click', () => {
  $('sidebar').classList.toggle('collapsed');
});

$('open-settings').addEventListener('click', () => {
  $('settings-api-key').value = settings.apiKey;
  $('settings-base-url').value = settings.baseUrl;
  $('settings-model').value = settings.model;
  $('settings-extra-models').value = settings.extraModels;
  settingsModal.hidden = false;
});

$('settings-cancel').addEventListener('click', () => {
  settingsModal.hidden = true;
});

$('settings-save').addEventListener('click', () => {
  settings.apiKey = $('settings-api-key').value.trim();
  settings.baseUrl = $('settings-base-url').value.trim() || DEFAULT_SETTINGS.baseUrl;
  settings.model = $('settings-model').value.trim() || DEFAULT_SETTINGS.model;
  settings.extraModels = $('settings-extra-models').value.trim();
  persist();
  settingsModal.hidden = true;
  renderAll();
  toast('設定を保存しました');
});

function renderPlanSummary() {
  $('plan-summary').textContent =
    'ベースURL: ' + settings.baseUrl +
    ' / モデル: ' + (settings.model || DEFAULT_SETTINGS.model) +
    ' / APIキー: ' + (settings.apiKey ? '設定済み' : '未設定');
}

$('open-plan').addEventListener('click', () => {
  renderPlanSummary();
  planModal.hidden = false;
});

$('plan-close').addEventListener('click', () => {
  planModal.hidden = true;
});

[settingsModal, planModal].forEach((modal) => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.hidden = true;
  });
});

renderAll();
updateSendState();
