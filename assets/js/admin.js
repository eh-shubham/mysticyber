const API_BASE = '/api';

const sectionConfig = {
  services: {
    title: 'Services',
    singular: 'service',
    description: 'Manage website services and deliverables.',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true, full: true },
      { name: 'link', label: 'Link', type: 'text', required: true, full: true, placeholder: 'services.html#vapt' },
      { name: 'tag', label: 'Tag', type: 'text', required: false, full: true },
      { name: 'deliverables', label: 'Deliverables (one per line)', type: 'textarea', required: false, full: true }
    ]
  },
  partners: {
    title: 'Training partners',
    singular: 'partner',
    description: 'Manage training partner names, websites, logos, and descriptions.',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, full: true },
      { name: 'url', label: 'Website URL', type: 'text', required: true, full: true },
      { name: 'logo', label: 'Logo path', type: 'text', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: false, full: true }
    ]
  },
  protected: {
    title: 'Who we protect',
    singular: 'organization',
    description: 'Manage organizations, industries, websites, logos, and descriptions.',
    fields: [
      { name: 'name', label: 'Organization name', type: 'text', required: true, full: true },
      { name: 'url', label: 'Website URL', type: 'text', required: true, full: true },
      { name: 'logo', label: 'Logo path', type: 'text', required: true, full: true },
      { name: 'industry', label: 'Industry', type: 'text', required: false, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: false, full: true }
    ]
  },
  posts: {
    title: 'Security blog',
    singular: 'briefing',
    description: 'Manage short security briefings shown on the blog page.',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, full: true },
      { name: 'category', label: 'Category', type: 'text', required: true, full: true },
      { name: 'readTime', label: 'Read time', type: 'text', required: true, full: true },
      { name: 'content', label: 'Briefing', type: 'textarea', required: true, full: true }
    ]
  },
  gallery: {
    title: 'Gallery',
    singular: 'gallery item',
    description: 'Manage gallery illustrations and captions.',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true, full: true },
      { name: 'image', label: 'Image path', type: 'text', required: true, full: true },
      { name: 'alt', label: 'Image alt text', type: 'text', required: true, full: true }
    ]
  }
};

const elements = {
  loginPanel: document.querySelector('#login-panel'),
  loginForm: document.querySelector('#login-form'),
  loginStatus: document.querySelector('#login-status'),
  dashboard: document.querySelector('#admin-dashboard'),
  logoutButton: document.querySelector('#logout-button'),
  tabs: document.querySelectorAll('.admin-tab'),
  contentPanel: document.querySelector('#content-panel'),
  settingsPanel: document.querySelector('#settings-panel'),
  sectionTitle: document.querySelector('#section-title'),
  sectionDescription: document.querySelector('#section-description'),
  addButton: document.querySelector('#add-button'),
  adminList: document.querySelector('#admin-list'),
  settingsForm: document.querySelector('#settings-form'),
  dialog: document.querySelector('#admin-dialog'),
  dialogTitle: document.querySelector('#dialog-title'),
  dialogFields: document.querySelector('#dialog-fields'),
  itemForm: document.querySelector('#item-form'),
  closeDialog: document.querySelector('#close-dialog'),
  cancelDialog: document.querySelector('#cancel-dialog'),
  exportButton: document.querySelector('#export-button'),
  toast: document.querySelector('#admin-toast'),
  statServices: document.querySelector('#stat-services'),
  statPartners: document.querySelector('#stat-partners'),
  statProtected: document.querySelector('#stat-protected'),
  statBlog: document.querySelector('#stat-blog'),
  statGallery: document.querySelector('#stat-gallery')
};

let content = null;
let currentSection = 'services';
let editingId = null;
let csrfToken = '';
let toastTimer;

function showToast(message) {
  if (!elements.toast) return;
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('is-visible'), 3200);
}

function setLoginStatus(message, isError = false) {
  if (!elements.loginStatus) return;
  elements.loginStatus.textContent = message;
  elements.loginStatus.classList.toggle('is-error', isError);
}

function showLogin(message = '') {
  elements.dashboard.hidden = true;
  elements.loginPanel.hidden = false;
  elements.logoutButton.hidden = true;
  setLoginStatus(message, Boolean(message));
}

function showDashboard() {
  elements.loginPanel.hidden = true;
  elements.dashboard.hidden = false;
  elements.logoutButton.hidden = false;
  setLoginStatus('');
}

