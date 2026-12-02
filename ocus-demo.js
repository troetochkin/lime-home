const screen = document.querySelector('#screen');
const intro = screen.querySelector('.ocus-intro');
const start = intro.querySelector('.ocus-start');
const status = document.querySelector('#status');
const storageKey = 'ocus.prototype.v1';
const parameters = new URLSearchParams(location.search);
const originalFlow = parameters.has('figma');
const requestedFrame = parameters.get('frame');
const inspectionFrame = Object.hasOwn(window.ocusFrameNames, requestedFrame) ? requestedFrame : null;
window.ocusFrames = Object.create(null);

let data = { profile: null, notes: [], folders: [], categories: [] };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) data = { ...data, ...saved };
} catch {
  // A fresh session can start without browser storage.
}

let active = inspectionFrame || '7031';
let currentFrame;
let request = 0;
let timer;
let stage;
let draft = {};
let noteDraft = {};
let albumMode = '';
let editorReturn;
let hintTimer;
let highlighted;


function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    status.textContent = 'Хранилище браузера недоступно. Запись доступна до закрытия страницы.';
  }
}

const pendingGroups = new Map();
const prefetchedImages = new Map();
const fastIntro = new Set(['6775', '6877', '6921', '6899']);

function loadFrame(id) {
  const frame = window.ocusFrames[id];
  if (frame) return Promise.resolve(frame);

  const group = window.ocusFrameGroups[id];
  if (!group) return Promise.reject(new Error('Не удалось открыть экран.'));
  if (!pendingGroups.has(group)) {
    const task = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = group;
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); reject(new Error('Не удалось открыть экран.')); };
      document.head.append(script);
    }).finally(() => pendingGroups.delete(group));
    pendingGroups.set(group, task);
  }
  return pendingGroups.get(group).then(() => {
    const loaded = window.ocusFrames[id];
    if (!loaded) throw new Error('Не удалось открыть экран.');
    return loaded;
  });
}

function prepareImage(src) {
  if (prefetchedImages.has(src)) return;
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = 'low';
  image.src = src;
  prefetchedImages.set(src, image);
  image.onerror = () => {
    if (prefetchedImages.get(src) === image) prefetchedImages.delete(src);
  };
  if (prefetchedImages.size > 24) prefetchedImages.delete(prefetchedImages.keys().next().value);
}

function prepareNext(frame, id, revision) {
  if (inspectionFrame || navigator.connection?.saveData) return;
  const targets = id === '7031'
    ? ['6775', '6797']
    : id === '791'
      ? ['14838', '8751', '13350']
      : (frame.next || []).slice(0, 3);

  const warm = async () => {
    const currentImages = new Set(frame.images);
    for (const target of targets) {
      if (revision !== request) return;
      try {
        const next = await loadFrame(target);
        if (revision !== request) return;
        (next.images || []).filter(src => !currentImages.has(src)).slice(0, 2).forEach(prepareImage);
      } catch {
        // A later click can retry the load.
      }
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 500 });
  else setTimeout(warm, 80);
}

function resize() {
  if (!stage || !currentFrame) return;
  const scaleX = screen.clientWidth / currentFrame.width;
  const scaleY = screen.clientHeight / 844.8;
  stage.style.transform = 'scale(' + scaleX + ',' + scaleY + ')';
  stage.style.height = '844.8px';
  stage.style.width = currentFrame.width + 'px';
}

const fields = {
  '6540': [[6566, 'name', 'text', 'Имя пользователя'], [6568, 'phone', 'tel', 'Номер телефона'],
    [6570, 'email', 'email', 'Почта'], [6572, 'password', 'password', 'Пароль']],
  '6604': [[6630, 'name', 'text', 'Имя пользователя'], [6632, 'password', 'password', 'Пароль']],
  '7746': [[7767, 'body', 'textarea', 'Введите текст…']],
  '10525': [[10548, 'answer1', 'textarea', 'Введите текст…']]
};

function layer(id) {
  return stage.querySelector('[data-layer="1:' + id + '"]');
}

