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
const officeLocation = 'офис на м. Краснопресненская или м. Улица 1905 года';
const order = document.createElement('article');
order.className = 'account-order';
order.innerHTML = `
  <header>
    <strong>№ 00000001</strong>
    <time datetime="2026-12-03">от 3 декабря</time>
  </header>
  <h3>Оформлен оффер</h3>
  <p class="account-order-address">Адрес доставки: </p>
  <p class="account-order-total">1 дизайнер | бесценно</p>
`;
order.querySelector('.account-order-address').append(officeLocation);
account.querySelector('.account-empty').replaceWith(order);

const officeAddress = document.createElement('li');
officeAddress.textContent = [
  'Артем Ермилин',
  officeLocation,
  '89998096262',
].join('\n');
account.querySelector('.account-address-list').replaceChildren(officeAddress);
account.querySelector('#add-address').disabled = true;
account.querySelector('#address-form').remove();

const projectTags = {
  'set-garment.html': ['брендинг', 'типографика'],
  'ephemeral-pop-up-spaces.html': ['книжныйдизайн', 'исследование'],
  'ultima-yandex-eda.html': ['SMM', 'артдирекшн'],
  'yandex-ads-international.html': ['вебдизайн', 'SMM', 'рекламныекампании'],
  'ocus-app.html': ['UI/UX', 'прототипирование'],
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
