const STORAGE_KEY = 'mysticyber-admin-content-v1';

const defaultContent = {
  settings: {
    companyName: 'Mysticyber Technologies LLP',
    tagline: 'Security that moves at the speed of business.',
    contactEmail: '',
    phone: '',
    address: '',
    officeHours: ''
  },
  services: [
    {
      id: 'service-vapt',
      title: 'Vulnerability Assessment & Penetration Testing',
      description: 'Identify, validate, and prioritize exploitable weaknesses across applications, networks, and cloud environments.',
      link: 'services.html#vapt'
    },
    {
      id: 'service-soc',
      title: 'Security Operations Center',
      description: 'Centralized monitoring, alert triage, threat detection, and response support tailored to your environment.',
      link: 'services.html#soc'
    },
    {
      id: 'service-grc',
      title: 'Governance, Risk & Compliance',
      description: 'Turn security and regulatory requirements into practical controls, clear ownership, and audit-ready evidence.',
      link: 'services.html#grc'
    },
    {
      id: 'service-it-support',
      title: 'IT Support',
      description: 'Reliable day-to-day support for users, endpoints, networks, and essential business technology.',
      link: 'services.html#it-support'
    },
    {
      id: 'service-corporate-training',
      title: 'Corporate Training',
      description: 'Role-based workshops that help leaders and teams understand business risk and build a stronger security culture.',
      link: 'training.html#corporate'
    },
    {
      id: 'service-cybersecurity-training',
      title: 'Cybersecurity Training',
      description: 'Hands-on learning for IT, engineering, and security teams to build practical defensive and technical skills.',
      link: 'training.html#cybersecurity'
    }
  ],
  partners: [
    {
      id: 'partner-red-white',
      name: 'Red & White Multimedia',
      url: 'https://www.rwskill.edu.in/',
      logo: 'assets/images/partners/red-white.png',
      description: 'Training partner for industry-focused IT, design, animation, AI, business, and cybersecurity programs.'
    },
    {
      id: 'partner-skillsphere',
      name: 'SkillSphere Institute',
      url: 'https://www.skillsphereinstitute.in/',
      logo: 'assets/images/partners/skillsphere.png',
      description: 'Training partner for practical technology education, advanced cybersecurity, AI/ML, data science, and project-based learning.'
    },
    {
      id: 'partner-careernaksha',
      name: 'CareerNaksha',
      url: 'https://www.careernaksha.com/',
      logo: 'assets/images/partners/careernaksha.png',
      description: 'Training and career-guidance partner focused on counselling, skilling, and career direction.'
    }
  ],
  protected: [
    {
      id: 'protected-hikar',
      name: 'Hikar®',
      url: 'https://hikartech.com/',
      logo: 'assets/images/protected/hikar.png',
      industry: 'Industrial & IIoT',
      description: 'Security for connected industrial systems, IIoT edge devices, and OT/IT environments.'
    },
    {
      id: 'protected-fazz',
      name: 'Fazz',
      url: 'https://fazz.com/',
      logo: 'assets/images/protected/fazz.png',
      industry: 'Payments & Fintech',
      description: 'Security for payment APIs, financial data, and cross-border transaction infrastructure.'
    },
    {
      id: 'protected-orient-electric',
      name: 'Orient Electric',
      url: 'https://orientelectric.com',
      logo: 'assets/images/protected/orient-electric.png',
      industry: 'Consumer & Commerce',
      description: 'Security for ecommerce storefronts, customer data, and digital commerce operations.'
    }
  ]
};

const sectionConfig = {
  services: {
    title: 'Services',
    singular: 'service',
    description: 'Manage the services shown in the website content model.',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true, full: true },
      { name: 'link', label: 'Link', type: 'text', required: true, full: true, placeholder: 'services.html#vapt' }
    ]
  },
  partners: {
    title: 'Training partners',
    singular: 'partner',
    description: 'Manage training partner names, websites, logos, and descriptions.',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, full: true },
      { name: 'url', label: 'Website URL', type: 'text', required: true, full: true, placeholder: 'https://example.com' },
      { name: 'logo', label: 'Logo path', type: 'text', required: true, full: true, placeholder: 'assets/images/partners/logo.png' },
      { name: 'description', label: 'Description', type: 'textarea', required: false, full: true }
    ]
  },
  protected: {
    title: 'Who we protect',
    singular: 'organization',
    description: 'Manage organizations, industries, websites, logos, and security descriptions.',
    fields: [
      { name: 'name', label: 'Organization name', type: 'text', required: true, full: true },
      { name: 'url', label: 'Website URL', type: 'text', required: true, full: true, placeholder: 'https://example.com' },
      { name: 'logo', label: 'Logo path', type: 'text', required: true, full: true, placeholder: 'assets/images/protected/logo.png' },
      { name: 'industry', label: 'Industry', type: 'text', required: false, full: true },
      { name: 'description', label: 'Description', type: 'textarea', required: false, full: true }
    ]
  }
};

