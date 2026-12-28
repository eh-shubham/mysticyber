(() => {
  const svg = document.querySelector('#world-map');
  const map = document.querySelector('#threat-map');
  if (!svg || !map) return;

  const message = document.querySelector('#threat-map-message');
  const status = document.querySelector('#threat-status');
  const eventList = document.querySelector('#threat-event-list');
  const eventsToggle = document.querySelector('#threat-events-toggle');
  const notice = document.querySelector('#threat-map-notice');
  const filters = document.querySelector('#threat-filters');
  const namespace = 'http://www.w3.org/2000/svg';
  const typeLabels = {
    ransomware: 'Ransomware',
    ddos: 'DDoS',
    'data-breach': 'Data breach',
    'data-leak': 'Data leak',
    'phishing-bec': 'Phishing / BEC',
    'ot-attack': 'OT attack',
    insider: 'Insider',
    'state-operation': 'State operation',
    'privacy-incident': 'Privacy incident',
    defacement: 'Website defacement'
  };
  const priorityCountries = new Set(['IN']);
  const countries = new Map();
  const countryPaths = new Map();
  let pointsGroup;
  let baseReady = false;
  let currentEvents = [];
  let currentFilter = 'priority';
  let refreshTimer;
  let loading = false;
  let reportsExpanded = false;
  let filterBeforeExpand = null;
  const phoneQuery = window.matchMedia?.('(max-width: 600px)');
  const tabletQuery = window.matchMedia?.('(max-width: 900px)');

  function svgElement(name, attributes = {}) {
    const element = document.createElementNS(namespace, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  }

  function project(longitude, latitude) {
    return {
      x: (Number(longitude) + 180) * 1000 / 360,
      y: (90 - Number(latitude)) * 500 / 180
    };
  }

  function geometryPath(geometry) {
    if (!geometry) return '';
    const polygons = geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    return polygons.map((polygon) => polygon.map((ring) => {
      return ring.map((point, index) => {
        const projected = project(point[0], point[1]);
        return `${index ? 'L' : 'M'}${projected.x.toFixed(1)} ${projected.y.toFixed(1)}`;
      }).join('') + 'Z';
    }).join('')).join('');
  }

  function addTitle(element, text) {
    const title = svgElement('title');
    title.textContent = text;
    element.append(title);
  }

  function countryName(code) {
    return countries.get(code)?.name || code;
  }

  function setMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  function setStatus(text, state) {
    status.textContent = text;
    status.dataset.state = state;
  }

  function formatDate(value) {
    const text = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return text;
    return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  function safeReportHref(value) {
    try {
      const url = new URL(String(value || ''));
      if (url.protocol === 'https:' && ['fmcybersecurity.com', 'www.fmcybersecurity.com'].includes(url.hostname)) return url.href;
    } catch {
      return '';
    }
    return '';
  }

  function renderBaseMap(data) {
    svg.replaceChildren();
    countries.clear();
    countryPaths.clear();
    const countryGroup = svgElement('g', { class: 'map-countries' });
    pointsGroup = svgElement('g', { class: 'map-points' });
    (data.features || []).forEach((feature) => {
      const properties = feature.properties || {};
      const code = properties.code;
      const pathData = geometryPath(feature.geometry);
      if (!code || !pathData) return;
      const path = svgElement('path', { d: pathData, class: `map-country${priorityCountries.has(code) ? ' is-priority' : ''}`, 'data-country': code });
      addTitle(path, properties.name || code);
      countryGroup.append(path);
      countryPaths.set(code, path);
      if (Number.isFinite(Number(properties.lon)) && Number.isFinite(Number(properties.lat))) {
        countries.set(code, { ...project(properties.lon, properties.lat), name: properties.name || code });
      }
    });
    svg.append(countryGroup, pointsGroup);
    baseReady = true;
    renderThreatEvents();
  }

  function hasPriorityCountry(event) {
    return (Array.isArray(event.countries) ? event.countries : []).some((code) => priorityCountries.has(code));
  }

  function eventCountries(event) {
    const codes = Array.isArray(event.countries) ? event.countries : [];
    return currentFilter === 'priority' ? codes.filter((code) => priorityCountries.has(code)) : codes;
  }

  function emptyFilterMessage() {
    return currentFilter === 'priority'
      ? 'No recent reports for India in this feed window. Choose All for global reports.'
      : 'No reports match this filter.';
  }

  function syncFilterButtons() {
    filters?.querySelectorAll('button')?.forEach((item) => {
      item.setAttribute('aria-pressed', String(item.dataset.threatType === currentFilter));
    });
  }

  function filteredEvents() {
    return currentEvents
      .filter((event) => {
        if (currentFilter === 'all') return true;
        if (currentFilter === 'priority') return hasPriorityCountry(event);
        return event.type === currentFilter;
      })
      .sort((a, b) => {
        const priorityOrder = Number(hasPriorityCountry(b)) - Number(hasPriorityCountry(a));
        return priorityOrder || String(b.attackTime).localeCompare(String(a.attackTime));
      });
  }

  function reportLimit() {
    if (currentFilter === 'priority') return 1;
    if (phoneQuery?.matches) return 3;
    if (tabletQuery?.matches) return 4;
    return 5;
  }

  function updateEventsVisibility() {
    const items = Array.from(eventList.children);
    const limit = reportLimit();
    items.forEach((item, index) => {
      item.hidden = !reportsExpanded && index >= limit;
    });
    const hasMore = currentFilter === 'priority' && !reportsExpanded
      ? currentEvents.length > 1
      : reportsExpanded || items.length > limit;
    if (eventsToggle) {
      eventsToggle.hidden = !hasMore;
      eventsToggle.setAttribute('aria-expanded', String(reportsExpanded && hasMore));
      eventsToggle.textContent = reportsExpanded ? 'Show less' : 'View more reports';
    }
  }

  function renderEventList(events) {
    eventList.replaceChildren();
    events.forEach((event) => {
      const item = document.createElement('div');
      item.className = 'threat-event';
      item.title = event.title || '';
      const body = document.createElement('div');
      body.className = 'threat-event-body';
      const route = document.createElement('span');
      route.className = 'threat-event-route';
      const names = eventCountries(event).map(countryName);
      route.textContent = names.length > 2
        ? `${names.slice(0, 2).join(', ')} +${names.length - 2}`
        : names.join(' + ') || 'Reported country';
      const meta = document.createElement('span');
      meta.className = 'threat-event-meta';
      const label = event.typeLabel || typeLabels[event.type] || event.type;
      meta.textContent = `${label} · ${formatDate(event.date || event.attackTime)} · ${event.confirmed ? 'confirmed' : 'reported'}`;
      body.append(route, meta);
      item.append(body);
      const href = safeReportHref(event.url);
      if (href) {
        const link = document.createElement('a');
        link.className = 'threat-event-link';
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Report ↗';
        item.append(link);
      }
      eventList.append(item);
    });
    updateEventsVisibility();
  }

  function renderThreatEvents() {
    if (!baseReady) return;
    pointsGroup.replaceChildren();
    countryPaths.forEach((path) => path.classList.remove('is-reported', 'is-source', 'is-destination'));
    const events = filteredEvents();
    const marked = new Set();
    events.slice(0, 24).forEach((event) => {
      const label = event.typeLabel || typeLabels[event.type] || event.type;
      eventCountries(event).slice(0, 12).forEach((code) => {
        const point = countries.get(code);
        if (!point || marked.has(code)) return;
        marked.add(code);
        const circle = svgElement('circle', { cx: point.x, cy: point.y, r: 5, class: 'threat-point threat-victim' });
        addTitle(circle, `${countryName(code)} · ${label}`);
        pointsGroup.append(circle);
        countryPaths.get(code)?.classList.add('is-reported');
      });
    });
    const listEvents = currentFilter === 'priority' && !reportsExpanded ? events.slice(0, 1) : events;
    renderEventList(listEvents);
    if (events.length) setMessage('');
  }

  function scheduleRefresh(seconds) {
    window.clearTimeout(refreshTimer);
    const value = Math.max(5, Math.min(Number(seconds) || 300, 300));
    refreshTimer = window.setTimeout(loadThreats, value * 1000);
  }

  function renderData(data) {
    currentEvents = Array.isArray(data.events) ? data.events : [];
    map.hidden = data.enabled === false;
    if (data.enabled === false) {
      renderThreatEvents();
      setStatus('Hidden', 'disabled');
      setMessage('Threat map is disabled in site settings.');
      scheduleRefresh(data.refreshSeconds || 300);
      return;
    }
    const state = data.status || 'unavailable';
    const labels = { live: 'Recent · FM CyberSecurity', stale: 'Cached · FM CyberSecurity', empty: 'No reports', unavailable: 'Unavailable' };
    setStatus(labels[state] || 'Unavailable', state);
    if (data.notice) notice.textContent = data.notice;
    renderThreatEvents();
    if (state === 'unavailable') setMessage(data.error || 'The live threat feed is temporarily unavailable. Retrying automatically…');
    else if (state === 'stale') setMessage(data.warning || 'Showing the last successfully retrieved feed.');
    else if (!currentEvents.length) setMessage('No publicly reported attacks are available in this feed window.');
    else if (!filteredEvents().length) setMessage(emptyFilterMessage());
    else setMessage('');
    scheduleRefresh(data.refreshSeconds || 300);
  }

  async function loadThreats() {
    if (loading) return;
    loading = true;
    try {
      const response = await fetch('/api/public/threats', { cache: 'no-store' });
      if (!response.ok) {
        const error = new Error('Threat feed unavailable');
        error.status = response.status;
        throw error;
      }
      renderData(await response.json());
    } catch (error) {
      const staticPreview = error.status === 404 || window.location.protocol === 'file:';
      setStatus(staticPreview ? 'Preview' : 'Unavailable', staticPreview ? 'disabled' : 'unavailable');
      setMessage(staticPreview
        ? 'Live reports are not available in this preview. Run the Flask backend for live FM CyberSecurity data.'
        : 'The live threat feed is temporarily unavailable. Retrying automatically…');
      scheduleRefresh(staticPreview ? 300 : 60);
    } finally {
      loading = false;
    }
  }

  async function loadBaseMap() {
    try {
      const response = await fetch('assets/data/world-countries.geojson');
      if (!response.ok) throw new Error('Map data unavailable');
      renderBaseMap(await response.json());
    } catch {
      setMessage('The map dataset could not be loaded.');
    }
  }

  eventsToggle?.addEventListener('click', () => {
    const expanding = !reportsExpanded;
    if (expanding) {
      filterBeforeExpand = currentFilter;
      if (currentFilter === 'priority') currentFilter = 'all';
    } else {
      if (filterBeforeExpand === 'priority') currentFilter = 'priority';
      filterBeforeExpand = null;
    }
    reportsExpanded = expanding;
    syncFilterButtons();
    renderThreatEvents();
  });

  [phoneQuery, tabletQuery].forEach((query) => {
    if (query?.addEventListener) query.addEventListener('change', updateEventsVisibility);
    else query?.addListener?.(updateEventsVisibility);
  });

  filters?.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-threat-type]');
    if (!button) return;
    currentFilter = button.dataset.threatType;
    reportsExpanded = false;
    filterBeforeExpand = null;
    syncFilterButtons();
    renderThreatEvents();
    if (currentEvents.length && !filteredEvents().length) setMessage(emptyFilterMessage());
    else if (currentEvents.length) setMessage('');
  });

  loadBaseMap();
  loadThreats();
})();
