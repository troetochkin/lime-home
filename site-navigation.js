document.querySelector('[data-projects-top]')?.addEventListener('click', event => {
  event.preventDefault();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
});
const header = document.querySelector('.site-header');
const search = document.querySelector('.search');
const field = search.querySelector('input');
const searchButton = header.querySelector('[data-search]');
const compactSearch = matchMedia('(max-width: 991px)');
const searchText = 'Коммуникационный дизайнер Ермилин Артем';
let typingTimer;
function setSearch(visible, restoreFocus = false) {
  clearInterval(typingTimer);
  search.hidden = !visible;
  searchButton.hidden = visible && !compactSearch.matches;
  searchButton.setAttribute('aria-expanded', String(visible));
  if (visible) {
    field.value = '';
    field.focus();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      field.value = searchText;
      return;
    }
    let length = 0;
    typingTimer = setInterval(() => {
      field.value = searchText.slice(0, ++length);
      if (length === searchText.length) clearInterval(typingTimer);
    }, 40);
  } else {
    field.value = '';
    if (restoreFocus) searchButton.focus();
  }
}
function closeDrawer() { document.querySelector('dialog[open]')?.close(); }
searchButton.onclick = () => setSearch(search.hidden);
compactSearch.addEventListener('change', () => { if (!search.hidden) setSearch(false); });
document.addEventListener('pointerdown', event => {
  if (!search.hidden && !search.contains(event.target) && !searchButton.contains(event.target)) setSearch(false);
});
search.addEventListener('focusout', event => {
  if (event.relatedTarget && !search.contains(event.relatedTarget) && event.relatedTarget !== searchButton) setSearch(false);
});
search.addEventListener('submit', event => event.preventDefault());
search.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  setSearch(false, true);
});
document.querySelectorAll('[data-open]').forEach(button => {
  button.onclick = () => {
    if (!search.hidden) setSearch(false);
    closeDrawer();
    document.getElementById(button.dataset.open).showModal();
  };
});
document.querySelectorAll('dialog').forEach(drawer => {
  drawer.querySelector('.close').onclick = () => drawer.close();
  drawer.addEventListener('click', event => {
    const bounds = drawer.getBoundingClientRect();
    if (event.target === drawer && (event.clientX < bounds.left || event.clientX > bounds.right)) drawer.close();
  });
});
const account = document.querySelector('#profile');
const accountForm = account.querySelector('.account-form');
const profile = {
  firstName: 'Артём',
  lastName: 'Ермилин',
  phone: '8 999 809-62-62',
  email: 'troe.art@inbox.ru',
  position: 'Коммуникационный дизайнер',
};
const position = accountForm.elements.namedItem('city');
position.closest('label').firstChild.textContent = 'Должность';
position.name = 'position';
position.autocomplete = 'organization-title';
for (const [name, value] of Object.entries(profile)) {
  const input = accountForm.elements.namedItem(name);
  input.value = value;
  input.readOnly = true;
}
account.querySelector('#edit-account').disabled = true;
accountForm.addEventListener('submit', event => event.preventDefault());

function showAccountView(view) {
  account.dataset.view = view;
  account.querySelector('.account-layout').scrollTop = 0;
  const panel = account.querySelector(`[data-account-panel="${view}"]`);
  account.querySelector('#profile-title').textContent = panel?.querySelector('h2').textContent.toUpperCase() || 'ПРОФИЛЬ';
  account.querySelector('.account-back').hidden = view === 'home';
  account.querySelectorAll('[data-account-view]').forEach(button => {
    if (button.dataset.accountView === view) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  account.querySelectorAll('[data-account-panel]').forEach(panel => {
    panel.hidden = panel.dataset.accountPanel !== view;
    if (!panel.hidden) panel.querySelector('h2').focus();
  });
}
account.querySelectorAll('[data-account-view]').forEach(button => {
  button.onclick = () => showAccountView(button.dataset.accountView);
});
account.querySelector('.account-back').onclick = () => {
  const previous = account.dataset.view;
  showAccountView('home');
  account.querySelector(`[data-account-view="${previous}"]`).focus();
};
account.addEventListener('close', () => showAccountView('home'));
account.querySelector('.account-site-nav').prepend(header.querySelector('.logo').cloneNode(true));
account.querySelector('.account-exit').remove();
account.querySelector('.account-head .close').remove();
account.querySelector('#account-search').onclick = () => {
  account.close();
  setSearch(true);
};
account.querySelector('#account-home').onclick = () => {
  if (account.dataset.view === 'home') {
    account.close();
    return;
  }
  showAccountView('home');
  account.querySelector('[data-account-view]').focus();
};
const order = account.querySelector('.account-empty');
order.querySelector('strong').textContent = 'Оффер для дизайнера';
order.querySelector('p').textContent = 'Есть вакансия или проект? Напишите мне, чтобы обсудить детали.';
const offerContact = document.querySelector('.footer-cta').cloneNode(true);
offerContact.className = 'account-action';
order.querySelector('#account-catalog').replaceWith(offerContact);

const addressKey = 'lime-home.addresses';
const addressForm = account.querySelector('#address-form');
const addAddress = account.querySelector('#add-address');
let addresses = [];
try { addresses = JSON.parse(localStorage.getItem(addressKey) || '[]'); } catch {}
function renderAddresses() {
  const list = account.querySelector('.account-address-list');
  list.replaceChildren(...addresses.map(entry => {
    const row = document.createElement('li');
    row.textContent = [[entry.firstName, entry.lastName].join(' '), entry.address, entry.apartment, entry.phone].filter(Boolean).join('\n');
    return row;
  }));
}
addAddress.disabled = true;
addressForm.addEventListener('submit', event => event.preventDefault());
renderAddresses();

const projectTags = {
  'fold.html': ['брендинг', 'типографика'],
  'pop-up-spaces.html': ['книжныйдизайн', 'исследование'],
  'ultima.html': ['SMM', 'артдирекшн'],
  'yandex-ads.html': ['вебдизайн', 'SMM', 'рекламныекампании'],
  'ocus.html': ['UI/UX', 'прототипирование'],
};
const tags = projectTags[location.pathname.split('/').pop()];
if (tags) {
  const title = document.querySelector('.catalog-heading h1');
  for (const tag of tags) {
    const label = document.createElement('span');
    label.className = 'project-tag';
    label.textContent = '#' + tag;
    title.append(' ', label);
  }
}