function control(id, label, action) {
  const parent = layer(id);
  if (!parent) return;
  const button = parent.querySelector(':scope > .hotspot') || document.createElement('button');
  button.className = 'hotspot';
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.onclick = event => {
    event.stopPropagation();
    resetHint();
    action();
  };
  if (!button.parentNode) parent.append(button);
  return button;
}

function installInput([id, name, type, placeholder], model) {
  const parent = layer(id);
  if (!parent) return;
  parent.querySelector(':scope > .hotspot')?.remove();
  const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') input.type = type;
  input.className = 'editable';
  input.placeholder = placeholder;
  input.setAttribute('aria-label', placeholder);
  input.autocomplete = 'off';
  input.value = model[name] || '';
  input.style.fontSize = name === 'body' || name.startsWith('answer') ? '19px' : '17px';
  if (type === 'textarea') {
    input.style.width = 'max(100%, 290px)';
    input.style.height = 'max(100%, 120px)';
  }
  input.addEventListener('input', () => {
    model[name] = input.value;
    status.textContent = '';
  });
  const auth = ['name', 'phone', 'email', 'password'].includes(name);
  if (auth) {
    const row = parent.parentElement;
    row.classList.add('auth-field');
    row.append(input);
  } else parent.append(input);
  return input;
}

function register(registration) {
  if (!draft.name?.trim() || !draft.password ||
      (registration && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email || '') || (draft.phone || '').replace(/\D/g, '').length < 7))) {
    status.textContent = registration ? 'Заполните имя, телефон, почту и пароль.' : 'Введите имя пользователя и пароль.';
    return;
  }
  data.profile = { ...data.profile, name: draft.name.trim() };
  draft = {};
  show(registration ? '6721' : '791', { persist: true });
}

function storeNote(body, photo = '') {
  if (!body.trim() && !photo) {
    status.textContent = 'Добавьте текст заметки.';
    return;
  }
  data.notes.unshift({
    id: String(Date.now()), title: photo ? 'Фото-заметка' : active === '10525' ? 'Дневник анализа' : 'Новая заметка',
    body: body.trim(), photo, folder: '', date: Date.now()
  });
  noteDraft = {};
  albumMode = photo ? 'photo' : '';
  show(photo ? '13350' : '14493', { persist: true });
}

function choosePhoto() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type) || file.size > 2_000_000) {
      status.textContent = 'Выберите изображение JPG, PNG, GIF, AVIF или WebP до 2 МБ.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { if (active === '14838') storeNote('', String(reader.result)); };
    reader.onerror = () => { status.textContent = 'Не удалось прочитать изображение.'; };
    reader.readAsDataURL(file);
  };
  input.click();
}

