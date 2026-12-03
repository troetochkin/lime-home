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
const accountName = account.querySelector('#account-name');
const accountStatus = accountForm.querySelector('[role="status"]');
const accountKey = 'lime-home.profile';
const editAccount = account.querySelector('#edit-account');
const saveAccount = accountForm.querySelector('[type=submit]');
function setAccountEditing(editing) {
  editAccount.hidden = editing;
  saveAccount.hidden = !editing;
  accountForm.querySelectorAll('input').forEach(input => { input.readOnly = !editing; });
  if (editing) accountForm.querySelector('input').focus();
}
editAccount.onclick = () => setAccountEditing(true);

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
function displayAccountName(data) {
  accountName.textContent = [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Личные данные';
}
try {
  const saved = JSON.parse(localStorage.getItem(accountKey) || '{}');
  accountForm.querySelectorAll('input').forEach(input => { input.value = saved[input.name] || ''; });
  displayAccountName(saved);
} catch {}
accountForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(accountForm));
  try {
    localStorage.setItem(accountKey, JSON.stringify(data));
    displayAccountName(data);
    setAccountEditing(false);
    editAccount.focus();
    accountStatus.textContent = 'Данные сохранены в этом браузере.';
  } catch {
    accountStatus.textContent = 'Браузер не разрешил сохранить данные.';
  }
});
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
account.querySelector('.account-exit').onclick = () => account.close();
account.querySelector('#account-search').onclick = () => {
  account.close();
  setSearch(true);
};
account.querySelector('#account-home').onclick = () => {
  showAccountView('home');
  account.querySelector('.account-layout').scrollTop = 0;
  account.querySelector('[data-account-view]').focus();
};
account.querySelector('#account-catalog').onclick = () => account.close();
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
function editAddress(editing) {
  addressForm.hidden = !editing;
  addAddress.hidden = editing;
  if (editing) addressForm.querySelector('input').focus();
  else addAddress.focus();
}
addAddress.onclick = () => editAddress(true);
account.querySelector('#cancel-address').onclick = () => editAddress(false);
addressForm.addEventListener('submit', event => {
  event.preventDefault();
  const next = [...addresses, Object.fromEntries(new FormData(addressForm))];
  try {
    localStorage.setItem(addressKey, JSON.stringify(next));
    addresses = next;
    renderAddresses();
    addressForm.reset();
    editAddress(false);
  } catch {
    addressForm.querySelector('[role=status]').textContent = 'Браузер не разрешил сохранить адрес.';
  }
});
renderAddresses();
