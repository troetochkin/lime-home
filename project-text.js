const editor = document.querySelector('[data-project-editor]');
const catalog = editor.closest('main');
const gallery = catalog.querySelector('.catalog-media') || catalog;
const header = catalog.querySelector('.catalog-heading');
const figures = [...gallery.querySelectorAll(':scope > figure')];
const form = editor.querySelector('form');
const controls = form.elements;
const list = editor.querySelector('[data-drafts]');
const status = editor.querySelector('[data-editor-status]');
const key = 'lime.project-text.v1:' + location.pathname;
const published = new Set([...gallery.querySelectorAll('[data-text-id]')].map(block => block.dataset.textId));
let drafts = [];
let editing;

for (const section of gallery.querySelectorAll('.catalog-text')) {
  const paragraphs = [...section.querySelectorAll(':scope > p')];
  if (!paragraphs.length) continue;
  const copy = document.createElement('div');
  copy.className = 'catalog-copy';
  paragraphs[0].before(copy);
  copy.append(...paragraphs);
}

controls.position.add(new Option('Перед первым слайдом', '0'));
figures.forEach((figure, index) => {
  const label = figure.querySelector('[alt], iframe')?.getAttribute('alt') ||
    figure.querySelector('iframe')?.title;
  controls.position.add(new Option('После слайда ' + (index + 1) + (label ? ' — ' + label : ''), index + 1));
});
controls.position.value = String(figures.length);

try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(saved)) {
    const isPopUpCase = location.pathname.endsWith('/pop-up-spaces.html');
    drafts = saved.filter(item => {
      if (!item || published.has(item.id)) return false;
      const body = item.body.toLowerCase().replace(/\s+/g, ' ').replace(/[–—−]/g, '-').replace(/\s*-\s*/g, '-').trim();
      return !isPopUpCase || !body.startsWith('я сделал книгу-исследование о эфемерных поп-ап пространствах');
    });
  }
} catch {}

function render() {
  gallery.querySelectorAll('[data-text-draft]').forEach(block => block.remove());
  list.replaceChildren();
  const anchors = [gallery === catalog ? header : null, ...figures];
  for (const draft of drafts) {
    const block = document.createElement('section');
    block.className = 'catalog-text';
    block.dataset.textDraft = '';
    block.dataset.textId = draft.id;
    if (draft.heading) {
      const title = document.createElement('h2');
      title.textContent = draft.heading;
      block.append(title);
    }
    const copy = document.createElement('div');
    copy.className = 'catalog-copy';
    for (const paragraph of draft.body.split(/\n\s*\n/)) {
      const p = document.createElement('p');
      p.textContent = paragraph;
      copy.append(p);
    }
    block.append(copy);
    const position = Math.min(draft.position, figures.length);
    if (anchors[position]) anchors[position].after(block);
    else gallery.prepend(block);
    anchors[position] = block;

    const row = document.createElement('li');
    row.textContent = draft.heading || draft.body.slice(0, 60);
    for (const [label, action] of [
      ['Изменить', () => {
        editing = draft.id;
        controls.position.value = String(position);
        controls.heading.value = draft.heading;
        controls.body.value = draft.body;
        form.querySelector('[type=submit]').textContent = 'Сохранить блок';
        controls.body.focus();
      }],
      ['Удалить', () => {
        drafts = drafts.filter(item => item.id !== draft.id);
        if (editing === draft.id) resetForm();
        save();
      }]
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', action);
      row.append(button);
    }
    list.append(row);
  }
}

function resetForm() {
  editing = undefined;
  controls.heading.value = '';
  controls.body.value = '';
  form.querySelector('[type=submit]').textContent = 'Добавить блок';
}

function save() {
  render();
  try {
    localStorage.setItem(key, JSON.stringify(drafts));
    status.textContent = 'Черновик сохранён в этом браузере.';
  } catch {
    status.textContent = 'Браузер не сохранил черновик. Скачайте HTML.';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const body = controls.body.value.trim();
  if (!body) return;
  const draft = { id: editing || crypto.randomUUID(), position: Number(controls.position.value),
    heading: controls.heading.value.trim(), body };
  if (editing) drafts = drafts.map(item => item.id === editing ? draft : item);
  else drafts.push(draft);
  resetForm();
  save();
});

editor.querySelector('[data-export]').addEventListener('click', async () => {
  try {
    const response = await fetch(location.href);
    if (!response.ok) throw new Error();
    const exported = new DOMParser().parseFromString(await response.text(), 'text/html');
    const target = exported.querySelector('.catalog-media') || exported.querySelector('main');
    const slides = [...target.querySelectorAll(':scope > figure')];
    const anchors = [target.matches('main') ? target.querySelector('.catalog-heading') : null, ...slides];
    for (const draft of drafts) {
      const block = [...gallery.querySelectorAll('[data-text-draft]')].find(item => item.dataset.textId === draft.id).cloneNode(true);
      block.removeAttribute('data-text-draft');
      const position = Math.min(draft.position, slides.length);
      if (anchors[position]) anchors[position].after(block);
      else target.prepend(block);
      anchors[position] = block;
    }
    const url = URL.createObjectURL(new Blob(['<!doctype html>\n', exported.documentElement.outerHTML], { type: 'text/html;charset=utf-8' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = location.pathname.split('/').pop();
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    status.textContent = 'Не удалось скачать HTML. Попробуйте ещё раз.';
  }
});
render();
