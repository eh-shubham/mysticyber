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
  statGallery: document.querySelector('#stat-gallery'),
  roleBadge: document.querySelector('#admin-role-badge'),
  identityEmail: document.querySelector('#admin-user-email'),
  teamPanel: document.querySelector('#team-panel'),
  activityPanel: document.querySelector('#activity-panel'),
  enquiriesPanel: document.querySelector('#enquiries-panel'),
  enquiryList: document.querySelector('#enquiry-list'),
  userList: document.querySelector('#user-list'),
  activityList: document.querySelector('#activity-list'),
  addUserButton: document.querySelector('#add-user-button'),
  userDialog: document.querySelector('#user-dialog'),
  userForm: document.querySelector('#user-form'),
  userDialogTitle: document.querySelector('#user-dialog-title'),
  userId: document.querySelector('#user-id'),
  userEmailInput: document.querySelector('#user-email'),
  userPassword: document.querySelector('#user-password'),
  userRole: document.querySelector('#user-role'),
  userActive: document.querySelector('#user-active'),
  closeUserDialog: document.querySelector('#close-user-dialog'),
  cancelUserDialog: document.querySelector('#cancel-user-dialog')
};

let content = null;
let currentUser = null;
let users = [];
let activities = [];
let enquiries = [];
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

function isAdmin() {
  return currentUser?.role === 'admin';
}

function canEditContent() {
  return currentUser?.role === 'admin' || currentUser?.role === 'editor';
}

function applyRoleAccess() {
  const admin = isAdmin();
  if (elements.roleBadge) elements.roleBadge.textContent = currentUser ? `${currentUser.role} access` : 'Secure backend';
  if (elements.identityEmail) elements.identityEmail.textContent = currentUser?.email || '';
  elements.tabs.forEach((tab) => {
    const restricted = ['settings', 'team', 'activity', 'enquiries'].includes(tab.dataset.section);
    tab.hidden = restricted && !admin;
  });
  if (!admin && ['settings', 'team', 'activity', 'enquiries'].includes(currentSection)) currentSection = 'services';
}

function showLogin(message = '') {
  currentUser = null;
  content = null;
  users = [];
  activities = [];
  enquiries = [];
  currentSection = 'services';
  elements.dashboard.hidden = true;
  elements.loginPanel.hidden = false;
  elements.logoutButton.hidden = true;
  setLoginStatus(message, Boolean(message));
}

function showDashboard(user) {
  currentUser = user;
  elements.loginPanel.hidden = true;
  elements.dashboard.hidden = false;
  elements.logoutButton.hidden = false;
  applyRoleAccess();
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
  applyRoleAccess();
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

  if (canEditContent()) {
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
  } else {
    card.append(body);
  }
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
    if (!input) return;
    if (input.type === 'checkbox') input.checked = value === true || value === 1 || value === '1';
    else input.value = value ?? '';
  });
  const passwordInput = elements.settingsForm.elements.namedItem('smtpPassword');
  if (passwordInput) passwordInput.value = '';
}

function renderCurrentSection() {
  if (!content) return;
  applyRoleAccess();
  const isSettings = currentSection === 'settings';
  const isTeam = currentSection === 'team';
  const isActivity = currentSection === 'activity';
  const isEnquiries = currentSection === 'enquiries';
  const isContent = Boolean(sectionConfig[currentSection]);
  elements.contentPanel.hidden = !isContent;
  elements.settingsPanel.hidden = !isSettings;
  elements.teamPanel.hidden = !isTeam;
  elements.activityPanel.hidden = !isActivity;
  elements.enquiriesPanel.hidden = !isEnquiries;
  elements.addButton.hidden = !isContent || !canEditContent();
  elements.tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.section === currentSection)));
  if (isSettings) {
    populateSettings();
    return;
  }
  if (isTeam) {
    loadUsers().catch((error) => showToast(error.message));
    return;
  }
  if (isActivity) {
    loadActivity().catch((error) => showToast(error.message));
    return;
  }
  if (isEnquiries) {
    loadEnquiries().catch((error) => showToast(error.message));
    return;
  }
  if (!isContent) {
    currentSection = 'services';
    renderCurrentSection();
    return;
  }
  const config = sectionConfig[currentSection];
  elements.sectionTitle.textContent = config.title;
  elements.sectionDescription.textContent = config.description;
  elements.addButton.textContent = `Add ${config.singular}`;
  renderList();
}