async function refreshCsrf() {
  const response = await fetch(`${API_BASE}/admin/csrf`);
  if (!response.ok) throw new Error('Unable to initialize secure session');
  const data = await response.json();
  csrfToken = data.csrf_token;
}

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (options.method && options.method !== 'GET') headers['X-CSRF-Token'] = csrfToken;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401) {
    showLogin('Please sign in again.');
    throw new Error('Authentication required');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

async function loadContent() {
  content = await apiFetch(`${API_BASE}/admin/content`);
  updateStats();
  renderCurrentSection();
}

function updateStats() {
  if (!content) return;
  elements.statServices.textContent = content.services.length;
  elements.statPartners.textContent = content.partners.length;
  elements.statProtected.textContent = content.protected.length;
  elements.statBlog.textContent = content.posts.length;
  elements.statGallery.textContent = content.gallery.length;
}

function safeHref(value) {
  const url = String(value || '').trim();
  if (!url || /[\u0000-\u001F\u007F\\]/.test(url)) return '#';
  if (/^https:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && parsed.hostname && !parsed.username && !parsed.password) return url;
    } catch {
      return '#';
    }
    return '#';
  }
  if (url.startsWith('//')) return '#';
  const path = url.split(/[?#]/)[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(path);
  } catch {
    return '#';
  }
  if (decodedPath.split('/').includes('..') || /[\u0000-\u001F\u007F\\]/.test(decodedPath)) return '#';
  const relative = decodedPath.startsWith('/') ? decodedPath.slice(1) : decodedPath;
  if (decodedPath === '/' || relative.startsWith('assets/') || /^(index|about|services|training|blog|contact|privacy)\.html$/i.test(relative)) return url;
  return '#';
}

function createItemCard(item) {
  const card = document.createElement('article');
  card.className = 'admin-item';
  const body = document.createElement('div');

  if (item.image) {
    const image = document.createElement('img');
    image.className = 'admin-item-image';
    image.src = safeHref(item.image);
    image.alt = item.alt || '';
    body.append(image);
  }

  const title = document.createElement('h3');
  title.textContent = item.title || item.name || 'Untitled';
  body.append(title);

  const description = item.description || item.content;
  if (description) {
    const descriptionElement = document.createElement('p');
    descriptionElement.textContent = description;
    body.append(descriptionElement);
  }

  const meta = item.industry || item.category;
  if (meta) {
    const metaElement = document.createElement('p');
    metaElement.textContent = item.category && item.readTime ? `${meta} · ${item.readTime}` : meta;
    body.append(metaElement);
  }

  const linkValue = item.link || item.url;
  if (linkValue) {
    const link = document.createElement('a');
    link.href = safeHref(linkValue);
    link.textContent = linkValue;
    if (/^https?:\/\//i.test(linkValue)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    body.append(link);
  }

  const actions = document.createElement('div');
  actions.className = 'admin-item-actions';
  const editButton = document.createElement('button');
  editButton.className = 'admin-icon-button';
  editButton.type = 'button';
  editButton.textContent = 'Edit';
  editButton.addEventListener('click', () => openDialog(item.id));
  const deleteButton = document.createElement('button');
  deleteButton.className = 'admin-icon-button admin-delete';
  deleteButton.type = 'button';
  deleteButton.textContent = 'Delete';
  deleteButton.addEventListener('click', () => deleteItem(item.id));
  actions.append(editButton, deleteButton);
  card.append(body, actions);
  return card;
}

function renderList() {
  elements.adminList.replaceChildren();
  const items = content[currentSection] || [];
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = `No ${sectionConfig[currentSection].singular} items yet.`;
    elements.adminList.append(empty);
    return;
  }
  items.forEach((item) => elements.adminList.append(createItemCard(item)));
}

function populateSettings() {
  if (!content) return;
  Object.entries(content.settings).forEach(([key, value]) => {
    const input = elements.settingsForm.elements.namedItem(key);
    if (input) input.value = value || '';
  });
}

function renderCurrentSection() {
  if (!content) return;
  const isSettings = currentSection === 'settings';
  elements.contentPanel.hidden = isSettings;
  elements.settingsPanel.hidden = !isSettings;
  elements.addButton.hidden = isSettings;
  elements.tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.section === currentSection)));
  if (isSettings) {
    populateSettings();
    return;
  }
  const config = sectionConfig[currentSection];
  elements.sectionTitle.textContent = config.title;
  elements.sectionDescription.textContent = config.description;
  elements.addButton.textContent = `Add ${config.singular}`;
  renderList();
}

