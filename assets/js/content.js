function makeVisible(element) {
  if (document.documentElement.classList.contains('js')) element.classList.add('is-visible');
}

function safeContentHref(value) {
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

function createServiceCard(service, index) {
  const card = document.createElement('article');
  card.className = 'service-card reveal';
  const number = document.createElement('span');
  number.className = 'service-number';
  number.textContent = `${String(index + 1).padStart(2, '0')} / SERVICE`;
  const title = document.createElement('h3');
  title.textContent = service.title;
  const description = document.createElement('p');
  description.textContent = service.description;
  const link = document.createElement('a');
  link.className = 'text-link';
  link.href = safeContentHref(service.link);
  link.textContent = 'Explore service';
  card.append(number, title, description, link);
  makeVisible(card);
  return card;
}

function createPartnerCard(partner) {
  const card = document.createElement('a');
  card.className = 'logo-card reveal';
  card.href = safeContentHref(partner.url);
  card.target = '_blank';
  card.rel = 'noopener noreferrer';
  card.setAttribute('aria-label', `Visit ${partner.name} website`);
  const imageWrap = document.createElement('span');
  imageWrap.className = 'logo-card-image';
  const image = document.createElement('img');
  image.src = safeContentHref(partner.logo);
  image.alt = `${partner.name} logo`;
  image.loading = 'lazy';
  imageWrap.append(image);
  const name = document.createElement('span');
  name.className = 'logo-card-name';
  name.textContent = partner.name;
  const link = document.createElement('span');
  link.className = 'logo-card-link';
  link.textContent = 'Visit website ↗';
  card.append(imageWrap, name, link);
  makeVisible(card);
  return card;
}

function createProtectedCard(item) {
  const card = document.createElement('a');
  card.className = 'protected-card reveal';
  card.href = safeContentHref(item.url);
  card.target = '_blank';
  card.rel = 'noopener noreferrer';
  card.setAttribute('aria-label', `Visit ${item.name} website`);
  const logoWrap = document.createElement('span');
  logoWrap.className = 'protected-logo';
  const logo = document.createElement('img');
  logo.src = safeContentHref(item.logo);
  logo.alt = `${item.name} logo`;
  logo.loading = 'lazy';
  logoWrap.append(logo);
  const industry = document.createElement('span');
  industry.className = 'protected-industry';
  industry.textContent = item.industry || 'Organization';
  const title = document.createElement('h3');
  title.textContent = item.name;
  const description = document.createElement('p');
  description.textContent = item.description;
  const link = document.createElement('span');
  link.className = 'protected-link';
  link.textContent = 'Visit website ↗';
  card.append(logoWrap, industry, title, description, link);
  makeVisible(card);
  return card;
}

function createGalleryCard(item) {
  const card = document.createElement('figure');
  card.className = 'gallery-card reveal';
  const imageWrap = document.createElement('div');
  imageWrap.className = 'gallery-image';
  const image = document.createElement('img');
  image.src = safeContentHref(item.image);
  image.alt = item.alt || item.title;
  image.width = 640;
  image.height = 400;
  image.loading = 'lazy';
  const badge = document.createElement('span');
  badge.className = 'gallery-badge';
  badge.textContent = 'Illustration';
  imageWrap.append(image, badge);
  const caption = document.createElement('figcaption');
  const title = document.createElement('h3');
  title.textContent = item.title;
  const description = document.createElement('p');
  description.textContent = item.description;
  caption.append(title, description);
  card.append(imageWrap, caption);
  makeVisible(card);
  return card;
}

function createServiceDetail(service, index) {
  const article = document.createElement('article');
  article.className = 'service-detail';
  const anchor = String(service.link || '').split('#')[1] || service.id;
  article.id = String(anchor).replace(/[^a-zA-Z0-9_-]/g, '-') || `service-${index + 1}`;
  const copy = document.createElement('div');
  copy.className = 'reveal';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = `${String(index + 1).padStart(2, '0')} / SERVICE`;
  const title = document.createElement('h2');
  title.textContent = service.title;
  const description = document.createElement('p');
  description.textContent = service.description;
  copy.append(eyebrow, title, description);
  if (service.tag) {
    const tag = document.createElement('span');
    tag.className = 'service-tag';
    tag.textContent = service.tag;
    copy.append(tag);
  }
  const panel = document.createElement('div');
  panel.className = 'deliverable-panel reveal';
  const panelTitle = document.createElement('h3');
  panelTitle.textContent = 'What we can deliver';
  const list = document.createElement('ul');
  list.className = 'check-list';
  (service.deliverables || []).forEach((deliverable) => {
    const item = document.createElement('li');
    item.textContent = deliverable;
    list.append(item);
  });
  panel.append(panelTitle, list);
  article.append(copy, panel);
  makeVisible(copy);
  makeVisible(panel);
  return article;
}

function replaceGrid(selector, items, createCard) {
  const grid = document.querySelector(selector);
  if (!grid) return;
  grid.replaceChildren();
  items.forEach((item, index) => grid.append(createCard(item, index)));
}

async function loadBackendContent() {
  try {
    const response = await fetch('/api/public/content');
    if (!response.ok) return;
    const data = await response.json();
    if (Array.isArray(data.services)) {
      replaceGrid('#services .card-grid', data.services, createServiceCard);
      replaceGrid('#services-details', data.services, createServiceDetail);
    }
    if (Array.isArray(data.partners)) replaceGrid('#partners .logo-grid', data.partners, createPartnerCard);
    if (Array.isArray(data.protected)) replaceGrid('#protected .logo-grid', data.protected, createProtectedCard);
    if (Array.isArray(data.gallery)) replaceGrid('#gallery .gallery-grid', data.gallery, createGalleryCard);
  } catch {
    return;
  }
}

loadBackendContent();