const folderEditors = {
  '1861': [1941, 1940, 35982, '903'], '1958': [2038, 2037, 35977, '903'],
  '17011': [17091, 17090, 17108, '15210'], '17308': [17388, 17387, 17404, '15210'],
  '3735': [3815, 3814, 25357, '5111'], '3832': [3912, 3911, 25361, '5111']
};
const categoryEditors = {
  '15004': [15070, 15069, 15087, '14912'], '15089': [15153, 15155, 15171, '14912'],
  '8549': [8615, 8614, 30540, '7768'], '8632': [8696, 8698, 30543, '7768'],
  '4946': [5012, 5011, 25364, '2720'], '5029': [5093, 5095, 25367, '2720'],
  '10323': [10389, 10388, 30552, '10829'], '10406': [10470, 10472, 30555, '10829']
};
const goalEditors = {
  '37470': [37551, 37550, 37546, '7122'], '36639': [36720, 36719, 36715, '7161'],
  '7552': [7632, 7631, 7627, '7122'], '36221': [36302, 36301, 36297, '7161']
};
const ageEditors = {
  '7356': [37261, 7448, '7122'], '7452': [7532, 7548, '7122'],
  '36023': [37263, 36116, '7161'], '36120': [36201, 36217, '7161']
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function keyboard(container, input, submit, cancel) {
  let language = 'ru';
  let previousLanguage = 'ru';
  let uppercase = false;
  const layouts = {
    ru: ['йцукенгшщзх', 'фывапролджэ', 'ячсмитьбю'],
    en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
    numbers: ['1234567890', '@#$%&-+()', '.,!?/:']
  };

  function insert(text, erase = false) {
    const from = input.selectionStart ?? input.value.length;
    const to = input.selectionEnd ?? from;
    const start = erase && from === to ? Math.max(0, from - 1) : from;
    if (input.value.length - (to - start) + text.length > input.maxLength) return;
    input.setRangeText(text, start, to, 'end');
    input.focus({ preventScroll: true });
    status.textContent = '';
  }

  function draw() {
    container.replaceChildren();
    function key(row, label, action, attrs = {}) {
      const button = element('button', label, attrs.kind);
      button.type = 'button';
      if (attrs.name) button.setAttribute('aria-label', attrs.name);
      if (attrs.hint) button.dataset.hint = 'primary';
      button.onpointerdown = event => event.preventDefault();
      button.onclick = action;
      row.append(button);
    }
    layouts[language].forEach((letters, index) => {
      const row = element('div', '', 'key-row');
      if (index === 2) key(row, '⇧', () => { uppercase = !uppercase; draw(); }, { name: 'Регистр', kind: 'key-special' });
      for (const char of letters) {
        const letter = uppercase ? char.toUpperCase() : char;
        key(row, letter, () => {
          insert(letter);
          if (uppercase) { uppercase = false; draw(); }
        });
      }
      if (index === 2) key(row, '⌫', () => insert('', true), { name: 'Удалить символ', kind: 'key-special' });
      container.append(row);
    });
    const row = element('div', '', 'key-row key-actions');
    key(row, language === 'numbers' ? 'АБВ' : '123', () => {
      if (language === 'numbers') language = previousLanguage;
      else { previousLanguage = language; language = 'numbers'; }
      draw();
    }, { kind: 'key-special' });
    key(row, language === 'ru' ? 'EN' : 'РУ', () => { language = language === 'ru' ? 'en' : 'ru'; draw(); }, { name: 'Сменить раскладку', kind: 'key-special' });
    key(row, 'пробел', () => insert(' '), { kind: 'key-space' });
    key(row, 'готово', submit, { kind: 'key-special', hint: true });
    container.append(row);
  }
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      if (event.key === 'Enter') submit();
      else cancel();
    }
  });
  draw();
}