function openDialog(id = null) {
  if (currentSection === 'settings') return;
  editingId = id;
  const config = sectionConfig[currentSection];
  const item = id ? (content[currentSection] || []).find((entry) => entry.id === id) || {} : {};
  elements.dialogTitle.textContent = `${id ? 'Edit' : 'Add'} ${config.singular}`;
  elements.dialogFields.replaceChildren();

  config.fields.forEach((field) => {
    const wrapper = document.createElement('div');
    wrapper.className = `form-field${field.full ? ' form-field-full' : ''}`;
    const label = document.createElement('label');
    label.htmlFor = `dialog-${field.name}`;
    label.textContent = field.label;
    const input = field.type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
    input.id = `dialog-${field.name}`;
    input.name = field.name;
    if (field.type !== 'textarea') input.type = field.type || 'text';
    input.required = Boolean(field.required);
    if (field.name === 'deliverables' && Array.isArray(item[field.name])) {
      input.value = item[field.name].join('\n');
    } else {
      input.value = item[field.name] || '';
    }
    if (field.placeholder) input.placeholder = field.placeholder;
    wrapper.append(label, input);
    elements.dialogFields.append(wrapper);
  });

  elements.dialog.showModal();
  const firstInput = elements.dialogFields.querySelector('input, textarea');
  if (firstInput) firstInput.focus();
}

function closeDialog() {
  elements.dialog.close();
  editingId = null;
}

async function deleteItem(id) {
  const item = (content[currentSection] || []).find((entry) => entry.id === id);
  if (!item) return;
  const name = item.title || item.name || 'this item';
  if (!window.confirm(`Delete "${name}"?`)) return;
  try {
    await apiFetch(`${API_BASE}/admin/content/${currentSection}/${id}`, { method: 'DELETE' });
    await loadContent();
    showToast('Item deleted.');
  } catch (error) {
    showToast(error.message);
  }
}

elements.tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    currentSection = tab.dataset.section;
    renderCurrentSection();
  });
});

elements.addButton.addEventListener('click', () => openDialog());
elements.closeDialog.addEventListener('click', closeDialog);
elements.cancelDialog.addEventListener('click', closeDialog);

elements.dialog.addEventListener('click', (event) => {
  if (event.target !== elements.dialog) return;
  const rect = elements.dialog.getBoundingClientRect();
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (!inside) closeDialog();
});

elements.itemForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!elements.itemForm.reportValidity()) return;
  const config = sectionConfig[currentSection];
  const data = new FormData(elements.itemForm);
  const item = {};
  config.fields.forEach((field) => {
    let value = String(data.get(field.name) || '').trim();
    if (field.name === 'deliverables') {
      value = value.split('\n').map((line) => line.trim()).filter(Boolean);
    }
    item[field.name] = value;
  });
  try {
    if (editingId) {
      await apiFetch(`${API_BASE}/admin/content/${currentSection}/${editingId}`, { method: 'PUT', body: JSON.stringify(item) });
    } else {
      await apiFetch(`${API_BASE}/admin/content/${currentSection}`, { method: 'POST', body: JSON.stringify(item) });
    }
    elements.dialog.close();
    editingId = null;
    await loadContent();
    showToast('Item saved.');
  } catch (error) {
    showToast(error.message);
  }
});

elements.settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!elements.settingsForm.reportValidity()) return;
  const data = new FormData(elements.settingsForm);
  const settings = {
    companyName: String(data.get('companyName') || '').trim(),
    tagline: String(data.get('tagline') || '').trim(),
    contactEmail: String(data.get('contactEmail') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    address: String(data.get('address') || '').trim(),
    officeHours: String(data.get('officeHours') || '').trim()
  };
  try {
    content.settings = await apiFetch(`${API_BASE}/admin/settings`, { method: 'PUT', body: JSON.stringify(settings) });
    populateSettings();
    showToast('Settings saved.');
  } catch (error) {
    showToast(error.message);
  }
});

elements.exportButton.addEventListener('click', () => {
  if (!content) return;
  const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mysticyber-content.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Content exported.');
});

elements.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!elements.loginForm.reportValidity()) return;
  const data = new FormData(elements.loginForm);
  try {
    await apiFetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ email: String(data.get('email') || '').trim(), password: String(data.get('password') || '') })
    });
    await refreshCsrf();
    showDashboard();
    await loadContent();
    elements.loginForm.reset();
  } catch (error) {
    setLoginStatus(error.message, true);
  }
});

elements.logoutButton.addEventListener('click', async () => {
  try {
    await apiFetch(`${API_BASE}/admin/logout`, { method: 'POST' });
    content = null;
    showLogin('Signed out.');
  } catch (error) {
    showToast(error.message);
  }
});

async function init() {
  try {
    await refreshCsrf();
    const me = await apiFetch(`${API_BASE}/admin/me`);
    if (me.authenticated) {
      showDashboard();
      await loadContent();
    } else {
      showLogin();
    }
  } catch (error) {
    const message = error instanceof TypeError ? 'Backend unavailable. Start the Flask server and try again.' : error.message;
    showLogin(message || 'Backend unavailable. Start the Flask server and try again.');
  }
}

init();
