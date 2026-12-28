(function () {
  const STORAGE_KEY = 'mysticyber-theme';

  function applyTheme(theme) {
    const value = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = value;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', value === 'light' ? '#f5f7fb' : '#060b18');
    return value;
  }

  let savedTheme = 'dark';
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') savedTheme = stored;
  } catch {
    savedTheme = 'dark';
  }
  applyTheme(savedTheme);

  document.addEventListener('DOMContentLoaded', () => {
    const primaryNav = document.querySelector('.primary-nav');
    const adminNav = document.querySelector('.admin-header-nav');
    const nav = primaryNav || adminNav;
    if (!nav || document.querySelector('#theme-selector')) return;

    const control = document.createElement('label');
    control.className = 'theme-control';
    control.htmlFor = 'theme-selector';

    const label = document.createElement('span');
    label.className = 'theme-label';
    label.textContent = 'Theme';

    const select = document.createElement('select');
    select.id = 'theme-selector';
    select.className = 'theme-selector';
    select.setAttribute('aria-label', 'Theme');

    const darkOption = document.createElement('option');
    darkOption.value = 'dark';
    darkOption.textContent = 'Dark';

    const lightOption = document.createElement('option');
    lightOption.value = 'light';
    lightOption.textContent = 'White';

    select.append(darkOption, lightOption);
    select.value = document.documentElement.dataset.theme || 'dark';
    select.addEventListener('change', () => {
      const theme = applyTheme(select.value);
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        return;
      }
    });

    control.append(label, select);
    const cta = nav.querySelector('.btn');
    nav.insertBefore(control, cta || null);
  });
})();