function namedEditor(config, kind) {
  const [fieldId, keyboardId, backId, fallback] = config;
  const parent = layer(fieldId);
  const oldKeys = layer(keyboardId);
  if (!parent || !oldKeys) return;
  const back = editorReturn || fallback;
  const label = { folder: 'Название папки', category: 'Название категории', goal: 'Новая цель' }[kind];
  const collections = { folder: data.folders, category: data.categories };
  const cancel = () => { editorReturn = undefined; show(back); };

  const input = element('input', '', 'name-editor');
  input.type = 'text';
  input.inputMode = 'none';
  input.autocomplete = 'off';
  input.maxLength = kind === 'goal' ? 80 : 30;
  input.placeholder = label;
  input.setAttribute('aria-label', label);
  if (kind === 'goal') input.value = data.profile?.goal || '';
  for (const child of parent.children) if (!child.classList.contains('surface')) child.hidden = true;
  parent.append(input);
  input.addEventListener('input', () => { status.textContent = ''; });
  const finish = () => {
    const name = input.value.trim();
    if (!name) {
      status.textContent = 'Введите ' + label.toLowerCase() + '.';
      input.focus();
      return;
    }
    if (kind === 'goal') data.profile = { ...data.profile, goal: name };
    else if (!collections[kind].some(value => value.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) collections[kind].push(name);
    editorReturn = undefined;
    show(kind === 'folder' && back === '13350' ? '903' : back, { persist: true });
  };
  if (!control(backId, 'Назад', cancel)) {
    const button = element('button', '‹', 'editor-back');
    button.setAttribute('aria-label', 'Назад');
    button.onclick = cancel;
    stage.querySelector('.frame-viewport > .layer').append(button);
  }
  const keys = element('div', '', 'touch-keyboard');
  oldKeys.replaceChildren(keys);
  keyboard(keys, input, finish, cancel);
}

function ageEditor([wheelId, submitId, backId]) {
  const parent = layer(wheelId);
  if (!parent) return;
  const wheel = element('div', '', 'age-wheel');
  wheel.tabIndex = 0;
  wheel.setAttribute('role', 'listbox');
  wheel.setAttribute('aria-label', 'Возраст');
  let age = Math.max(1, Math.min(120, Number(data.profile?.age) || 18));
  for (let value = 1; value <= 120; value += 1) {
    const item = element('button', String(value));
    item.type = 'button';
    item.setAttribute('role', 'option');
    item.onclick = () => select(value);
    wheel.append(item);
  }
  function select(value) {
    age = Math.min(120, Math.max(1, value));
    wheel.querySelector('[aria-selected="true"]')?.removeAttribute('aria-selected');
    wheel.children[age - 1].setAttribute('aria-selected', 'true');
    wheel.scrollTop = (age - 1) * 44;
  }
  wheel.onscroll = () => {
    age = Math.round(wheel.scrollTop / 44) + 1;
    wheel.querySelector('[aria-selected="true"]')?.removeAttribute('aria-selected');
    wheel.children[age - 1]?.setAttribute('aria-selected', 'true');
  };
  wheel.onkeydown = event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    select(age + (event.key === 'ArrowDown' ? 1 : -1));
  };
  parent.replaceChildren(wheel);
  select(age);
  const done = control(submitId, 'продолжить', () => {
    data.profile = { ...data.profile, age: String(age) };
    show(backId, { persist: true });
  });
  if (done) done.dataset.hint = 'primary';
  const back = element('button', '‹', 'editor-back');
  back.setAttribute('aria-label', 'Назад');
  back.onclick = () => show(backId);
  stage.querySelector('.frame-viewport > .layer').append(back);
}

function records(mode, selected) {
  screen.querySelector('.records')?.remove();
  const panel = element('section', '', 'records');
  panel.append(element('button', '‹ Назад'));
  panel.firstChild.onclick = () => {
    if (selected) records(mode);
    else { albumMode = ''; panel.remove(); resetHint(); }
  };
  if (selected) {
    const photo = element('img', '', 'record-photo');
    photo.src = selected.photo;
    photo.alt = selected.title;
    const folders = element('select');
    folders.setAttribute('aria-label', 'Папка');
    folders.add(new Option('Без папки', ''));
    ['Люди', 'Прогулки', 'Бранчи', ...data.folders].filter((name, i, all) => all.indexOf(name) === i)
      .forEach(name => folders.add(new Option(name, name)));
    folders.value = selected.folder || '';
    folders.onchange = () => { selected.folder = folders.value; save(); };
    panel.append(photo, folders);
  } else {
    panel.append(element('h2', mode === 'photo' ? 'Мои фотографии' : mode));
    const gallery = element('div', '', 'record-gallery');
    const notes = data.notes.filter(item => item.photo && (mode === 'photo' || item.folder === mode));
    for (const note of notes) {
      const thumb = element('button');
      const photo = element('img');
      photo.src = note.photo;
      photo.alt = note.title;
      thumb.append(photo);
      thumb.onclick = () => records(mode, note);
      gallery.append(thumb);
    }
    panel.append(gallery);
    if (!notes.length) panel.append(element('p', 'В этой папке пока нет фотографий.'));
  }
  screen.append(panel);
  resetHint();
}