function openDialog(id = null) {
  if (!canEditContent() || !sectionConfig[currentSection]) return;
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
  if (!canEditContent()) return;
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

function createUserCard(user) {
  const card = document.createElement('article');
  card.className = 'admin-item';
  const body = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = user.email;
  const meta = document.createElement('p');
  meta.textContent = `${user.role} · ${user.active ? 'Active' : 'Deactivated'}`;
  body.append(title, meta);
  card.append(body);
  if (user.id !== currentUser?.id) {
    const actions = document.createElement('div');
    actions.className = 'admin-item-actions';
    const editButton = document.createElement('button');
    editButton.className = 'admin-icon-button';
    editButton.type = 'button';
    editButton.textContent = 'Edit';
    editButton.addEventListener('click', () => openUserDialog(user));
    const deleteButton = document.createElement('button');
    deleteButton.className = 'admin-icon-button admin-delete';
    deleteButton.type = 'button';
    deleteButton.textContent = user.active ? 'Deactivate' : 'Reactivate';
    deleteButton.addEventListener('click', () => toggleUser(user));
    actions.append(editButton, deleteButton);
    card.append(actions);
  }
  return card;
}

function renderUsers() {
  elements.userList.replaceChildren();
  if (!users.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = 'No users found.';
    elements.userList.append(empty);
    return;
  }
  users.forEach((user) => elements.userList.append(createUserCard(user)));
}

async function loadUsers() {
  const data = await apiFetch(`${API_BASE}/admin/users`);
  users = data.users || [];
  renderUsers();
}

function openUserDialog(user = null) {
  if (!isAdmin()) return;
  elements.userForm.reset();
  elements.userDialogTitle.textContent = user ? 'Edit user' : 'Add user';
  elements.userId.value = user?.id || '';
  elements.userEmailInput.value = user?.email || '';
  elements.userPassword.value = '';
  elements.userPassword.required = !user;
  elements.userRole.value = user?.role || 'viewer';
  elements.userActive.checked = user ? Boolean(user.active) : true;
  elements.userDialog.showModal();
  elements.userEmailInput.focus();
}

function closeUserDialog() {
  elements.userDialog.close();
  elements.userId.value = '';
}

async function toggleUser(user) {
  if (!isAdmin() || user.id === currentUser?.id) return;
  const action = user.active ? 'deactivate' : 'reactivate';
  if (!window.confirm(`${action === 'deactivate' ? 'Deactivate' : 'Reactivate'} ${user.email}?`)) return;
  try {
    if (user.active) {
      await apiFetch(`${API_BASE}/admin/users/${user.id}`, { method: 'DELETE' });
    } else {
      await apiFetch(`${API_BASE}/admin/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: true })
      });
    }
    await loadUsers();
    showToast(`User ${action === 'deactivate' ? 'deactivated' : 'reactivated'}.`);
  } catch (error) {
    showToast(error.message);
  }
}

function renderActivity() {
  elements.activityList.replaceChildren();
  if (!activities.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = 'No audit activity yet.';
    elements.activityList.append(empty);
    return;
  }
  activities.forEach((activity) => {
    const card = document.createElement('article');
    card.className = 'admin-item';
    const body = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = activity.action.replaceAll('_', ' ');
    const meta = document.createElement('p');
    meta.textContent = `${activity.actorEmail} · ${activity.target || 'system'} · ${activity.createdAt}`;
    body.append(title, meta);
    card.append(body);
    elements.activityList.append(card);
  });
}

async function loadActivity() {
  const data = await apiFetch(`${API_BASE}/admin/activity`);
  activities = data.activities || [];
  renderActivity();
}

function createEnquiryCard(enquiry) {
  const card = document.createElement('article');
  card.className = 'admin-item enquiry-item';
  const body = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = `${enquiry.name} · ${enquiry.service}`;
  const meta = document.createElement('p');
  meta.textContent = `${enquiry.email}${enquiry.company ? ` · ${enquiry.company}` : ''} · ${enquiry.createdAt}`;
  const message = document.createElement('p');
  message.className = 'enquiry-message';
  message.textContent = enquiry.message;
  const delivery = document.createElement('p');
  delivery.className = 'enquiry-delivery';
  delivery.textContent = `${enquiry.status} · Email ${enquiry.emailStatus}${enquiry.emailError ? ` · ${enquiry.emailError}` : ''}`;
  body.append(title, meta, message, delivery);
  const actions = document.createElement('div');
  actions.className = 'admin-item-actions';
  const statusButton = document.createElement('button');
  statusButton.className = 'admin-icon-button';
  statusButton.type = 'button';
  statusButton.textContent = enquiry.status === 'read' ? 'Mark new' : 'Mark read';
  statusButton.addEventListener('click', () => changeEnquiryStatus(enquiry));
  const resendButton = document.createElement('button');
  resendButton.className = 'admin-icon-button';
  resendButton.type = 'button';
  resendButton.textContent = 'Resend email';
  resendButton.addEventListener('click', () => resendEnquiry(enquiry));
  actions.append(statusButton, resendButton);
  card.append(body, actions);
  return card;
}

function renderEnquiries() {
  elements.enquiryList.replaceChildren();
  if (!enquiries.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = 'No enquiries yet.';
    elements.enquiryList.append(empty);
    return;
  }
  enquiries.forEach((enquiry) => elements.enquiryList.append(createEnquiryCard(enquiry)));
}

async function loadEnquiries() {
  const data = await apiFetch(`${API_BASE}/admin/enquiries`);
  enquiries = data.enquiries || [];
  renderEnquiries();
}

async function changeEnquiryStatus(enquiry) {
  const status = enquiry.status === 'read' ? 'new' : 'read';
  try {
    await apiFetch(`${API_BASE}/admin/enquiries/${enquiry.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    await loadEnquiries();
    showToast(`Enquiry marked ${status}.`);
  } catch (error) {
    showToast(error.message);
  }
}

async function resendEnquiry(enquiry) {
  if (!window.confirm(`Resend the enquiry from ${enquiry.email}?`)) return;
  try {
    await apiFetch(`${API_BASE}/admin/enquiries/${enquiry.id}/resend`, { method: 'POST' });
    await loadEnquiries();
    showToast('Enquiry email sent.');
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

elements.addUserButton.addEventListener('click', () => openUserDialog());
elements.closeUserDialog.addEventListener('click', closeUserDialog);
elements.cancelUserDialog.addEventListener('click', closeUserDialog);

elements.userForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!elements.userForm.reportValidity() || !isAdmin()) return;
  const userId = elements.userId.value;
  const payload = {
    email: elements.userEmailInput.value.trim(),
    role: elements.userRole.value,
    active: elements.userActive.checked
  };
  if (elements.userPassword.value) payload.password = elements.userPassword.value;
  try {
    if (userId) {
      await apiFetch(`${API_BASE}/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      if (!payload.password) throw new Error('Password is required for a new user.');
      await apiFetch(`${API_BASE}/admin/users`, { method: 'POST', body: JSON.stringify(payload) });
    }
    closeUserDialog();
    await loadUsers();
    showToast('User saved.');
  } catch (error) {
    showToast(error.message);
  }
});

elements.itemForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!canEditContent() || !elements.itemForm.reportValidity()) return;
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
  if (!isAdmin() || !elements.settingsForm.reportValidity()) return;
  const data = new FormData(elements.settingsForm);
  const settings = {
    companyName: String(data.get('companyName') || '').trim(),
    tagline: String(data.get('tagline') || '').trim(),
    contactEmail: String(data.get('contactEmail') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    address: String(data.get('address') || '').trim(),
    officeHours: String(data.get('officeHours') || '').trim(),
    threatMapEnabled: String(data.get('threatMapEnabled') || '1'),
    threatRefreshSeconds: String(data.get('threatRefreshSeconds') || '300'),
    threatMaxEvents: String(data.get('threatMaxEvents') || '100'),
    smtpHost: String(data.get('smtpHost') || '').trim(),
    smtpPort: String(data.get('smtpPort') || '587').trim(),
    smtpUsername: String(data.get('smtpUsername') || '').trim(),
    smtpFromEmail: String(data.get('smtpFromEmail') || '').trim(),
    smtpFromName: String(data.get('smtpFromName') || '').trim(),
    smtpRecipients: String(data.get('smtpRecipients') || '').trim(),
    smtpUseTls: data.get('smtpUseTls') ? '1' : '0',
    smtpUseSsl: data.get('smtpUseSsl') ? '1' : '0'
  };
  const smtpPassword = String(data.get('smtpPassword') || '');
  if (smtpPassword) settings.smtpPassword = smtpPassword;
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
    const session = await apiFetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ email: String(data.get('email') || '').trim(), password: String(data.get('password') || '') })
    });
    await refreshCsrf();
    showDashboard({ id: session.userId, email: session.email, role: session.role });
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
      showDashboard({ id: me.userId, email: me.email, role: me.role });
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
