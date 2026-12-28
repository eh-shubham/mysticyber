(function () {
  const STORAGE_KEY = 'mysticyber-theme';

  function updateThemeButton() {
    const button = document.querySelector('#theme-toggle');
    if (!button) return;
    const theme = document.documentElement.dataset.theme || 'dark';
    button.textContent = theme === 'dark' ? 'Dark' : 'White';
    const action = theme === 'dark' ? 'Switch to White theme' : 'Switch to Dark theme';
    button.setAttribute('aria-label', action);
    button.setAttribute('title', action);
  }

  function applyTheme(theme) {
    const value = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = value;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', value === 'light' ? '#fffaf5' : '#020202');
    updateThemeButton();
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
    if (!nav || document.querySelector('#theme-toggle')) return;

    const button = document.createElement('button');
    button.id = 'theme-toggle';
    button.className = 'theme-toggle';
    button.type = 'button';
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      const applied = applyTheme(next);
      try {
        localStorage.setItem(STORAGE_KEY, applied);
      } catch {
        return;
      }
    });

    const cta = nav.querySelector('.btn');
    nav.insertBefore(button, cta || null);
    updateThemeButton();
  });
})();