function insertTextNotes(id) {
  const notes = data.notes.filter(note => !note.photo);
  if (!notes.length) return;
  const embedded = { '13350': 13546, '13707': 7920, '13607': 13693 }[id];
  const parent = embedded ? layer(embedded) : stage.querySelector('.frame-viewport > .layer');
  if (!parent) return;
  const offset = embedded ? 0 : 202;
  const stride = 85.5;
  const shift = notes.length * stride;
  for (const child of parent.children) {
    if (child.classList.contains('layer') && !child.hasAttribute('data-fixed') && parseFloat(child.style.top) >= offset - 2) {
      child.style.top = parseFloat(child.style.top) + shift + 'px';
    }
  }
  if (!embedded) parent.style.height = parseFloat(parent.style.height) + shift + 'px';
  const formatter = new Intl.DateTimeFormat('ru-RU');
  notes.forEach((note, index) => {
    const item = element('article', '', 'saved-note');
    item.style.top = offset + index * stride + 'px';
    if (embedded) item.style.left = '0';
    const title = element('span', note.title === 'Дневник анализа' ? 'Дневник анализа' : 'Новая заметка');
    const date = element('time', Number.isFinite(Number(note.date)) ? formatter.format(Number(note.date)) : '');
    item.append(title, date, element('span', 'Текстовая заметка', 'saved-note-label'));
    parent.append(item);
  });
}

const folderLists = {
  '903': [935, 1026, [['Люди', 936], ['Прогулки', 966], ['Бранчи', 995]]],
  '1032': [1064, 1096, [['Бранчи', 1065]]],
  '15210': [15248, 15308, [['Люди', 15249], ['Аутдор', 15279]]],
  '5111': [5149, 5209, [['Люди', 5150], ['Аутдор', 5180]]],
  '25236': [25275], '15531': [15569]
};

function foldersOnFrame(id, [listId, addId, samples = []]) {
  const list = layer(listId);
  if (!list) return;
  list.classList.add('folder-covers');
  for (const effect of list.querySelectorAll('.surface[style*="backdrop-filter"]')) {
    if (!effect.querySelector('img')) effect.classList.add('cover-effect');
  }
  if (addId) control(addId, 'Создать папку', () => {
    editorReturn = id;
    show(id === '15210' ? '17011' : id === '5111' ? '3735' : '1861');
  });
  for (const [name, cardId] of samples) {
    const card = layer(cardId);
    if (!card || id !== '903') continue;
    if (name === 'Бранчи') control(cardId, 'Открыть папку «Бранчи»', () => show('1102'));
    else control(cardId, 'Открыть папку «' + name + '»', () => {
      const sources = [...new Set([...card.querySelectorAll('img')].map(img => img.getAttribute('src')))]
        .filter(src => !src.includes('98e0e3ba'));
      records(name);
      const gallery = screen.querySelector('.record-gallery');
      if (sources.length) screen.querySelector('.records > p')?.remove();
      for (const src of sources) {
        const photo = element('img');
        photo.src = src;
        photo.alt = name;
        gallery.append(photo);
      }
    });
  }
  if (!addId || id === '1032' || !data.folders.length) return;
  const add = layer(addId);
  const top = parseFloat(add.style.top);
  const shift = 94 * data.folders.length;
  add.style.top = top + shift + 'px';
  list.style.height = parseFloat(list.style.height) + shift + 'px';
  const root = list.parentElement;
  root.style.height = Math.max(parseFloat(root.style.height), parseFloat(list.style.top) + parseFloat(list.style.height) + 98) + 'px';
  data.folders.forEach((name, index) => {
    const card = element('button', name, 'local-folder');
    card.style.top = top + index * 94 + 'px';
    const photo = data.notes.find(note => note.folder === name && note.photo);
    if (photo) {
      const cover = element('img');
      cover.src = photo.photo;
      cover.alt = '';
      card.prepend(cover);
    }
    card.onclick = () => {
      if (id === '903') records(name);
      else {
        const sample = stage.querySelector('.folder-covers img[src*="010403"]')
          || stage.querySelector('.folder-covers img:not([src*="98e0e3ba"])');
        if (sample) {
          data.notes.unshift({ id: String(Date.now()), title: 'Фото-заметка', photo: sample.getAttribute('src'), folder: name, date: Date.now() });
          save();
        }
        show('791');
      }
    };
    list.append(card);
  });
}

function clearHint() {
  clearTimeout(hintTimer);
  highlighted?.classList.remove('hint-target');
  highlighted = null;
}

function resetHint() {
  clearHint();
  hintTimer = setTimeout(showHint, 4500);
}