const elements = {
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
  importButton: document.querySelector('#import-button'),
  importFile: document.querySelector('#import-file'),
  resetButton: document.querySelector('#reset-button'),
  toast: document.querySelector('#admin-toast'),
  statServices: document.querySelector('#stat-services'),
  statPartners: document.querySelector('#stat-partners'),
  statProtected: document.querySelector('#stat-protected')
};

let currentSection = 'services';
let editingId = null;
let toastTimer;
let content = loadContent();

function cloneDefaultContent() {
  return JSON.parse(JSON.stringify(defaultContent));
}

function isValidContent(value) {
  if (!value || typeof value !== 'object' || !value.settings || typeof value.settings !== 'object') return false;
  return ['services', 'partners', 'protected'].every((key) => Array.isArray(value[key]));
}

function loadContent() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return cloneDefaultContent();
    const parsed = JSON.parse(stored);
    return isValidContent(parsed) ? parsed : cloneDefaultContent();
  } catch {
    return cloneDefaultContent();
  }
}

function safeHref(value) {
  const url = String(value || '').trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (/^(\/|assets\/|(index|about|services|training|contact)\.html)/i.test(url)) return url;
  return '#';
}

function showToast(message) {
  if (!elements.toast) return;
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('is-visible'), 3200);
}

function updateStats() {
  elements.statServices.textContent = content.services.length;
  elements.statPartners.textContent = content.partners.length;
  elements.statProtected.textContent = content.protected.length;
}

function persistContent(message) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
  } catch {
    message = 'Browser storage is unavailable. Changes are kept for this session only.';
  }
  updateStats();
  renderCurrentSection();
  showToast(message);
}

function createItemCard(item) {
  const card = document.createElement('article');
  card.className = 'admin-item';

  const body = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = item.title || item.name || 'Untitled';
  body.append(title);

  if (item.description) {
    const description = document.createElement('p');
    description.textContent = item.description;
    body.append(description);
  }

  if (item.industry) {
    const industry = document.createElement('p');
    industry.textContent = item.industry;
    body.append(industry);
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
  const items = content[currentSection];

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = `No ${sectionConfig[currentSection].singular} items yet. Use the add button to create one.`;
    elements.adminList.append(empty);
    return;
  }

  items.forEach((item) => elements.adminList.append(createItemCard(item)));
}

function populateSettings() {
  Object.entries(content.settings).forEach(([key, value]) => {
    const input = elements.settingsForm.elements.namedItem(key);
    if (input) input.value = value || '';
  });
}

function renderCurrentSection() {
  const isSettings = currentSection === 'settings';
  elements.contentPanel.hidden = isSettings;
  elements.settingsPanel.hidden = !isSettings;
  elements.addButton.hidden = isSettings;

  elements.tabs.forEach((tab) => {
    tab.setAttribute('aria-pressed', String(tab.dataset.section === currentSection));
  });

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
  const item = id ? content[currentSection].find((entry) => entry.id === id) || {} : {};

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
    input.value = item[field.name] || '';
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

function deleteItem(id) {
  const item = content[currentSection].find((entry) => entry.id === id);
  if (!item) return;
  const name = item.title || item.name || 'this item';
  if (!window.confirm(`Delete "${name}"?`)) return;
  content[currentSection] = content[currentSection].filter((entry) => entry.id !== id);
  persistContent('Item deleted.');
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

elements.itemForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!elements.itemForm.reportValidity()) return;

  const config = sectionConfig[currentSection];
  const data = new FormData(elements.itemForm);
  const item = { id: editingId || `${currentSection}-${Date.now()}` };

  config.fields.forEach((field) => {
    item[field.name] = String(data.get(field.name) || '').trim();
  });

  if (editingId) {
    const index = content[currentSection].findIndex((entry) => entry.id === editingId);
    if (index >= 0) content[currentSection][index] = item;
  } else {
    content[currentSection].push(item);
  }

  elements.dialog.close();
  editingId = null;
  persistContent('Item saved.');
});

elements.settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!elements.settingsForm.reportValidity()) return;
  const data = new FormData(elements.settingsForm);
  content.settings = {
    companyName: String(data.get('companyName') || '').trim(),
    tagline: String(data.get('tagline') || '').trim(),
    contactEmail: String(data.get('contactEmail') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    address: String(data.get('address') || '').trim(),
    officeHours: String(data.get('officeHours') || '').trim()
  };
  persistContent('Settings saved.');
});

elements.exportButton.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mysticyber-content.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Content exported.');
});

elements.importButton.addEventListener('click', () => elements.importFile.click());

elements.importFile.addEventListener('change', async () => {
  const file = elements.importFile.files[0];
  if (!file) return;

  try {
    const parsed = JSON.parse(await file.text());
    if (!isValidContent(parsed)) throw new Error('Invalid content structure');
    content = parsed;
    persistContent('Content imported.');
  } catch {
    showToast('Import failed. Choose a valid Mysticyber JSON export.');
  } finally {
    elements.importFile.value = '';
  }
});

elements.resetButton.addEventListener('click', () => {
  if (!window.confirm('Reset all local admin content to the original demo data?')) return;
  content = cloneDefaultContent();
  persistContent('Demo content reset.');
});

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  content = loadContent();
  updateStats();
  renderCurrentSection();
});

updateStats();
renderCurrentSection();