function showHint() {
  if (highlighted) return;
  clearTimeout(hintTimer);
  if (!stage || document.hidden) return;
  const panel = screen.querySelector('.records');
  const area = (panel || screen).getBoundingClientRect();
  const available = [...(panel || stage).querySelectorAll('button:not([disabled]), input:not([type="file"]), textarea, select')]
    .filter(node => {
      const bounds = node.getBoundingClientRect();
      const x = (bounds.left + bounds.right) / 2;
      const y = (bounds.top + bounds.bottom) / 2;
      return bounds.width > 4 && bounds.height > 4 && x > area.left && x < area.right && y > area.top && y < area.bottom
        && node.contains(document.elementFromPoint(x, y));
    });
  const field = available.find(node => node.matches('input, textarea') && !node.value);
  const preferred = available.find(node => node.dataset.hint === 'primary');
  const action = available.find(node => /продолжить|начать|окус|сделать.*снимок|фото профиля|закончить|сохранить/i.test(node.getAttribute('aria-label') || node.textContent));
  highlighted = field || preferred || action || available.find(node => !/назад/i.test(node.getAttribute('aria-label') || node.textContent)) || available[0];
  if (!highlighted) return;
  const target = highlighted;
  target.classList.add('hint-target');
  hintTimer = setTimeout(() => {
    target.classList.remove('hint-target');
    if (highlighted === target) highlighted = null;
  }, 2200);
}

function installLocalControls(id) {
  const formFields = fields[id] || [];
  formFields.forEach(input => installInput(input, ['6540', '6604'].includes(id) ? draft : noteDraft));
  if (id === '6540' || id === '6604') {
    const registration = id === '6540';
    layer(registration ? 6564 : 6628)?.querySelector(':scope > .hotspot')?.remove();
    control(registration ? 6562 : 6626, 'продолжить', () => register(registration));
    stage.addEventListener('keydown', event => { if (event.key === 'Enter') register(registration); });
  }
  if (id === '7746' || id === '10525') {
    control(id === '7746' ? 30367 : 30664, 'продолжить', () => {
      const body = id === '7746' ? noteDraft.body : noteDraft.answer1;
      if (!body?.trim()) { status.textContent = 'Добавьте текст заметки.'; return; }
      storeNote(body);
    });
  }
  if (id === '14838') {
    const capture = stage.querySelector('[data-next="14872"]');
    if (capture) {
      // The reference camera sequence remains available on the shutter.
      capture.setAttribute('aria-label', 'Сделать демонстрационный снимок');
    }
    control(14868, 'Выбрать фото с устройства', choosePhoto);
  }
  if (id === '13350') {
    control(13385, 'Создать папку', () => { editorReturn = '13350'; show('1861'); });
    if (albumMode === 'photo') records('photo');
    else if (data.notes.some(note => note.photo)) control(13391, 'Мои фотографии', () => records('photo'));
  }
  if (folderLists[id]) foldersOnFrame(id, folderLists[id]);
  if (folderEditors[id]) namedEditor(folderEditors[id], 'folder');
  if (categoryEditors[id]) namedEditor(categoryEditors[id], 'category');
  if (goalEditors[id]) namedEditor(goalEditors[id], 'goal');
  if (ageEditors[id]) ageEditor(ageEditors[id]);
  if (['13350', '13707', '13607', '14493', '14578', '14645'].includes(id)) insertTextNotes(id);
  const categoryRow = layer({ '14912': 14940, '7768': 7791, '2720': 2742, '10829': 10864 }[id]);
  if (categoryRow && data.categories.length) {
    const chip = element('button', data.categories.at(-1), 'category-chip');
    chip.type = 'button';
    chip.setAttribute('aria-pressed', 'true');
    chip.onclick = () => chip.setAttribute('aria-pressed', String(chip.getAttribute('aria-pressed') !== 'true'));
    categoryRow.append(chip);
  }
  if (id === '8751') control(8816, 'придумайте заметку', () => show('7746'));
  if (id === '30573') control(30638, 'придумайте заметку', () => show('10525'));
  if (id === '7122' || id === '7161') {
    const refresh = id === '7161';
    const profile = data.profile || {};
    const labels = [
      [refresh ? 7184 : 7145, profile.name, 30],
      [refresh ? 7193 : 7154, profile.age && profile.age + ' лет', 13],
      [refresh ? 7195 : 7156, profile.goal, 13]
    ];
    for (const [labelId, value, size] of labels) {
      const label = layer(labelId);
      if (!label || !value) continue;
      label.replaceChildren();
      const text = document.createElement('span');
      text.className = 'fallback-text';
      text.style.cssText = 'font-size:' + size + 'px;color:#777980;white-space:nowrap;max-width:' +
        (size === 30 ? '185' : '90') + 'px;overflow:hidden;text-overflow:ellipsis';
      text.textContent = value;
      label.append(text);
    }
    control(refresh ? 7192 : 7153, 'Возраст', () => show(refresh ? '36023' : '7356'));
    control(refresh ? 7194 : 7155, 'Цель', () => show(refresh ? '36639' : '37470'));
  }
}

async function show(id, options = {}) {
  if (!Object.hasOwn(window.ocusFrameNames, id)) return;
  clearTimeout(timer);
  const number = ++request;
  status.textContent = '';
  try {
    const frame = await loadFrame(id);
    if (number !== request) return;
    active = id;
    currentFrame = frame;
    stage = document.createElement('div');
    stage.className = 'stage';
    stage.dataset.frame = id;
    stage.setAttribute('aria-label', frame.title);
    const viewport = document.createElement('div');
    viewport.className = 'frame-viewport';
    viewport.innerHTML = frame.markup;
    for (const layer of viewport.querySelectorAll('.layer[style*="overflow:hidden"]')) {
      const radius = layer.style.borderRadius;
      if (!radius || radius === '0px') continue;
      layer.dataset.roundedClip = '';
      layer.style.setProperty('--layer-radius', radius);
    }
    const notch = window.ocusNotches?.[id];
    if (notch) viewport.querySelector('[data-layer="1:' + notch + '"]')?.remove();
    const fixedLayers = viewport.querySelectorAll(':scope > .layer > [data-fixed]');
    if (fixedLayers.length) {
      let scheduled = false;
      viewport.addEventListener('scroll', () => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          const offset = viewport.scrollTop + 'px';
          fixedLayers.forEach(layer => layer.style.setProperty('--frame-scroll', offset));
          scheduled = false;
        });
      }, { passive: true });
    }
    stage.append(viewport);
    screen.replaceChildren(stage);
    resize();
    if (!originalFlow) installLocalControls(id);
    if (options.persist) save();
    if (frame.timer && !inspectionFrame && (originalFlow || !['6797', '6824', '6851'].includes(id))) {
      const [next, delay, duration] = frame.timer;
      const pause = !originalFlow && fastIntro.has(id) ? Math.min(delay + duration, 220) : delay + duration;
      timer = setTimeout(() => show(next), pause);
    }
    prepareNext(frame, id, number);
    resetHint();
  } catch (error) {
    if (number === request) status.textContent = error.message;
  }
}

screen.addEventListener('click', event => {
  const hotspot = event.target.closest('[data-next]');
  if (!hotspot) {
    if (!event.target.closest('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], label, [contenteditable="true"]')) {
      showHint();
    }
    return;
  }
  const next = hotspot.dataset.next;
  if (next !== '13350') albumMode = '';
  if (!originalFlow && (folderEditors[next] || categoryEditors[next])) editorReturn = active;
  if (active === '791') noteDraft = {};
  show(next);
});
for (const name of ['pointerdown', 'keydown', 'input', 'scroll']) {
  screen.addEventListener(name, resetHint, { passive: true, capture: true });
}
document.querySelector('.restart').addEventListener('click', () => {
  albumMode = '';
  draft = {};
  noteDraft = {};
  editorReturn = undefined;
  clearTimeout(timer);
  clearTimeout(hintTimer);
  clearHint();
  request++;
  stage = null;
  currentFrame = null;
  status.textContent = '';
  screen.replaceChildren(intro);
});
start.addEventListener('click', () => show('6775'));
new ResizeObserver(resize).observe(screen);
if (inspectionFrame) show(active);
